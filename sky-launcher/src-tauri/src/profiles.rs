use crate::config::{instance_dir, now_secs, InstanceProfile};
use crate::mods::{load_manifest, save_manifest, subfolder_for_type, InstalledContentEntry};
use crate::utils::base64_encode;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use sha1::{Digest, Sha1};
use std::collections::HashMap;
use std::fs;
use std::io::{Cursor, Read, Seek, Write};
use std::path::{Component, Path, PathBuf};
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct MrpackIndex {
    name: Option<String>,
    dependencies: Option<HashMap<String, String>>,
    #[serde(default)]
    files: Vec<MrpackFile>,
}

#[derive(Deserialize)]
struct MrpackFile {
    path: String,
    #[serde(default)]
    hashes: HashMap<String, String>,
    #[serde(default)]
    downloads: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportedProfileArchive {
    pub file_name: String,
    pub base64_data: String,
}

fn safe_relative_path(raw: &str) -> Option<PathBuf> {
    let normalized = raw.replace('\\', "/");
    let mut clean = PathBuf::new();
    for comp in Path::new(&normalized).components() {
        match comp {
            Component::Normal(part) => clean.push(part),
            Component::CurDir => {}
            _ => return None,
        }
    }
    if clean.as_os_str().is_empty() {
        None
    } else {
        Some(clean)
    }
}

fn slug_from_filename(name: &str) -> String {
    let stem = Path::new(name)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("custom-item");
    let cleaned: String = stem
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let trimmed = cleaned.trim_matches('-');
    if trimmed.is_empty() {
        "custom-item".to_string()
    } else {
        trimmed.to_string()
    }
}

pub async fn import_mrpack_profile(
    http: &Client,
    custom_name: Option<String>,
    archive_bytes: Vec<u8>,
    include_sky_client: bool,
) -> Result<InstanceProfile, String> {
    let mut archive = ZipArchive::new(Cursor::new(archive_bytes))
        .map_err(|e| format!("Invalid .mrpack archive: {e}"))?;

    let index: MrpackIndex = {
        let mut idx_file = archive
            .by_name("modrinth.index.json")
            .map_err(|_| "Archive is missing modrinth.index.json.".to_string())?;
        let mut raw = String::new();
        idx_file
            .read_to_string(&mut raw)
            .map_err(|e| format!("Failed reading modrinth.index.json: {e}"))?;
        serde_json::from_str(&raw).map_err(|e| format!("Invalid modrinth.index.json: {e}"))?
    };

    let pack_name = custom_name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .or(index.name.clone())
        .unwrap_or_else(|| "Imported Modpack".to_string());

    let mc_version = index
        .dependencies
        .as_ref()
        .and_then(|d| d.get("minecraft").cloned())
        .unwrap_or_else(|| "1.21.11".to_string());

    let slug_base: String = pack_name
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let instance_id = format!("{}-{}", slug_base.trim_matches('-'), now_secs());
    let inst_dir = instance_dir(&instance_id)?;
    let mut manifest = load_manifest(&inst_dir);
    let mut enabled_mods: Vec<String> = Vec::new();

    // Extract overrides and client-overrides safely
    for i in 0..archive.len() {
        let Ok(mut entry) = archive.by_index(i) else {
            continue;
        };
        if entry.is_dir() {
            continue;
        }
        let name = entry.name().replace('\\', "/");
        let stripped = name
            .strip_prefix("overrides/")
            .or_else(|| name.strip_prefix("client-overrides/"));
        let Some(rel_str) = stripped else {
            continue;
        };
        let Some(rel_path) = safe_relative_path(rel_str) else {
            continue;
        };
        let dest = inst_dir.join(&rel_path);
        if let Some(parent) = dest.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let mut buf = Vec::new();
        if entry.read_to_end(&mut buf).is_ok() {
            let _ = fs::write(&dest, buf);
        }
    }

    // Download listed pack files
    for file in index.files {
        let Some(rel_path) = safe_relative_path(&file.path) else {
            continue;
        };
        let Some(url) = file.downloads.first() else {
            continue;
        };
        let dest = inst_dir.join(&rel_path);
        if let Some(parent) = dest.parent() {
            let _ = fs::create_dir_all(parent);
        }

        let resp = match http.get(url).send().await {
            Ok(r) if r.status().is_success() => r,
            _ => continue,
        };
        let Ok(bytes) = resp.bytes().await else {
            continue;
        };

        if let Some(expected_sha1) = file.hashes.get("sha1") {
            let mut hasher = Sha1::new();
            hasher.update(&bytes);
            let actual = format!("{:x}", hasher.finalize());
            if &actual != expected_sha1 {
                continue;
            }
        }

        if fs::write(&dest, &bytes).is_err() {
            continue;
        }

        let rel_norm = file.path.replace('\\', "/");
        let content_type = if rel_norm.starts_with("resourcepacks/") {
            "resourcepack"
        } else if rel_norm.starts_with("shaderpacks/") {
            "shader"
        } else if rel_norm.starts_with("mods/") {
            "mod"
        } else {
            continue;
        };

        let file_name = rel_path
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("item.jar")
            .to_string();
        let slug = slug_from_filename(&file_name);
        if !enabled_mods.iter().any(|s| s == &slug) {
            enabled_mods.push(slug.clone());
        }
        manifest.items.insert(
            slug.clone(),
            InstalledContentEntry {
                slug,
                name: file_name.clone(),
                summary: "Imported from .mrpack modpack".to_string(),
                content_type: content_type.to_string(),
                icon_url: None,
                version_number: "mrpack".to_string(),
                file_name,
                sha1: file.hashes.get("sha1").cloned(),
                modrinth_slug: None,
            },
        );
    }

    // Also register any JAR/ZIP placed directly inside overrides/mods, resourcepacks, shaderpacks
    for (ct, dir_name) in [
        ("mod", "mods"),
        ("resourcepack", "resourcepacks"),
        ("shader", "shaderpacks"),
    ] {
        let dir = subfolder_for_type(&inst_dir, ct);
        if let Ok(rd) = fs::read_dir(&dir) {
            for entry in rd.flatten() {
                let p = entry.path();
                if !p.is_file() {
                    continue;
                }
                let Some(fname) = p.file_name().and_then(|s| s.to_str()).map(|s| s.to_string()) else {
                    continue;
                };
                if fname.ends_with(".disabled") {
                    continue;
                }
                let already = manifest.items.values().any(|v| v.file_name == fname);
                if already {
                    continue;
                }
                let slug = slug_from_filename(&fname);
                if !enabled_mods.iter().any(|s| s == &slug) {
                    enabled_mods.push(slug.clone());
                }
                manifest.items.insert(
                    slug.clone(),
                    InstalledContentEntry {
                        slug,
                        name: fname.clone(),
                        summary: format!("Packaged in overrides/{dir_name}"),
                        content_type: ct.to_string(),
                        icon_url: None,
                        version_number: "override".to_string(),
                        file_name: fname,
                        sha1: None,
                        modrinth_slug: None,
                    },
                );
            }
        }
    }

    if include_sky_client && !enabled_mods.iter().any(|s| s == "sky-client") {
        enabled_mods.push("sky-client".to_string());
    }

    save_manifest(&inst_dir, &manifest)?;

    Ok(InstanceProfile {
        id: instance_id,
        name: pack_name,
        mc_version,
        loader: "fabric".to_string(),
        icon: "/icon.png".to_string(),
        pinned: false,
        include_sky_client,
        enabled_mods,
        created_at: now_secs(),
    })
}

fn append_dir_to_zip<W: Write + Seek>(
    zip: &mut ZipWriter<W>,
    base_dir: &Path,
    zip_prefix: &str,
    options: &SimpleFileOptions,
) {
    if !base_dir.exists() {
        return;
    }
    let Ok(rd) = fs::read_dir(base_dir) else {
        return;
    };
    for entry in rd.flatten() {
        let path = entry.path();
        let Some(name) = path.file_name().and_then(|s| s.to_str()) else {
            continue;
        };
        let entry_path = format!("{zip_prefix}/{name}");
        if path.is_dir() {
            append_dir_to_zip(zip, &path, &entry_path, options);
        } else if path.is_file() {
            if let Ok(bytes) = fs::read(&path) {
                if zip.start_file(&entry_path, options.clone()).is_ok() {
                    let _ = zip.write_all(&bytes);
                }
            }
        }
    }
}

pub fn export_mrpack_profile(inst: &InstanceProfile) -> Result<ExportedProfileArchive, String> {
    let inst_dir = instance_dir(&inst.id)?;
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

    let index_json = serde_json::json!({
        "formatVersion": 1,
        "game": "minecraft",
        "versionId": format!("sky-{}-{}", inst.mc_version, now_secs()),
        "name": inst.name,
        "summary": format!("Exported from Sky Launcher (Minecraft {})", inst.mc_version),
        "files": [],
        "dependencies": {
            "minecraft": inst.mc_version,
            "fabric-loader": "0.16.14"
        }
    });
    let index_bytes = serde_json::to_vec_pretty(&index_json)
        .map_err(|e| format!("Failed serializing mrpack index: {e}"))?;
    zip.start_file("modrinth.index.json", options.clone())
        .map_err(|e| format!("Failed creating modrinth.index.json in zip: {e}"))?;
    zip.write_all(&index_bytes)
        .map_err(|e| format!("Failed writing modrinth.index.json: {e}"))?;

    for sub in ["mods", "resourcepacks", "shaderpacks", "config"] {
        append_dir_to_zip(
            &mut zip,
            &inst_dir.join(sub),
            &format!("overrides/{sub}"),
            &options,
        );
    }

    for single in ["options.txt", "sky_content.json"] {
        let p = inst_dir.join(single);
        if p.is_file() {
            if let Ok(bytes) = fs::read(&p) {
                if zip.start_file(format!("overrides/{single}"), options.clone()).is_ok() {
                    let _ = zip.write_all(&bytes);
                }
            }
        }
    }

    let cursor = zip
        .finish()
        .map_err(|e| format!("Failed finalizing .mrpack archive: {e}"))?;

    let safe_name: String = inst
        .name
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let file_name = format!("{}-{}.mrpack", safe_name.trim_matches('-'), inst.mc_version);

    Ok(ExportedProfileArchive {
        file_name,
        base64_data: base64_encode(&cursor.into_inner()),
    })
}

fn parse_instance_cfg_name(raw: &str) -> Option<String> {
    for line in raw.lines() {
        let trimmed = line.trim();
        if let Some(rest) = trimmed.strip_prefix("name=") {
            let val = rest.trim();
            if !val.is_empty() {
                return Some(val.to_string());
            }
        }
    }
    None
}

fn parse_mmc_pack_meta(raw: &str) -> (String, String) {
    let mut mc_version = "1.21.11".to_string();
    let mut loader = "fabric".to_string();
    if let Ok(val) = serde_json::from_str::<serde_json::Value>(raw) {
        if let Some(comps) = val.get("components").and_then(|v| v.as_array()) {
            let mut found_loader = false;
            for c in comps {
                let uid = c.get("uid").and_then(|v| v.as_str()).unwrap_or("");
                let ver = c.get("version").and_then(|v| v.as_str()).unwrap_or("");
                if uid == "net.minecraft" && !ver.is_empty() {
                    mc_version = ver.to_string();
                } else if uid == "net.fabricmc.fabric-loader" {
                    loader = "fabric".to_string();
                    found_loader = true;
                } else if uid == "org.quiltmc.quilt-loader" {
                    loader = "quilt".to_string();
                    found_loader = true;
                } else if uid == "net.neoforged" || uid == "net.neoforged.neoforge" {
                    loader = "neoforge".to_string();
                    found_loader = true;
                } else if uid == "net.minecraftforge" {
                    loader = "forge".to_string();
                    found_loader = true;
                }
            }
            if !found_loader {
                loader = "vanilla".to_string();
            }
        }
    }
    (mc_version, loader)
}

/// Imports a Prism Launcher / MultiMC exported `.zip` instance including mods,
/// resourcepacks, shaderpacks, configs, saves, options, and everything inside `.minecraft/`.
pub fn import_prism_profile(
    custom_name: Option<String>,
    archive_bytes: Vec<u8>,
    include_sky_client: bool,
) -> Result<InstanceProfile, String> {
    let mut archive = ZipArchive::new(Cursor::new(archive_bytes))
        .map_err(|e| format!("Invalid Prism .zip archive: {e}"))?;

    // Locate optional root folder prefix containing instance.cfg / mmc-pack.json / .minecraft/ / minecraft/
    let mut root_prefix = String::new();
    let mut cfg_name: Option<String> = None;
    let mut mc_version = "1.21.11".to_string();
    let mut loader = "fabric".to_string();

    for i in 0..archive.len() {
        let Ok(mut entry) = archive.by_index(i) else {
            continue;
        };
        if entry.is_dir() {
            continue;
        }
        let name = entry.name().replace('\\', "/");
        if name.ends_with("instance.cfg") {
            let prefix = name.trim_end_matches("instance.cfg");
            if root_prefix.is_empty() && !prefix.contains("/.minecraft/") && !prefix.contains("/minecraft/") {
                root_prefix = prefix.to_string();
            }
            let mut raw = String::new();
            if entry.read_to_string(&mut raw).is_ok() {
                if cfg_name.is_none() {
                    cfg_name = parse_instance_cfg_name(&raw);
                }
            }
        } else if name.ends_with("mmc-pack.json") {
            let prefix = name.trim_end_matches("mmc-pack.json");
            if root_prefix.is_empty() && !prefix.contains("/.minecraft/") && !prefix.contains("/minecraft/") {
                root_prefix = prefix.to_string();
            }
            let mut raw = String::new();
            if entry.read_to_string(&mut raw).is_ok() {
                let (ver, ldr) = parse_mmc_pack_meta(&raw);
                mc_version = ver;
                loader = ldr;
            }
        }
    }

    let fallback_folder = root_prefix
        .trim_matches('/')
        .split('/')
        .last()
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string());

