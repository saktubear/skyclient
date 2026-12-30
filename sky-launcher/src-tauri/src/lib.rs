mod auth;
mod config;
mod crash;
mod discord_rpc;
mod launcher;
mod minecraft;
mod mods;
mod profiles;
mod screenshots;
mod updater;
mod utils;

use crate::auth::{AuthPollResult, DeviceCodeResponse, MinecraftProfileDetails, ResolvedPlayerSkin};
use crate::config::{
    instance_dir, load_config, now_secs, save_config, InstanceProfile, LauncherConfig,
    LauncherSettings, MinecraftAccount,
};
use crate::crash::CrashReport;
use crate::discord_rpc::DiscordRpcManager;
use crate::minecraft::{detect_best_java, prepare_fabric_launch, LaunchProgress};
use crate::mods::{
    check_instance_conflicts, install_custom_content, list_instance_content, remove_content_file,
    search_modrinth, sync_instance_mods, toggle_content_file, LauncherContentItem,
    ModConflictWarning, ModrinthSearchPage,
};
use crate::profiles::{
    export_mrpack_profile, import_mrpack_profile, import_prism_profile, ExportedProfileArchive,
};
use crate::screenshots::{
    delete_instance_screenshot, list_instance_screenshots, open_screenshots_folder, ScreenshotItem,
};
use crate::updater::LauncherUpdateStatus;
use reqwest::Client;
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex as StdMutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::sync::Mutex;

struct UpdateGuard<'a>(&'a AtomicBool);

impl Drop for UpdateGuard<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::SeqCst);
    }
}

#[cfg(target_os = "windows")]
pub fn trim_windows_working_set() {
    extern "system" {
        fn GetCurrentProcess() -> *mut core::ffi::c_void;
        fn SetProcessWorkingSetSize(
            h_process: *mut core::ffi::c_void,
            dw_minimum_working_set_size: usize,
            dw_maximum_working_set_size: usize,
        ) -> i32;
    }
    unsafe {
        let proc_handle = GetCurrentProcess();
        let _ = SetProcessWorkingSetSize(proc_handle, usize::MAX, usize::MAX);
    }
}

#[cfg(not(target_os = "windows"))]
pub fn trim_windows_working_set() {}

pub struct AppState {
    pub http: Client,
    pub config: Mutex<LauncherConfig>,
    pub discord_rpc: DiscordRpcManager,
    pub running_pids: Arc<StdMutex<HashMap<String, u32>>>,
    pub update_in_progress: AtomicBool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherSnapshot {
    pub settings: LauncherSettings,
    pub accounts: Vec<MinecraftAccount>,
    pub active_account_id: Option<String>,
    pub instances: Vec<InstanceProfile>,
    pub active_instance_id: String,
    pub content_by_instance: HashMap<String, Vec<LauncherContentItem>>,
    pub detected_java: Option<String>,
    pub platform: String,
}

fn build_snapshot(cfg: &LauncherConfig) -> Result<LauncherSnapshot, String> {
    let mut content_by_instance = HashMap::new();
    for inst in &cfg.instances {
        let items = list_instance_content(
            &inst.id,
            &inst.enabled_mods,
            inst.pinned || inst.include_sky_client,
        )?;
        content_by_instance.insert(inst.id.clone(), items);
    }
    let sanitized_accounts: Vec<MinecraftAccount> = cfg
        .accounts
        .iter()
        .map(|acc| MinecraftAccount {
            id: acc.id.clone(),
            username: acc.username.clone(),
            uuid: acc.uuid.clone(),
            access_token: String::new(),
            refresh_token: None,
            account_type: acc.account_type.clone(),
            expires_at: acc.expires_at,
        })
        .collect();
    Ok(LauncherSnapshot {
        settings: cfg.settings.clone(),
        accounts: sanitized_accounts,
        active_account_id: cfg.active_account_id.clone(),
        instances: cfg.instances.clone(),
        active_instance_id: cfg.active_instance_id.clone(),
        content_by_instance,
        detected_java: detect_best_java(),
        platform: config::current_os_name().to_string(),
    })
}

#[tauri::command]
async fn get_launcher_state(state: State<'_, AppState>) -> Result<LauncherSnapshot, String> {
    let cfg = state.config.lock().await;
    build_snapshot(&cfg)
}

#[tauri::command]
async fn save_launcher_settings(
    state: State<'_, AppState>,
    settings: LauncherSettings,
) -> Result<LauncherSnapshot, String> {
    let mut cfg = state.config.lock().await;
    let prev_ms_id = cfg.settings.ms_client_id.clone();
    let prev_discord_id = cfg.settings.discord_app_id.clone();
    cfg.settings = settings;
    if cfg.settings.ms_client_id.trim().is_empty() {
        cfg.settings.ms_client_id = if prev_ms_id.trim().is_empty() {
            config::DEFAULT_MS_CLIENT_ID.to_string()
        } else {
            prev_ms_id
        };
    }
    if cfg.settings.discord_app_id.trim().is_empty() {
        cfg.settings.discord_app_id = if prev_discord_id.trim().is_empty() {
            config::DEFAULT_DISCORD_APP_ID.to_string()
        } else {
            prev_discord_id
        };
    }
    save_config(&cfg)?;

    let active_inst = cfg
        .instances
        .iter()
        .find(|i| i.id == cfg.active_instance_id)
        .or_else(|| cfg.instances.first());
    if let Some(inst) = active_inst {
        state.discord_rpc.update_launcher_presence(
            cfg.settings.discord_rpc_enabled,
            cfg.settings.discord_app_id.clone(),
            inst.name.clone(),
            inst.mc_version.clone(),
        );
    }

    build_snapshot(&cfg)
}

#[tauri::command]
async fn create_instance(
    state: State<'_, AppState>,
    name: String,
    mc_version: String,
    include_sky_client: Option<bool>,
) -> Result<LauncherSnapshot, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err("Instance name cannot be empty.".to_string());
    }
    let with_sky = include_sky_client.unwrap_or(false);
    let slug_base: String = trimmed
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let id = format!("{}-{}", slug_base.trim_matches('-'), now_secs());
    let _ = instance_dir(&id)?;

    let enabled_mods = if with_sky {
        vec![
            "sky-client".to_string(),
            "fabric-api".to_string(),
            "sodium".to_string(),
            "lithium".to_string(),
            "ferrite-core".to_string(),
            "immediatelyfast".to_string(),
        ]
    } else {
        vec!["fabric-api".to_string(), "sodium".to_string()]
    };

    let mut cfg = state.config.lock().await;
    cfg.instances.push(InstanceProfile {
        id: id.clone(),
        name: trimmed.to_string(),
        mc_version: mc_version.trim().to_string(),
        loader: "fabric".to_string(),
        icon: "/icon.png".to_string(),
        pinned: false,
        include_sky_client: with_sky,
        enabled_mods,
        created_at: now_secs(),
    });
    cfg.active_instance_id = id;
    save_config(&cfg)?;
    state.discord_rpc.update_launcher_presence(
        cfg.settings.discord_rpc_enabled,
        cfg.settings.discord_app_id.clone(),
        trimmed.to_string(),
        mc_version.trim().to_string(),
    );
    build_snapshot(&cfg)
}

