use futures_util::StreamExt;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use sha1::{Digest, Sha1};
use std::fs;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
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

fn unix_secs_now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn short_sha(sha: &str) -> Option<String> {
    let trimmed = sha.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.chars().take(7).collect())
    }
}

fn format_mb(bytes: u64) -> String {
    format!("{:.1} MB", bytes as f64 / (1024.0 * 1024.0))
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
    pub windows_exe_sha1: Option<String>,
    #[serde(default)]
    pub linux_app_image_url: Option<String>,
    #[serde(default)]
    pub linux_app_image_sha1: Option<String>,
    #[serde(default)]
    pub linux_deb_url: Option<String>,
    #[serde(default)]
    pub linux_deb_sha1: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherUpdateStatus {
    pub current_version: String,
    pub current_build: u64,
    #[serde(default)]
    pub current_commit: Option<String>,
    pub latest_version: Option<String>,
    pub latest_build: Option<u64>,
    pub update_available: bool,
    pub notes: Option<String>,
    pub can_auto_install: bool,
    pub stage: String, // "idle" | "available" | "downloading" | "installing" | "up-to-date" | "error"
    pub message: Option<String>,
    #[serde(default)]
    pub downloaded_bytes: Option<u64>,
    #[serde(default)]
    pub total_bytes: Option<u64>,
    #[serde(default)]
    pub progress_percent: Option<u8>,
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

fn base_status(stage: &str, message: Option<String>) -> LauncherUpdateStatus {
    LauncherUpdateStatus {
        current_version: env!("CARGO_PKG_VERSION").to_string(),
        current_build: current_build_number(),
        current_commit: short_sha(current_commit_sha()),
        latest_version: None,
        latest_build: None,
        update_available: false,
        notes: None,
        can_auto_install: can_self_update_current_install(),
        stage: stage.to_string(),
        message,
        downloaded_bytes: None,
        total_bytes: None,
        progress_percent: None,
    }
}

async fn fetch_remote_manifest(client: &Client) -> Result<RemoteUpdateManifest, String> {
    let Some(repo) = update_repo() else {
        return Err("Auto-updates are active in GitHub release builds.".to_string());
    };
    let nonce = unix_secs_now();

    // Check rolling `latest` tag directly first (avoids GitHub latest-release redirect delay),
    // then `releases/latest/download` with cache-busting query string.
    for manifest_url in [
        format!("https://github.com/{repo}/releases/download/latest/latest-update.json?t={nonce}"),
        format!("https://github.com/{repo}/releases/latest/download/latest-update.json?t={nonce}"),
    ] {
        if let Ok(resp) = client
            .get(&manifest_url)
            .header("Cache-Control", "no-cache")
            .send()
            .await
        {
            if resp.status().is_success() {
                if let Ok(manifest) = resp.json::<RemoteUpdateManifest>().await {
                    return Ok(manifest);
                }
            }
        }
    }

    // Fallback to GitHub Releases API
    let api_url = format!("https://api.github.com/repos/{repo}/releases/tags/latest");
    let resp = match client
        .get(&api_url)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
    {
        Ok(r) if r.status().is_success() => r,
        _ => client
            .get(format!("https://api.github.com/repos/{repo}/releases/latest"))
            .header("Accept", "application/vnd.github+json")
            .send()
            .await
            .map_err(|e| format!("Failed checking updates: {e}"))?,
    };

    if !resp.status().is_success() {
        return Err("No published launcher release found yet.".to_string());
    }

    let rel = resp
        .json::<GhRelease>()
        .await
        .map_err(|e| format!("Invalid release metadata: {e}"))?;

    if let Some(asset) = rel.assets.iter().find(|a| a.name == "latest-update.json") {
        let dl_url = format!("{}?t={nonce}", asset.browser_download_url);
        if let Ok(m_resp) = client
            .get(&dl_url)
            .header("Cache-Control", "no-cache")
            .send()
            .await
        {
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
        windows_exe_sha1: None,
        linux_app_image_url,
        linux_app_image_sha1: None,
        linux_deb_url,
        linux_deb_sha1: None,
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

    // Running unversioned local binary (build_number == 0): report newer if a CI build with a different version exists
    remote.build_number > 0 && remote.version != env!("CARGO_PKG_VERSION")
}

pub async fn check_for_update(client: &Client) -> LauncherUpdateStatus {
    match fetch_remote_manifest(client).await {
        Ok(manifest) => {
            let update_available = is_manifest_newer(&manifest);
            let mut status = base_status(
                if update_available {
                    "available"
                } else {
                    "up-to-date"
                },
                if update_available {
                    Some(format!(
                        "Update v{} (build #{}) is ready",
                        manifest.version, manifest.build_number
                    ))
                } else {
                    Some(format!(
                        "Up to date (v{})",
                        env!("CARGO_PKG_VERSION")
                    ))
                },
            );
            status.latest_version = Some(manifest.version);
            status.latest_build = Some(manifest.build_number);
            status.update_available = update_available;
            status.notes = if manifest.notes.trim().is_empty() {
                None
            } else {
                Some(manifest.notes)
            };
            status
        }
        Err(err) => base_status("error", Some(err)),
    }
}

async fn download_verified_with_progress(
    app: &AppHandle,
    client: &Client,
    url: &str,
    expected_sha1: Option<&str>,
    manifest: &RemoteUpdateManifest,
    label: &str,
) -> Result<Vec<u8>, String> {
    let sep = if url.contains('?') { '&' } else { '?' };
    let busted_url = format!("{url}{sep}t={}", unix_secs_now());

    let resp = client
        .get(&busted_url)
        .header("Cache-Control", "no-cache")
        .send()
        .await
        .map_err(|e| format!("Failed downloading {label}: {e}"))?
        .error_for_status()
        .map_err(|e| format!("Update server error downloading {label}: {e}"))?;

    let total_bytes = resp.content_length();
    let mut downloaded: u64 = 0;
    let mut buf: Vec<u8> = match total_bytes {
        Some(len) if len <= 250 * 1024 * 1024 => Vec::with_capacity(len as usize),
        _ => Vec::new(),
    };
    let mut hasher = Sha1::new();
    let mut last_emit = Instant::now() - Duration::from_secs(1);
    let mut last_pct: Option<u8> = None;

    let mut stream = resp.bytes_stream();
    while let Some(chunk_res) = stream.next().await {
        let chunk = chunk_res.map_err(|e| format!("Failed reading {label} stream: {e}"))?;
        if buf.len() + chunk.len() > 250 * 1024 * 1024 {
            return Err(format!("Downloaded {label} exceeded maximum allowed size."));
        }
        hasher.update(&chunk);
        buf.extend_from_slice(&chunk);
        downloaded += chunk.len() as u64;

        let pct = total_bytes
            .filter(|&t| t > 0)
            .map(|t| ((downloaded.saturating_mul(100)) / t).min(100) as u8);

        let should_emit = last_emit.elapsed() >= Duration::from_millis(200)
            || pct != last_pct && pct.map(|p| p == 100 || p % 5 == 0).unwrap_or(false);

        if should_emit {
            last_emit = Instant::now();
            last_pct = pct;
            let msg = match (total_bytes, pct) {
                (Some(t), Some(p)) => format!(
                    "Downloading Sky Launcher v{}... {}% ({} / {})",
                    manifest.version,
                    p,
                    format_mb(downloaded),
                    format_mb(t)
                ),
                _ => format!(
                    "Downloading Sky Launcher v{}... ({})",
                    manifest.version,
                    format_mb(downloaded)
                ),
            };
            let mut st = base_status("downloading", Some(msg));
            st.latest_version = Some(manifest.version.clone());
            st.latest_build = Some(manifest.build_number);
            st.update_available = true;
            st.notes = if manifest.notes.trim().is_empty() {
                None
            } else {
                Some(manifest.notes.clone())
            };
            st.downloaded_bytes = Some(downloaded);
            st.total_bytes = total_bytes;
            st.progress_percent = pct;
            let _ = app.emit("launcher-update-status", st);
        }
    }

    if let Some(expected) = expected_sha1.map(str::trim).filter(|s| !s.is_empty()) {
        let actual = format!("{:x}", hasher.finalize());
        if !actual.eq_ignore_ascii_case(expected) {
            return Err(format!(
                "Downloaded {label} failed SHA-1 verification. Please retry."
            ));
        }
    }

    Ok(buf)
}

#[cfg(target_os = "linux")]
fn strip_appimage_env(cmd: &mut std::process::Command) {
    cmd.env_remove("LD_LIBRARY_PATH")
        .env_remove("LD_PRELOAD")
        .env_remove("APPDIR")
        .env_remove("APPIMAGE")
        .env_remove("ARGV0")
        .env_remove("OWD")
        .env_remove("GTK_PATH")
        .env_remove("GIO_MODULE_DIR")
        .env_remove("GSETTINGS_SCHEMA_DIR");
}

pub async fn download_and_install_update(
    app: &AppHandle,
    client: &Client,
) -> Result<LauncherUpdateStatus, String> {
    let manifest = fetch_remote_manifest(client).await?;

    if !is_manifest_newer(&manifest) {
        let mut st = base_status("up-to-date", Some("Already on the latest build.".to_string()));
        st.latest_version = Some(manifest.version);
        st.latest_build = Some(manifest.build_number);
        st.update_available = false;
        return Ok(st);
    }

    let mut downloading_status = base_status(
        "downloading",
        Some(format!("Downloading Sky Launcher v{}...", manifest.version)),
    );
    downloading_status.latest_version = Some(manifest.version.clone());
    downloading_status.latest_build = Some(manifest.build_number);
    downloading_status.update_available = true;
    downloading_status.notes = if manifest.notes.trim().is_empty() {
        None
    } else {
        Some(manifest.notes.clone())
    };
    downloading_status.progress_percent = Some(0);
    let _ = app.emit("launcher-update-status", downloading_status);

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;

        let exe_url = manifest
            .windows_exe_url
            .clone()
            .ok_or_else(|| "Windows installer URL missing in update manifest.".to_string())?;
        let bytes = download_verified_with_progress(
            app,
            client,
            &exe_url,
            manifest.windows_exe_sha1.as_deref(),
            &manifest,
            "Windows installer",
        )
        .await?;

        if bytes.len() < 1024 * 1024 || &bytes[..2] != b"MZ" {
            return Err("Downloaded Windows update file failed verification.".to_string());
        }

        let installer_path = std::env::temp_dir().join("SkyLauncherUpdateSetup.exe");
        fs::write(&installer_path, &bytes)
            .map_err(|e| format!("Failed saving Windows installer: {e}"))?;

        let current_exe = std::env::current_exe()
            .map_err(|e| format!("Failed locating current executable: {e}"))?;
        let pid = std::process::id();
        let script_path = std::env::temp_dir().join("sky_launcher_apply_update.ps1");
        let escaped_installer = installer_path.to_string_lossy().replace('\'', "''");
        let escaped_exe = current_exe.to_string_lossy().replace('\'', "''");
        let escaped_script = script_path.to_string_lossy().replace('\'', "''");

        let ps_script = format!(
            "Wait-Process -Id {pid} -Timeout 20 -ErrorAction SilentlyContinue\n\
             Start-Sleep -Milliseconds 500\n\
             Start-Process -FilePath '{escaped_installer}' -ArgumentList '/S' -Wait\n\
             Start-Sleep -Milliseconds 500\n\
             if (Test-Path '{escaped_exe}') {{ Start-Process -FilePath '{escaped_exe}' }}\n\
             Remove-Item -Path '{escaped_installer}' -Force -ErrorAction SilentlyContinue\n\
             Remove-Item -Path '{escaped_script}' -Force -ErrorAction SilentlyContinue\n"
        );
        fs::write(&script_path, ps_script)
            .map_err(|e| format!("Failed preparing update script: {e}"))?;

        let mut installing = base_status(
            "installing",
            Some("Installing update and restarting Sky Launcher...".to_string()),
        );
        installing.latest_version = Some(manifest.version.clone());
        installing.latest_build = Some(manifest.build_number);
        installing.update_available = true;
        installing.progress_percent = Some(100);
        let _ = app.emit("launcher-update-status", installing);

        std::process::Command::new("powershell")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-WindowStyle",
                "Hidden",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
            ])
            .arg(&script_path)
            .creation_flags(0x0800_0000) // CREATE_NO_WINDOW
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
            let bytes = download_verified_with_progress(
                app,
                client,
                &url,
                manifest.linux_app_image_sha1.as_deref(),
                &manifest,
                "Linux AppImage",
            )
            .await?;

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

            let mut installing = base_status(
                "installing",
                Some("Restarting updated Sky Launcher...".to_string()),
            );
            installing.latest_version = Some(manifest.version.clone());
            installing.latest_build = Some(manifest.build_number);
            installing.update_available = true;
            installing.progress_percent = Some(100);
            let _ = app.emit("launcher-update-status", installing);

            let mut relaunch = std::process::Command::new("sh");
            relaunch
                .args(["-c", "sleep 1; exec \"$1\""])
                .arg("sky-launcher-updater")
                .arg(&appimage_path);
            strip_appimage_env(&mut relaunch);
            relaunch
                .spawn()
                .map_err(|e| format!("Failed relaunching AppImage: {e}"))?;
            app.exit(0);
        } else if let Some(deb_url) = manifest.linux_deb_url.clone() {
            let bytes = download_verified_with_progress(
                app,
                client,
                &deb_url,
                manifest.linux_deb_sha1.as_deref(),
                &manifest,
                ".deb package",
            )
            .await?;

            if bytes.len() < 100 * 1024 || &bytes[..8] != b"!<arch>\n" {
                return Err("Downloaded .deb package failed verification.".to_string());
            }

            let deb_path = std::env::temp_dir().join("sky-launcher-latest.deb");
            fs::write(&deb_path, &bytes)
                .map_err(|e| format!("Failed saving .deb update: {e}"))?;

            let mut installing = base_status(
                "installing",
                Some("Installing .deb update package...".to_string()),
            );
            installing.latest_version = Some(manifest.version.clone());
            installing.latest_build = Some(manifest.build_number);
            installing.update_available = true;
            installing.progress_percent = Some(100);
            let _ = app.emit("launcher-update-status", installing);

            let installed = std::process::Command::new("pkexec")
                .args(["dpkg", "-i"])
                .arg(&deb_path)
                .status()
                .map(|s| s.success())
                .unwrap_or(false);

            if installed {
                let _ = fs::remove_file(&deb_path);
                if let Ok(exe) = std::env::current_exe() {
                    let mut relaunch = std::process::Command::new("sh");
                    relaunch
                        .args(["-c", "sleep 1; exec \"$1\""])
                        .arg("sky-launcher-updater")
                        .arg(exe);
                    strip_appimage_env(&mut relaunch);
                    let _ = relaunch.spawn();
                }
                app.exit(0);
            } else {
                let mut opener = std::process::Command::new("xdg-open");
                opener.arg(&deb_path);
                strip_appimage_env(&mut opener);
                let _ = opener.spawn();
            }
        }
    }

    let mut done = base_status(
        "installing",
        Some("Update installer launched.".to_string()),
    );
    done.latest_version = Some(manifest.version);
    done.latest_build = Some(manifest.build_number);
    done.update_available = false;
    done.progress_percent = Some(100);
    Ok(done)
}
