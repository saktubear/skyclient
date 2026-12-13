use crate::config::{
    assets_dir, classpath_separator, current_arch_name, current_os_name, libraries_dir,
    runtimes_dir, versions_dir,
};
use futures_util::stream::{self, StreamExt};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use sha1::{Digest, Sha1};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LaunchProgress {
    pub stage: String,
    pub message: String,
    pub current: usize,
    pub total: usize,
    pub percent: u8,
}

#[derive(Debug, Clone)]
pub struct PreparedLaunch {
    pub java_bin: String,
    pub main_class: String,
    pub classpath: String,
    pub natives_dir: PathBuf,
    pub assets_root: PathBuf,
    pub asset_index: String,
    pub version_id: String,
    pub jvm_args: Vec<String>,
}

#[derive(Deserialize)]
struct VersionManifest {
    versions: Vec<VersionManifestEntry>,
}

#[derive(Deserialize)]
struct VersionManifestEntry {
    id: String,
    url: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct VanillaVersionJson {
    id: String,
    main_class: String,
    asset_index: AssetIndexInfo,
    downloads: VanillaDownloads,
    libraries: Vec<VanillaLibrary>,
}

#[derive(Deserialize)]
struct AssetIndexInfo {
    id: String,
    sha1: String,
    url: String,
}

#[derive(Deserialize)]
struct VanillaDownloads {
    client: DownloadArtifact,
}

#[derive(Deserialize, Clone)]
struct DownloadArtifact {
    path: Option<String>,
    sha1: Option<String>,
    url: String,
}

#[derive(Deserialize)]
struct VanillaLibrary {
    name: String,
    downloads: Option<LibraryDownloads>,
    rules: Option<Vec<OsRule>>,
    natives: Option<HashMap<String, String>>,
}

#[derive(Deserialize)]
struct LibraryDownloads {
    artifact: Option<DownloadArtifact>,
    classifiers: Option<HashMap<String, DownloadArtifact>>,
}

#[derive(Deserialize)]
struct OsRule {
    action: String,
    os: Option<OsConstraint>,
}

#[derive(Deserialize)]
struct OsConstraint {
    name: Option<String>,
    arch: Option<String>,
}

#[derive(Deserialize)]
struct FabricLoaderRow {
    loader: FabricLoaderMeta,
}

#[derive(Deserialize)]
struct FabricLoaderMeta {
    version: String,
    stable: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct FabricProfileJson {
    main_class: String,
    libraries: Vec<FabricLibrary>,
    arguments: Option<FabricArguments>,
}

#[derive(Deserialize)]
struct FabricLibrary {
    name: String,
    url: Option<String>,
}

#[derive(Deserialize)]
struct FabricArguments {
    jvm: Option<Vec<serde_json::Value>>,
}

#[derive(Deserialize)]
struct AssetIndexFile {
    objects: HashMap<String, AssetObject>,
}

#[derive(Deserialize)]
struct AssetObject {
    hash: String,
}

#[derive(Deserialize)]
struct AdoptiumAsset {
    binary: AdoptiumBinary,
}

#[derive(Deserialize)]
struct AdoptiumBinary {
    package: AdoptiumPackage,
}

#[derive(Deserialize)]
struct AdoptiumPackage {
    link: String,
}

fn emit_progress(app: &AppHandle, stage: &str, message: &str, current: usize, total: usize, percent: u8) {
    let _ = app.emit(
        "launch-progress",
        LaunchProgress {
            stage: stage.to_string(),
            message: message.to_string(),
            current,
            total,
            percent,
        },
    );
}

fn sha1_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha1::new();
    hasher.update(bytes);
    format!("{:x}", hasher.finalize())
}

fn file_matches_sha1(path: &Path, expected_sha1: Option<&str>) -> bool {
    let Ok(bytes) = fs::read(path) else {
        return false;
    };
    let Some(expected) = expected_sha1 else {
        return !bytes.is_empty();
    };
    sha1_hex(&bytes) == expected
}

async fn download_verified(
    client: &Client,
    url: &str,
    dest: &Path,
    expected_sha1: Option<&str>,
) -> Result<(), String> {
    if dest.exists() && file_matches_sha1(dest, expected_sha1) {
        return Ok(());
    }

    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed creating dir {}: {e}", parent.display()))?;
    }

    let bytes = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Download failed for {url}: {e}"))?
        .error_for_status()
        .map_err(|e| format!("HTTP error for {url}: {e}"))?
        .bytes()
        .await
        .map_err(|e| format!("Failed reading bytes from {url}: {e}"))?;

