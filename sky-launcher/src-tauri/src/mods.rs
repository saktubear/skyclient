use crate::config::{instance_dir, launcher_root_dir};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use sha1::{Digest, Sha1};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

const BUNDLED_SKY_CLIENT_JAR: &[u8] = include_bytes!("../resources/sky-client.jar");
const SKY_CLIENT_26_RELEASE_URL: &str =
    "https://github.com/saktubear/skyclient/releases/download/latest/sky-client-26.x.jar";

/// Minecraft 26.1+ (e.g. 26.3) ships unobfuscated official Mojang classes (no Intermediary `class_XXXX`).
pub fn is_unobfuscated_mc(mc_version: &str) -> bool {
    mc_version
        .trim()
        .split('.')
        .next()
        .and_then(|major| major.parse::<u32>().ok())
        .map(|major| major >= 26)
        .unwrap_or(false)
}

fn remove_sky_client_jars(mods_dir: &Path) {
    if let Ok(entries) = fs::read_dir(mods_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
            if name.starts_with("sky-client")
                && (name.ends_with(".jar") || name.ends_with(".jar.disabled"))
            {
                let _ = fs::remove_file(entry.path());
            }
        }
    }
}

fn is_compatible_26_version(version_number: &str) -> bool {
    let low = version_number.to_ascii_lowercase();
    low.contains("26.") && !low.contains("universal") && !low.contains("1.21")
}

