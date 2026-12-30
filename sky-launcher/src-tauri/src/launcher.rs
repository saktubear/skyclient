use crate::config::{instance_dir, now_secs, InstanceProfile, LauncherSettings, MinecraftAccount};
use crate::crash::{analyze_crash, looks_like_crash};
use crate::discord_rpc::DiscordRpcManager;
use crate::minecraft::PreparedLaunch;
use serde::Serialize;
use std::collections::{HashMap, VecDeque};
use std::process::Stdio;
use std::sync::{Arc, Mutex as StdMutex};
use tauri::{AppHandle, Emitter, Manager};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tokio::sync::Mutex;

const MAX_CAPTURED_LINES: usize = 180;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GameExitEvent {
    pub instance_id: String,
    pub exit_code: i32,
}

fn push_line(buf: &mut VecDeque<String>, line: String) {
    if buf.len() >= MAX_CAPTURED_LINES {
        buf.pop_front();
    }
    buf.push_back(line);
}

pub fn kill_game_process(pid: u32) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        let status = std::process::Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/T", "/F"])
            .creation_flags(0x0800_0000)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .map_err(|e| format!("Failed to stop Minecraft process: {e}"))?;
        if !status.success() {
            return Err("Process may have already exited.".to_string());
        }
        return Ok(());
    }
    #[cfg(unix)]
    {
        let pid_str = pid.to_string();
        let _ = std::process::Command::new("kill")
            .args(["-TERM", &pid_str])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();

        for _ in 0..8 {
            std::thread::sleep(std::time::Duration::from_millis(60));
            let alive = std::process::Command::new("kill")
                .args(["-0", &pid_str])
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status()
                .map(|s| s.success())
                .unwrap_or(false);
            if !alive {
                return Ok(());
            }
        }

        let _ = std::process::Command::new("kill")
            .args(["-KILL", &pid_str])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
        return Ok(());
    }
    #[cfg(not(any(unix, windows)))]
    {
        let _ = pid;
        Err("Stopping games is not supported on this platform.".to_string())
    }
}