#[tauri::command]
async fn select_instance(
    state: State<'_, AppState>,
    instance_id: String,
) -> Result<LauncherSnapshot, String> {
    let mut cfg = state.config.lock().await;
    if let Some(inst) = cfg.instances.iter().find(|i| i.id == instance_id).cloned() {
        cfg.active_instance_id = instance_id;
        save_config(&cfg)?;
        state.discord_rpc.update_launcher_presence(
            cfg.settings.discord_rpc_enabled,
            cfg.settings.discord_app_id.clone(),
            inst.name,
            inst.mc_version,
        );
    }
    build_snapshot(&cfg)
}

#[tauri::command]
async fn delete_instance(
    state: State<'_, AppState>,
    instance_id: String,
) -> Result<LauncherSnapshot, String> {
    let mut cfg = state.config.lock().await;
    let is_pinned = cfg
        .instances
        .iter()
        .find(|i| i.id == instance_id)
        .map(|i| i.pinned)
        .unwrap_or(false);
    if is_pinned {
        return Err("Default Sky Client profile cannot be deleted.".to_string());
    }
    cfg.instances.retain(|i| i.id != instance_id);
    if cfg.active_instance_id == instance_id {
        if let Some(first) = cfg.instances.first() {
            cfg.active_instance_id = first.id.clone();
        }
    }
    if let Ok(dir) = instance_dir(&instance_id) {
        let _ = fs::remove_dir_all(dir);
    }
    save_config(&cfg)?;
    if let Some(active) = cfg
        .instances
        .iter()
        .find(|i| i.id == cfg.active_instance_id)
        .or_else(|| cfg.instances.first())
    {
        state.discord_rpc.update_launcher_presence(
            cfg.settings.discord_rpc_enabled,
            cfg.settings.discord_app_id.clone(),
            active.name.clone(),
            active.mc_version.clone(),
        );
    }
    build_snapshot(&cfg)
}

#[tauri::command]
async fn start_microsoft_login(state: State<'_, AppState>) -> Result<DeviceCodeResponse, String> {
    let client_id = {
        let cfg = state.config.lock().await;
        cfg.settings.ms_client_id.clone()
    };
    auth::start_device_code(&state.http, &client_id).await
}

#[tauri::command]
async fn poll_microsoft_login(
    state: State<'_, AppState>,
    device_code: String,
) -> Result<AuthPollResult, String> {
    let client_id = {
        let cfg = state.config.lock().await;
        cfg.settings.ms_client_id.clone()
    };
    let mut res = auth::poll_device_code(&state.http, &client_id, &device_code).await?;
    if res.status == "authorized" {
        if let Some(ref mut account) = res.account {
            let mut cfg = state.config.lock().await;
            cfg.accounts.retain(|a| a.id != account.id);
            cfg.accounts.push(account.clone());
            cfg.active_account_id = Some(account.id.clone());
            save_config(&cfg)?;
            account.access_token = String::new();
            account.refresh_token = None;
        }
    }
    Ok(res)
}