    let pack_name = cfg_name
        .or(fallback_folder)
        .or_else(|| {
            custom_name
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(|s| s.to_string())
        })
        .unwrap_or_else(|| "Prism Instance".to_string());

    let slug_base: String = pack_name
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let instance_id = format!("{}-{}", slug_base.trim_matches('-'), now_secs());
    let inst_dir = instance_dir(&instance_id)?;

    // Determine whether the archive uses `.minecraft/`, `minecraft/`, or direct game dirs at root
    let mut game_prefix: Option<String> = None;
    for i in 0..archive.len() {
        let Ok(entry) = archive.by_index(i) else {
            continue;
        };
        let name = entry.name().replace('\\', "/");
        let after_root = name.strip_prefix(&root_prefix).unwrap_or(&name);
        if after_root.starts_with(".minecraft/") {
            game_prefix = Some(format!("{root_prefix}.minecraft/"));
            break;
        }
        if after_root.starts_with("minecraft/") {
            game_prefix = Some(format!("{root_prefix}minecraft/"));
            break;
        }
    }

    let extract_prefix = game_prefix.unwrap_or_else(|| root_prefix.clone());
    const SKIP_ROOT_FILES: &[&str] = &["instance.cfg", "mmc-pack.json", "pack.png"];

    for i in 0..archive.len() {
        let Ok(mut entry) = archive.by_index(i) else {
            continue;
        };
        if entry.is_dir() {
            continue;
        }
        let name = entry.name().replace('\\', "/");
        let Some(rel_raw) = name.strip_prefix(&extract_prefix) else {
            continue;
        };
        if rel_raw.is_empty() || SKIP_ROOT_FILES.contains(&rel_raw) {
            continue;
        }
        let Some(rel_path) = safe_relative_path(rel_raw) else {
            continue;
        };
        let dest = inst_dir.join(&rel_path);
        if let Some(parent) = dest.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let mut buf = Vec::new();
        if entry.read_to_end(&mut buf).is_ok() {
            let _ = fs::write(&dest, buf);
        }
    }

