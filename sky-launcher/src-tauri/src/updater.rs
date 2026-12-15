use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::fs;
use tauri::{AppHandle, Emitter};

pub fn current_build_number() -> u64 {
    option_env!("SKY_BUILD_NUMBER")
        .and_then(|s| s.trim().parse::<u64>().ok())
        .unwrap_or(0)
}

pub fn current_commit_sha() -> &'static str {
    option_env!("SKY_COMMIT_SHA").unwrap_or("")
}

pub fn update_repo() -> Option<&'static str> {
    option_env!("SKY_UPDATE_REPO")
        .map(str::trim)
        .filter(|v| !v.is_empty())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoteUpdateManifest {
    pub version: String,
    pub build_number: u64,
    #[serde(default)]
    pub commit_sha: String,
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub windows_exe_url: Option<String>,
    #[serde(default)]
    pub linux_app_image_url: Option<String>,
    #[serde(default)]
    pub linux_deb_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherUpdateStatus {
    pub current_version: String,
    pub current_build: u64,
    pub latest_version: Option<String>,
    pub latest_build: Option<u64>,
    pub update_available: bool,
    pub notes: Option<String>,
    pub can_auto_install: bool,
    pub stage: String, // "idle" | "available" | "downloading" | "installing" | "up-to-date" | "error"
    pub message: Option<String>,
}

#[derive(Deserialize)]
struct GhRelease {
    tag_name: String,
    body: Option<String>,
    #[serde(default)]
    assets: Vec<GhAsset>,
}

#[derive(Deserialize)]
struct GhAsset {
    name: String,
    browser_download_url: String,
}

pub fn can_self_update_current_install() -> bool {
    if update_repo().is_none() {
        return false;
    }
    #[cfg(target_os = "windows")]
    {
        true
    }
    #[cfg(target_os = "linux")]
    {
        std::env::var_os("APPIMAGE").is_some() || current_build_number() > 0
    }
    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        false
    }
}

async fn fetch_remote_manifest(client: &Client) -> Result<RemoteUpdateManifest, String> {
    let Some(repo) = update_repo() else {
        return Err("Auto-updates are active in GitHub release builds.".to_string());
    };
    for manifest_url in [
        format!("https://github.com/{repo}/releases/latest/download/latest-update.json"),
        format!("https://github.com/{repo}/releases/download/latest/latest-update.json"),
    ] {
        if let Ok(resp) = client.get(&manifest_url).send().await {
            if resp.status().is_success() {
                if let Ok(manifest) = resp.json::<RemoteUpdateManifest>().await {
                    return Ok(manifest);
                }
            }
        }
    }

    // Fallback to GitHub Releases API for tag `latest` or newest release
    let api_url = format!("https://api.github.com/repos/{repo}/releases/latest");
    let resp = client
        .get(&api_url)
        .send()
        .await
        .map_err(|e| format!("Failed checking updates: {e}"))?;

    if !resp.status().is_success() {
        return Err("No published launcher release found yet.".to_string());
    }

    let rel = resp
        .json::<GhRelease>()
        .await
        .map_err(|e| format!("Invalid release metadata: {e}"))?;

    if let Some(asset) = rel.assets.iter().find(|a| a.name == "latest-update.json") {
        if let Ok(m_resp) = client.get(&asset.browser_download_url).send().await {
            if m_resp.status().is_success() {
                if let Ok(manifest) = m_resp.json::<RemoteUpdateManifest>().await {
                    return Ok(manifest);
                }
            }
        }
    }

    let windows_exe_url = rel
        .assets
        .iter()
        .find(|a| a.name.ends_with(".exe"))
        .map(|a| a.browser_download_url.clone());
    let linux_app_image_url = rel
        .assets
        .iter()
        .find(|a| a.name.ends_with(".AppImage"))
        .map(|a| a.browser_download_url.clone());
    let linux_deb_url = rel
        .assets
        .iter()
        .find(|a| a.name.ends_with(".deb"))
        .map(|a| a.browser_download_url.clone());

    Ok(RemoteUpdateManifest {
        version: rel.tag_name.trim_start_matches('v').to_string(),
        build_number: 1,
        commit_sha: String::new(),
        notes: rel.body.unwrap_or_default(),
        windows_exe_url,
        linux_app_image_url,
        linux_deb_url,
    })
}