#[tauri::command]
async fn add_offline_account(
    state: State<'_, AppState>,
    username: String,
) -> Result<LauncherSnapshot, String> {
    let acc = auth::create_offline_account(&username)?;
    let mut cfg = state.config.lock().await;
    cfg.accounts.retain(|a| a.id != acc.id);
    cfg.accounts.push(acc.clone());
    cfg.active_account_id = Some(acc.id);
    save_config(&cfg)?;
    build_snapshot(&cfg)
}

#[tauri::command]
async fn select_account(
    state: State<'_, AppState>,
    account_id: String,
) -> Result<LauncherSnapshot, String> {
    let mut cfg = state.config.lock().await;
    if cfg.accounts.iter().any(|a| a.id == account_id) {
        cfg.active_account_id = Some(account_id);
        save_config(&cfg)?;
    }
    build_snapshot(&cfg)
}

#[tauri::command]
async fn remove_account(
    state: State<'_, AppState>,
    account_id: String,
) -> Result<LauncherSnapshot, String> {
    let mut cfg = state.config.lock().await;
    cfg.accounts.retain(|a| a.id != account_id);
    if cfg.active_account_id.as_deref() == Some(&account_id) {
        cfg.active_account_id = cfg.accounts.first().map(|a| a.id.clone());
    }
    save_config(&cfg)?;
    build_snapshot(&cfg)
}

#[tauri::command]
async fn toggle_instance_content(
    state: State<'_, AppState>,
    instance_id: String,
    slug: String,
    enabled: bool,
) -> Result<LauncherSnapshot, String> {
    let mut cfg = state.config.lock().await;
    let inst = cfg
        .instances
        .iter_mut()
        .find(|i| i.id == instance_id)
        .ok_or_else(|| "Instance not found.".to_string())?;
    if inst.pinned && slug == "sky-client" {
        return build_snapshot(&cfg);
    }
    if enabled {
        if !inst.enabled_mods.iter().any(|s| s == &slug) {
            inst.enabled_mods.push(slug.clone());
        }
    } else {
        inst.enabled_mods.retain(|s| s != &slug);
    }
    toggle_content_file(&instance_id, &slug, enabled)?;
    save_config(&cfg)?;
    build_snapshot(&cfg)
}

#[tauri::command]
async fn remove_instance_content(
    state: State<'_, AppState>,
    instance_id: String,
    slug: String,
) -> Result<LauncherSnapshot, String> {
    let mut cfg = state.config.lock().await;
    let inst = cfg
        .instances
        .iter_mut()
        .find(|i| i.id == instance_id)
        .ok_or_else(|| "Instance not found.".to_string())?;
    if inst.pinned && slug == "sky-client" {
        return Err("Core Sky Client cannot be removed from default profile.".to_string());
    }
    inst.enabled_mods.retain(|s| s != &slug);
    remove_content_file(&instance_id, &slug)?;
    save_config(&cfg)?;
    build_snapshot(&cfg)
}

#[tauri::command]
async fn sync_instance_content(
    state: State<'_, AppState>,
    instance_id: String,
) -> Result<LauncherSnapshot, String> {
    let (inst, auto_update) = {
        let cfg = state.config.lock().await;
        let inst = cfg
            .instances
            .iter()
            .find(|i| i.id == instance_id)
            .cloned()
            .ok_or_else(|| "Instance not found.".to_string())?;
        (inst, cfg.settings.auto_update_sky_client)
    };
    sync_instance_mods(
        &state.http,
        &inst.id,
        &inst.mc_version,
        &inst.enabled_mods,
        inst.pinned || inst.include_sky_client,
        auto_update,
    )
    .await?;
    let cfg = state.config.lock().await;
    build_snapshot(&cfg)
}

#[tauri::command]
async fn search_modrinth_content(
    state: State<'_, AppState>,
    query: String,
    project_type: String,
    mc_version: String,
    offset: Option<u32>,
    filter_version: Option<bool>,
) -> Result<ModrinthSearchPage, String> {
    search_modrinth(
        &state.http,
        &query,
        &project_type,
        &mc_version,
        offset.unwrap_or(0),
        filter_version.unwrap_or(true),
    )
    .await
}

