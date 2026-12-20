use crate::config::{instance_dir, save_config, LauncherConfig};
use crate::minecraft::{clear_version_natives, detect_best_java_for, install_managed_java};
use crate::mods::{install_custom_content, toggle_content_file};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use std::time::UNIX_EPOCH;
use tauri::AppHandle;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CrashReport {
    pub instance_id: String,
    pub instance_name: String,
    pub mc_version: String,
    pub exit_code: i32,
    pub category: String,
    pub title: String,
    pub summary: String,
    pub fix_label: Option<String>,
    pub can_auto_fix: bool,
    pub required_java: Option<u32>,
    pub target_mod_slug: Option<String>,
    pub ram_mb_target: Option<u32>,
    pub snippet: String,
    pub log_path: Option<String>,
}

pub fn looks_like_crash(exit_code: i32, captured_lines: &[String]) -> bool {
    if exit_code != 0 {
        return true;
    }
    captured_lines.iter().any(|line| {
        let lower = line.to_ascii_lowercase();
        lower.contains("incompatible mods found")
            || lower.contains("unsupportedclassversionerror")
            || lower.contains("minecraft crash report")
            || lower.contains("outofmemoryerror")
    })
}

fn parse_first_u32(s: &str) -> Option<u32> {
    let digits: String = s
        .trim_start()
        .chars()
        .take_while(|c| c.is_ascii_digit())
        .collect();
    if digits.is_empty() {
        None
    } else {
        digits.parse::<u32>().ok()
    }
}

fn extract_paren_mod_id(line: &str) -> Option<String> {
    let open = line.find('(')?;
    let rest = &line[open + 1..];
    let close = rest.find(')')?;
    let id = rest[..close].trim().to_ascii_lowercase();
    if id.is_empty()
        || !id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return None;
    }
    Some(id)
}

fn map_modid_to_slug(mod_id: &str) -> String {
    match mod_id.to_ascii_lowercase().as_str() {
        "fabric" | "fabric-api" | "fabric_api" => "fabric-api".to_string(),
        "cloth-config" | "cloth-config2" | "cloth_config" => "cloth-config".to_string(),
        "yet_another_config_lib_v3" | "yacl" => "yacl".to_string(),
        "ferritecore" => "ferrite-core".to_string(),
        "sodium-extra" => "sodium-extra".to_string(),
        "reeses-sodium-options" => "reeses-sodium-options".to_string(),
        other => other.replace('_', "-"),
    }
}

fn is_protected_mod_id(id: &str) -> bool {
    matches!(
        id,
        "minecraft" | "java" | "fabricloader" | "fabric" | "fabric-api" | "sky-client" | "skyclient"
    )
}

fn extract_required_java(text: &str) -> Option<u32> {
    let mut best: Option<u32> = None;

    for line in text.lines() {
        let lower = line.to_ascii_lowercase();

        // Pattern: "Replace 'OpenJDK 64-Bit Server VM' (java) 21 with version 25 or later."
        if lower.contains("replace ") && (lower.contains("(java)") || lower.contains("openjdk")) {
            if let Some(idx) = lower.find("with version ") {
                if let Some(ver) = parse_first_u32(&line[idx + "with version ".len()..]) {
                    best = Some(best.map_or(ver, |b| b.max(ver)));
                }
            }
        }

        // Pattern: "Mod '...' requires version 25 or later of 'OpenJDK 64-Bit Server VM' (java)"
        if lower.contains("requires version ")
            && (lower.contains("(java)") || lower.contains("openjdk") || lower.contains("of java"))
        {
            if let Some(idx) = lower.find("requires version ") {
                if let Some(ver) = parse_first_u32(&line[idx + "requires version ".len()..]) {
                    best = Some(best.map_or(ver, |b| b.max(ver)));
                }
            }
        }

        // Pattern: "UnsupportedClassVersionError ... class file version 69.0"
        if lower.contains("class file version ") {
            if let Some(idx) = lower.find("class file version ") {
                if let Some(class_ver) =
                    parse_first_u32(&line[idx + "class file version ".len()..])
                {
                    let java_ver = match class_ver {
                        69.. => 25,
                        65..=68 => 21,
                        61..=64 => 17,
                        60 => 16,
                        52..=59 => 8,
                        _ => 21,
                    };
                    best = Some(best.map_or(java_ver, |b| b.max(java_ver)));
                }
            }
        }
    }

    best
}