fn is_manifest_newer(remote: &RemoteUpdateManifest) -> bool {
    let local_build = current_build_number();
    let local_sha = current_commit_sha();

    if local_build > 0 {
        if remote.build_number > local_build {
            return true;
        }
        if remote.build_number == local_build
            && !local_sha.is_empty()
            && !remote.commit_sha.is_empty()
            && remote.commit_sha != local_sha
        {
            return true;
        }
        return false;
    }

    // Running unversioned local binary (build_number == 0): report newer if a CI build exists
    remote.build_number > 0 && remote.version != env!("CARGO_PKG_VERSION")
}

pub async fn check_for_update(client: &Client) -> LauncherUpdateStatus {
    let current_version = env!("CARGO_PKG_VERSION").to_string();
    let current_build = current_build_number();

    match fetch_remote_manifest(client).await {
        Ok(manifest) => {
            let update_available = is_manifest_newer(&manifest);
            LauncherUpdateStatus {
                current_version,
                current_build,
                latest_version: Some(manifest.version.clone()),
                latest_build: Some(manifest.build_number),
                update_available,
                notes: if manifest.notes.trim().is_empty() {
                    None
                } else {
                    Some(manifest.notes)
                },
                can_auto_install: can_self_update_current_install(),
                stage: if update_available {
                    "available".to_string()
                } else {
                    "up-to-date".to_string()
                },
                message: if update_available {
                    Some(format!("Update {} ready", manifest.version))
                } else {
                    Some("You are running the latest build.".to_string())
                },
            }
        }
        Err(err) => LauncherUpdateStatus {
            current_version,
            current_build,
            latest_version: None,
            latest_build: None,
            update_available: false,
            notes: None,
            can_auto_install: can_self_update_current_install(),
            stage: "error".to_string(),
            message: Some(err),
        },
    }
}

