use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

pub const DEFAULT_MC_VERSION: &str = "1.21.11";
pub const DEFAULT_MS_CLIENT_ID: &str = "00000000402b5328";
pub const DEFAULT_INSTANCE_ID: &str = "sky-client-1.21.11";
pub const DEFAULT_DISCORD_APP_ID: &str = "1582252277366915170";
pub const DEFAULT_CLIENT_DISCORD_APP_ID: &str = "1582252277366915170";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MinecraftAccount {
    pub id: String,
    pub username: String,
    pub uuid: String,
    pub access_token: String,
    pub refresh_token: Option<String>,
    pub account_type: String, // "msa" | "offline"
    pub expires_at: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstanceProfile {
    pub id: String,
    pub name: String,
    pub mc_version: String,
    pub loader: String,
    pub icon: String,
    pub pinned: bool,
    #[serde(default)]
    pub include_sky_client: bool,
    pub enabled_mods: Vec<String>,
    pub created_at: u64,
}

impl InstanceProfile {
    pub fn default_sky_client() -> Self {
        Self {
            id: DEFAULT_INSTANCE_ID.to_string(),
            name: "Sky Client".to_string(),
            mc_version: DEFAULT_MC_VERSION.to_string(),
            loader: "fabric".to_string(),
            icon: "/icon.png".to_string(),
            pinned: true,
            include_sky_client: true,
            enabled_mods: vec![
                "sky-client".to_string(),
                "fabric-api".to_string(),
                "sodium".to_string(),
                "lithium".to_string(),
                "ferrite-core".to_string(),
                "immediatelyfast".to_string(),
            ],
            created_at: 0,
        }
    }
}

fn default_true() -> bool {
    true
}

fn default_ms_client_id() -> String {
    DEFAULT_MS_CLIENT_ID.to_string()
}

fn default_discord_app_id() -> String {
    DEFAULT_DISCORD_APP_ID.to_string()
}

fn default_client_discord_app_id() -> String {
    String::new()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherSettings {
    pub ram_mb: u32,
    pub java_path: String,
    pub width: u32,
    pub height: u32,
    pub jvm_args: String,
    pub close_on_launch: bool,
    #[serde(default = "default_ms_client_id", skip_serializing)]
    pub ms_client_id: String,
    pub auto_update_sky_client: bool,
    #[serde(default = "default_true")]
    pub auto_update_launcher: bool,
    #[serde(default = "default_true")]
    pub auto_fix_crashes: bool,
    #[serde(default = "default_true")]
    pub discord_rpc_enabled: bool,
    #[serde(default = "default_discord_app_id", skip_serializing)]
    pub discord_app_id: String,
    #[serde(default = "default_client_discord_app_id")]
    pub client_discord_app_id: String,
}

impl Default for LauncherSettings {
    fn default() -> Self {
        Self {
            ram_mb: 4096,
            java_path: String::new(),
            width: 1280,
            height: 720,
            jvm_args: "-XX:+UseG1GC -XX:+UnlockExperimentalVMOptions -XX:G1NewSizePercent=20 -XX:G1ReservePercent=20 -XX:MaxGCPauseMillis=50 -XX:G1HeapRegionSize=16M".to_string(),
            close_on_launch: false,
            ms_client_id: DEFAULT_MS_CLIENT_ID.to_string(),
            auto_update_sky_client: true,
            auto_update_launcher: true,
            auto_fix_crashes: true,
            discord_rpc_enabled: true,
            discord_app_id: DEFAULT_DISCORD_APP_ID.to_string(),
            client_discord_app_id: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherConfig {
    pub settings: LauncherSettings,
    pub accounts: Vec<MinecraftAccount>,
    pub active_account_id: Option<String>,
    pub instances: Vec<InstanceProfile>,
    pub active_instance_id: String,
}

impl Default for LauncherConfig {
    fn default() -> Self {
        Self {
            settings: LauncherSettings::default(),
            accounts: Vec::new(),
            active_account_id: None,
            instances: vec![InstanceProfile::default_sky_client()],
            active_instance_id: DEFAULT_INSTANCE_ID.to_string(),
        }
    }
}

pub fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

pub fn launcher_root_dir() -> Result<PathBuf, String> {
    let base = dirs::data_dir().ok_or_else(|| "Unable to resolve OS data directory".to_string())?;
    let dir = base.join("SkyLauncher");
    fs::create_dir_all(&dir).map_err(|e| format!("Failed creating data dir: {e}"))?;
    Ok(dir)
}

pub fn instance_dir(instance_id: &str) -> Result<PathBuf, String> {
    let safe_id: String = instance_id
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' { c } else { '-' })
        .collect();
    let dir = launcher_root_dir()?.join("instances").join(safe_id);
    fs::create_dir_all(dir.join("mods"))
        .map_err(|e| format!("Failed creating instance mods dir: {e}"))?;
    fs::create_dir_all(dir.join("resourcepacks"))
        .map_err(|e| format!("Failed creating instance resourcepacks dir: {e}"))?;
    fs::create_dir_all(dir.join("shaderpacks"))
        .map_err(|e| format!("Failed creating instance shaderpacks dir: {e}"))?;
    Ok(dir)
}

pub fn assets_dir() -> Result<PathBuf, String> {
    let dir = launcher_root_dir()?.join("assets");
    fs::create_dir_all(dir.join("indexes"))
        .map_err(|e| format!("Failed creating assets indexes dir: {e}"))?;
    fs::create_dir_all(dir.join("objects"))
        .map_err(|e| format!("Failed creating assets objects dir: {e}"))?;
    Ok(dir)
}

pub fn libraries_dir() -> Result<PathBuf, String> {
    let dir = launcher_root_dir()?.join("libraries");
    fs::create_dir_all(&dir).map_err(|e| format!("Failed creating libraries dir: {e}"))?;
    Ok(dir)
}

pub fn versions_dir() -> Result<PathBuf, String> {
    let dir = launcher_root_dir()?.join("versions");
    fs::create_dir_all(&dir).map_err(|e| format!("Failed creating versions dir: {e}"))?;
    Ok(dir)
}

pub fn runtimes_dir() -> Result<PathBuf, String> {
    let dir = launcher_root_dir()?.join("runtime");
    fs::create_dir_all(&dir).map_err(|e| format!("Failed creating runtime dir: {e}"))?;
    Ok(dir)
}

pub fn config_file_path() -> Result<PathBuf, String> {
    Ok(launcher_root_dir()?.join("launcher_config.json"))
}

pub fn client_rpc_override_file() -> Result<PathBuf, String> {
    Ok(launcher_root_dir()?.join("client_rpc_active.json"))
}

pub fn load_config() -> LauncherConfig {
    let Ok(path) = config_file_path() else {
        return LauncherConfig::default();
    };
    let Ok(raw) = fs::read_to_string(path) else {
        return LauncherConfig::default();
    };
    let mut cfg: LauncherConfig = serde_json::from_str(&raw).unwrap_or_default();
    if cfg.instances.is_empty() {
        cfg.instances.push(InstanceProfile::default_sky_client());
    }
    if !cfg.instances.iter().any(|i| i.id == cfg.active_instance_id) {
        cfg.active_instance_id = cfg.instances[0].id.clone();
    }
    if cfg.settings.discord_app_id.trim().is_empty() {
        cfg.settings.discord_app_id = DEFAULT_DISCORD_APP_ID.to_string();
    }
    cfg
}

pub fn save_config(cfg: &LauncherConfig) -> Result<(), String> {
    let path = config_file_path()?;
    let json = serde_json::to_string_pretty(cfg)
        .map_err(|e| format!("Failed serializing config: {e}"))?;
    fs::write(&path, json).map_err(|e| format!("Failed writing config: {e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&path, fs::Permissions::from_mode(0o600));
    }
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkinPreset {
    pub id: String,
    pub name: String,
    pub variant: String, // "classic" | "slim"
    pub png_base64: String,
    pub cape_id: Option<String>,
    pub cape_alias: Option<String>,
    pub created_at: u64,
}

pub fn skin_presets_file_path() -> Result<PathBuf, String> {
    Ok(launcher_root_dir()?.join("skin_presets.json"))
}

pub fn load_skin_presets() -> Vec<SkinPreset> {
    let Ok(path) = skin_presets_file_path() else {
        return Vec::new();
    };
    let Ok(raw) = fs::read_to_string(path) else {
        return Vec::new();
    };
    serde_json::from_str(&raw).unwrap_or_default()
}

pub fn save_skin_presets(presets: &[SkinPreset]) -> Result<(), String> {
    let path = skin_presets_file_path()?;
    let json = serde_json::to_string_pretty(presets)
        .map_err(|e| format!("Failed serializing skin presets: {e}"))?;
    fs::write(path, json).map_err(|e| format!("Failed writing skin presets: {e}"))
}

pub fn current_os_name() -> &'static str {
    if cfg!(target_os = "windows") {
        "windows"
    } else if cfg!(target_os = "linux") {
        "linux"
    } else {
        "osx"
    }
}

pub fn current_arch_name() -> &'static str {
    if cfg!(target_arch = "aarch64") {
        "arm64"
    } else {
        "x64"
    }
}

pub fn classpath_separator() -> &'static str {
    if cfg!(target_os = "windows") {
        ";"
    } else {
        ":"
    }
}