    if let Some(expected) = expected_sha1 {
        let actual = sha1_hex(&bytes);
        if actual != expected {
            return Err(format!("SHA-1 mismatch for {}", dest.display()));
        }
    }

    fs::write(dest, &bytes).map_err(|e| format!("Failed writing {}: {e}", dest.display()))
}

fn parse_java_major(output: &str) -> Option<u32> {
    let quoted = output.split('"').nth(1)?;
    let first = quoted.split('.').next()?;
    if first == "1" {
        quoted.split('.').nth(1)?.parse().ok()
    } else {
        first.split('-').next()?.parse().ok()
    }
}

pub fn probe_java_binary(bin: &str) -> Option<u32> {
    let mut cmd = Command::new(bin);
    cmd.arg("-version");
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    let out = cmd.output().ok()?;
    let combined = format!(
        "{}\n{}",
        String::from_utf8_lossy(&out.stderr),
        String::from_utf8_lossy(&out.stdout)
    );
    parse_java_major(&combined)
}

pub fn detect_best_java() -> Option<String> {
    let mut candidates: Vec<PathBuf> = Vec::new();

    // Check managed runtime first
    if let Ok(rt_dir) = runtimes_dir() {
        if let Ok(entries) = fs::read_dir(&rt_dir) {
            for entry in entries.flatten() {
                let p = entry.path();
                if cfg!(target_os = "windows") {
                    candidates.push(p.join("bin").join("javaw.exe"));
                    candidates.push(p.join("bin").join("java.exe"));
                } else {
                    candidates.push(p.join("bin").join("java"));
                }
            }
        }
    }

    if let Ok(java_home) = std::env::var("JAVA_HOME") {
        let jh = PathBuf::from(java_home);
        if cfg!(target_os = "windows") {
            candidates.push(jh.join("bin").join("javaw.exe"));
            candidates.push(jh.join("bin").join("java.exe"));
        } else {
            candidates.push(jh.join("bin").join("java"));
        }
    }

    #[cfg(target_os = "windows")]
    {
        for root in [
            r"C:\Program Files\Eclipse Adoptium",
            r"C:\Program Files\Java",
            r"C:\Program Files\Microsoft",
            r"C:\Program Files\Zulu",
        ] {
            if let Ok(entries) = fs::read_dir(root) {
                for entry in entries.flatten() {
                    candidates.push(entry.path().join("bin").join("javaw.exe"));
                    candidates.push(entry.path().join("bin").join("java.exe"));
                }
            }
        }
        candidates.push(PathBuf::from("javaw.exe"));
        candidates.push(PathBuf::from("java.exe"));
    }

    #[cfg(target_os = "linux")]
    {
        if let Ok(entries) = fs::read_dir("/usr/lib/jvm") {
            for entry in entries.flatten() {
                candidates.push(entry.path().join("bin").join("java"));
            }
        }
        if let Ok(home) = std::env::var("HOME") {
            let sdkman = PathBuf::from(&home).join(".sdkman/candidates/java/current/bin/java");
            candidates.push(sdkman);
        }
        candidates.push(PathBuf::from("/usr/bin/java"));
        candidates.push(PathBuf::from("java"));
    }

    for cand in candidates {
        let str_path = cand.to_string_lossy().to_string();
        if cand.is_absolute() && !cand.exists() {
            continue;
        }
        if let Some(major) = probe_java_binary(&str_path) {
            if major >= 21 {
                return Some(str_path);
            }
        }
    }
    None
}