fn extract_missing_mod_slug(text: &str) -> Option<String> {
    let lower_all = text.to_ascii_lowercase();
    if lower_all.contains("could not find required mod: fabric")
        || (lower_all.contains("install fabric api") && !lower_all.contains("with version"))
        || lower_all.contains("requires any version of 'fabric api'")
        || lower_all.contains("(fabric-api)")
            && lower_all.contains("which is missing")
    {
        return Some("fabric-api".to_string());
    }

    for line in text.lines() {
        let lower = line.to_ascii_lowercase();
        if lower.contains("which is missing") || lower.contains("requires any version of") {
            if let Some(id) = extract_paren_mod_id(line) {
                if !matches!(id.as_str(), "minecraft" | "java" | "fabricloader") {
                    return Some(map_modid_to_slug(&id));
                }
            }
        }
        if let Some(idx) = lower.find("could not find required mod: ") {
            let tail = line[idx + "could not find required mod: ".len()..].trim();
            let raw_id: String = tail
                .chars()
                .take_while(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
                .collect();
            if !raw_id.is_empty() && !matches!(raw_id.as_str(), "minecraft" | "java" | "fabricloader")
            {
                return Some(map_modid_to_slug(&raw_id));
            }
        }
    }

    None
}

fn extract_conflicting_mod_slug(text: &str, enabled_mods: &[String]) -> Option<String> {
    for line in text.lines() {
        let lower = line.to_ascii_lowercase();
        if lower.contains("is incompatible with")
            || lower.contains("breaks ")
            || lower.contains("remove '")
            || lower.contains("remove mod ")
        {
            if let Some(id) = extract_paren_mod_id(line) {
                let mapped = map_modid_to_slug(&id);
                if !is_protected_mod_id(&id) && !is_protected_mod_id(&mapped) {
                    if enabled_mods.iter().any(|m| {
                        m.eq_ignore_ascii_case(&id) || m.eq_ignore_ascii_case(&mapped)
                    }) {
                        return Some(mapped);
                    }
                    // Fallback to the mod id mentioned after "Remove"
                    if lower.contains("remove '") || lower.contains("remove mod ") {
                        return Some(mapped);
                    }
                }
            }
        }
    }
    None
}

fn read_recent_file_tail(path: &Path, max_lines: usize) -> Option<String> {
    let raw = fs::read_to_string(path).ok()?;
    let lines: Vec<&str> = raw.lines().collect();
    let start = lines.len().saturating_sub(max_lines);
    Some(lines[start..].join("\n"))
}

fn read_crash_report_head_and_tail(
    path: &Path,
    head_lines: usize,
    tail_lines: usize,
) -> Option<String> {
    let raw = fs::read_to_string(path).ok()?;
    let lines: Vec<&str> = raw.lines().collect();
    if lines.len() <= head_lines + tail_lines {
        return Some(lines.join("\n"));
    }
    let mut out = Vec::with_capacity(head_lines + tail_lines + 1);
    out.extend_from_slice(&lines[..head_lines]);
    out.push("...");
    out.extend_from_slice(&lines[lines.len().saturating_sub(tail_lines)..]);
    Some(out.join("\n"))
}

fn read_recent_crash_artifacts(
    game_dir: &Path,
    launch_started_secs: u64,
) -> (Option<String>, Option<String>) {
    let min_time = launch_started_secs.saturating_sub(5);
    let mut best_crash: Option<(u64, String, String)> = None;

    let crash_dir = game_dir.join("crash-reports");
    if let Ok(entries) = fs::read_dir(&crash_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|e| e.to_str()) != Some("txt") {
                continue;
            }
            let modified = entry
                .metadata()
                .ok()
                .and_then(|m| m.modified().ok())
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_secs())
                .unwrap_or(0);
            if modified < min_time {
                continue;
            }
            if let Some(content) = read_crash_report_head_and_tail(&path, 100, 80) {
                if best_crash
                    .as_ref()
                    .map(|(ts, _, _)| modified > *ts)
                    .unwrap_or(true)
                {
                    best_crash = Some((modified, path.to_string_lossy().to_string(), content));
                }
            }
        }
    }

    if let Some((_, path, text)) = best_crash {
        return (Some(path), Some(text));
    }

    let latest_log = game_dir.join("logs").join("latest.log");
    if latest_log.exists() {
        let modified = fs::metadata(&latest_log)
            .ok()
            .and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or(0);
        if modified >= min_time {
            if let Some(content) = read_recent_file_tail(&latest_log, 160) {
                return (Some(latest_log.to_string_lossy().to_string()), Some(content));
            }
        }
    }

    (None, None)
}

