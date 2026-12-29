use serde_json::{json, Value};
use std::io::{ErrorKind, Read, Write};
use std::sync::{Arc, Mutex};
#[cfg(any(unix, windows))]
use std::time::Duration;
use uuid::Uuid;

const SKY_CLIENT_WEBSITE_URL: &str = "https://skyclient.cyou";
const SKY_CLIENT_DOWNLOAD_URL: &str =
    "https://github.com/saktubear/skyclient/releases/latest";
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

enum ReadFrameError {
    Timeout,
    Disconnected,
}

#[cfg(unix)]
fn detect_unix_uid() -> Option<String> {
    if let Ok(uid) = std::env::var("UID") {
        let trimmed = uid.trim();
        if !trimmed.is_empty() && trimmed.chars().all(|c| c.is_ascii_digit()) {
            return Some(trimmed.to_string());
        }
    }
    let status = std::fs::read_to_string("/proc/self/status").ok()?;
    for line in status.lines() {
        if let Some(rest) = line.strip_prefix("Uid:") {
            let uid = rest.split_whitespace().next()?;
            if uid.chars().all(|c| c.is_ascii_digit()) {
                return Some(uid.to_string());
            }
        }
    }
    None
}

#[cfg(unix)]
fn push_unique_dir(dirs: &mut Vec<std::path::PathBuf>, dir: std::path::PathBuf) {
    if !dirs.iter().any(|existing| existing == &dir) {
        dirs.push(dir);
    }
}

#[cfg(unix)]
fn open_discord_pipe() -> Option<PipeStream> {
    use std::os::unix::net::UnixStream;
    use std::path::PathBuf;

    let mut base_dirs: Vec<PathBuf> = Vec::new();
    if let Some(xdg) = std::env::var_os("XDG_RUNTIME_DIR") {
        push_unique_dir(&mut base_dirs, PathBuf::from(xdg));
    }
    if let Some(uid) = detect_unix_uid() {
        push_unique_dir(&mut base_dirs, PathBuf::from(format!("/run/user/{uid}")));
    }
    for var in ["TMPDIR", "TMP", "TEMP"] {
        if let Some(val) = std::env::var_os(var) {
            push_unique_dir(&mut base_dirs, PathBuf::from(val));
        }
    }
    push_unique_dir(&mut base_dirs, PathBuf::from("/tmp"));

    // All standard, Flatpak, Snap, and custom Discord/arRPC socket locations
    // (Discord Stable/PTB/Canary, Vesktop, Equibop, ArmCord, LegCord, Dorion, WebCord, GoofCord).
    const SUBDIRS: &[&str] = &[
        "",
        "app/com.discordapp.Discord",
        "app/com.discordapp.DiscordPTB",
        "app/com.discordapp.DiscordCanary",
        "app/dev.vencord.Vesktop",
        "app/io.github.vencord.Vesktop",
        "app/org.equicord.equibop",
        "app/xyz.armcord.ArmCord",
        "app/app.legcord.Legcord",
        "app/com.spikehd.Dorion",
        "app/io.github.spacingbat3.webcord",
        "app/io.github.milkshiift.GoofCord",
        ".flatpak/com.discordapp.Discord/xdg-run",
        ".flatpak/com.discordapp.DiscordPTB/xdg-run",
        ".flatpak/com.discordapp.DiscordCanary/xdg-run",
        ".flatpak/dev.vencord.Vesktop/xdg-run",
        ".flatpak/io.github.vencord.Vesktop/xdg-run",
        ".flatpak/org.equicord.equibop/xdg-run",
        "snap.discord",
        "snap.discord-ptb",
        "snap.discord-canary",
        "snap.vesktop",
        "vesktop",
    ];

    let mut dirs: Vec<PathBuf> = Vec::new();
    for base in base_dirs {
        for sub in SUBDIRS {
            let dir = if sub.is_empty() {
                base.clone()
            } else {
                base.join(sub)
            };
            push_unique_dir(&mut dirs, dir);
        }
    }

    for dir in dirs {
        if !dir.exists() {
            continue;
        }
        for idx in 0..10 {
            let candidate = dir.join(format!("discord-ipc-{idx}"));
            if let Ok(stream) = UnixStream::connect(&candidate) {
                let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
                let _ = stream.set_write_timeout(Some(Duration::from_secs(3)));
                return Some(PipeStream::Unix(stream));
            }
        }
    }
    None
}

