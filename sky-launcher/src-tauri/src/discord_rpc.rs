use serde_json::{json, Value};
use std::io::{Read, Write};
use std::sync::{Arc, Mutex};
#[cfg(unix)]
use std::time::Duration;
use uuid::Uuid;

const SKY_CLIENT_WEBSITE_URL: &str =
    "https://ais-pre-6pierlnoes5gmvsb73pwtd-952215342183.asia-northeast1.run.app";
const DEFAULT_ICON_URL: &str =
    "https://cdn.discordapp.com/app-icons/1582252277366915170/3d6c8795a56fa2d28c8246b533279582.png?size=512";

enum PipeStream {
    #[cfg(unix)]
    Unix(std::os::unix::net::UnixStream),
    #[cfg(windows)]
    Win(std::fs::File),
}

impl Read for PipeStream {
    fn read(&mut self, buf: &mut [u8]) -> std::io::Result<usize> {
        match self {
            #[cfg(unix)]
            PipeStream::Unix(s) => s.read(buf),
            #[cfg(windows)]
            PipeStream::Win(f) => f.read(buf),
        }
    }
}

impl Write for PipeStream {
    fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
        match self {
            #[cfg(unix)]
            PipeStream::Unix(s) => s.write(buf),
            #[cfg(windows)]
            PipeStream::Win(f) => f.write(buf),
        }
    }

    fn flush(&mut self) -> std::io::Result<()> {
        match self {
            #[cfg(unix)]
            PipeStream::Unix(s) => s.flush(),
            #[cfg(windows)]
            PipeStream::Win(f) => f.flush(),
        }
    }
}

#[cfg(unix)]
fn open_discord_pipe() -> Option<PipeStream> {
    use std::os::unix::net::UnixStream;
    use std::path::PathBuf;

    let mut dirs: Vec<PathBuf> = Vec::new();
    if let Some(xdg) = std::env::var_os("XDG_RUNTIME_DIR") {
        let base = PathBuf::from(xdg);
        dirs.push(base.clone());
        dirs.push(base.join("app/com.discordapp.Discord"));
        dirs.push(base.join("app/com.discordapp.DiscordPTB"));
        dirs.push(base.join("app/com.discordapp.DiscordCanary"));
        dirs.push(base.join("app/dev.vencord.Vesktop"));
        dirs.push(base.join("app/io.github.vencord.Vesktop"));
        dirs.push(base.join("snap.discord"));
    }
    for var in ["TMPDIR", "TMP", "TEMP"] {
        if let Some(val) = std::env::var_os(var) {
            dirs.push(PathBuf::from(val));
        }
    }
    dirs.push(PathBuf::from("/tmp"));

    for dir in dirs {
        for idx in 0..10 {
            let candidate = dir.join(format!("discord-ipc-{idx}"));
            if let Ok(stream) = UnixStream::connect(&candidate) {
                let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
                let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));
                return Some(PipeStream::Unix(stream));
            }
        }
    }
    None
}

#[cfg(windows)]
fn open_discord_pipe() -> Option<PipeStream> {
    use std::fs::OpenOptions;

    for idx in 0..10 {
        let pipe_path = format!(r"\\.\pipe\discord-ipc-{idx}");
        if let Ok(file) = OpenOptions::new().read(true).write(true).open(&pipe_path) {
            return Some(PipeStream::Win(file));
        }
    }
    None
}

#[cfg(not(any(unix, windows)))]
fn open_discord_pipe() -> Option<PipeStream> {
    None
}

fn write_frame(stream: &mut PipeStream, opcode: u32, payload: &Value) -> Result<(), String> {
    let body = serde_json::to_vec(payload).map_err(|e| e.to_string())?;
    let len = body.len() as u32;
    let mut packet = Vec::with_capacity(8 + body.len());
    packet.extend_from_slice(&opcode.to_le_bytes());
    packet.extend_from_slice(&len.to_le_bytes());
    packet.extend_from_slice(&body);
    stream.write_all(&packet).map_err(|e| e.to_string())?;
    stream.flush().map_err(|e| e.to_string())
}

fn read_frame(stream: &mut PipeStream) -> Result<(u32, Value), String> {
    let mut header = [0u8; 8];
    stream.read_exact(&mut header).map_err(|e| e.to_string())?;
    let opcode = u32::from_le_bytes([header[0], header[1], header[2], header[3]]);
    let len = u32::from_le_bytes([header[4], header[5], header[6], header[7]]) as usize;
    if len > 1024 * 1024 {
        return Err("Discord IPC frame exceeded size limit".to_string());
    }
    let mut body = vec![0u8; len];
    stream.read_exact(&mut body).map_err(|e| e.to_string())?;
    let val: Value = serde_json::from_slice(&body).map_err(|e| e.to_string())?;
    Ok((opcode, val))
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PresenceSnapshot {
    pub enabled: bool,
    pub app_id: String,
    pub details: String,
    pub state_text: String,
}

struct RpcInner {
    stream: Option<PipeStream>,
    connected_app_id: String,
    desired: PresenceSnapshot,
    icon_url: String,
}

#[derive(Clone)]
pub struct DiscordRpcManager {
    inner: Arc<Mutex<RpcInner>>,
}

fn resolve_app_id(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        crate::config::DEFAULT_DISCORD_APP_ID.to_string()
    } else {
        trimmed.to_string()
    }
}