fn build_snippet(combined: &str) -> String {
    let lines: Vec<&str> = combined
        .lines()
        .map(str::trim_end)
        .filter(|l| !l.trim().is_empty())
        .collect();

    if lines.is_empty() {
        return "No error details were printed before the game closed.".to_string();
    }

    // Prefer the top of a crash report or the key error/exception lines over System Details boilerplate
    let marker = lines
        .iter()
        .position(|l| {
            let low = l.to_ascii_lowercase();
            low.contains("---- minecraft crash report ----")
                || low.starts_with("description:")
                || low.contains("incompatible mods found")
                || low.contains("unsupportedclassversionerror")
                || low.contains("outofmemoryerror")
                || low.contains("could not find required mod")
                || low.contains("mixinapplyerror")
                || low.contains("noclassdeffounderror")
                || low.contains("nosuchmethoderror")
                || low.contains("exception in thread")
                || low.contains("caused by:")
                || low.contains("sdl error")
                || low.contains("glfw error")
        })
        .or_else(|| {
            lines.iter().position(|l| {
                let low = l.to_ascii_lowercase();
                low.contains("/error]")
                    || low.contains("/fatal]")
                    || low.contains("fatal")
                    || low.contains("java.lang.")
            })
        });

    let slice = if let Some(idx) = marker {
        let mut end = (idx + 24).min(lines.len());
        if let Some(sys_rel) = lines[idx..end]
            .iter()
            .position(|l| l.to_ascii_lowercase().contains("-- system details --"))
        {
            if sys_rel >= 4 {
                end = idx + sys_rel;
            }
        }
        &lines[idx..end]
    } else {
        let start = lines.len().saturating_sub(24);
        &lines[start..]
    };

    let joined = slice.join("\n");
    if joined.chars().count() > 2200 {
        joined.chars().take(2200).collect()
    } else {
        joined
    }
}