#[tauri::command]
async fn install_modrinth_content(
    state: State<'_, AppState>,
    instance_id: String,
    slug: String,
    title: String,
    summary: String,
    project_type: String,
    icon_url: Option<String>,
) -> Result<LauncherSnapshot, String> {
    let mc_version = {
        let cfg = state.config.lock().await;
        cfg.instances
            .iter()
            .find(|i| i.id == instance_id)
            .map(|i| i.mc_version.clone())
            .ok_or_else(|| "Instance not found.".to_string())?
    };

    install_custom_content(
        &state.http,
        &instance_id,
        &mc_version,
        &slug,
        &title,
        &summary,
        &project_type,
        icon_url,
    )
    .await?;

    let mut cfg = state.config.lock().await;
    if let Some(inst) = cfg.instances.iter_mut().find(|i| i.id == instance_id) {
        if !inst.enabled_mods.iter().any(|s| s == &slug) {
            inst.enabled_mods.push(slug);
            save_config(&cfg)?;
        }
    }
    build_snapshot(&cfg)
}

#[tauri::command]
async fn open_instance_folder(
    state: State<'_, AppState>,
    instance_id: Option<String>,
) -> Result<(), String> {
    let target_id = {
        let cfg = state.config.lock().await;
        instance_id.unwrap_or_else(|| cfg.active_instance_id.clone())
    };
    let dir = instance_dir(&target_id)?;

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(&dir)
            .spawn()
            .map_err(|e| format!("Failed opening Explorer: {e}"))?;
    }
    #[cfg(target_os = "linux")]
    {
        let mut cmd = std::process::Command::new("xdg-open");
        cmd.arg(&dir)
            .env_remove("LD_LIBRARY_PATH")
            .env_remove("LD_PRELOAD")
            .env_remove("APPDIR")
            .env_remove("GTK_PATH")
            .env_remove("GIO_MODULE_DIR")
            .env_remove("GSETTINGS_SCHEMA_DIR");
        cmd.spawn()
            .or_else(|_| {
                std::process::Command::new("gio")
                    .args(["open"])
                    .arg(&dir)
                    .env_remove("LD_LIBRARY_PATH")
                    .env_remove("LD_PRELOAD")
                    .env_remove("APPDIR")
                    .env_remove("GTK_PATH")
                    .env_remove("GIO_MODULE_DIR")
                    .env_remove("GSETTINGS_SCHEMA_DIR")
                    .spawn()
            })
            .map_err(|e| format!("Failed opening file manager: {e}"))?;
    }
    Ok(())
}

fn is_allowed_external_host(host: &str) -> bool {
    const ALLOWED_DOMAINS: &[&str] = &[
        "microsoft.com",
        "live.com",
        "microsoftonline.com",
        "xbox.com",
        "minecraft.net",
        "modrinth.com",
        "github.com",
    ];
    ALLOWED_DOMAINS
        .iter()
        .any(|d| host == *d || host.ends_with(&format!(".{d}")))
}