async fn ensure_java_21(app: &AppHandle, client: &Client, configured_path: &str) -> Result<String, String> {
    let trimmed = configured_path.trim();
    if !trimmed.is_empty() {
        if let Some(major) = probe_java_binary(trimmed) {
            if major >= 21 {
                return Ok(trimmed.to_string());
            }
            return Err(format!("Configured Java is version {major}. Minecraft 1.21+ requires Java 21+."));
        }
        return Err(format!("Configured Java path not found or invalid: {trimmed}"));
    }

    if let Some(found) = detect_best_java() {
        return Ok(found);
    }

    emit_progress(app, "java", "Downloading managed Java 21 runtime...", 0, 1, 8);
    let os = if cfg!(target_os = "windows") { "windows" } else { "linux" };
    let arch = if cfg!(target_arch = "aarch64") { "aarch64" } else { "x64" };
    let api_url = format!(
        "https://api.adoptium.net/v3/assets/latest/21/hotspot?architecture={arch}&image_type=jre&os={os}"
    );

    let assets: Vec<AdoptiumAsset> = client
        .get(&api_url)
        .send()
        .await
        .map_err(|e| format!("Failed querying Adoptium Java 21: {e}"))?
        .json()
        .await
        .map_err(|e| format!("Invalid Adoptium response: {e}"))?;

    let download_url = assets
        .first()
        .map(|a| a.binary.package.link.clone())
        .ok_or_else(|| "No Java 21 JRE binary found for your platform.".to_string())?;

    let rt_dir = runtimes_dir()?;
    let jre_root = rt_dir.join("java-21");
    if jre_root.exists() {
        let _ = fs::remove_dir_all(&jre_root);
    }
    fs::create_dir_all(&jre_root).map_err(|e| format!("Failed creating runtime dir: {e}"))?;

    let archive_bytes = client
        .get(&download_url)
        .send()
        .await
        .map_err(|e| format!("Failed downloading Java 21: {e}"))?
        .bytes()
        .await
        .map_err(|e| format!("Failed reading Java 21 archive: {e}"))?;

    #[cfg(target_os = "windows")]
    {
        let reader = io::Cursor::new(&archive_bytes);
        let mut zip = zip::ZipArchive::new(reader).map_err(|e| format!("Invalid JRE zip: {e}"))?;
        for i in 0..zip.len() {
            let mut file = zip.by_index(i).map_err(|e| format!("Zip read error: {e}"))?;
            let Some(rel) = file.enclosed_name().map(|p| p.to_path_buf()) else {
                continue;
            };
            // Strip top-level jdk-* folder
            let stripped: PathBuf = rel.components().skip(1).collect();
            if stripped.as_os_str().is_empty() {
                continue;
            }
            let out_path = jre_root.join(stripped);
            if file.is_dir() {
                fs::create_dir_all(&out_path).ok();
            } else {
                if let Some(p) = out_path.parent() {
                    fs::create_dir_all(p).ok();
                }
                let mut out_file = fs::File::create(&out_path)
                    .map_err(|e| format!("Failed writing JRE file: {e}"))?;
                io::copy(&mut file, &mut out_file)
                    .map_err(|e| format!("Failed extracting JRE file: {e}"))?;
            }
        }
        let javaw = jre_root.join("bin").join("javaw.exe");
        if javaw.exists() {
            return Ok(javaw.to_string_lossy().to_string());
        }
        return Ok(jre_root.join("bin").join("java.exe").to_string_lossy().to_string());
    }

    #[cfg(target_os = "linux")]
    {
        use flate2::read::GzDecoder;
        use tar::Archive;

        let gz = GzDecoder::new(io::Cursor::new(&archive_bytes));
        let mut archive = Archive::new(gz);
        for entry in archive.entries().map_err(|e| format!("Invalid JRE tar.gz: {e}"))? {
            let mut entry = entry.map_err(|e| format!("Tar entry error: {e}"))?;
            let path = entry.path().map_err(|e| format!("Tar path error: {e}"))?.to_path_buf();
            let stripped: PathBuf = path.components().skip(1).collect();
            if stripped.as_os_str().is_empty() {
                continue;
            }
            let out_path = jre_root.join(stripped);
            if let Some(p) = out_path.parent() {
                fs::create_dir_all(p).ok();
            }
            entry.unpack(&out_path).map_err(|e| format!("Failed unpacking JRE: {e}"))?;
        }
        let java_bin = jre_root.join("bin").join("java");
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            if java_bin.exists() {
                if let Ok(meta) = fs::metadata(&java_bin) {
                    let mut perms = meta.permissions();
                    perms.set_mode(0o755);
                    let _ = fs::set_permissions(&java_bin, perms);
                }
            }
        }
        return Ok(java_bin.to_string_lossy().to_string());
    }

    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        Err("Unsupported OS for automatic JRE provisioning.".to_string())
    }
}

fn rules_allow_current_os(rules: Option<&Vec<OsRule>>) -> bool {
    let Some(rules) = rules else {
        return true;
    };
    let os_name = current_os_name();
    let arch_name = current_arch_name();
    let mut allowed = false;

    for rule in rules {
        let matches = match &rule.os {
            None => true,
            Some(os) => {
                let name_ok = os.name.as_deref().map(|n| n == os_name).unwrap_or(true);
                let arch_ok = os
                    .arch
                    .as_deref()
                    .map(|a| (a == "x86" && arch_name == "x86") || (a == arch_name))
                    .unwrap_or(true);
                name_ok && arch_ok
            }
        };
        if matches {
            allowed = rule.action == "allow";
        }
    }
    allowed
}

