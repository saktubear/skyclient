mod auth;
mod config;
mod launcher;
mod minecraft;
mod mods;

use crate::auth::{AuthPollResult, DeviceCodeResponse};
use crate::config::{
    instance_dir, load_config, now_secs, save_config, InstanceProfile, LauncherConfig,
    LauncherSettings, MinecraftAccount,
};
use crate::minecraft::{detect_best_java, prepare_fabric_launch, LaunchProgress};
use crate::mods::{
    install_custom_content, list_instance_content, remove_content_file, search_modrinth,
    sync_instance_mods, toggle_content_file, LauncherContentItem, ModrinthSearchPage,
};
use reqwest::Client;
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::Mutex;

pub struct AppState {
    pub http: Client,
    pub config: Mutex<LauncherConfig>,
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
    Ok(LauncherSnapshot {
        settings: cfg.settings.clone(),
        accounts: cfg.accounts.clone(),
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
    cfg.settings = settings;
    save_config(&cfg)?;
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
    build_snapshot(&cfg)
}

#[tauri::command]
async fn select_instance(
    state: State<'_, AppState>,
    instance_id: String,
) -> Result<LauncherSnapshot, String> {
    let mut cfg = state.config.lock().await;
    if cfg.instances.iter().any(|i| i.id == instance_id) {
        cfg.active_instance_id = instance_id;
        save_config(&cfg)?;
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
    let res = auth::poll_device_code(&state.http, &client_id, &device_code).await?;
    if res.status == "authorized" {
        if let Some(ref account) = res.account {
            let mut cfg = state.config.lock().await;
            cfg.accounts.retain(|a| a.id != account.id);
            cfg.accounts.push(account.clone());
            cfg.active_account_id = Some(account.id.clone());
            save_config(&cfg)?;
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
        std::process::Command::new("xdg-open")
            .arg(&dir)
            .spawn()
            .map_err(|e| format!("Failed opening file manager: {e}"))?;
    }
    Ok(())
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

    launcher::spawn_minecraft(app, prepared, settings, instance, refreshed_account).await
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let http = Client::builder()
        .user_agent("SkyLauncher/1.0 (https://modrinth.com/mod/sky-client)")
        .build()
        .expect("Failed building HTTP client");

    let initial_config = load_config();

    tauri::Builder::default()
        .manage(AppState {
            http,
            config: Mutex::new(initial_config),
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
            toggle_instance_content,
            remove_instance_content,
            sync_instance_content,
            search_modrinth_content,
            install_modrinth_content,
            open_instance_folder,
            launch_game
        ])
        .run(tauri::generate_context!())
        .expect("error while running Sky Launcher");
}
