use crate::config::instance_dir;
use crate::utils::base64_encode;
use serde::Serialize;
use std::fs;
use std::path::Path;
use std::time::UNIX_EPOCH;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenshotItem {
    pub file_name: String,
    pub size_bytes: u64,
    pub modified_secs: u64,
    pub data_url: String,
}

fn is_safe_filename(name: &str) -> bool {
    !name.is_empty()
        && !name.contains('/')
        && !name.contains('\\')
        && !name.contains("..")
        && Path::new(name).file_name().and_then(|s| s.to_str()) == Some(name)
}

pub fn list_instance_screenshots(instance_id: &str) -> Result<Vec<ScreenshotItem>, String> {
    let dir = instance_dir(instance_id)?.join("screenshots");
    if !dir.exists() {
        return Ok(Vec::new());
    }

    let mut entries: Vec<(u64, ScreenshotItem)> = Vec::new();
    let rd = fs::read_dir(&dir).map_err(|e| format!("Failed reading screenshots dir: {e}"))?;
    for entry in rd.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let Some(ext) = path.extension().and_then(|s| s.to_str()) else {
            continue;
        };
        let lower_ext = ext.to_ascii_lowercase();
        let mime = match lower_ext.as_str() {
            "png" => "image/png",
            "jpg" | "jpeg" => "image/jpeg",
            "webp" => "image/webp",
            _ => continue,
        };
        let Some(file_name) = path.file_name().and_then(|s| s.to_str()).map(|s| s.to_string()) else {
            continue;
        };
        let Ok(meta) = entry.metadata() else {
            continue;
        };
        if meta.len() > 16 * 1024 * 1024 {
            continue;
        }
        let Ok(bytes) = fs::read(&path) else {
            continue;
        };
        let modified_secs = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let data_url = format!("data:{mime};base64,{}", base64_encode(&bytes));
        entries.push((
            modified_secs,
            ScreenshotItem {
                file_name,
                size_bytes: meta.len(),
                modified_secs,
                data_url,
            },
        ));
    }

    entries.sort_by(|a, b| b.0.cmp(&a.0));
    Ok(entries.into_iter().take(60).map(|(_, item)| item).collect())
}

pub fn delete_instance_screenshot(instance_id: &str, file_name: &str) -> Result<(), String> {
    if !is_safe_filename(file_name) {
        return Err("Invalid screenshot filename.".to_string());
    }
    let path = instance_dir(instance_id)?.join("screenshots").join(file_name);
    if path.is_file() {
        fs::remove_file(&path).map_err(|e| format!("Failed deleting screenshot: {e}"))?;
    }
    Ok(())
}

pub fn open_screenshots_folder(instance_id: &str) -> Result<(), String> {
    let dir = instance_dir(instance_id)?.join("screenshots");
    fs::create_dir_all(&dir).map_err(|e| format!("Failed creating screenshots folder: {e}"))?;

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