pub fn analyze_crash(
    instance_id: &str,
    instance_name: &str,
    mc_version: &str,
    enabled_mods: &[String],
    current_ram_mb: u32,
    exit_code: i32,
    launch_started_secs: u64,
    captured_lines: &[String],
) -> CrashReport {
    let game_dir = instance_dir(instance_id).ok();
    let (log_path, file_text) = game_dir
        .as_deref()
        .map(|d| read_recent_crash_artifacts(d, launch_started_secs))
        .unwrap_or((None, None));

    let captured_text = captured_lines.join("\n");
    let combined = match file_text {
        Some(ref f) if !captured_text.is_empty() => format!("{captured_text}\n\n{f}"),
        Some(ref f) => f.clone(),
        None => captured_text,
    };

    let snippet = build_snippet(&combined);
    let lower = combined.to_ascii_lowercase();

    // 1. Java version mismatch (e.g. MC 26.3 / Fabric mods requiring Java 25+)
    if let Some(req_java) = extract_required_java(&combined) {
        return CrashReport {
            instance_id: instance_id.to_string(),
            instance_name: instance_name.to_string(),
            mc_version: mc_version.to_string(),
            exit_code,
            category: "java-version".to_string(),
            title: format!("Java {req_java}+ required"),
            summary: format!(
                "{instance_name} ({mc_version}) needs Java {req_java} or newer, but launched with an older Java runtime. Sky Launcher can clear any pinned Java path and install Java {req_java} automatically."
            ),
            fix_label: Some(format!("Install Java {req_java} & Relaunch")),
            can_auto_fix: true,
            required_java: Some(req_java),
            target_mod_slug: None,
            ram_mb_target: None,
            snippet,
            log_path,
        };
    }

    // 2. Out of memory
    if lower.contains("outofmemoryerror") || exit_code == 137 || exit_code == -9 {
        let target_ram = (current_ram_mb.saturating_add(1024)).clamp(4096, 8192);
        let can_bump = target_ram > current_ram_mb;
        return CrashReport {
            instance_id: instance_id.to_string(),
            instance_name: instance_name.to_string(),
            mc_version: mc_version.to_string(),
            exit_code,
            category: "out-of-memory".to_string(),
            title: "Out of memory".to_string(),
            summary: if can_bump {
                format!(
                    "Minecraft ran out of RAM at {} MB. Sky Launcher can raise memory allocation to {} MB and relaunch.",
                    current_ram_mb, target_ram
                )
            } else {
                format!(
                    "Minecraft ran out of RAM at {} MB. Try disabling heavy mods or increasing RAM in Settings.",
                    current_ram_mb
                )
            },
            fix_label: if can_bump {
                Some(format!("Raise RAM to {} GB & Relaunch", target_ram / 1024))
            } else {
                None
            },
            can_auto_fix: can_bump,
            required_java: None,
            target_mod_slug: None,
            ram_mb_target: if can_bump { Some(target_ram) } else { None },
            snippet,
            log_path,
        };
    }

    // 3. Missing required dependency (e.g., Fabric API)
    if let Some(slug) = extract_missing_mod_slug(&combined) {
        return CrashReport {
            instance_id: instance_id.to_string(),
            instance_name: instance_name.to_string(),
            mc_version: mc_version.to_string(),
            exit_code,
            category: "missing-dependency".to_string(),
            title: format!("Missing required mod: {slug}"),
            summary: format!(
                "One or more installed mods require '{slug}' to run. Sky Launcher can install the compatible {mc_version} build from Modrinth and relaunch."
            ),
            fix_label: Some(format!("Install {slug} & Relaunch")),
            can_auto_fix: true,
            required_java: None,
            target_mod_slug: Some(slug),
            ram_mb_target: None,
            snippet,
            log_path,
        };
    }

    // 4. Mod conflict / incompatible mod
    if let Some(slug) = extract_conflicting_mod_slug(&combined, enabled_mods) {
        return CrashReport {
            instance_id: instance_id.to_string(),
            instance_name: instance_name.to_string(),
            mc_version: mc_version.to_string(),
            exit_code,
            category: "mod-conflict".to_string(),
            title: format!("Incompatible mod: {slug}"),
            summary: format!(
                "Fabric detected a conflict involving '{slug}'. Sky Launcher can disable '{slug}' in this profile and relaunch safely."
            ),
            fix_label: Some(format!("Disable {slug} & Relaunch")),
            can_auto_fix: true,
            required_java: None,
            target_mod_slug: Some(slug),
            ram_mb_target: None,
            snippet,
            log_path,
        };
    }

    // 5. Corrupt natives or zip header
    if lower.contains("unsatisfiedlinkerror")
        || lower.contains("invalid cen header")
        || lower.contains("zip end header not found")
    {
        return CrashReport {
            instance_id: instance_id.to_string(),
            instance_name: instance_name.to_string(),
            mc_version: mc_version.to_string(),
            exit_code,
            category: "corrupt-native-or-lib".to_string(),
            title: "Corrupted native library cache".to_string(),
            summary: format!(
                "A native library for Minecraft {mc_version} appears damaged or incomplete. Sky Launcher can clear the natives cache and re-extract clean files on relaunch."
            ),
            fix_label: Some("Repair Natives & Relaunch".to_string()),
            can_auto_fix: true,
            required_java: None,
            target_mod_slug: None,
            ram_mb_target: None,
            snippet,
            log_path,
        };
    }

    // 6. Fabric Loader version requirement
    if lower.contains("fabricloader") && lower.contains("requires version") {
        return CrashReport {
            instance_id: instance_id.to_string(),
            instance_name: instance_name.to_string(),
            mc_version: mc_version.to_string(),
            exit_code,
            category: "fabric-loader-version".to_string(),
            title: "Fabric Loader mismatch".to_string(),
            summary: "A mod requires a newer Fabric Loader version than currently selected. Relaunching fetches the latest compatible Fabric Loader from Fabric Meta.".to_string(),
            fix_label: None,
            can_auto_fix: false,
            required_java: None,
            target_mod_slug: None,
            ram_mb_target: None,
            snippet,
            log_path,
        };
    }

    // 7. Sky Client incompatibility / linkage error on newer Minecraft versions (e.g. 26.x unobfuscated)
    let mentions_sky_client = lower.contains("com.skyclient")
        || lower.contains("skyclient")
        || lower.contains("sky-client");
    let has_linkage_or_mixin_error = lower.contains("noclassdeffounderror")
        || lower.contains("nosuchmethoderror")
        || lower.contains("nosuchfielderror")
        || lower.contains("incompatibleclasschangeerror")
        || lower.contains("mixinapplyerror")
        || lower.contains("invalidinjections")
        || lower.contains("invalidinjectionexception")
        || lower.contains("classnotfoundexception")
        || lower.contains("abstractmethoderror")
        || lower.contains("linkageerror");
    let sky_client_enabled = enabled_mods.iter().any(|m| m.eq_ignore_ascii_case("sky-client"));
    let is_intermediary_mismatch = lower.contains("net/minecraft/class_")
        || lower.contains("net.minecraft.class_");
    if mentions_sky_client && has_linkage_or_mixin_error && (sky_client_enabled || is_intermediary_mismatch) {
        let summary = if is_intermediary_mismatch {
            format!(
                "Minecraft {mc_version} uses unobfuscated classes, while the current Sky Client jar targets obfuscated 1.21.x mappings. Sky Launcher can disable Sky Client in this profile and relaunch cleanly."
            )
        } else {
            format!(
                "Sky Client hit a mixin or class error while starting Minecraft {mc_version}. Sky Launcher can disable Sky Client in this profile and relaunch cleanly."
            )
        };
        return CrashReport {
            instance_id: instance_id.to_string(),
            instance_name: instance_name.to_string(),
            mc_version: mc_version.to_string(),
            exit_code,
            category: "sky-client-incompatible".to_string(),
            title: format!("Sky Client isn't compatible with Minecraft {mc_version} yet"),
            summary,
            fix_label: Some("Disable Sky Client & Relaunch".to_string()),
            can_auto_fix: true,
            required_java: None,
            target_mod_slug: Some("sky-client".to_string()),
            ram_mb_target: None,
            snippet,
            log_path,
        };
    }

    // 8. Graphics / window initialization failure (common with SDL / LWJGL 3.4+ / Mesa / AppImage)
    if lower.contains("window size: <not initialized>")
        || lower.contains("graphics device: <none>")
        || lower.contains("no renderer available")
        || lower.contains("could not initialize sdl")
        || lower.contains("sdl error")
        || lower.contains("glfw error")
        || lower.contains("pixel format not accelerated")
        || lower.contains("failed to create window")
        || lower.contains("glx error")
        || lower.contains("glxcreatecontext")
        || lower.contains("wgl error")
        || lower.contains("wglcreatecontext")
    {
        return CrashReport {
            instance_id: instance_id.to_string(),
            instance_name: instance_name.to_string(),
            mc_version: mc_version.to_string(),
            exit_code,
            category: "graphics-init".to_string(),
            title: "Graphics / window failed to initialize".to_string(),
            summary: format!(
                "Minecraft {mc_version} closed before creating a graphics renderer (SDL/LWJGL/OpenGL). Check the error lines at the top of the log below—if you're on Linux, make sure your GPU/Mesa drivers are up to date and launch with isolated system libraries."
            ),
            fix_label: None,
            can_auto_fix: false,
            required_java: None,
            target_mod_slug: None,
            ram_mb_target: None,
            snippet,
            log_path,
        };
    }

    // 9. Unknown crash fallback
    CrashReport {
        instance_id: instance_id.to_string(),
        instance_name: instance_name.to_string(),
        mc_version: mc_version.to_string(),
        exit_code,
        category: "unknown".to_string(),
        title: format!("{instance_name} crashed (exit {exit_code})"),
        summary: "Minecraft closed unexpectedly. Check the error log below or open the instance folder to inspect crash-reports.".to_string(),
        fix_label: None,
        can_auto_fix: false,
        required_java: None,
        target_mod_slug: None,
        ram_mb_target: None,
        snippet,
        log_path,
    }
}