fn maven_coords_to_path(coords: &str) -> Option<(String, String)> {
    let (base_coords, ext) = match coords.split_once('@') {
        Some((b, e)) => (b, e),
        None => (coords, "jar"),
    };
    let parts: Vec<&str> = base_coords.split(':').collect();
    if parts.len() < 3 {
        return None;
    }
    let group_key = format!("{}:{}", parts[0], parts[1]);
    let group_path = parts[0].replace('.', "/");
    let artifact = parts[1];
    let version = parts[2];
    let classifier = parts.get(3).map(|c| format!("-{c}")).unwrap_or_default();
    let rel = format!("{group_path}/{artifact}/{version}/{artifact}-{version}{classifier}.{ext}");
    Some((group_key, rel))
}

fn extract_natives_from_jar(jar_path: &Path, natives_dir: &Path) -> Result<(), String> {
    let file = fs::File::open(jar_path)
        .map_err(|e| format!("Failed opening native jar {}: {e}", jar_path.display()))?;
    let mut archive = zip::ZipArchive::new(file)
        .map_err(|e| format!("Invalid native zip {}: {e}", jar_path.display()))?;

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| format!("Zip read error: {e}"))?;
        let name = entry.name().to_string();
        if entry.is_dir() || name.starts_with("META-INF/") {
            continue;
        }
        let is_native = name.ends_with(".dll") || name.ends_with(".so") || name.ends_with(".dylib");
        if !is_native {
            continue;
        }
        let file_name = Path::new(&name)
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or(&name);
        let out_path = natives_dir.join(file_name);
        if let Some(p) = out_path.parent() {
            fs::create_dir_all(p).ok();
        }
        let mut out_file = fs::File::create(&out_path)
            .map_err(|e| format!("Failed creating native {}: {e}", out_path.display()))?;
        io::copy(&mut entry, &mut out_file)
            .map_err(|e| format!("Failed extracting native {}: {e}", out_path.display()))?;
    }
    Ok(())
}