async fn download_sky_client_26_jar(
    client: &Client,
    target_dir: &Path,
) -> Result<(String, String), String> {
    let resp = client
        .get(SKY_CLIENT_26_RELEASE_URL)
        .send()
        .await
        .map_err(|e| format!("Failed checking Sky Client 26.x release: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!(
            "Sky Client 26.x release not published yet (HTTP {})",
            resp.status()
        ));
    }
    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("Failed reading Sky Client 26.x jar: {e}"))?;
    if bytes.len() < 1024 || &bytes[..4] != b"PK\x03\x04" {
        return Err("Downloaded Sky Client 26.x asset was not a valid JAR.".to_string());
    }
    let file_name = "sky-client-26.x.jar".to_string();
    fs::create_dir_all(target_dir).map_err(|e| format!("Failed creating mods dir: {e}"))?;
    remove_sky_client_jars(target_dir);
    let target_path = target_dir.join(&file_name);
    fs::write(&target_path, &bytes)
        .map_err(|e| format!("Failed writing Sky Client 26.x jar: {e}"))?;
    let mut hasher = Sha1::new();
    hasher.update(&bytes);
    let sha1_hex = format!("{:x}", hasher.finalize());
    Ok((file_name, sha1_hex))
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherContentItem {
    pub slug: String,
    pub name: String,
    pub summary: String,
    pub category: String,
    pub content_type: String, // "mod" | "resourcepack" | "shader"
    pub icon_url: Option<String>,
    pub pinned: bool,
    pub enabled: bool,
    pub installed_version: Option<String>,
    pub file_name: Option<String>,
    pub modrinth_url: String,
    #[serde(default)]
    pub modrinth_slug: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModrinthSearchResult {
    pub slug: String,
    pub title: String,
    pub description: String,
    pub author: String,
    pub downloads: u64,
    pub icon_url: Option<String>,
    pub project_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModrinthSearchPage {
    pub hits: Vec<ModrinthSearchResult>,
    pub total_hits: u64,
    pub offset: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub(crate) struct InstalledContentManifest {
    pub(crate) items: HashMap<String, InstalledContentEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct InstalledContentEntry {
    pub(crate) slug: String,
    pub(crate) name: String,
    pub(crate) summary: String,
    pub(crate) content_type: String, // "mod" | "resourcepack" | "shader"
    pub(crate) icon_url: Option<String>,
    pub(crate) version_number: String,
    pub(crate) file_name: String,
    pub(crate) sha1: Option<String>,
    #[serde(default)]
    pub(crate) modrinth_slug: Option<String>,
}

#[derive(Deserialize)]
struct ModrinthVersion {
    version_number: String,
    files: Vec<ModrinthFile>,
}

#[derive(Deserialize)]
struct ModrinthFile {
    url: String,
    filename: String,
    primary: bool,
    hashes: HashMap<String, String>,
}

#[derive(Deserialize)]
struct ModrinthProject {
    #[serde(default)]
    id: String,
    slug: String,
    title: String,
    description: String,
    icon_url: Option<String>,
}

#[derive(Deserialize)]
struct ModrinthHashVersion {
    project_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ModrinthIconCacheEntry {
    slug: String,
    title: String,
    description: String,
    icon_url: Option<String>,
}

#[derive(Deserialize)]
struct ModrinthSearchResponse {
    hits: Vec<ModrinthHit>,
    total_hits: u64,
}

#[derive(Deserialize)]
struct ModrinthHit {
    slug: String,
    title: String,
    description: String,
    author: Option<String>,
    downloads: u64,
    icon_url: Option<String>,
    project_type: Option<String>,
}

struct CuratedModDef {
    slug: &'static str,
    name: &'static str,
    summary: &'static str,
    category: &'static str,
    pinned: bool,
    default_icon: Option<&'static str>,
}

const CURATED_MODS: &[CuratedModDef] = &[
    CuratedModDef {
        slug: "sky-client",
        name: "Sky Client",
        summary: "Core PvP HUD, Keystrokes, Freelook, Zoom, Crosshair Studio & clean performance tweaks.",
        category: "Client",
        pinned: true,
        default_icon: Some("/icon.png"),
    },
    CuratedModDef {
        slug: "fabric-api",
        name: "Fabric API",
        summary: "Lightweight hooks library required by Sky Client and Fabric mods.",
        category: "Core",
        pinned: false,
        default_icon: None,
    },
    CuratedModDef {
        slug: "sodium",
        name: "Sodium",
        summary: "Modern OpenGL rendering engine replacement for higher FPS.",
        category: "Performance",
        pinned: false,
        default_icon: None,
    },
    CuratedModDef {
        slug: "lithium",
        name: "Lithium",
        summary: "General-purpose physics, AI, and chunk ticking optimizer.",
        category: "Performance",
        pinned: false,
        default_icon: None,
    },
    CuratedModDef {
        slug: "ferrite-core",
        name: "FerriteCore",
        summary: "Reduces Minecraft JVM memory usage across client and world state.",
        category: "Memory",
        pinned: false,
        default_icon: None,
    },
    CuratedModDef {
        slug: "immediatelyfast",
        name: "ImmediatelyFast",
        summary: "Speeds up HUD, font, container, and immediate-mode rendering.",
        category: "Performance",
        pinned: false,
        default_icon: None,
    },
    CuratedModDef {
        slug: "iris",
        name: "Iris Shaders",
        summary: "Optional modern shaderpack loader built for Sodium.",
        category: "Visuals",
        pinned: false,
        default_icon: None,
    },
];

pub(crate) fn subfolder_for_type(inst_dir: &Path, content_type: &str) -> PathBuf {
    match content_type {
        "resourcepack" => inst_dir.join("resourcepacks"),
        "shader" => inst_dir.join("shaderpacks"),
        _ => inst_dir.join("mods"),
    }
}

pub(crate) fn load_manifest(inst_dir: &Path) -> InstalledContentManifest {
    let path = inst_dir.join("sky_content.json");
    let Ok(raw) = fs::read_to_string(path) else {
        return InstalledContentManifest::default();
    };
    serde_json::from_str(&raw).unwrap_or_default()
}

pub(crate) fn save_manifest(inst_dir: &Path, manifest: &InstalledContentManifest) -> Result<(), String> {
    let path = inst_dir.join("sky_content.json");
    let raw = serde_json::to_string_pretty(manifest)
        .map_err(|e| format!("Failed serializing instance content manifest: {e}"))?;
    fs::write(path, raw).map_err(|e| format!("Failed saving instance content manifest: {e}"))
}

pub fn list_instance_content(
    instance_id: &str,
    enabled_mods: &[String],
    include_sky_client: bool,
) -> Result<Vec<LauncherContentItem>, String> {
    let inst_dir = instance_dir(instance_id)?;
    let manifest = load_manifest(&inst_dir);
    let mut items: Vec<LauncherContentItem> = Vec::new();

    for def in CURATED_MODS {
        if include_sky_client {
            if def.slug == "iris"
                && !enabled_mods.iter().any(|s| s == "iris")
                && !manifest.items.contains_key("iris")
            {
                continue;
            }
        } else if def.slug != "fabric-api" && def.slug != "sodium" {
            continue;
        }
        let entry = manifest.items.get(def.slug);
        let target_dir = subfolder_for_type(&inst_dir, "mod");
        let is_pinned = include_sky_client && def.pinned;
        let enabled = is_pinned || enabled_mods.iter().any(|s| s == def.slug);
        let file_name = entry.map(|e| e.file_name.clone()).filter(|fname| {
            target_dir.join(fname).exists()
                || target_dir.join(format!("{fname}.disabled")).exists()
        });
        let icon_url = entry
            .and_then(|e| e.icon_url.clone())
            .or_else(|| def.default_icon.map(|s| s.to_string()));
        items.push(LauncherContentItem {
            slug: def.slug.to_string(),
            name: def.name.to_string(),
            summary: def.summary.to_string(),
            category: def.category.to_string(),
            content_type: "mod".to_string(),
            icon_url,
            pinned: is_pinned,
            enabled,
            installed_version: entry.map(|e| e.version_number.clone()),
            file_name,
            modrinth_url: format!("https://modrinth.com/mod/{}", def.slug),
            modrinth_slug: entry
                .and_then(|e| e.modrinth_slug.clone())
                .or_else(|| Some(def.slug.to_string())),
        });
    }

    for (slug, entry) in &manifest.items {
        let already_listed = if include_sky_client {
            CURATED_MODS.iter().any(|c| c.slug == slug)
        } else {
            slug == "fabric-api" || slug == "sodium"
        };
        if already_listed {
            continue;
        }
        let target_dir = subfolder_for_type(&inst_dir, &entry.content_type);
        let enabled = enabled_mods.iter().any(|s| s == slug)
            || target_dir.join(&entry.file_name).exists();
        let url_segment = match entry.content_type.as_str() {
            "resourcepack" => "resourcepack",
            "shader" => "shader",
            _ => "mod",
        };
        let category = match entry.content_type.as_str() {
            "resourcepack" => "Resource Pack",
            "shader" => "Shader Pack",
            _ => "Mod",
        };
        let canonical_slug = entry.modrinth_slug.as_deref().unwrap_or(slug);
        items.push(LauncherContentItem {
            slug: slug.clone(),
            name: entry.name.clone(),
            summary: entry.summary.clone(),
            category: category.to_string(),
            content_type: entry.content_type.clone(),
            icon_url: entry.icon_url.clone(),
            pinned: false,
            enabled,
            installed_version: Some(entry.version_number.clone()),
            file_name: Some(entry.file_name.clone()),
            modrinth_url: format!("https://modrinth.com/{url_segment}/{canonical_slug}"),
            modrinth_slug: entry.modrinth_slug.clone(),
        });
    }

    Ok(items)
}

pub fn toggle_content_file(instance_id: &str, slug: &str, enabled: bool) -> Result<(), String> {
    let inst_dir = instance_dir(instance_id)?;
    let manifest = load_manifest(&inst_dir);

    if let Some(entry) = manifest.items.get(slug) {
        let dir = subfolder_for_type(&inst_dir, &entry.content_type);
        let active_path = dir.join(&entry.file_name);
        let disabled_path = dir.join(format!("{}.disabled", entry.file_name));
        if enabled && disabled_path.exists() {
            fs::rename(&disabled_path, &active_path)
                .map_err(|e| format!("Failed enabling {}: {e}", entry.file_name))?;
        } else if !enabled && active_path.exists() {
            fs::rename(&active_path, &disabled_path)
                .map_err(|e| format!("Failed disabling {}: {e}", entry.file_name))?;
        }
    }
    Ok(())
}

pub fn remove_content_file(instance_id: &str, slug: &str) -> Result<(), String> {
    let inst_dir = instance_dir(instance_id)?;
    let mut manifest = load_manifest(&inst_dir);
    if let Some(entry) = manifest.items.remove(slug) {
        let dir = subfolder_for_type(&inst_dir, &entry.content_type);
        let active_path = dir.join(&entry.file_name);
        let disabled_path = dir.join(format!("{}.disabled", entry.file_name));
        if active_path.exists() {
            let _ = fs::remove_file(active_path);
        }
        if disabled_path.exists() {
            let _ = fs::remove_file(disabled_path);
        }
        save_manifest(&inst_dir, &manifest)?;
    }
    Ok(())
}

async fn fetch_modrinth_project_meta(client: &Client, slug: &str) -> Option<ModrinthProject> {
    let url = format!("https://api.modrinth.com/v2/project/{}", urlencoding::encode(slug));
    let resp = client.get(&url).send().await.ok()?;
    if !resp.status().is_success() {
        return None;
    }
    resp.json::<ModrinthProject>().await.ok()
}

pub async fn sync_instance_mods(
    client: &Client,
    instance_id: &str,
    mc_version: &str,
    enabled_mods: &[String],
    include_curated: bool,
    auto_update_sky_client: bool,
) -> Result<Vec<LauncherContentItem>, String> {
    let inst_dir = instance_dir(instance_id)?;
    let mut manifest = load_manifest(&inst_dir);

    let mut targets: Vec<(String, String, String, String, Option<String>)> = Vec::new();
    for def in CURATED_MODS {
        if !include_curated && def.slug != "fabric-api" && def.slug != "sodium" {
            continue;
        }
        let is_pinned = include_curated && def.pinned;
        if is_pinned || enabled_mods.iter().any(|s| s == def.slug) {
            targets.push((
                def.slug.to_string(),
                def.name.to_string(),
                def.summary.to_string(),
                "mod".to_string(),
                def.default_icon.map(|s| s.to_string()),
            ));
        }
    }

    for slug in enabled_mods {
        if !targets.iter().any(|(s, _, _, _, _)| s == slug) {
            if let Some(entry) = manifest.items.get(slug) {
                targets.push((
                    slug.clone(),
                    entry.name.clone(),
                    entry.summary.clone(),
                    entry.content_type.clone(),
                    entry.icon_url.clone(),
                ));
            }
        }
    }

    // Always purge incompatible Intermediary sky-client jars on unobfuscated MC 26.x+
    // unless a native 26.x build is already installed.
    if is_unobfuscated_mc(mc_version) {
        let has_native_mc_build = manifest
            .items
            .get("sky-client")
            .map(|e| is_compatible_26_version(&e.version_number))
            .unwrap_or(false);
        if !has_native_mc_build {
            let mods_dir = subfolder_for_type(&inst_dir, "mod");
            remove_sky_client_jars(&mods_dir);
            manifest.items.remove("sky-client");
        }
    }

    for (slug, display_name, summary, content_type, default_icon) in targets {
        let dir = subfolder_for_type(&inst_dir, &content_type);
        if let Some(existing) = manifest.items.get(&slug) {
            let active = dir.join(&existing.file_name);
            let disabled = dir.join(format!("{}.disabled", existing.file_name));
            if !active.exists() && disabled.exists() {
                let _ = fs::rename(&disabled, &active);
            }
            if slug != "sky-client" && active.exists() {
                continue;
            }
            if slug == "sky-client" && active.exists() {
                let version_locked_mismatch = if is_unobfuscated_mc(mc_version) {
                    !is_compatible_26_version(&existing.version_number)
                } else {
                    existing.version_number.contains('+')
                        && existing.version_number != "1.0.0+universal"
                        && !existing.version_number.ends_with(&format!("+{mc_version}"))
                };
                if !auto_update_sky_client && !version_locked_mismatch {
                    continue;
                }
            }
        }

        if let Err(err) = install_or_update_content(
            client,
            mc_version,
            &inst_dir,
            &mut manifest,
            &slug,
            &display_name,
            &summary,
            &content_type,
            default_icon,
        )
        .await
        {
            let has_local = manifest
                .items
                .get(&slug)
                .map(|e| dir.join(&e.file_name).exists())
                .unwrap_or(false);
            if !has_local && slug == "sky-client" && !is_unobfuscated_mc(mc_version) {
                return Err(err);
            }
        }
    }

    // Disable toggled-off files
    for (slug, entry) in &manifest.items {
        let is_pinned = include_curated && CURATED_MODS.iter().any(|c| c.slug == slug && c.pinned);
        let is_enabled = is_pinned || enabled_mods.iter().any(|s| s == slug);
        if !is_enabled {
            let dir = subfolder_for_type(&inst_dir, &entry.content_type);
            let active = dir.join(&entry.file_name);
            let disabled = dir.join(format!("{}.disabled", entry.file_name));
            if active.exists() {
                let _ = fs::rename(&active, &disabled);
            }
        }
    }

    save_manifest(&inst_dir, &manifest)?;
    list_instance_content(instance_id, enabled_mods, include_curated)
}

pub async fn install_custom_content(
    client: &Client,
    instance_id: &str,
    mc_version: &str,
    slug: &str,
    title: &str,
    summary: &str,
    content_type: &str,
    icon_url: Option<String>,
) -> Result<(), String> {
    let inst_dir = instance_dir(instance_id)?;
    let mut manifest = load_manifest(&inst_dir);
    install_or_update_content(
        client,
        mc_version,
        &inst_dir,
        &mut manifest,
        slug,
        title,
        summary,
        content_type,
        icon_url,
    )
    .await?;
    save_manifest(&inst_dir, &manifest)
}

async fn install_or_update_content(
    client: &Client,
    mc_version: &str,
    inst_dir: &Path,
    manifest: &mut InstalledContentManifest,
    slug: &str,
    display_name: &str,
    summary: &str,
    content_type: &str,
    fallback_icon: Option<String>,
) -> Result<(), String> {
    let meta = fetch_modrinth_project_meta(client, slug).await;
    let resolved_name = meta
        .as_ref()
        .map(|m| m.title.clone())
        .unwrap_or_else(|| display_name.to_string());
    let resolved_summary = meta
        .as_ref()
        .map(|m| m.description.clone())
        .unwrap_or_else(|| summary.to_string());
    let resolved_icon = meta
        .and_then(|m| m.icon_url)
        .or(fallback_icon);

    let url = match content_type {
        "resourcepack" => format!(
            "https://api.modrinth.com/v2/project/{}/version?game_versions=%5B%22{}%22%5D",
            urlencoding::encode(slug),
            urlencoding::encode(mc_version)
        ),
        "shader" => format!(
            "https://api.modrinth.com/v2/project/{}/version?loaders=%5B%22iris%22,%22optifine%22%5D&game_versions=%5B%22{}%22%5D",
            urlencoding::encode(slug),
            urlencoding::encode(mc_version)
        ),
        _ => format!(
            "https://api.modrinth.com/v2/project/{}/version?loaders=%5B%22fabric%22%5D&game_versions=%5B%22{}%22%5D",
            urlencoding::encode(slug),
            urlencoding::encode(mc_version)
        ),
    };

    let mut versions = match client.get(&url).send().await {
        Ok(resp) if resp.status().is_success() => resp.json::<Vec<ModrinthVersion>>().await.unwrap_or_default(),
        _ => Vec::new(),
    };

    // Modrinth tags jars with `"minecraft": "*"` as compatible with 26.3 even when
    // the compiled bytecode still uses 1.21.x Intermediary mappings (`class_XXXX`).
    // On unobfuscated MC 26.x+, only accept an explicit native 26.x build.
    if slug == "sky-client" && is_unobfuscated_mc(mc_version) {
        versions.retain(|v| is_compatible_26_version(&v.version_number));
    }

    // When Modrinth doesn't have a compatible release for mc_version:
    // - On unobfuscated MC 26.x+, automatically download `sky-client-26.x.jar` from
    //   GitHub Releases (`latest`), and never install the 1.21.x Intermediary jar.
    // - On obfuscated MC 1.21.x, install the bundled universal Sky Client JAR as fallback.
    if versions.is_empty() && slug == "sky-client" {
        let target_dir = subfolder_for_type(inst_dir, content_type);
        if is_unobfuscated_mc(mc_version) {
            match download_sky_client_26_jar(client, &target_dir).await {
                Ok((file_name, sha1_hex)) => {
                    manifest.items.insert(
                        slug.to_string(),
                        InstalledContentEntry {
                            slug: slug.to_string(),
                            name: resolved_name,
                            summary: resolved_summary,
                            content_type: content_type.to_string(),
                            icon_url: resolved_icon,
                            version_number: "1.0.0+26.x".to_string(),
                            file_name,
                            sha1: Some(sha1_hex),
                            modrinth_slug: Some(slug.to_string()),
                        },
                    );
                }
                Err(_) => {
                    remove_sky_client_jars(&target_dir);
                    manifest.items.remove(slug);
                }
            }
            return Ok(());
        }
        let bundled_name = "sky-client-universal.jar".to_string();
        let target_path = target_dir.join(&bundled_name);
        if let Some(prev) = manifest.items.get(slug) {
            let old_path = target_dir.join(&prev.file_name);
            let old_disabled = target_dir.join(format!("{}.disabled", prev.file_name));
            if old_path.exists() && prev.file_name != bundled_name {
                let _ = fs::remove_file(old_path);
            }
            if old_disabled.exists() {
                let _ = fs::remove_file(old_disabled);
            }
        }
        // Also remove any leftover version-locked sky-client-*.jar files.
        if let Ok(entries) = fs::read_dir(&target_dir) {
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().to_string();
                let lower = name.to_ascii_lowercase();
                if lower.starts_with("sky-client-") && lower.ends_with(".jar") && name != bundled_name {
                    let _ = fs::remove_file(entry.path());
                }
            }
        }
        fs::write(&target_path, BUNDLED_SKY_CLIENT_JAR)
            .map_err(|e| format!("Failed writing bundled Sky Client jar: {e}"))?;
        manifest.items.insert(
            slug.to_string(),
            InstalledContentEntry {
                slug: slug.to_string(),
                name: resolved_name,
                summary: resolved_summary,
                content_type: content_type.to_string(),
                icon_url: resolved_icon,
                version_number: "1.0.0+universal".to_string(),
                file_name: bundled_name,
                sha1: None,
                modrinth_slug: Some(slug.to_string()),
            },
        );
        return Ok(());
    }

    // Resource packs & shaders are frequently compatible across minor versions; fallback to latest release if strict match is empty
    if versions.is_empty() && (content_type == "resourcepack" || content_type == "shader") {
        let fallback_url = format!(
            "https://api.modrinth.com/v2/project/{}/version",
            urlencoding::encode(slug)
        );
        if let Ok(resp) = client.get(&fallback_url).send().await {
            if resp.status().is_success() {
                versions = resp.json::<Vec<ModrinthVersion>>().await.unwrap_or_default();
            }
        }
    }

    let Some(latest) = versions.into_iter().next() else {
        return Err(format!("No compatible {mc_version} file found on Modrinth for {slug}"));
    };

    let file = latest
        .files
        .iter()
        .find(|f| f.primary)
        .or_else(|| latest.files.first())
        .ok_or_else(|| format!("No downloadable file found for {slug}"))?;

    let target_dir = subfolder_for_type(inst_dir, content_type);
    let target_path = target_dir.join(&file.filename);
    if let Some(prev) = manifest.items.get(slug) {
        if prev.version_number == latest.version_number && target_path.exists() {
            return Ok(());
        }
        let old_path = target_dir.join(&prev.file_name);
        let old_disabled = target_dir.join(format!("{}.disabled", prev.file_name));
        if old_path.exists() && prev.file_name != file.filename {
            let _ = fs::remove_file(old_path);
        }
        if old_disabled.exists() {
            let _ = fs::remove_file(old_disabled);
        }
    }

    let bytes = client
        .get(&file.url)
        .send()
        .await
        .map_err(|e| format!("Failed downloading {}: {e}", file.filename))?
        .bytes()
        .await
        .map_err(|e| format!("Failed reading {}: {e}", file.filename))?;

    if let Some(expected_sha1) = file.hashes.get("sha1") {
        let mut hasher = Sha1::new();
        hasher.update(&bytes);
        let actual = format!("{:x}", hasher.finalize());
        if &actual != expected_sha1 {
            return Err(format!("Checksum mismatch for {}", file.filename));
        }
    }

    fs::write(&target_path, &bytes)
        .map_err(|e| format!("Failed saving {}: {e}", file.filename))?;

    manifest.items.insert(
        slug.to_string(),
        InstalledContentEntry {
            slug: slug.to_string(),
            name: resolved_name,
            summary: resolved_summary,
            content_type: content_type.to_string(),
            icon_url: resolved_icon,
            version_number: latest.version_number,
            file_name: file.filename.clone(),
            sha1: file.hashes.get("sha1").cloned(),
            modrinth_slug: Some(slug.to_string()),
        },
    );

    Ok(())
}

pub async fn search_modrinth(
    client: &Client,
    query: &str,
    project_type: &str,
    mc_version: &str,
    offset: u32,
    filter_version: bool,
) -> Result<ModrinthSearchPage, String> {
    let facets = match (project_type, filter_version) {
        ("resourcepack", true) => format!("[[\"project_type:resourcepack\"],[\"versions:{mc_version}\"]]"),
        ("resourcepack", false) => "[[\"project_type:resourcepack\"]]".to_string(),
        ("shader", true) => format!("[[\"project_type:shader\"],[\"versions:{mc_version}\"]]"),
        ("shader", false) => "[[\"project_type:shader\"]]".to_string(),
        (_, true) => format!("[[\"categories:fabric\"],[\"versions:{mc_version}\"],[\"project_type:mod\"]]"),
        (_, false) => "[[\"categories:fabric\"],[\"project_type:mod\"]]".to_string(),
    };
    let url = format!(
        "https://api.modrinth.com/v2/search?query={}&facets={}&limit=20&offset={}&index=downloads",
        urlencoding::encode(query.trim()),
        urlencoding::encode(&facets),
        offset
    );

    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Modrinth search failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Modrinth search error: {}", resp.status()));
    }

    let parsed = resp
        .json::<ModrinthSearchResponse>()
        .await
        .map_err(|e| format!("Invalid search payload: {e}"))?;

    let hits = parsed
        .hits
        .into_iter()
        .map(|h| ModrinthSearchResult {
            slug: h.slug,
            title: h.title,
            description: h.description,
            author: h.author.unwrap_or_else(|| "Modrinth".to_string()),
            downloads: h.downloads,
            icon_url: h.icon_url,
            project_type: h.project_type.unwrap_or_else(|| project_type.to_string()),
        })
        .collect();

    Ok(ModrinthSearchPage {
        hits,
        total_hits: parsed.total_hits,
        offset,
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModConflictWarning {
    pub id: String,
    pub severity: String, // "error" | "warning"
    pub title: String,
    pub detail: String,
    pub fix_action: Option<String>, // "disable" | "enable"
    pub fix_slug: Option<String>,
}

pub fn check_instance_conflicts(
    instance_id: &str,
    mc_version: &str,
    enabled_mods: &[String],
    include_sky_client: bool,
) -> Result<Vec<ModConflictWarning>, String> {
    let items = list_instance_content(instance_id, enabled_mods, include_sky_client)?;
    let active_mods: Vec<&LauncherContentItem> = items
        .iter()
        .filter(|i| i.content_type == "mod" && i.enabled)
        .collect();

    let has_mod = |needle: &str| active_mods.iter().any(|m| m.slug.eq_ignore_ascii_case(needle));
    let mut warnings = Vec::new();

    if has_mod("sodium") && (has_mod("optifabric") || has_mod("optifine")) {
        let off_slug = if has_mod("optifabric") { "optifabric" } else { "optifine" };
        warnings.push(ModConflictWarning {
            id: "sodium-optifine".to_string(),
            severity: "error".to_string(),
            title: "Sodium conflicts with OptiFabric / OptiFine".to_string(),
            detail: "Sodium and OptiFine both replace Minecraft's rendering pipeline and will crash on launch if active together.".to_string(),
            fix_action: Some("disable".to_string()),
            fix_slug: Some(off_slug.to_string()),
        });
    }

    if has_mod("iris") && !has_mod("sodium") {
        warnings.push(ModConflictWarning {
            id: "iris-needs-sodium".to_string(),
            severity: "error".to_string(),
            title: "Iris Shaders requires Sodium".to_string(),
            detail: "Iris cannot initialize shaders without Sodium enabled in the same profile.".to_string(),
            fix_action: if items.iter().any(|m| m.slug == "sodium") {
                Some("enable".to_string())
            } else {
                None
            },
            fix_slug: Some("sodium".to_string()),
        });
    }

    if has_mod("iris") && (has_mod("canvas") || has_mod("canvas-renderer")) {
        let bad = if has_mod("canvas") { "canvas" } else { "canvas-renderer" };
        warnings.push(ModConflictWarning {
            id: "iris-canvas".to_string(),
            severity: "error".to_string(),
            title: "Multiple shader renderers active".to_string(),
            detail: "Iris Shaders and Canvas Renderer cannot run together.".to_string(),
            fix_action: Some("disable".to_string()),
            fix_slug: Some(bad.to_string()),
        });
    }

    if !active_mods.is_empty() && !has_mod("fabric-api") {
        let needs_fapi = active_mods.iter().any(|m| m.slug != "fabric-api");
        if needs_fapi {
            warnings.push(ModConflictWarning {
                id: "missing-fabric-api".to_string(),
                severity: "warning".to_string(),
                title: "Fabric API is disabled or missing".to_string(),
                detail: "Most Fabric mods including Sky Client require Fabric API to boot cleanly.".to_string(),
                fix_action: if items.iter().any(|m| m.slug == "fabric-api") {
                    Some("enable".to_string())
                } else {
                    None
                },
                fix_slug: Some("fabric-api".to_string()),
            });
        }
    }

    if has_mod("sodium-extra") && !has_mod("sodium") {
        warnings.push(ModConflictWarning {
            id: "sodium-extra-needs-sodium".to_string(),
            severity: "warning".to_string(),
            title: "Sodium Extra requires Sodium".to_string(),
            detail: "Enable Sodium or disable Sodium Extra to avoid missing-dependency startup errors.".to_string(),
            fix_action: Some("disable".to_string()),
            fix_slug: Some("sodium-extra".to_string()),
        });
    }

    if has_mod("reeses-sodium-options") && !has_mod("sodium") {
        warnings.push(ModConflictWarning {
            id: "reeses-needs-sodium".to_string(),
            severity: "warning".to_string(),
            title: "Reese's Sodium Options requires Sodium".to_string(),
            detail: "Enable Sodium or disable Reese's Sodium Options.".to_string(),
            fix_action: Some("disable".to_string()),
            fix_slug: Some("reeses-sodium-options".to_string()),
        });
    }

    let is_modern_mc = mc_version.starts_with("1.20.")
        || mc_version.starts_with("1.21")
        || mc_version.starts_with("26.");
    if is_modern_mc && has_mod("starlight") {
        warnings.push(ModConflictWarning {
            id: "starlight-obsolete".to_string(),
            severity: "warning".to_string(),
            title: "Starlight is redundant on Minecraft 1.20+".to_string(),
            detail: "Modern Minecraft already includes the optimized lighting engine and Starlight may cause incompatibilities.".to_string(),
            fix_action: Some("disable".to_string()),
            fix_slug: Some("starlight".to_string()),
        });
    }

    Ok(warnings)
}

fn modrinth_icon_cache_path() -> Result<PathBuf, String> {
    Ok(launcher_root_dir()?.join("modrinth_icon_cache.json"))
}

fn load_modrinth_icon_cache() -> HashMap<String, Option<ModrinthIconCacheEntry>> {
    let Ok(path) = modrinth_icon_cache_path() else {
        return HashMap::new();
    };
    let Ok(raw) = fs::read_to_string(path) else {
        return HashMap::new();
    };
    serde_json::from_str(&raw).unwrap_or_default()
}

fn save_modrinth_icon_cache(cache: &HashMap<String, Option<ModrinthIconCacheEntry>>) {
    let Ok(path) = modrinth_icon_cache_path() else {
        return;
    };
    if let Ok(raw) = serde_json::to_string(cache) {
        let _ = fs::write(path, raw);
    }
}

fn sha1_hex_file(path: &Path) -> Option<String> {
    let bytes = fs::read(path).ok()?;
    let mut hasher = Sha1::new();
    hasher.update(&bytes);
    Some(format!("{:x}", hasher.finalize()))
}

fn is_placeholder_summary(summary: &str) -> bool {
    let low = summary.trim().to_ascii_lowercase();
    low.is_empty()
        || low.contains("imported from")
        || low.contains("mrpack override")
        || low.contains("prism override")
        || low == "mod"
        || low == "local mod"
}

/// Resolves real Modrinth icons (and cleaner metadata) for imported mods via batched SHA-1 lookups.
/// Custom mods that do not exist on Modrinth are cached as misses and cleanly ignored with zero errors.
pub async fn resolve_instance_modrinth_icons(
    client: &Client,
    instance_id: &str,
) -> Result<usize, String> {
    let inst_dir = instance_dir(instance_id)?;
    let mut manifest = load_manifest(&inst_dir);
    let mut targets: Vec<(String, PathBuf, Option<String>)> = Vec::new();

    for (slug, entry) in &manifest.items {
        if slug == "sky-client" || (entry.icon_url.is_some() && entry.modrinth_slug.is_some()) {
            continue;
        }
        let dir = subfolder_for_type(&inst_dir, &entry.content_type);
        let active = dir.join(&entry.file_name);
        let disabled = dir.join(format!("{}.disabled", entry.file_name));
        let path = if active.exists() {
            active
        } else if disabled.exists() {
            disabled
        } else {
            continue;
        };
        targets.push((slug.clone(), path, entry.sha1.clone()));
    }

    if targets.is_empty() {
        return Ok(0);
    }

    // Hash unhashed archives off the async runtime thread.
    let hashed_targets = tokio::task::spawn_blocking(move || {
        targets
            .into_iter()
            .filter_map(|(slug, path, existing_sha1)| {
                let sha1 = existing_sha1
                    .filter(|s| s.len() == 40)
                    .or_else(|| sha1_hex_file(&path))?;
                Some((slug, sha1.to_ascii_lowercase()))
            })
            .collect::<Vec<_>>()
    })
    .await
    .map_err(|e| format!("Failed hashing imported mods: {e}"))?;

    if hashed_targets.is_empty() {
        return Ok(0);
    }

    let mut cache = load_modrinth_icon_cache();
    let mut manifest_dirty = false;
    let mut cache_dirty = false;
    let mut updated_count = 0usize;
    let mut uncached_hashes: Vec<String> = Vec::new();

    for (slug, sha1) in &hashed_targets {
        if let Some(entry) = manifest.items.get_mut(slug) {
            if entry.sha1.as_deref() != Some(sha1.as_str()) {
                entry.sha1 = Some(sha1.clone());
                manifest_dirty = true;
            }
        }
        if !cache.contains_key(sha1) && !uncached_hashes.contains(sha1) {
            uncached_hashes.push(sha1.clone());
        }
    }

    for chunk in uncached_hashes.chunks(100) {
        let payload = serde_json::json!({
            "hashes": chunk,
            "algorithm": "sha1"
        });
        let version_map: HashMap<String, ModrinthHashVersion> = match client
            .post("https://api.modrinth.com/v2/version_files")
            .json(&payload)
            .send()
            .await
        {
            Ok(resp) if resp.status().is_success() => {
                resp.json::<HashMap<String, ModrinthHashVersion>>().await.unwrap_or_default()
            }
            _ => continue,
        };

        let mut unique_project_ids: Vec<String> = Vec::new();
        for ver in version_map.values() {
            if !ver.project_id.is_empty() && !unique_project_ids.contains(&ver.project_id) {
                unique_project_ids.push(ver.project_id.clone());
            }
        }

        let mut projects_by_id: HashMap<String, ModrinthProject> = HashMap::new();
        for id_chunk in unique_project_ids.chunks(100) {
            let Ok(ids_json) = serde_json::to_string(id_chunk) else {
                continue;
            };
            let url = format!(
                "https://api.modrinth.com/v2/projects?ids={}",
                urlencoding::encode(&ids_json)
            );
            if let Ok(resp) = client.get(&url).send().await {
                if resp.status().is_success() {
                    if let Ok(projects) = resp.json::<Vec<ModrinthProject>>().await {
                        for p in projects {
                            if !p.id.is_empty() {
                                projects_by_id.insert(p.id.clone(), p);
                            }
                        }
                    }
                }
            }
        }

        for sha1 in chunk {
            if let Some(ver) = version_map.get(sha1) {
                if let Some(proj) = projects_by_id.get(&ver.project_id) {
                    cache.insert(
                        sha1.clone(),
                        Some(ModrinthIconCacheEntry {
                            slug: proj.slug.clone(),
                            title: proj.title.clone(),
                            description: proj.description.clone(),
                            icon_url: proj.icon_url.clone(),
                        }),
                    );
                    cache_dirty = true;
                    continue;
                }
            }
            // Custom / non-Modrinth mod: cache None so we silently skip it in future runs.
            cache.insert(sha1.clone(), None);
            cache_dirty = true;
        }
    }

    for (slug, sha1) in &hashed_targets {
        if let Some(Some(meta)) = cache.get(sha1) {
            if let Some(entry) = manifest.items.get_mut(slug) {
                if !meta.slug.trim().is_empty() && entry.modrinth_slug.as_deref() != Some(meta.slug.as_str()) {
                    entry.modrinth_slug = Some(meta.slug.clone());
                    updated_count += 1;
                    manifest_dirty = true;
                }
                if let Some(ref icon) = meta.icon_url {
                    if !icon.trim().is_empty() && entry.icon_url.is_none() {
                        entry.icon_url = Some(icon.clone());
                        updated_count += 1;
                        manifest_dirty = true;
                    }
                }
                if is_placeholder_summary(&entry.summary) && !meta.description.trim().is_empty() {
                    entry.summary = meta.description.clone();
                    manifest_dirty = true;
                }
                if (entry.name.eq_ignore_ascii_case(&entry.file_name)
                    || entry.name.contains(".jar"))
                    && !meta.title.trim().is_empty()
                {
                    entry.name = meta.title.clone();
                    manifest_dirty = true;
                }
            }
        }
    }

    if cache_dirty {
        save_modrinth_icon_cache(&cache);
    }
    if manifest_dirty {
        let _ = save_manifest(&inst_dir, &manifest);
    }

    Ok(updated_count)
}