pub async fn download_and_install_update(
    app: &AppHandle,
    client: &Client,
) -> Result<LauncherUpdateStatus, String> {
    let manifest = fetch_remote_manifest(client).await?;
    let current_version = env!("CARGO_PKG_VERSION").to_string();
    let current_build = current_build_number();

    if !is_manifest_newer(&manifest) {
        return Ok(LauncherUpdateStatus {
            current_version,
            current_build,
            latest_version: Some(manifest.version),
            latest_build: Some(manifest.build_number),
            update_available: false,
            notes: None,
            can_auto_install: can_self_update_current_install(),
            stage: "up-to-date".to_string(),
            message: Some("Already on the latest build.".to_string()),
        });
    }

    let downloading_status = LauncherUpdateStatus {
        current_version: current_version.clone(),
        current_build,
        latest_version: Some(manifest.version.clone()),
        latest_build: Some(manifest.build_number),
        update_available: true,
        notes: Some(manifest.notes.clone()),
        can_auto_install: can_self_update_current_install(),
        stage: "downloading".to_string(),
        message: Some(format!("Downloading Sky Launcher {}...", manifest.version)),
    };
    let _ = app.emit("launcher-update-status", downloading_status);

    #[cfg(target_os = "windows")]
    {
        let exe_url = manifest
            .windows_exe_url
            .clone()
            .ok_or_else(|| "Windows installer URL missing in update manifest.".to_string())?;
        let bytes = client
            .get(&exe_url)
            .send()
            .await
            .map_err(|e| format!("Failed downloading Windows update: {e}"))?
            .bytes()
            .await
            .map_err(|e| format!("Failed reading Windows update: {e}"))?;

        if bytes.len() < 1024 * 1024 || &bytes[..2] != b"MZ" {
            return Err("Downloaded Windows update file failed verification.".to_string());
        }

        let installer_path = std::env::temp_dir().join("SkyLauncherUpdateSetup.exe");
        fs::write(&installer_path, &bytes)
            .map_err(|e| format!("Failed saving Windows installer: {e}"))?;

        let current_exe = std::env::current_exe()
            .map_err(|e| format!("Failed locating current executable: {e}"))?;
        let script_path = std::env::temp_dir().join("sky_launcher_apply_update.ps1");
        let ps_script = format!(
            "Start-Sleep -Seconds 2\nStart-Process -FilePath '{}' -ArgumentList '/S' -Wait\nStart-Process -FilePath '{}'\n",
            installer_path.to_string_lossy().replace('\'', "''"),
            current_exe.to_string_lossy().replace('\'', "''"),
        );
        fs::write(&script_path, ps_script)
            .map_err(|e| format!("Failed preparing update script: {e}"))?;

        let _ = app.emit(
            "launcher-update-status",
            LauncherUpdateStatus {
                current_version: current_version.clone(),
                current_build,
                latest_version: Some(manifest.version.clone()),
                latest_build: Some(manifest.build_number),
                update_available: true,
                notes: None,
                can_auto_install: true,
                stage: "installing".to_string(),
                message: Some("Installing update and restarting Sky Launcher...".to_string()),
            },
        );

        std::process::Command::new("powershell")
            .args([
                "-NoProfile",
                "-WindowStyle",
                "Hidden",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
            ])
            .arg(&script_path)
            .spawn()
            .map_err(|e| format!("Failed starting Windows updater: {e}"))?;

        app.exit(0);
    }

    #[cfg(target_os = "linux")]
    {
        if let Some(appimage_os) = std::env::var_os("APPIMAGE") {
            use std::os::unix::fs::PermissionsExt;
            use std::path::PathBuf;

            let appimage_path = PathBuf::from(appimage_os);
            let url = manifest
                .linux_app_image_url
                .clone()
                .ok_or_else(|| "Linux AppImage URL missing in update manifest.".to_string())?;
            let bytes = client
                .get(&url)
                .send()
                .await
                .map_err(|e| format!("Failed downloading Linux AppImage: {e}"))?
                .bytes()
                .await
                .map_err(|e| format!("Failed reading Linux AppImage: {e}"))?;

            if bytes.len() < 1024 * 1024 || &bytes[..4] != b"\x7fELF" {
                return Err("Downloaded AppImage failed verification.".to_string());
            }

            let tmp_path = appimage_path.with_extension("AppImage.new");
            fs::write(&tmp_path, &bytes)
                .map_err(|e| format!("Failed writing updated AppImage: {e}"))?;
            fs::set_permissions(&tmp_path, fs::Permissions::from_mode(0o755))
                .map_err(|e| format!("Failed setting executable bit on AppImage: {e}"))?;
            fs::rename(&tmp_path, &appimage_path)
                .map_err(|e| format!("Failed replacing AppImage: {e}"))?;

            let _ = app.emit(
                "launcher-update-status",
                LauncherUpdateStatus {
                    current_version: current_version.clone(),
                    current_build,
                    latest_version: Some(manifest.version.clone()),
                    latest_build: Some(manifest.build_number),
                    update_available: true,
                    notes: None,
                    can_auto_install: true,
                    stage: "installing".to_string(),
                    message: Some("Restarting updated Sky Launcher...".to_string()),
                },
            );

            std::process::Command::new(&appimage_path)
                .spawn()
                .map_err(|e| format!("Failed relaunching AppImage: {e}"))?;
            app.exit(0);
        } else if let Some(deb_url) = manifest.linux_deb_url.clone() {
            let bytes = client
                .get(&deb_url)
                .send()
                .await
                .map_err(|e| format!("Failed downloading .deb update: {e}"))?
                .bytes()
                .await
                .map_err(|e| format!("Failed reading .deb update: {e}"))?;

            let deb_path = std::env::temp_dir().join("sky-launcher-latest.deb");
            fs::write(&deb_path, &bytes)
                .map_err(|e| format!("Failed saving .deb update: {e}"))?;

            let installed = std::process::Command::new("pkexec")
                .args(["dpkg", "-i"])
                .arg(&deb_path)
                .status()
                .map(|s| s.success())
                .unwrap_or(false);

            if installed {
                if let Ok(exe) = std::env::current_exe() {
                    let _ = std::process::Command::new(exe).spawn();
                }
                app.exit(0);
            } else {
                let _ = std::process::Command::new("xdg-open").arg(&deb_path).spawn();
            }
        }
    }

    Ok(LauncherUpdateStatus {
        current_version,
        current_build,
        latest_version: Some(manifest.version),
        latest_build: Some(manifest.build_number),
        update_available: false,
        notes: None,
        can_auto_install: can_self_update_current_install(),
        stage: "installing".to_string(),
        message: Some("Update installer launched.".to_string()),
    })
}