pub async fn prepare_fabric_launch(
    app: &AppHandle,
    client: &Client,
    mc_version: &str,
    configured_java: &str,
) -> Result<PreparedLaunch, String> {
    let java_bin = ensure_java_21(app, client, configured_java).await?;

    emit_progress(app, "manifest", &format!("Fetching Minecraft {mc_version} metadata..."), 0, 1, 14);
    let manifest: VersionManifest = client
        .get("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json")
        .send()
        .await
        .map_err(|e| format!("Failed fetching Mojang version manifest: {e}"))?
        .json()
        .await
        .map_err(|e| format!("Invalid Mojang manifest JSON: {e}"))?;

    let version_entry = manifest
        .versions
        .into_iter()
        .find(|v| v.id == mc_version)
        .ok_or_else(|| format!("Minecraft version {mc_version} was not found in Mojang manifest."))?;

    let ver_dir = versions_dir()?.join(mc_version);
    fs::create_dir_all(&ver_dir).map_err(|e| format!("Failed creating version dir: {e}"))?;
    let ver_json_path = ver_dir.join(format!("{mc_version}.json"));

    let vanilla_json: VanillaVersionJson = if ver_json_path.exists() {
        let raw = fs::read_to_string(&ver_json_path)
            .map_err(|e| format!("Failed reading cached version JSON: {e}"))?;
        serde_json::from_str(&raw).map_err(|e| format!("Corrupt version JSON: {e}"))?
    } else {
        let raw = client
            .get(&version_entry.url)
            .send()
            .await
            .map_err(|e| format!("Failed fetching {mc_version}.json: {e}"))?
            .text()
            .await
            .map_err(|e| format!("Failed reading {mc_version}.json: {e}"))?;
        fs::write(&ver_json_path, &raw).ok();
        serde_json::from_str(&raw).map_err(|e| format!("Invalid {mc_version}.json: {e}"))?
    };

    // Download client jar
    emit_progress(app, "client", &format!("Verifying Minecraft {mc_version} client jar..."), 0, 1, 20);
    let client_jar_path = ver_dir.join(format!("{mc_version}.jar"));
    download_verified(
        client,
        &vanilla_json.downloads.client.url,
        &client_jar_path,
        vanilla_json.downloads.client.sha1.as_deref(),
    )
    .await?;

    // Resolve Fabric loader
    emit_progress(app, "fabric", "Resolving latest Fabric Loader...", 0, 1, 26);
    let loaders: Vec<FabricLoaderRow> = client
        .get(format!("https://meta.fabricmc.net/v2/versions/loader/{mc_version}"))
        .send()
        .await
        .map_err(|e| format!("Failed querying Fabric Meta API: {e}"))?
        .json()
        .await
        .map_err(|e| format!("Invalid Fabric loader list: {e}"))?;

    let loader_version = loaders
        .iter()
        .find(|l| l.loader.stable)
        .or_else(|| loaders.first())
        .map(|l| l.loader.version.clone())
        .ok_or_else(|| format!("No Fabric Loader available for Minecraft {mc_version}"))?;

    let fabric_profile: FabricProfileJson = client
        .get(format!(
            "https://meta.fabricmc.net/v2/versions/loader/{mc_version}/{loader_version}/profile/json"
        ))
        .send()
        .await
        .map_err(|e| format!("Failed fetching Fabric profile: {e}"))?
        .json()
        .await
        .map_err(|e| format!("Invalid Fabric profile JSON: {e}"))?;

    // Collect libraries (Fabric takes priority per group:artifact key)
    let libs_root = libraries_dir()?;
    let natives_dir = ver_dir.join("natives");
    fs::create_dir_all(&natives_dir).map_err(|e| format!("Failed creating natives dir: {e}"))?;

    let mut seen_artifacts: HashSet<String> = HashSet::new();
    let mut download_tasks: Vec<(String, PathBuf, Option<String>, bool)> = Vec::new();
    let mut classpath_entries: Vec<PathBuf> = Vec::new();

    // 1. Fabric libraries
    for flib in &fabric_profile.libraries {
        if let Some((key, rel)) = maven_coords_to_path(&flib.name) {
            seen_artifacts.insert(key);
            let base = flib
                .url
                .as_deref()
                .unwrap_or("https://maven.fabricmc.net/");
            let base_trimmed = base.trim_end_matches('/');
            let full_url = format!("{base_trimmed}/{rel}");
            let local_path = libs_root.join(&rel);
            classpath_entries.push(local_path.clone());
            download_tasks.push((full_url, local_path, None, false));
        }
    }

    // 2. Vanilla libraries + natives
    let os_name = current_os_name();
    for vlib in &vanilla_json.libraries {
        if !rules_allow_current_os(vlib.rules.as_ref()) {
            continue;
        }
        let coords_key = maven_coords_to_path(&vlib.name).map(|(k, _)| k);
        let is_native_pkg = vlib.name.contains(":natives-");
        if let Some(ref key) = coords_key {
            if !is_native_pkg && seen_artifacts.contains(key) {
                continue;
            }
            if !is_native_pkg {
                seen_artifacts.insert(key.clone());
            }
        }

        if let Some(downloads) = &vlib.downloads {
            if let Some(art) = &downloads.artifact {
                let rel = art
                    .path
                    .clone()
                    .or_else(|| maven_coords_to_path(&vlib.name).map(|(_, r)| r))
                    .ok_or_else(|| format!("Missing artifact path for {}", vlib.name))?;
                let local_path = libs_root.join(&rel);
                classpath_entries.push(local_path.clone());
                download_tasks.push((art.url.clone(), local_path, art.sha1.clone(), is_native_pkg));
            }
            if let Some(classifiers) = &downloads.classifiers {
                if let Some(natives_map) = &vlib.natives {
                    if let Some(raw_cls_key) = natives_map.get(os_name) {
                        let arch_bits = if cfg!(target_pointer_width = "64") { "64" } else { "32" };
                        let cls_key = raw_cls_key.replace("${arch}", arch_bits);
                        if let Some(nat_art) = classifiers.get(&cls_key) {
                            let rel = nat_art
                                .path
                                .clone()
                                .unwrap_or_else(|| format!("natives/{cls_key}.jar"));
                            let local_path = libs_root.join(&rel);
                            download_tasks.push((
                                nat_art.url.clone(),
                                local_path,
                                nat_art.sha1.clone(),
                                true,
                            ));
                        }
                    }
                }
            }
        }
    }

    let total_libs = download_tasks.len();
    emit_progress(app, "libraries", "Verifying & downloading libraries...", 0, total_libs, 32);

    let native_jars: std::sync::Mutex<Vec<PathBuf>> = std::sync::Mutex::new(Vec::new());
    let completed_libs = std::sync::atomic::AtomicUsize::new(0);

    let results: Vec<Result<(), String>> = stream::iter(download_tasks)
        .map(|(url, dest, sha1, extract_nat)| {
            let client = client.clone();
            let app = app.clone();
            let completed = &completed_libs;
            let native_jars = &native_jars;
            async move {
                download_verified(&client, &url, &dest, sha1.as_deref()).await?;
                if extract_nat {
                    if let Ok(mut guard) = native_jars.lock() {
                        guard.push(dest);
                    }
                }
                let done = completed.fetch_add(1, std::sync::atomic::Ordering::Relaxed) + 1;
                if done % 6 == 0 || done == total_libs {
                    let pct = 32 + ((done * 28) / total_libs.max(1)) as u8;
                    emit_progress(
                        &app,
                        "libraries",
                        &format!("Downloading libraries ({done}/{total_libs})..."),
                        done,
                        total_libs,
                        pct,
                    );
                }
                Ok(())
            }
        })
        .buffer_unordered(8)
        .collect()
        .await;

    for res in results {
        res?;
    }

    if let Ok(jars) = native_jars.lock() {
        for jar in jars.iter() {
            extract_natives_from_jar(jar, &natives_dir)?;
        }
    }

    // Download asset index & objects
    let assets_root = assets_dir()?;
    let index_path = assets_root
        .join("indexes")
        .join(format!("{}.json", vanilla_json.asset_index.id));
    download_verified(
        client,
        &vanilla_json.asset_index.url,
        &index_path,
        Some(&vanilla_json.asset_index.sha1),
    )
    .await?;

    let index_raw = fs::read_to_string(&index_path)
        .map_err(|e| format!("Failed reading asset index: {e}"))?;
    let asset_index_file: AssetIndexFile = serde_json::from_str(&index_raw)
        .map_err(|e| format!("Invalid asset index JSON: {e}"))?;

    let mut missing_assets: Vec<(String, PathBuf, String)> = Vec::new();
    for obj in asset_index_file.objects.values() {
        if obj.hash.len() < 2 {
            continue;
        }
        let prefix = &obj.hash[..2];
        let obj_path = assets_root.join("objects").join(prefix).join(&obj.hash);
        if !obj_path.exists() {
            let url = format!("https://resources.download.minecraft.net/{prefix}/{}", obj.hash);
            missing_assets.push((url, obj_path, obj.hash.clone()));
        }
    }

    let total_assets = missing_assets.len();
    if total_assets > 0 {
        emit_progress(
            app,
            "assets",
            &format!("Downloading game assets (0/{total_assets})..."),
            0,
            total_assets,
            62,
        );
        let done_assets = std::sync::atomic::AtomicUsize::new(0);
        let asset_results: Vec<Result<(), String>> = stream::iter(missing_assets)
            .map(|(url, dest, hash)| {
                let client = client.clone();
                let app = app.clone();
                let done_assets = &done_assets;
                async move {
                    download_verified(&client, &url, &dest, Some(&hash)).await?;
                    let done = done_assets.fetch_add(1, std::sync::atomic::Ordering::Relaxed) + 1;
                    if done % 25 == 0 || done == total_assets {
                        let pct = 62 + ((done * 26) / total_assets.max(1)) as u8;
                        emit_progress(
                            &app,
                            "assets",
                            &format!("Downloading game assets ({done}/{total_assets})..."),
                            done,
                            total_assets,
                            pct,
                        );
                    }
                    Ok(())
                }
            })
            .buffer_unordered(12)
            .collect()
            .await;

        for res in asset_results {
            res?;
        }
    } else {
        emit_progress(app, "assets", "Game assets verified.", 1, 1, 88);
    }

    classpath_entries.push(client_jar_path);
    let cp = classpath_entries
        .into_iter()
        .map(|p| p.to_string_lossy().to_string())
        .collect::<Vec<_>>()
        .join(classpath_separator());

    let mut extra_jvm = Vec::new();
    if let Some(args) = fabric_profile.arguments {
        if let Some(jvm) = args.jvm {
            for val in jvm {
                if let Some(s) = val.as_str() {
                    if !s.contains("${") {
                        extra_jvm.push(s.to_string());
                    }
                }
            }
        }
    }

    Ok(PreparedLaunch {
        java_bin,
        main_class: fabric_profile.main_class,
        classpath: cp,
        natives_dir,
        assets_root,
        asset_index: vanilla_json.asset_index.id,
        version_id: format!("fabric-loader-{loader_version}-{}", vanilla_json.id),
        jvm_args: extra_jvm,
    })
}