    // Index all imported mods, resourcepacks, and shaderpacks (preserving disabled files)
    let mut manifest = load_manifest(&inst_dir);
    let mut enabled_mods: Vec<String> = Vec::new();

    for (ct, dir_name) in [
        ("mod", "mods"),
        ("resourcepack", "resourcepacks"),
        ("shader", "shaderpacks"),
    ] {
        let dir = subfolder_for_type(&inst_dir, ct);
        if let Ok(rd) = fs::read_dir(&dir) {
            for entry in rd.flatten() {
                let p = entry.path();
                if !p.is_file() {
                    continue;
                }
                let Some(fname) = p.file_name().and_then(|s| s.to_str()).map(|s| s.to_string()) else {
                    continue;
                };
                let is_disabled = fname.ends_with(".disabled");
                let clean_name = fname.strip_suffix(".disabled").unwrap_or(&fname).to_string();
                let slug = slug_from_filename(&clean_name);
                if !is_disabled && !enabled_mods.iter().any(|s| s == &slug) {
                    enabled_mods.push(slug.clone());
                }
                manifest.items.entry(slug.clone()).or_insert_with(|| InstalledContentEntry {
                    slug,
                    name: clean_name.clone(),
                    summary: format!("Imported from Prism Launcher ({dir_name})"),
                    content_type: ct.to_string(),
                    icon_url: None,
                    version_number: "prism".to_string(),
                    file_name: clean_name,
                    sha1: None,
                    modrinth_slug: None,
                });
            }
        }
    }

    if include_sky_client && !enabled_mods.iter().any(|s| s == "sky-client") {
        enabled_mods.push("sky-client".to_string());
    }

    save_manifest(&inst_dir, &manifest)?;

    Ok(InstanceProfile {
        id: instance_id,
        name: pack_name,
        mc_version,
        loader,
        icon: "/icon.png".to_string(),
        pinned: false,
        include_sky_client,
        enabled_mods,
        created_at: now_secs(),
    })
}