pub async fn spawn_minecraft(
    app: AppHandle,
    prepared: PreparedLaunch,
    settings: LauncherSettings,
    instance: InstanceProfile,
    account: MinecraftAccount,
    rpc: DiscordRpcManager,
    running_pids: Arc<StdMutex<HashMap<String, u32>>>,
) -> Result<(), String> {
    let game_dir = instance_dir(&instance.id)?;
    let launch_started_secs = now_secs();

    let mut cmd = Command::new(&prepared.java_bin);
    cmd.current_dir(&game_dir);
    cmd.stdout(Stdio::piped());
    cmd.stderr(Stdio::piped());

    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }

    #[cfg(target_os = "linux")]
    {
        let appdir = std::env::var("APPDIR").ok();
        for key in [
            "LD_LIBRARY_PATH",
            "LD_PRELOAD",
            "APPDIR",
            "APPIMAGE",
            "ARGV0",
            "OWD",
            "GTK_PATH",
            "GIO_MODULE_DIR",
            "GSETTINGS_SCHEMA_DIR",
            "QT_PLUGIN_PATH",
            "GDK_PIXBUF_MODULEDIR",
            "GDK_PIXBUF_MODULE_FILE",
            "PYTHONHOME",
            "PYTHONPATH",
        ] {
            cmd.env_remove(key);
        }
        if let Some(dir) = appdir.as_deref().filter(|d| !d.is_empty()) {
            for key in ["LIBGL_DRIVERS_PATH", "GBM_BACKENDS_PATH", "XDG_DATA_DIRS"] {
                if let Ok(val) = std::env::var(key) {
                    if val.contains(dir) {
                        let cleaned: Vec<&str> = val
                            .split(':')
                            .filter(|part| !part.is_empty() && !part.starts_with(dir))
                            .collect();
                        if cleaned.is_empty() {
                            cmd.env_remove(key);
                        } else {
                            cmd.env(key, cleaned.join(":"));
                        }
                    }
                }
            }
        }
    }

    let has_custom_xms = settings
        .jvm_args
        .split_whitespace()
        .any(|f| f.starts_with("-Xms"));
    cmd.arg(format!("-Xmx{}M", settings.ram_mb.max(1024)));
    if !has_custom_xms {
        cmd.arg("-Xms128M");
    }

    for flag in settings.jvm_args.split_whitespace() {
        cmd.arg(flag);
    }

    let uses_other_gc = settings.jvm_args.contains("UseZGC")
        || settings.jvm_args.contains("UseShenandoahGC")
        || settings.jvm_args.contains("UseParallelGC")
        || settings.jvm_args.contains("UseSerialGC");
    if prepared.java_major >= 17 && !uses_other_gc {
        for (needle, flag) in [
            ("UseG1GC", "-XX:+UseG1GC"),
            ("ParallelRefProcEnabled", "-XX:+ParallelRefProcEnabled"),
            ("MaxGCPauseMillis", "-XX:MaxGCPauseMillis=30"),
            ("UnlockExperimentalVMOptions", "-XX:+UnlockExperimentalVMOptions"),
            ("DisableExplicitGC", "-XX:+DisableExplicitGC"),
            ("G1NewSizePercent", "-XX:G1NewSizePercent=20"),
            ("G1ReservePercent", "-XX:G1ReservePercent=20"),
            ("G1HeapRegionSize", "-XX:G1HeapRegionSize=8M"),
            ("G1HeapWastePercent", "-XX:G1HeapWastePercent=5"),
            ("G1PeriodicGCInterval", "-XX:G1PeriodicGCInterval=15000"),
            ("UseStringDeduplication", "-XX:+UseStringDeduplication"),
        ] {
            if !settings.jvm_args.contains(needle) {
                cmd.arg(flag);
            }
        }
    }

    for flag in prepared.jvm_args {
        cmd.arg(flag);
    }

    cmd.arg(format!(
        "-Djava.library.path={}",
        prepared.natives_dir.to_string_lossy()
    ));
    cmd.arg("-Dminecraft.launcher.brand=SkyLauncher");
    cmd.arg("-Dminecraft.launcher.version=1.0.0");
    cmd.arg("-cp");
    cmd.arg(&prepared.classpath);
    cmd.arg(&prepared.main_class);

    cmd.arg("--username").arg(&account.username);
    cmd.arg("--version").arg(&prepared.version_id);
    cmd.arg("--gameDir").arg(game_dir.to_string_lossy().to_string());
    cmd.arg("--assetsDir").arg(prepared.assets_root.to_string_lossy().to_string());
    cmd.arg("--assetIndex").arg(&prepared.asset_index);
    cmd.arg("--uuid").arg(&account.uuid);
    cmd.arg("--accessToken").arg(&account.access_token);
    cmd.arg("--userType").arg(if account.account_type == "msa" { "msa" } else { "legacy" });
    cmd.arg("--versionType").arg(&instance.name);
    cmd.arg("--width").arg(settings.width.max(854).to_string());
    cmd.arg("--height").arg(settings.height.max(480).to_string());

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed starting Minecraft JVM: {e}"))?;

    let child_pid = child.id();
    if let Some(pid) = child_pid {
        if let Ok(mut pids) = running_pids.lock() {
            pids.insert(instance.id.clone(), pid);
        }
    }

    let captured: Arc<Mutex<VecDeque<String>>> = Arc::new(Mutex::new(VecDeque::new()));

    let stdout_task = child.stdout.take().map(|stdout| {
        let buf = Arc::clone(&captured);
        tokio::spawn(async move {
            let mut lines = BufReader::new(stdout).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let mut guard = buf.lock().await;
                push_line(&mut guard, line);
            }
        })
    });

    let stderr_task = child.stderr.take().map(|stderr| {
        let buf = Arc::clone(&captured);
        tokio::spawn(async move {
            let mut lines = BufReader::new(stderr).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let mut guard = buf.lock().await;
                push_line(&mut guard, line);
            }
        })
    });

    let instance_id = instance.id.clone();
    let instance_name = instance.name.clone();
    let mc_version = instance.mc_version.clone();
    let enabled_mods = instance.enabled_mods.clone();
    let current_ram_mb = settings.ram_mb;

    rpc.set_in_game(instance_name.clone(), mc_version.clone());
    let _ = app.emit("game-started", instance_id.clone());

    if settings.close_on_launch {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.minimize();
        }
    }
    crate::trim_windows_working_set();

    let app_handle = app.clone();
    tokio::spawn(async move {
        let exit_code = match child.wait().await {
            Ok(status) => status.code().unwrap_or(0),
            Err(_) => -1,
        };
        if let Some(task) = stdout_task {
            let _ = task.await;
        }
        if let Some(task) = stderr_task {
            let _ = task.await;
        }

        let lines: Vec<String> = {
            let guard = captured.lock().await;
            guard.iter().cloned().collect()
        };

        let any_still_running = if let Ok(mut pids) = running_pids.lock() {
            if let Some(pid) = child_pid {
                if pids.get(&instance_id).copied() == Some(pid) {
                    pids.remove(&instance_id);
                }
            } else {
                pids.remove(&instance_id);
            }
            !pids.is_empty()
        } else {
            false
        };

        if !any_still_running {
            rpc.set_in_launcher(instance_name.clone(), mc_version.clone());
        }

        if looks_like_crash(exit_code, &lines) {
            let report = analyze_crash(
                &instance_id,
                &instance_name,
                &mc_version,
                &enabled_mods,
                current_ram_mb,
                exit_code,
                launch_started_secs,
                &lines,
            );
            let _ = app_handle.emit("game-crashed", report);
        }

        let _ = app_handle.emit(
            "game-exited",
            GameExitEvent {
                instance_id,
                exit_code,
            },
        );
        if settings.close_on_launch {
            if let Some(window) = app_handle.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
            }
        }
    });

    Ok(())
}
