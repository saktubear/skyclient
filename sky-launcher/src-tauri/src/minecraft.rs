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
    pub java_major: u32,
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
    java_version: Option<JavaVersionInfo>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct JavaVersionInfo {
    major_version: u32,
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

const METADATA_CACHE_TTL_SECS: u64 = 24 * 60 * 60;

fn read_fresh_cached_text(path: &Path, max_age_secs: u64) -> Option<String> {
    let meta = fs::metadata(path).ok()?;
    if meta.len() == 0 {
        return None;
    }
    let modified = meta.modified().ok()?;
    let age = std::time::SystemTime::now().duration_since(modified).ok()?;
    if age.as_secs() <= max_age_secs {
        return fs::read_to_string(path).ok();
    }
    None
}

fn read_any_cached_text(path: &Path) -> Option<String> {
    let meta = fs::metadata(path).ok()?;
    if meta.len() == 0 {
        return None;
    }
    fs::read_to_string(path).ok()
}

fn file_non_empty(path: &Path) -> bool {
    fs::metadata(path).map(|m| m.is_file() && m.len() > 0).unwrap_or(false)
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

/// Fast-path for immutable versioned/content-addressed artifacts:
/// SHA-1 is verified strictly on every download, and warm launches skip re-reading
/// hundreds of megabytes from disk when the file is already present and non-empty.
async fn download_verified_fast(
    client: &Client,
    url: &str,
    dest: &Path,
    expected_sha1: Option<&str>,
) -> Result<(), String> {
    if file_non_empty(dest) {
        return Ok(());
    }
    download_verified(client, url, dest, expected_sha1).await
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

pub fn required_java_major(mc_version: &str, vanilla_java: Option<u32>) -> u32 {
    let clean = mc_version.trim();
    let first_num = clean
        .split(['.', '-', '_'])
        .next()
        .and_then(|s| s.parse::<u32>().ok());

    // Minecraft 26.x+ and its Fabric mods require Java 25 or newer.
    if matches!(first_num, Some(n) if n >= 26) {
        return vanilla_java.unwrap_or(25).max(25);
    }

    if let Some(v) = vanilla_java {
        if v > 0 {
            return v;
        }
    }

    let parts: Vec<u32> = clean
        .split(['.', '-', '_'])
        .filter_map(|s| s.parse::<u32>().ok())
        .collect();
    if parts.len() >= 2 && parts[0] == 1 {
        let minor = parts[1];
        let patch = parts.get(2).copied().unwrap_or(0);
        if minor >= 21 || (minor == 20 && patch >= 5) {
            return 21;
        }
        if minor >= 18 {
            return 17;
        }
        if minor == 17 {
            return 16;
        }
        return 8;
    }

    21
}

fn java_candidates() -> Vec<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();

    // Check managed runtimes first
    if let Ok(rt_dir) = runtimes_dir() {
        if let Ok(entries) = fs::read_dir(&rt_dir) {
            for entry in entries.flatten() {
                let p = entry.path();
                if cfg!(target_os = "windows") {
                    candidates.push(p.join("bin").join("javaw.exe"));
                    candidates.push(p.join("bin").join("java.exe"));
                } else {
                    candidates.push(p.join("bin").join("java"));
                    candidates.push(p.join("Contents").join("Home").join("bin").join("java"));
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
            let sdkman_root = PathBuf::from(&home).join(".sdkman/candidates/java");
            candidates.push(sdkman_root.join("current/bin/java"));
            if let Ok(entries) = fs::read_dir(&sdkman_root) {
                for entry in entries.flatten() {
                    candidates.push(entry.path().join("bin").join("java"));
                }
            }
        }
        candidates.push(PathBuf::from("/usr/bin/java"));
        candidates.push(PathBuf::from("java"));
    }

    #[cfg(target_os = "macos")]
    {
        if let Ok(entries) = fs::read_dir("/Library/Java/JavaVirtualMachines") {
            for entry in entries.flatten() {
                candidates.push(entry.path().join("Contents/Home/bin/java"));
            }
        }
        candidates.push(PathBuf::from("/usr/bin/java"));
        candidates.push(PathBuf::from("java"));
    }

    candidates
}

pub fn detect_best_java_for(min_major: u32) -> Option<String> {
    let mut found: Vec<(u32, String)> = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();

    for cand in java_candidates() {
        let str_path = cand.to_string_lossy().to_string();
        if !seen.insert(str_path.clone()) {
            continue;
        }
        if cand.is_absolute() && !cand.exists() {
            continue;
        }
        if let Some(major) = probe_java_binary(&str_path) {
            if major >= min_major {
                found.push((major, str_path));
            }
        }
    }

    // Prefer exact match first, then closest newer compatible runtime.
    found.sort_by_key(|(major, _)| (*major != min_major, *major));
    found.into_iter().next().map(|(_, path)| path)
}

pub fn detect_best_java() -> Option<String> {
    let mut found: Vec<(u32, String)> = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();

    for cand in java_candidates() {
        let str_path = cand.to_string_lossy().to_string();
        if !seen.insert(str_path.clone()) {
            continue;
        }
        if cand.is_absolute() && !cand.exists() {
            continue;
        }
        if let Some(major) = probe_java_binary(&str_path) {
            if major >= 21 {
                found.push((major, str_path));
            }
        }
    }

    found.sort_by(|a, b| b.0.cmp(&a.0));
    found.into_iter().next().map(|(_, path)| path)
}

async fn resolve_adoptium_download(client: &Client, target_major: u32) -> Result<(u32, String), String> {
    let os = if cfg!(target_os = "windows") {
        "windows"
    } else if cfg!(target_os = "macos") {
        "mac"
    } else {
        "linux"
    };
    let arch = if cfg!(target_arch = "aarch64") {
        "aarch64"
    } else {
        "x64"
    };

    let majors_to_try: Vec<u32> = if target_major >= 25 {
        vec![target_major, target_major + 1]
    } else {
        vec![target_major]
    };

    for major in majors_to_try {
        for image_type in ["jre", "jdk"] {
            let urls = [
                format!(
                    "https://api.adoptium.net/v3/assets/latest/{major}/hotspot?architecture={arch}&image_type={image_type}&os={os}"
                ),
                format!(
                    "https://api.adoptium.net/v3/assets/feature_releases/{major}/ga?architecture={arch}&image_type={image_type}&os={os}&page_size=1"
                ),
            ];

            for api_url in urls {
                let Ok(resp) = client.get(&api_url).send().await else {
                    continue;
                };
                if !resp.status().is_success() {
                    continue;
                }
                let Ok(assets) = resp.json::<Vec<AdoptiumAsset>>().await else {
                    continue;
                };
                if let Some(first) = assets.first() {
                    if !first.binary.package.link.is_empty() {
                        return Ok((major, first.binary.package.link.clone()));
                    }
                }
            }
        }
    }

    Err(format!(
        "No Adoptium Java {target_major}+ binary found for {os}/{arch}."
    ))
}

pub async fn install_managed_java(
    app: &AppHandle,
    client: &Client,
    target_major: u32,
) -> Result<String, String> {
    emit_progress(
        app,
        "java",
        &format!("Downloading managed Java {target_major} runtime..."),
        0,
        1,
        16,
    );

    let (resolved_major, download_url) = resolve_adoptium_download(client, target_major).await?;

    let rt_dir = runtimes_dir()?;
    let jre_root = rt_dir.join(format!("java-{resolved_major}"));
    if jre_root.exists() {
        let _ = fs::remove_dir_all(&jre_root);
    }
    fs::create_dir_all(&jre_root).map_err(|e| format!("Failed creating runtime dir: {e}"))?;

    let archive_bytes = client
        .get(&download_url)
        .send()
        .await
        .map_err(|e| format!("Failed downloading Java {resolved_major}: {e}"))?
        .error_for_status()
        .map_err(|e| format!("HTTP error downloading Java {resolved_major}: {e}"))?
        .bytes()
        .await
        .map_err(|e| format!("Failed reading Java {resolved_major} archive: {e}"))?;

    #[cfg(target_os = "windows")]
    {
        let reader = io::Cursor::new(&archive_bytes);
        let mut zip = zip::ZipArchive::new(reader).map_err(|e| format!("Invalid Java zip: {e}"))?;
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
                    .map_err(|e| format!("Failed writing Java file: {e}"))?;
                io::copy(&mut file, &mut out_file)
                    .map_err(|e| format!("Failed extracting Java file: {e}"))?;
            }
        }
        let javaw = jre_root.join("bin").join("javaw.exe");
        let java_bin = if javaw.exists() {
            javaw
        } else {
            jre_root.join("bin").join("java.exe")
        };
        if !java_bin.exists() {
            return Err(format!("Extracted Java {resolved_major} is missing bin/java.exe."));
        }
        Ok(java_bin.to_string_lossy().to_string())
    }

    #[cfg(target_os = "linux")]
    {
        use flate2::read::GzDecoder;
        use tar::Archive;

        let gz = GzDecoder::new(io::Cursor::new(&archive_bytes));
        let mut archive = Archive::new(gz);
        for entry in archive.entries().map_err(|e| format!("Invalid Java tar.gz: {e}"))? {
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
            entry.unpack(&out_path).map_err(|e| format!("Failed unpacking Java: {e}"))?;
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
        if !java_bin.exists() {
            return Err(format!("Extracted Java {resolved_major} is missing bin/java."));
        }
        Ok(java_bin.to_string_lossy().to_string())
    }

    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        Err("Unsupported OS for automatic Java provisioning.".to_string())
    }
}

pub async fn ensure_java_for(
    app: &AppHandle,
    client: &Client,
    configured_path: &str,
    min_major: u32,
) -> Result<(String, u32), String> {
    let trimmed = configured_path.trim();
    if !trimmed.is_empty() {
        if let Some(major) = probe_java_binary(trimmed) {
            if major >= min_major {
                return Ok((trimmed.to_string(), major));
            }
            emit_progress(
                app,
                "java",
                &format!(
                    "Configured Java {major} is too old; switching to Java {min_major}+..."
                ),
                0,
                1,
                14,
            );
        } else {
            emit_progress(
                app,
                "java",
                &format!(
                    "Configured Java path not found; resolving Java {min_major}+..."
                ),
                0,
                1,
                14,
            );
        }
    }

    if let Some(found) = detect_best_java_for(min_major) {
        let major = probe_java_binary(&found).unwrap_or(min_major);
        return Ok((found, major));
    }

    let installed = install_managed_java(app, client, min_major).await?;
    Ok((installed, min_major))
}

pub fn clear_version_natives(mc_version: &str) -> Result<(), String> {
    let natives_dir = versions_dir()?.join(mc_version).join("natives");
    if natives_dir.exists() {
        fs::remove_dir_all(&natives_dir)
            .map_err(|e| format!("Failed clearing natives cache: {e}"))?;
    }
    Ok(())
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
    let ver_dir = versions_dir()?.join(mc_version);
    fs::create_dir_all(&ver_dir).map_err(|e| format!("Failed creating version dir: {e}"))?;
    let ver_json_path = ver_dir.join(format!("{mc_version}.json"));

    let vanilla_json: VanillaVersionJson = if let Some(raw) = read_any_cached_text(&ver_json_path) {
        serde_json::from_str(&raw).map_err(|e| format!("Corrupt version JSON: {e}"))?
    } else {
        emit_progress(app, "manifest", &format!("Fetching Minecraft {mc_version} metadata..."), 0, 1, 8);
        let manifest_cache = versions_dir()?.join("version_manifest_v2.json");
        let manifest_raw = if let Some(cached) = read_fresh_cached_text(&manifest_cache, METADATA_CACHE_TTL_SECS) {
            cached
        } else {
            match client
                .get("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json")
                .send()
                .await
            {
                Ok(resp) => {
                    let raw = resp
                        .text()
                        .await
                        .map_err(|e| format!("Invalid Mojang manifest response: {e}"))?;
                    fs::write(&manifest_cache, &raw).ok();
                    raw
                }
                Err(e) => read_any_cached_text(&manifest_cache)
                    .ok_or_else(|| format!("Failed fetching Mojang version manifest: {e}"))?,
            }
        };
        let manifest: VersionManifest = serde_json::from_str(&manifest_raw)
            .map_err(|e| format!("Invalid Mojang manifest JSON: {e}"))?;

        let version_entry = manifest
            .versions
            .into_iter()
            .find(|v| v.id == mc_version)
            .ok_or_else(|| format!("Minecraft version {mc_version} was not found in Mojang manifest."))?;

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

    let needed_java = required_java_major(
        mc_version,
        vanilla_json.java_version.as_ref().map(|j| j.major_version),
    );
    emit_progress(
        app,
        "java",
        &format!("Checking Java {needed_java}+ runtime for Minecraft {mc_version}..."),
        0,
        1,
        13,
    );
    let (java_bin, java_major) = ensure_java_for(app, client, configured_java, needed_java).await?;

    // Download client jar (SHA-1 verified on download, instant existence check on warm launch)
    emit_progress(app, "client", &format!("Verifying Minecraft {mc_version} client jar..."), 0, 1, 20);
    let client_jar_path = ver_dir.join(format!("{mc_version}.jar"));
    download_verified_fast(
        client,
        &vanilla_json.downloads.client.url,
        &client_jar_path,
        vanilla_json.downloads.client.sha1.as_deref(),
    )
    .await?;

    // Resolve Fabric loader & profile (cached locally for 24h with offline fallback)
    emit_progress(app, "fabric", "Resolving Fabric Loader...", 0, 1, 26);
    let fabric_cache_path = ver_dir.join("fabric-profile.json");
    let fabric_loader_path = ver_dir.join("fabric-loader.txt");

    let (loader_version, fabric_profile): (String, FabricProfileJson) =
        if let (Some(cached_ver), Some(cached_prof)) = (
            read_fresh_cached_text(&fabric_loader_path, METADATA_CACHE_TTL_SECS),
            read_fresh_cached_text(&fabric_cache_path, METADATA_CACHE_TTL_SECS),
        ) {
            if let Ok(prof) = serde_json::from_str::<FabricProfileJson>(&cached_prof) {
                (cached_ver.trim().to_string(), prof)
            } else {
                fetch_and_cache_fabric(client, mc_version, &fabric_loader_path, &fabric_cache_path).await?
            }
        } else {
            match fetch_and_cache_fabric(client, mc_version, &fabric_loader_path, &fabric_cache_path).await {
                Ok(res) => res,
                Err(err) => {
                    if let (Some(stale_ver), Some(stale_prof)) = (
                        read_any_cached_text(&fabric_loader_path),
                        read_any_cached_text(&fabric_cache_path),
                    ) {
                        if let Ok(prof) = serde_json::from_str::<FabricProfileJson>(&stale_prof) {
                            (stale_ver.trim().to_string(), prof)
                        } else {
                            return Err(err);
                        }
                    } else {
                        return Err(err);
                    }
                }
            }
        };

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
                download_verified_fast(&client, &url, &dest, sha1.as_deref()).await?;
                if extract_nat {
                    if let Ok(mut guard) = native_jars.lock() {
                        guard.push(dest);
                    }
                }
                let done = completed.fetch_add(1, std::sync::atomic::Ordering::Relaxed) + 1;
                if done % 8 == 0 || done == total_libs {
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
        .buffer_unordered(16)
        .collect()
        .await;

    for res in results {
        res?;
    }

    if let Ok(jars) = native_jars.lock() {
        let mut stamp_parts: Vec<String> = jars
            .iter()
            .map(|p| {
                let name = p.file_name().and_then(|s| s.to_str()).unwrap_or_default();
                let len = fs::metadata(p).map(|m| m.len()).unwrap_or(0);
                format!("{name}:{len}")
            })
            .collect();
        stamp_parts.sort();
        let next_stamp = stamp_parts.join("\n");
        let stamp_path = natives_dir.join(".stamp");
        let current_stamp = fs::read_to_string(&stamp_path).unwrap_or_default();
        let natives_populated = fs::read_dir(&natives_dir)
            .map(|it| it.flatten().any(|e| {
                let n = e.file_name().to_string_lossy().to_string();
                n.ends_with(".dll") || n.ends_with(".so") || n.ends_with(".dylib")
            }))
            .unwrap_or(false);

        if current_stamp != next_stamp || !natives_populated {
            for jar in jars.iter() {
                extract_natives_from_jar(jar, &natives_dir)?;
            }
            let _ = fs::write(&stamp_path, &next_stamp);
        }
    }

    // Download asset index & objects
    let assets_root = assets_dir()?;
    let index_path = assets_root
        .join("indexes")
        .join(format!("{}.json", vanilla_json.asset_index.id));
    download_verified_fast(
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
                    download_verified_fast(&client, &url, &dest, Some(&hash)).await?;
                    let done = done_assets.fetch_add(1, std::sync::atomic::Ordering::Relaxed) + 1;
                    if done % 30 == 0 || done == total_assets {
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
            .buffer_unordered(24)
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
        java_major,
        main_class: fabric_profile.main_class,
        classpath: cp,
        natives_dir,
        assets_root,
        asset_index: vanilla_json.asset_index.id,
        version_id: format!("fabric-loader-{loader_version}-{}", vanilla_json.id),
        jvm_args: extra_jvm,
    })
}

async fn fetch_and_cache_fabric(
    client: &Client,
    mc_version: &str,
    loader_cache_path: &Path,
    profile_cache_path: &Path,
) -> Result<(String, FabricProfileJson), String> {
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

    let profile_raw = client
        .get(format!(
            "https://meta.fabricmc.net/v2/versions/loader/{mc_version}/{loader_version}/profile/json"
        ))
        .send()
        .await
        .map_err(|e| format!("Failed fetching Fabric profile: {e}"))?
        .text()
        .await
        .map_err(|e| format!("Failed reading Fabric profile JSON: {e}"))?;

    let profile: FabricProfileJson = serde_json::from_str(&profile_raw)
        .map_err(|e| format!("Invalid Fabric profile JSON: {e}"))?;

    fs::write(loader_cache_path, &loader_version).ok();
    fs::write(profile_cache_path, &profile_raw).ok();
    Ok((loader_version, profile))
}
