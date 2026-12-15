use crate::config::{instance_dir, InstanceProfile, LauncherSettings, MinecraftAccount};
use crate::discord_rpc::DiscordRpcManager;
use crate::minecraft::PreparedLaunch;
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use tokio::process::Command;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GameExitEvent {
    pub instance_id: String,
    pub exit_code: i32,
}

pub async fn spawn_minecraft(
    app: AppHandle,
    prepared: PreparedLaunch,
    settings: LauncherSettings,
    instance: InstanceProfile,
    account: MinecraftAccount,
    rpc: DiscordRpcManager,
) -> Result<(), String> {
    let game_dir = instance_dir(&instance.id)?;

    let mut cmd = Command::new(&prepared.java_bin);
    cmd.current_dir(&game_dir);

    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }

    cmd.arg(format!("-Xmx{}M", settings.ram_mb.max(1024)));
    cmd.arg("-Xms512M");

    for flag in settings.jvm_args.split_whitespace() {
        cmd.arg(flag);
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

    let instance_id = instance.id.clone();
    let instance_name = instance.name.clone();
    let mc_version = instance.mc_version.clone();
    let has_sky_client = instance.pinned || instance.include_sky_client;

    rpc.set_in_game(instance_name.clone(), mc_version.clone(), has_sky_client);
    let _ = app.emit("game-started", instance_id.clone());

    if settings.close_on_launch {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.minimize();
        }
    }

    let app_handle = app.clone();
    tokio::spawn(async move {
        let exit_code = match child.wait().await {
            Ok(status) => status.code().unwrap_or(0),
            Err(_) => -1,
        };
        rpc.set_in_launcher(instance_name, mc_version);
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