pub async fn apply_crash_fix(
    app: &AppHandle,
    http: &Client,
    config_mutex: &tokio::sync::Mutex<LauncherConfig>,
    report: &CrashReport,
) -> Result<String, String> {
    match report.category.as_str() {
        "java-version" => {
            let needed = report.required_java.unwrap_or(25);
            {
                let mut cfg = config_mutex.lock().await;
                cfg.settings.java_path.clear();
                save_config(&cfg)?;
            }
            if let Some(existing) = detect_best_java_for(needed) {
                return Ok(format!(
                    "Cleared outdated Java setting and switched to detected Java {needed}+ ({existing})."
                ));
            }
            let installed = install_managed_java(app, http, needed).await?;
            Ok(format!(
                "Installed managed Java {needed}+ runtime ({installed}) and cleared outdated Java path."
            ))
        }
        "missing-dependency" => {
            let slug = report
                .target_mod_slug
                .clone()
                .ok_or_else(|| "Missing dependency slug was not detected.".to_string())?;
            install_custom_content(
                http,
                &report.instance_id,
                &report.mc_version,
                &slug,
                &slug,
                "Auto-installed to resolve a crash dependency.",
                "mod",
                None,
            )
            .await?;
            let mut cfg = config_mutex.lock().await;
            if let Some(inst) = cfg
                .instances
                .iter_mut()
                .find(|i| i.id == report.instance_id)
            {
                if !inst.enabled_mods.iter().any(|m| m.eq_ignore_ascii_case(&slug)) {
                    inst.enabled_mods.push(slug.clone());
                }
            }
            save_config(&cfg)?;
            Ok(format!(
                "Installed '{slug}' for Minecraft {} from Modrinth.",
                report.mc_version
            ))
        }
        "mod-conflict" => {
            let slug = report
                .target_mod_slug
                .clone()
                .ok_or_else(|| "Conflicting mod slug was not detected.".to_string())?;
            if is_protected_mod_id(&slug) {
                return Err(format!("Refused to disable core mod '{slug}'."));
            }
            let mut cfg = config_mutex.lock().await;
            if let Some(inst) = cfg
                .instances
                .iter_mut()
                .find(|i| i.id == report.instance_id)
            {
                inst.enabled_mods.retain(|m| !m.eq_ignore_ascii_case(&slug));
            }
            let _ = toggle_content_file(&report.instance_id, &slug, false);
            save_config(&cfg)?;
            Ok(format!("Disabled conflicting mod '{slug}' in this profile."))
        }
        "out-of-memory" => {
            let mut cfg = config_mutex.lock().await;
            let target = report
                .ram_mb_target
                .unwrap_or_else(|| (cfg.settings.ram_mb.saturating_add(1024)).clamp(4096, 8192));
            cfg.settings.ram_mb = target;
            save_config(&cfg)?;
            Ok(format!(
                "Increased memory allocation to {} MB ({} GB).",
                target,
                target / 1024
            ))
        }
        "corrupt-native-or-lib" => {
            clear_version_natives(&report.mc_version)?;
            Ok(format!(
                "Cleared native library cache for Minecraft {}. Clean natives will be extracted on relaunch.",
                report.mc_version
            ))
        }
        "sky-client-incompatible" => {
            {
                let mut cfg = config_mutex.lock().await;
                if let Some(inst) = cfg
                    .instances
                    .iter_mut()
                    .find(|i| i.id == report.instance_id)
                {
                    inst.include_sky_client = false;
                    inst.enabled_mods
                        .retain(|m| !m.eq_ignore_ascii_case("sky-client"));
                }
                save_config(&cfg)?;
            }
            let _ = toggle_content_file(&report.instance_id, "sky-client", false);
            if let Ok(inst_dir) = instance_dir(&report.instance_id) {
                let mods_dir = inst_dir.join("mods");
                if let Ok(entries) = fs::read_dir(&mods_dir) {
                    for entry in entries.flatten() {
                        let path = entry.path();
                        let name = path
                            .file_name()
                            .and_then(|n| n.to_str())
                            .unwrap_or("")
                            .to_ascii_lowercase();
                        if name.starts_with("sky-client") && name.ends_with(".jar") {
                            let disabled = path.with_file_name(format!(
                                "{}.disabled",
                                path.file_name()
                                    .and_then(|n| n.to_str())
                                    .unwrap_or("sky-client.jar")
                            ));
                            let _ = fs::rename(&path, &disabled);
                        }
                    }
                }
            }
            Ok(format!(
                "Disabled Sky Client for Minecraft {} so this profile can launch cleanly.",
                report.mc_version
            ))
        }
        _ => Err("This crash does not have an automatic fix available yet.".to_string()),
    }
}