#[cfg(windows)]
fn open_discord_pipe() -> Option<PipeStream> {
    use std::fs::OpenOptions;

    // Works across Discord Stable/PTB/Canary, Vesktop, Equibop, ArmCord, LegCord,
    // Dorion, WebCord, GoofCord, and any Windows Discord client exposing discord-ipc-{0..9}.
    for idx in 0..10 {
        let pipe_path = format!(r"\\.\pipe\discord-ipc-{idx}");
        for attempt in 0..2 {
            match OpenOptions::new().read(true).write(true).open(&pipe_path) {
                Ok(file) => return Some(PipeStream::Win(file)),
                Err(err) if attempt == 0 && err.raw_os_error() == Some(231) => {
                    // ERROR_PIPE_BUSY: wait briefly and retry once.
                    std::thread::sleep(Duration::from_millis(80));
                }
                Err(_) => break,
            }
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

fn read_frame(stream: &mut PipeStream) -> Result<(u32, Value), ReadFrameError> {
    let mut header = [0u8; 8];
    if let Err(err) = stream.read_exact(&mut header) {
        return match err.kind() {
            ErrorKind::WouldBlock | ErrorKind::TimedOut => Err(ReadFrameError::Timeout),
            _ => Err(ReadFrameError::Disconnected),
        };
    }
    let opcode = u32::from_le_bytes([header[0], header[1], header[2], header[3]]);
    let len = u32::from_le_bytes([header[4], header[5], header[6], header[7]]) as usize;
    if len > 1024 * 1024 {
        return Err(ReadFrameError::Disconnected);
    }
    let mut body = vec![0u8; len];
    if let Err(err) = stream.read_exact(&mut body) {
        return match err.kind() {
            ErrorKind::WouldBlock | ErrorKind::TimedOut => Err(ReadFrameError::Timeout),
            _ => Err(ReadFrameError::Disconnected),
        };
    }
    let val: Value = serde_json::from_slice(&body).map_err(|_| ReadFrameError::Disconnected)?;
    Ok((opcode, val))
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PresenceSnapshot {
    pub enabled: bool,
    pub app_id: String,
    pub details: String,
    pub state_text: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
struct SentActivityKey {
    details: String,
    state_text: String,
    icon_url: String,
    start_timestamp: u64,
}

struct RpcInner {
    stream: Option<PipeStream>,
    connected_app_id: String,
    desired: PresenceSnapshot,
    icon_url: String,
    start_timestamp: u64,
    in_game: bool,
    suppressed_until: u64,
    last_sent: Option<SentActivityKey>,
    last_sent_at: u64,
}

#[derive(Clone)]
pub struct DiscordRpcManager {
    inner: Arc<Mutex<RpcInner>>,
}

pub fn is_client_rpc_override_active() -> bool {
    let Ok(path) = crate::config::client_rpc_override_file() else {
        return false;
    };
    let Ok(raw) = std::fs::read_to_string(&path) else {
        return false;
    };
    let Ok(val) = serde_json::from_str::<Value>(&raw) else {
        return false;
    };
    let active = val.get("active").and_then(|v| v.as_bool()).unwrap_or(false);
    if !active {
        return false;
    }
    let ts = val.get("ts").and_then(|v| v.as_u64()).unwrap_or(0);
    let now = crate::config::now_secs();
    now.saturating_sub(ts) <= 30
}

pub fn clear_stale_client_override_for_pid(pid: u32) {
    let Ok(path) = crate::config::client_rpc_override_file() else {
        return;
    };
    let Ok(raw) = std::fs::read_to_string(&path) else {
        return;
    };
    let remove = match serde_json::from_str::<Value>(&raw) {
        Ok(val) => {
            let lock_pid = val.get("pid").and_then(|v| v.as_u64()).unwrap_or(0);
            lock_pid == pid as u64 || lock_pid == 0
        }
        Err(_) => true,
    };
    if remove {
        let _ = std::fs::remove_file(&path);
    }
}

fn resolve_app_id(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        crate::config::DEFAULT_DISCORD_APP_ID.to_string()
    } else {
        trimmed.to_string()
    }
}

fn format_in_game_state(mc_version: &str) -> String {
    let clean = mc_version.trim();
    if clean.is_empty() {
        "In Game".to_string()
    } else {
        format!("Playing {clean}")
    }
}

fn build_activity_payload(
    details: &str,
    state_text: &str,
    icon_url: &str,
    start_timestamp: u64,
    include_type: bool,
    include_buttons: bool,
) -> Value {
    let mut activity = json!({
        "details": details,
        "state": state_text,
        "timestamps": {
            "start": start_timestamp
        },
        "assets": {
            "large_image": icon_url,
            "large_text": "Sky Launcher"
        }
    });

    if include_type {
        // Activity type 0 = "Playing" header across official Discord & arRPC/Vesktop clients.
        activity["type"] = json!(0);
    }

    if include_buttons {
        activity["buttons"] = json!([
            {
                "label": "Website",
                "url": SKY_CLIENT_WEBSITE_URL
            },
            {
                "label": "Download Sky Client",
                "url": SKY_CLIENT_DOWNLOAD_URL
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

fn send_activity_with_fallback(
    stream: &mut PipeStream,
    details: &str,
    state_text: &str,
    icon_url: &str,
    start_timestamp: u64,
) -> bool {
    // Try full payload first (Playing type + 2 buttons + live timer), then gracefully strip
    // optional fields only if the connected Discord client explicitly replies with ERROR.
    const ATTEMPTS: &[(bool, bool)] = &[
        (true, true),
        (false, true),
        (false, false),
    ];

    for &(include_type, include_buttons) in ATTEMPTS {
        let payload = build_activity_payload(
            details,
            state_text,
            icon_url,
            start_timestamp,
            include_type,
            include_buttons,
        );
        if write_frame(stream, 1, &payload).is_err() {
            return false;
        }
        match read_frame(stream) {
            Ok((opcode, resp)) if opcode != 2 => {
                if resp.get("evt").and_then(|v| v.as_str()) == Some("ERROR") {
                    continue;
                }
                return true;
            }
            // arRPC (Vesktop) and modded clients can occasionally suppress or delay SET_ACTIVITY ACKs.
            // Keep the socket open instead of tearing down an active presence card.
            Err(ReadFrameError::Timeout) => return true,
            _ => return false,
        }
    }

    true
}

impl DiscordRpcManager {
    pub fn new(enabled: bool, app_id: String, _instance_name: &str, _mc_version: &str) -> Self {
        let initial = PresenceSnapshot {
            enabled,
            app_id: resolve_app_id(&app_id),
            details: "Sky Launcher".to_string(),
            state_text: "In Launcher".to_string(),
        };
        Self {
            inner: Arc::new(Mutex::new(RpcInner {
                stream: None,
                connected_app_id: String::new(),
                desired: initial,
                icon_url: DEFAULT_ICON_URL.to_string(),
                start_timestamp: crate::config::now_secs(),
                in_game: false,
                suppressed_until: 0,
                last_sent: None,
                last_sent_at: 0,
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
                guard.last_sent = None;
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
        _mc_version: String,
    ) {
        {
            if let Ok(mut guard) = self.inner.lock() {
                guard.desired.enabled = enabled;
                guard.desired.app_id = resolve_app_id(&app_id);
                guard.desired.details = "Sky Launcher".to_string();
                if !guard.in_game {
                    guard.desired.state_text = "In Launcher".to_string();
                }
                guard.last_sent = None;
            }
        }
        self.spawn_flush();
    }

    pub fn set_in_game(&self, _instance_name: String, mc_version: String, has_sky_client: bool) {
        let now = crate::config::now_secs();
        {
            if let Ok(mut guard) = self.inner.lock() {
                guard.in_game = true;
                guard.start_timestamp = now;
                guard.desired.details = "Sky Launcher".to_string();
                guard.desired.state_text = format_in_game_state(&mc_version);
                guard.suppressed_until = if has_sky_client { now + 20 } else { 0 };
                guard.last_sent = None;
            }
        }
        self.spawn_flush();
    }

    pub fn set_in_launcher(&self, _instance_name: String, _mc_version: String) {
        {
            if let Ok(mut guard) = self.inner.lock() {
                guard.in_game = false;
                guard.suppressed_until = 0;
                guard.start_timestamp = crate::config::now_secs();
                guard.desired.details = "Sky Launcher".to_string();
                guard.desired.state_text = "In Launcher".to_string();
                guard.last_sent = None;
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

        let now = crate::config::now_secs();
        let enabled = guard.desired.enabled;
        let app_id = guard.desired.app_id.clone();
        let overridden_by_client = is_client_rpc_override_active() || now < guard.suppressed_until;

        // Client RPC always takes priority over Launcher RPC.
        if !enabled || app_id.is_empty() || overridden_by_client {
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
            guard.last_sent = None;
            guard.last_sent_at = 0;
            return;
        }

        if guard.connected_app_id != app_id {
            guard.stream = None;
            guard.connected_app_id.clear();
            guard.last_sent = None;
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
                    guard.last_sent = None;
                }
                _ => return,
            }
        }

        let details = guard.desired.details.clone();
        let state_text = guard.desired.state_text.clone();
        let icon_url = guard.icon_url.clone();
        let start_timestamp = guard.start_timestamp;
        let now = crate::config::now_secs();

        let next_key = SentActivityKey {
            details: details.clone(),
            state_text: state_text.clone(),
            icon_url: icon_url.clone(),
            start_timestamp,
        };

        // Avoid spamming SET_ACTIVITY on keepalive ticks while keeping periodic refresh every 45s.
        if guard.last_sent.as_ref() == Some(&next_key) && now.saturating_sub(guard.last_sent_at) < 45
        {
            return;
        }

        let write_ok = if let Some(ref mut stream) = guard.stream {
            send_activity_with_fallback(stream, &details, &state_text, &icon_url, start_timestamp)
        } else {
            false
        };

        if write_ok {
            guard.last_sent = Some(next_key);
            guard.last_sent_at = now;
        } else {
            guard.stream = None;
            guard.connected_app_id.clear();
            guard.last_sent = None;
            guard.last_sent_at = 0;
        }
    }
}