#[tauri::command]
async fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !trimmed.starts_with("https://")
        || trimmed
            .chars()
            .any(|c| c.is_control() || c.is_whitespace() || matches!(c, '"' | '\'' | '\\' | '<' | '>'))
    {
        return Err("Invalid external URL.".to_string());
    }

    let without_scheme = &trimmed["https://".len()..];
    let authority = without_scheme
        .split(['/', '?', '#'])
        .next()
        .unwrap_or("");
    if authority.is_empty() || authority.contains('@') {
        return Err("Invalid external URL host.".to_string());
    }
    let host = authority
        .split(':')
        .next()
        .unwrap_or("")
        .to_ascii_lowercase();

    if !is_allowed_external_host(&host) {
        return Err(format!("Blocked untrusted external host: {host}"));
    }

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", trimmed])
            .spawn()
            .or_else(|_| std::process::Command::new("explorer.exe").arg(trimmed).spawn())
            .map_err(|e| format!("Failed opening browser: {e}"))?;
    }
    #[cfg(target_os = "linux")]
    {
        let mut spawned = false;
        let mut last_err = String::new();
        const OPENERS: &[(&str, &[&str])] = &[
            ("xdg-open", &[]),
            ("gio", &["open"]),
            ("sensible-browser", &[]),
        ];
        for &(bin, prefix_args) in OPENERS {
            let mut cmd = std::process::Command::new(bin);
            cmd.args(prefix_args.iter().copied())
                .arg(trimmed)
                .env_remove("LD_LIBRARY_PATH")
                .env_remove("LD_PRELOAD")
                .env_remove("APPDIR")
                .env_remove("GTK_PATH")
                .env_remove("GIO_MODULE_DIR")
                .env_remove("GSETTINGS_SCHEMA_DIR");
            match cmd.spawn() {
                Ok(_) => {
                    spawned = true;
                    break;
                }
                Err(e) => {
                    last_err = format!("{bin}: {e}");
                }
            }
        }
        if !spawned {
            return Err(format!("Failed opening browser ({last_err})"));
        }
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed opening browser: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
async fn get_minecraft_profile_details(
    state: State<'_, AppState>,
    account_id: Option<String>,
) -> Result<MinecraftProfileDetails, String> {
    let (ms_client_id, account) = {
        let cfg = state.config.lock().await;
        let target_id = account_id
            .or_else(|| cfg.active_account_id.clone())
            .ok_or_else(|| "No active account selected.".to_string())?;
        let acc = cfg
            .accounts
            .iter()
            .find(|a| a.id == target_id)
            .cloned()
            .ok_or_else(|| "Account not found.".to_string())?;
        (cfg.settings.ms_client_id.clone(), acc)
    };
    if account.account_type != "msa" {
        return Err("Sign in with Microsoft to load official skins and capes.".to_string());
    }
    let refreshed = auth::refresh_minecraft_account(&state.http, &ms_client_id, &account).await?;
    if refreshed.access_token != account.access_token {
        let mut cfg = state.config.lock().await;
        if let Some(slot) = cfg.accounts.iter_mut().find(|a| a.id == refreshed.id) {
            *slot = refreshed.clone();
            let _ = save_config(&cfg);
        }
    }
    auth::fetch_minecraft_profile(&state.http, &refreshed.access_token).await
}

#[tauri::command]
async fn resolve_player_skin(
    state: State<'_, AppState>,
    username: String,
    uuid: Option<String>,
) -> Result<ResolvedPlayerSkin, String> {
    auth::resolve_live_player_skin(&state.http, &username, uuid.as_deref()).await
}

#[tauri::command]
async fn upload_minecraft_skin_file(
    state: State<'_, AppState>,
    account_id: Option<String>,
    variant: String,
    png_base64: String,
) -> Result<MinecraftProfileDetails, String> {
    let (ms_client_id, account) = {
        let cfg = state.config.lock().await;
        let target_id = account_id
            .or_else(|| cfg.active_account_id.clone())
            .ok_or_else(|| "No active account selected.".to_string())?;
        let acc = cfg
            .accounts
            .iter()
            .find(|a| a.id == target_id)
            .cloned()
            .ok_or_else(|| "Account not found.".to_string())?;
        (cfg.settings.ms_client_id.clone(), acc)
    };
    if account.account_type != "msa" {
        return Err("Skin uploading requires a signed-in Microsoft account.".to_string());
    }
    let png_bytes = utils::base64_decode(&png_base64)?;
    let refreshed = auth::refresh_minecraft_account(&state.http, &ms_client_id, &account).await?;
    auth::upload_minecraft_skin(&state.http, &refreshed.access_token, &variant, png_bytes).await
}

#[tauri::command]
async fn set_minecraft_cape(
    state: State<'_, AppState>,
    account_id: Option<String>,
    cape_id: Option<String>,
) -> Result<MinecraftProfileDetails, String> {
    let (ms_client_id, account) = {
        let cfg = state.config.lock().await;
        let target_id = account_id
            .or_else(|| cfg.active_account_id.clone())
            .ok_or_else(|| "No active account selected.".to_string())?;
        let acc = cfg
            .accounts
            .iter()
            .find(|a| a.id == target_id)
            .cloned()
            .ok_or_else(|| "Account not found.".to_string())?;
        (cfg.settings.ms_client_id.clone(), acc)
    };
    if account.account_type != "msa" {
        return Err("Cape switching requires a signed-in Microsoft account.".to_string());
    }
    let refreshed = auth::refresh_minecraft_account(&state.http, &ms_client_id, &account).await?;
    auth::update_minecraft_cape(&state.http, &refreshed.access_token, cape_id.as_deref()).await
}

#[tauri::command]
async fn import_profile_mrpack(
    state: State<'_, AppState>,
    name: Option<String>,
    mrpack_base64: String,
    include_sky_client: Option<bool>,
) -> Result<LauncherSnapshot, String> {
    let bytes = utils::base64_decode(&mrpack_base64)?;
    let with_sky = include_sky_client.unwrap_or(false);
    let inst = import_mrpack_profile(&state.http, name, bytes, with_sky).await?;
    let inst_id_icons = inst.id.clone();
    let _ = mods::resolve_instance_modrinth_icons(&state.http, &inst_id_icons).await;
    let mut cfg = state.config.lock().await;
    let inst_id = inst.id.clone();
    let inst_name = inst.name.clone();
    let inst_ver = inst.mc_version.clone();
    cfg.instances.push(inst);
    cfg.active_instance_id = inst_id;
    save_config(&cfg)?;
    state.discord_rpc.update_launcher_presence(
        cfg.settings.discord_rpc_enabled,
        cfg.settings.discord_app_id.clone(),
        inst_name,
        inst_ver,
    );
    build_snapshot(&cfg)
}

#[tauri::command]
async fn import_profile_prism(
    state: State<'_, AppState>,
    name: Option<String>,
    zip_base64: String,
    include_sky_client: Option<bool>,
) -> Result<LauncherSnapshot, String> {
    let bytes = utils::base64_decode(&zip_base64)?;
    let with_sky = include_sky_client.unwrap_or(false);
    let inst = tokio::task::spawn_blocking(move || import_prism_profile(name, bytes, with_sky))
        .await
        .map_err(|e| format!("Failed joining Prism import task: {e}"))??;
    let inst_id_icons = inst.id.clone();
    let _ = mods::resolve_instance_modrinth_icons(&state.http, &inst_id_icons).await;
    let mut cfg = state.config.lock().await;
    let inst_id = inst.id.clone();
    let inst_name = inst.name.clone();
    let inst_ver = inst.mc_version.clone();
    cfg.instances.push(inst);
    cfg.active_instance_id = inst_id;
    save_config(&cfg)?;
    state.discord_rpc.update_launcher_presence(
        cfg.settings.discord_rpc_enabled,
        cfg.settings.discord_app_id.clone(),
        inst_name,
        inst_ver,
    );
    build_snapshot(&cfg)
}

#[tauri::command]
async fn refresh_instance_mod_icons(
    state: State<'_, AppState>,
    instance_id: String,
) -> Result<LauncherSnapshot, String> {
    let _ = mods::resolve_instance_modrinth_icons(&state.http, &instance_id).await;
    let cfg = state.config.lock().await;
    build_snapshot(&cfg)
}

#[tauri::command]
async fn list_skin_presets() -> Result<Vec<config::SkinPreset>, String> {
    Ok(config::load_skin_presets())
}

#[tauri::command]
async fn save_skin_preset(
    name: String,
    variant: String,
    png_base64: String,
    cape_id: Option<String>,
    cape_alias: Option<String>,
) -> Result<Vec<config::SkinPreset>, String> {
    let clean_name = name.trim();
    if clean_name.is_empty() {
        return Err("Preset name cannot be empty.".to_string());
    }
    let clean_variant = if variant.eq_ignore_ascii_case("slim") {
        "slim".to_string()
    } else {
        "classic".to_string()
    };
    let mut presets = config::load_skin_presets();
    presets.insert(
        0,
        config::SkinPreset {
            id: uuid::Uuid::new_v4().to_string(),
            name: clean_name.chars().take(40).collect(),
            variant: clean_variant,
            png_base64,
            cape_id,
            cape_alias,
            created_at: config::now_secs(),
        },
    );
    config::save_skin_presets(&presets)?;
    Ok(presets)
}

#[tauri::command]
async fn rename_skin_preset(id: String, name: String) -> Result<Vec<config::SkinPreset>, String> {
    let clean_name = name.trim();
    if clean_name.is_empty() {
        return Err("Preset name cannot be empty.".to_string());
    }
    let mut presets = config::load_skin_presets();
    if let Some(p) = presets.iter_mut().find(|p| p.id == id) {
        p.name = clean_name.chars().take(40).collect();
        config::save_skin_presets(&presets)?;
    }
    Ok(presets)
}

#[tauri::command]
async fn delete_skin_preset(id: String) -> Result<Vec<config::SkinPreset>, String> {
    let mut presets = config::load_skin_presets();
    presets.retain(|p| p.id != id);
    config::save_skin_presets(&presets)?;
    Ok(presets)
}

#[tauri::command]
async fn export_profile_mrpack(
    state: State<'_, AppState>,
    instance_id: String,
) -> Result<ExportedProfileArchive, String> {
    let inst = {
        let cfg = state.config.lock().await;
        cfg.instances
            .iter()
            .find(|i| i.id == instance_id)
            .cloned()
            .ok_or_else(|| "Instance not found.".to_string())?
    };
    export_mrpack_profile(&inst)
}

#[tauri::command]
async fn check_profile_conflicts(
    state: State<'_, AppState>,
    instance_id: String,
) -> Result<Vec<ModConflictWarning>, String> {
    let inst = {
        let cfg = state.config.lock().await;
        cfg.instances
            .iter()
            .find(|i| i.id == instance_id)
            .cloned()
            .ok_or_else(|| "Instance not found.".to_string())?
    };
    check_instance_conflicts(
        &inst.id,
        &inst.mc_version,
        &inst.enabled_mods,
        inst.pinned || inst.include_sky_client,
    )
}

#[tauri::command]
async fn get_instance_screenshots(instance_id: String) -> Result<Vec<ScreenshotItem>, String> {
    list_instance_screenshots(&instance_id)
}

#[tauri::command]
async fn remove_instance_screenshot(
    instance_id: String,
    file_name: String,
) -> Result<Vec<ScreenshotItem>, String> {
    delete_instance_screenshot(&instance_id, &file_name)?;
    list_instance_screenshots(&instance_id)
}

#[tauri::command]
async fn open_instance_screenshots_folder(instance_id: String) -> Result<(), String> {
    open_screenshots_folder(&instance_id)
}

#[tauri::command]
async fn check_launcher_update(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<LauncherUpdateStatus, String> {
    let status = updater::check_for_update(&state.http).await;
    let _ = app.emit("launcher-update-status", status.clone());
    Ok(status)
}

#[tauri::command]
async fn install_launcher_update(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<LauncherUpdateStatus, String> {
    if state
        .update_in_progress
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("An update is already downloading or installing.".to_string());
    }
    let _guard = UpdateGuard(&state.update_in_progress);
    let result = updater::download_and_install_update(&app, &state.http).await;
    if let Err(ref err) = result {
        let mut st = updater::check_for_update(&state.http).await;
        st.stage = "error".to_string();
        st.message = Some(err.clone());
        let _ = app.emit("launcher-update-status", st);
    }
    result
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CrashFixResult {
    pub message: String,
    pub snapshot: LauncherSnapshot,
}

#[tauri::command]
async fn apply_crash_fix(
    app: AppHandle,
    state: State<'_, AppState>,
    report: CrashReport,
) -> Result<CrashFixResult, String> {
    let message = crash::apply_crash_fix(&app, &state.http, &state.config, &report).await?;
    let cfg = state.config.lock().await;
    let snapshot = build_snapshot(&cfg)?;
    Ok(CrashFixResult { message, snapshot })
}

#[tauri::command]
async fn launch_game(
    app: AppHandle,
    state: State<'_, AppState>,
    instance_id: Option<String>,
) -> Result<(), String> {
    let (settings, instance, active_account) = {
        let cfg = state.config.lock().await;
        let acc_id = cfg
            .active_account_id
            .as_ref()
            .ok_or_else(|| "Select or sign into an account before launching.".to_string())?;
        let acc = cfg
            .accounts
            .iter()
            .find(|a| &a.id == acc_id)
            .cloned()
            .ok_or_else(|| "Active account not found.".to_string())?;
        let target_inst_id = instance_id.unwrap_or_else(|| cfg.active_instance_id.clone());
        let inst = cfg
            .instances
            .iter()
            .find(|i| i.id == target_inst_id)
            .cloned()
            .ok_or_else(|| "Selected instance profile not found.".to_string())?;
        (cfg.settings.clone(), inst, acc)
    };

    let _ = app.emit(
        "launch-progress",
        LaunchProgress {
            stage: "auth".to_string(),
            message: "Verifying Microsoft session...".to_string(),
            current: 0,
            total: 1,
            percent: 4,
        },
    );

    let refreshed_account =
        auth::refresh_minecraft_account(&state.http, &settings.ms_client_id, &active_account).await?;

    if refreshed_account.access_token != active_account.access_token {
        let mut cfg = state.config.lock().await;
        if let Some(slot) = cfg.accounts.iter_mut().find(|a| a.id == refreshed_account.id) {
            *slot = refreshed_account.clone();
            let _ = save_config(&cfg);
        }
    }

    let prepared = prepare_fabric_launch(
        &app,
        &state.http,
        &instance.mc_version,
        &settings.java_path,
    )
    .await?;

    let _ = app.emit(
        "launch-progress",
        LaunchProgress {
            stage: "mods".to_string(),
            message: format!("Syncing {} content from Modrinth...", instance.name),
            current: 0,
            total: 1,
            percent: 92,
        },
    );

    sync_instance_mods(
        &state.http,
        &instance.id,
        &instance.mc_version,
        &instance.enabled_mods,
        instance.pinned || instance.include_sky_client,
        settings.auto_update_sky_client,
    )
    .await?;

    let _ = app.emit(
        "launch-progress",
        LaunchProgress {
            stage: "starting".to_string(),
            message: format!("Starting {}...", instance.name),
            current: 1,
            total: 1,
            percent: 100,
        },
    );

    launcher::spawn_minecraft(
        app,
        prepared,
        settings,
        instance,
        refreshed_account,
        state.discord_rpc.clone(),
        Arc::clone(&state.running_pids),
    )
    .await
}

#[tauri::command]
async fn stop_game(state: State<'_, AppState>, instance_id: String) -> Result<(), String> {
    let pid = {
        let pids = state
            .running_pids
            .lock()
            .map_err(|_| "Failed to access running game state.".to_string())?;
        pids.get(&instance_id).copied()
    };

    let Some(pid) = pid else {
        return Ok(());
    };

    tokio::task::spawn_blocking(move || launcher::kill_game_process(pid))
        .await
        .map_err(|e| format!("Failed stopping game task: {e}"))??;

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let http = Client::builder()
        .user_agent("SkyLauncher/1.0 (https://modrinth.com/mod/sky-client)")
        .pool_max_idle_per_host(2)
        .pool_idle_timeout(Duration::from_secs(15))
        .build()
        .expect("Failed building HTTP client");

    let initial_config = load_config();
    let initial_inst = initial_config
        .instances
        .iter()
        .find(|i| i.id == initial_config.active_instance_id)
        .or_else(|| initial_config.instances.first())
        .cloned()
        .unwrap_or_else(InstanceProfile::default_sky_client);

    let discord_rpc = DiscordRpcManager::new(
        initial_config.settings.discord_rpc_enabled,
        initial_config.settings.discord_app_id.clone(),
        &initial_inst.name,
        &initial_inst.mc_version,
    );
    let rpc_loop = discord_rpc.clone();
    let rpc_icon = discord_rpc.clone();
    let rpc_app_id = initial_config.settings.discord_app_id.clone();
    let http_icon = http.clone();
    let http_update = http.clone();

    tauri::Builder::default()
        .manage(AppState {
            http,
            config: Mutex::new(initial_config),
            discord_rpc,
            running_pids: Arc::new(StdMutex::new(HashMap::new())),
            update_in_progress: AtomicBool::new(false),
        })
        .setup(move |app| {
            tauri::async_runtime::spawn(async move {
                let app_id = if rpc_app_id.trim().is_empty() {
                    config::DEFAULT_DISCORD_APP_ID.to_string()
                } else {
                    rpc_app_id.trim().to_string()
                };

                if let Ok(resp) = http_icon
                    .get(format!(
                        "https://discord.com/api/v10/oauth2/applications/{app_id}/assets"
                    ))
                    .send()
                    .await
                {
                    if let Ok(assets) = resp.json::<Vec<serde_json::Value>>().await {
                        let preferred = assets
                            .iter()
                            .filter_map(|a| a.get("name").and_then(|v| v.as_str()))
                            .find(|name| {
                                let lower = name.to_ascii_lowercase();
                                lower.contains("sky")
                                    || lower.contains("icon")
                                    || lower.contains("logo")
                            })
                            .or_else(|| {
                                assets
                                    .first()
                                    .and_then(|a| a.get("name").and_then(|v| v.as_str()))
                            });
                        if let Some(asset_key) = preferred {
                            rpc_icon.set_icon_url(asset_key.to_string());
                            return;
                        }
                    }
                }

                if let Ok(resp) = http_icon
                    .get(format!(
                        "https://discord.com/api/v10/applications/{app_id}/rpc"
                    ))
                    .send()
                    .await
                {
                    if let Ok(val) = resp.json::<serde_json::Value>().await {
                        if let Some(hash) = val
                            .get("icon")
                            .and_then(|v| v.as_str())
                            .map(str::trim)
                            .filter(|s| !s.is_empty())
                        {
                            rpc_icon.set_icon_url(format!(
                                "https://cdn.discordapp.com/app-icons/{app_id}/{hash}.png?size=512"
                            ));
                        }
                    }
                }
            });
            let app_for_update = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(Duration::from_secs(2)).await;
                loop {
                    let status = updater::check_for_update(&http_update).await;
                    if status.update_available {
                        let _ = app_for_update.emit("launcher-update-status", status.clone());
                        let state = app_for_update.state::<AppState>();
                        let auto_update_enabled = {
                            let cfg = state.config.lock().await;
                            cfg.settings.auto_update_launcher
                        };
                        if auto_update_enabled
                            && updater::current_build_number() > 0
                            && state
                                .update_in_progress
                                .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
                                .is_ok()
                        {
                            let _guard = UpdateGuard(&state.update_in_progress);
                            if let Err(err) =
                                updater::download_and_install_update(&app_for_update, &http_update)
                                    .await
                            {
                                let mut err_status = status.clone();
                                err_status.stage = "error".to_string();
                                err_status.message = Some(err);
                                let _ = app_for_update.emit("launcher-update-status", err_status);
                            }
                        }
                    }
                    tokio::time::sleep(Duration::from_secs(15 * 60)).await;
                }
            });
            tauri::async_runtime::spawn(async move {
                loop {
                    let mgr = rpc_loop.clone();
                    let _ = tokio::task::spawn_blocking(move || {
                        mgr.keepalive();
                    })
                    .await;
                    tokio::time::sleep(Duration::from_secs(8)).await;
                }
            });
            #[cfg(target_os = "windows")]
            {
                if let Some(window) = app.get_webview_window("main") {
                    window.on_window_event(|event| {
                        if matches!(event, tauri::WindowEvent::Focused(false)) {
                            std::thread::spawn(|| {
                                std::thread::sleep(Duration::from_millis(250));
                                trim_windows_working_set();
                            });
                        }
                    });
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_launcher_state,
            save_launcher_settings,
            create_instance,
            select_instance,
            delete_instance,
            start_microsoft_login,
            poll_microsoft_login,
            add_offline_account,
            select_account,
            remove_account,
            get_minecraft_profile_details,
            resolve_player_skin,
            upload_minecraft_skin_file,
            set_minecraft_cape,
            toggle_instance_content,
            remove_instance_content,
            sync_instance_content,
            search_modrinth_content,
            install_modrinth_content,
            import_profile_mrpack,
            import_profile_prism,
            refresh_instance_mod_icons,
            list_skin_presets,
            save_skin_preset,
            rename_skin_preset,
            delete_skin_preset,
            export_profile_mrpack,
            check_profile_conflicts,
            get_instance_screenshots,
            remove_instance_screenshot,
            open_instance_screenshots_folder,
            check_launcher_update,
            install_launcher_update,
            open_instance_folder,
            open_external_url,
            apply_crash_fix,
            launch_game,
            stop_game
        ])
        .run(tauri::generate_context!())
        .expect("error while running Sky Launcher");
}