fn format_version_state(mc_version: &str) -> String {
    let clean = mc_version.trim();
    if clean.is_empty() {
        "Minecraft".to_string()
    } else {
        format!("Minecraft {clean}")
    }
}

fn build_activity_payload(
    details: &str,
    state_text: &str,
    icon_url: &str,
    include_button: bool,
) -> Value {
    let mut activity = json!({
        "details": details,
        "state": state_text,
        "assets": {
            "large_image": icon_url,
            "large_text": "Sky Client"
        }
    });

    if include_button {
        activity["buttons"] = json!([
            {
                "label": "Get Sky Client",
                "url": SKY_CLIENT_WEBSITE_URL
            }
        ]);
    }

    json!({
        "cmd": "SET_ACTIVITY",
        "args": {
            "pid": std::process::id(),
            "activity": activity
        },
        "nonce": Uuid::new_v4().to_string()
    })
}

impl DiscordRpcManager {
    pub fn new(enabled: bool, app_id: String, _instance_name: &str, mc_version: &str) -> Self {
        let initial = PresenceSnapshot {
            enabled,
            app_id: resolve_app_id(&app_id),
            details: "Sky Client".to_string(),
            state_text: format_version_state(mc_version),
        };
        Self {
            inner: Arc::new(Mutex::new(RpcInner {
                stream: None,
                connected_app_id: String::new(),
                desired: initial,
                icon_url: DEFAULT_ICON_URL.to_string(),
            })),
        }
    }

    pub fn set_icon_url(&self, url: String) {
        let trimmed = url.trim();
        if trimmed.is_empty() {
            return;
        }
        let changed = if let Ok(mut guard) = self.inner.lock() {
            if guard.icon_url == trimmed {
                false
            } else {
                guard.icon_url = trimmed.to_string();
                true
            }
        } else {
            false
        };
        if changed {
            self.spawn_flush();
        }
    }

    pub fn update_launcher_presence(
        &self,
        enabled: bool,
        app_id: String,
        _instance_name: String,
        mc_version: String,
    ) {
        {
            if let Ok(mut guard) = self.inner.lock() {
                guard.desired.enabled = enabled;
                guard.desired.app_id = resolve_app_id(&app_id);
                guard.desired.details = "Sky Client".to_string();
                guard.desired.state_text = format_version_state(&mc_version);
            }
        }
        self.spawn_flush();
    }

    pub fn set_in_game(&self, _instance_name: String, mc_version: String, _has_sky_client: bool) {
        {
            if let Ok(mut guard) = self.inner.lock() {
                guard.desired.details = "Sky Client".to_string();
                guard.desired.state_text = format_version_state(&mc_version);
            }
        }
        self.spawn_flush();
    }

    pub fn set_in_launcher(&self, _instance_name: String, mc_version: String) {
        {
            if let Ok(mut guard) = self.inner.lock() {
                guard.desired.details = "Sky Client".to_string();
                guard.desired.state_text = format_version_state(&mc_version);
            }
        }
        self.spawn_flush();
    }

    pub fn keepalive(&self) {
        self.flush_blocking();
    }

    fn spawn_flush(&self) {
        let mgr = self.clone();
        tokio::task::spawn_blocking(move || {
            mgr.flush_blocking();
        });
    }

    fn flush_blocking(&self) {
        let Ok(mut guard) = self.inner.lock() else {
            return;
        };

        let enabled = guard.desired.enabled;
        let app_id = guard.desired.app_id.clone();

        if !enabled || app_id.is_empty() {
            if let Some(mut stream) = guard.stream.take() {
                let clear_payload = json!({
                    "cmd": "SET_ACTIVITY",
                    "args": {
                        "pid": std::process::id(),
                        "activity": Value::Null
                    },
                    "nonce": Uuid::new_v4().to_string()
                });
                let _ = write_frame(&mut stream, 1, &clear_payload);
            }
            guard.connected_app_id.clear();
            return;
        }

        if guard.connected_app_id != app_id {
            guard.stream = None;
            guard.connected_app_id.clear();
        }

        if guard.stream.is_none() {
            let Some(mut new_stream) = open_discord_pipe() else {
                return;
            };
            let handshake = json!({
                "v": 1,
                "client_id": app_id
            });
            if write_frame(&mut new_stream, 0, &handshake).is_err() {
                return;
            }
            match read_frame(&mut new_stream) {
                Ok((opcode, _)) if opcode != 2 => {
                    guard.stream = Some(new_stream);
                    guard.connected_app_id = app_id;
                }
                _ => return,
            }
        }

        let details = guard.desired.details.clone();
        let state_text = guard.desired.state_text.clone();
        let icon_url = guard.icon_url.clone();

        let activity_payload = build_activity_payload(&details, &state_text, &icon_url, true);

        let write_ok = if let Some(ref mut stream) = guard.stream {
            if write_frame(stream, 1, &activity_payload).is_ok() {
                match read_frame(stream) {
                    Ok((opcode, resp)) if opcode != 2 => {
                        if resp.get("evt").and_then(|v| v.as_str()) == Some("ERROR") {
                            // Retry without button if Discord client rejects custom button URLs
                            let fallback =
                                build_activity_payload(&details, &state_text, &icon_url, false);
                            let _ = write_frame(stream, 1, &fallback);
                            let _ = read_frame(stream);
                        }
                        true
                    }
                    _ => false,
                }
            } else {
                false
            }
        } else {
            false
        };

        if !write_ok {
            guard.stream = None;
            guard.connected_app_id.clear();
        }
    }
}
