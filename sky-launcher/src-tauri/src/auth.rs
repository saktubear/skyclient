use crate::config::{MinecraftAccount, DEFAULT_MS_CLIENT_ID};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::time::{SystemTime, UNIX_EPOCH};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceCodeResponse {
    pub device_code: String,
    pub user_code: String,
    pub verification_uri: String,
    pub expires_in: u64,
    pub interval: u64,
    pub message: String,
}

#[derive(Deserialize)]
struct RawDeviceCodeResponse {
    device_code: String,
    user_code: String,
    verification_uri: Option<String>,
    verification_uri_complete: Option<String>,
    #[serde(default = "default_device_expires")]
    expires_in: u64,
    #[serde(default = "default_device_interval")]
    interval: u64,
    message: Option<String>,
}

fn default_device_expires() -> u64 {
    900
}

fn default_device_interval() -> u64 {
    5
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthPollResult {
    pub status: String, // "pending" | "slow_down" | "authorized" | "expired"
    pub account: Option<MinecraftAccount>,
    pub message: Option<String>,
}

#[derive(Deserialize)]
struct MsTokenResponse {
    access_token: Option<String>,
    refresh_token: Option<String>,
    #[allow(dead_code)]
    expires_in: Option<u64>,
    error: Option<String>,
    error_description: Option<String>,
}

#[derive(Deserialize)]
struct XblResponse {
    #[serde(rename = "Token")]
    token: String,
    #[serde(rename = "DisplayClaims")]
    display_claims: XblClaims,
}

#[derive(Deserialize)]
struct XblClaims {
    xui: Vec<XblXui>,
}

#[derive(Deserialize)]
struct XblXui {
    uhs: String,
}

#[derive(Deserialize)]
struct XstsError {
    #[serde(rename = "XErr")]
    x_err: Option<u64>,
}

#[derive(Deserialize)]
struct McAuthResponse {
    access_token: String,
    expires_in: u64,
}

#[derive(Deserialize)]
struct McProfileResponse {
    id: String,
    name: String,
}

fn now_epoch_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn effective_client_id(client_id: &str) -> &str {
    let trimmed = client_id.trim();
    if trimmed.is_empty() {
        DEFAULT_MS_CLIENT_ID
    } else {
        trimmed
    }
}

/// Mojang's official launcher client ID (`00000000402b5328`) and other legacy Live Connect
/// IDs are 16-hex strings without hyphens and must use `login.live.com` endpoints.
/// Custom Azure AD App registrations are hyphenated UUIDs and use `login.microsoftonline.com`.
fn is_legacy_live_client(client_id: &str) -> bool {
    let cid = client_id.trim();
    cid.eq_ignore_ascii_case(DEFAULT_MS_CLIENT_ID)
        || (!cid.contains('-') && cid.chars().all(|c| c.is_ascii_hexdigit()))
}

fn extract_oauth_error(body: &str) -> Option<String> {
    let parsed = serde_json::from_str::<MsTokenResponse>(body).ok()?;
    let desc = parsed.error_description.unwrap_or_default();
    match parsed.error {
        Some(err) if !desc.trim().is_empty() => Some(format!("{err}: {}", desc.trim())),
        Some(err) => Some(err),
        None if !desc.trim().is_empty() => Some(desc.trim().to_string()),
        None => None,
    }
}

pub async fn start_device_code(client: &Client, client_id: &str) -> Result<DeviceCodeResponse, String> {
    let cid = effective_client_id(client_id);
    let use_live = is_legacy_live_client(cid);

    let resp = if use_live {
        client
            .post("https://login.live.com/oauth20_connect.srf")
            .header("Accept", "application/json")
            .form(&[
                ("client_id", cid),
                ("scope", "service::user.auth.xboxlive.com::MBI_SSL"),
                ("response_type", "device_code"),
            ])
            .send()
            .await
    } else {
        client
            .post("https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode")
            .header("Accept", "application/json")
            .form(&[
                ("client_id", cid),
                ("scope", "XboxLive.signin offline_access"),
            ])
            .send()
            .await
    }
    .map_err(|e| format!("Microsoft login request failed: {e}"))?;

    let status = resp.status();
    let body = resp.text().await.unwrap_or_default();

    if !status.is_success() {
        let detail = extract_oauth_error(&body).unwrap_or_else(|| body.trim().to_string());
        return Err(format!("Microsoft sign-in failed ({status}): {detail}"));
    }

    let raw: RawDeviceCodeResponse = serde_json::from_str(&body)
        .map_err(|e| format!("Invalid Microsoft device code response: {e}"))?;

    let verification_uri = raw
        .verification_uri_complete
        .filter(|u| !u.trim().is_empty())
        .or(raw.verification_uri)
        .filter(|u| !u.trim().is_empty())
        .unwrap_or_else(|| "https://www.microsoft.com/link".to_string());

    let message = raw.message.unwrap_or_else(|| {
        format!(
            "Open {verification_uri} and enter the code {} to sign in.",
            raw.user_code
        )
    });

    Ok(DeviceCodeResponse {
        device_code: raw.device_code,
        user_code: raw.user_code,
        verification_uri,
        expires_in: raw.expires_in.max(60),
        interval: raw.interval.max(3),
        message,
    })
}

pub async fn poll_device_code(
    client: &Client,
    client_id: &str,
    device_code: &str,
) -> Result<AuthPollResult, String> {
    let cid = effective_client_id(client_id);
    let use_live = is_legacy_live_client(cid);
    let token_url = if use_live {
        "https://login.live.com/oauth20_token.srf"
    } else {
        "https://login.microsoftonline.com/consumers/oauth2/v2.0/token"
    };

    let resp = client
        .post(token_url)
        .header("Accept", "application/json")
        .form(&[
            ("grant_type", "urn:ietf:params:oauth:grant-type:device_code"),
            ("client_id", cid),
            ("device_code", device_code),
        ])
        .send()
        .await
        .map_err(|e| format!("Token poll failed: {e}"))?;

    let status = resp.status();
    let body = resp.text().await.unwrap_or_default();

    let token_resp: MsTokenResponse = serde_json::from_str(&body).map_err(|e| {
        if !status.is_success() {
            format!("Microsoft token error ({status}): {}", body.trim())
        } else {
            format!("Invalid Microsoft token response: {e}")
        }
    })?;

    if let Some(err) = token_resp.error.as_deref() {
        return match err {
            "authorization_pending" => Ok(AuthPollResult {
                status: "pending".to_string(),
                account: None,
                message: None,
            }),
            "slow_down" => Ok(AuthPollResult {
                status: "slow_down".to_string(),
                account: None,
                message: None,
            }),
            "expired_token" | "authorization_declined" | "access_denied" | "bad_verification_code" => {
                Ok(AuthPollResult {
                    status: "expired".to_string(),
                    account: None,
                    message: token_resp
                        .error_description
                        .or_else(|| Some("Microsoft sign-in expired or was declined. Please try again.".to_string())),
                })
            }
            other => Err(format!(
                "Microsoft auth error ({other}): {}",
                token_resp.error_description.unwrap_or_default()
            )),
        };
    }

    if !status.is_success() {
        return Err(format!("Microsoft token request failed ({status}): {}", body.trim()));
    }

    let msa_token = token_resp
        .access_token
        .ok_or_else(|| "Missing Microsoft access token".to_string())?;
    let account =
        exchange_msa_for_minecraft(client, &msa_token, token_resp.refresh_token, use_live).await?;

    Ok(AuthPollResult {
        status: "authorized".to_string(),
        account: Some(account),
        message: None,
    })
}

pub async fn refresh_minecraft_account(
    client: &Client,
    client_id: &str,
    account: &MinecraftAccount,
) -> Result<MinecraftAccount, String> {
    if account.account_type == "offline" {
        return Ok(account.clone());
    }

    if let Some(expires_at) = account.expires_at {
        if now_epoch_secs() + 120 < expires_at {
            return Ok(account.clone());
        }
    }

    let refresh_token = account
        .refresh_token
        .as_deref()
        .ok_or_else(|| "Session expired. Please sign in with Microsoft again.".to_string())?;

    let cid = effective_client_id(client_id);
    let use_live = is_legacy_live_client(cid);

    let (token_url, scope) = if use_live {
        (
            "https://login.live.com/oauth20_token.srf",
            "service::user.auth.xboxlive.com::MBI_SSL",
        )
    } else {
        (
            "https://login.microsoftonline.com/consumers/oauth2/v2.0/token",
            "XboxLive.signin offline_access",
        )
    };

    let resp = client
        .post(token_url)
        .header("Accept", "application/json")
        .form(&[
            ("grant_type", "refresh_token"),
            ("client_id", cid),
            ("refresh_token", refresh_token),
            ("scope", scope),
        ])
        .send()
        .await
        .map_err(|e| format!("Token refresh failed: {e}"))?;

    let status = resp.status();
    let body = resp.text().await.unwrap_or_default();

    if !status.is_success() {
        let detail = extract_oauth_error(&body).unwrap_or_default();
        return if detail.is_empty() {
            Err("Microsoft session expired. Please sign in again.".to_string())
        } else {
            Err(format!("Microsoft session expired ({detail}). Please sign in again."))
        };
    }

    let token_resp: MsTokenResponse = serde_json::from_str(&body)
        .map_err(|e| format!("Invalid refresh response: {e}"))?;

    let msa_token = token_resp
        .access_token
        .ok_or_else(|| "Missing refreshed access token".to_string())?;

    exchange_msa_for_minecraft(
        client,
        &msa_token,
        token_resp.refresh_token.or_else(|| account.refresh_token.clone()),
        use_live,
    )
    .await
}

async fn authenticate_xbox_live(
    client: &Client,
    msa_token: &str,
    use_live: bool,
) -> Result<XblResponse, String> {
    // Live Connect compact tokens use `t=<token>`, whereas Azure AD v2.0 tokens use `d=<token>`.
    // Some Live Connect responses accept raw or `d=` tickets, so retry alternate prefixes on 400/401.
    let candidates = if use_live {
        [
            format!("t={msa_token}"),
            format!("d={msa_token}"),
            msa_token.to_string(),
        ]
    } else {
        [
            format!("d={msa_token}"),
            format!("t={msa_token}"),
            msa_token.to_string(),
        ]
    };

    let mut last_err = String::new();
    for (idx, ticket) in candidates.iter().enumerate() {
        let xbl_payload = serde_json::json!({
            "Properties": {
                "AuthMethod": "RPS",
                "SiteName": "user.auth.xboxlive.com",
                "RpsTicket": ticket
            },
            "RelyingParty": "http://auth.xboxlive.com",
            "TokenType": "JWT"
        });

        let xbl_resp = client
            .post("https://user.auth.xboxlive.com/user/authenticate")
            .header("Accept", "application/json")
            .json(&xbl_payload)
            .send()
            .await
            .map_err(|e| format!("Xbox Live auth failed: {e}"))?;

        let status = xbl_resp.status();
        if status.is_success() {
            return xbl_resp
                .json::<XblResponse>()
                .await
                .map_err(|e| format!("Invalid XBL response: {e}"));
        }

        let txt = xbl_resp.text().await.unwrap_or_default();
        last_err = format!("Xbox Live rejected token ({status}): {}", txt.trim());

        let can_retry = matches!(status.as_u16(), 400 | 401);
        if !can_retry || idx + 1 == candidates.len() {
            return Err(last_err);
        }
    }

    Err(last_err)
}

async fn exchange_msa_for_minecraft(
    client: &Client,
    msa_token: &str,
    refresh_token: Option<String>,
    use_live: bool,
) -> Result<MinecraftAccount, String> {
    // 1. Xbox Live auth
    let xbl = authenticate_xbox_live(client, msa_token, use_live).await?;
    let uhs = xbl
        .display_claims
        .xui
        .first()
        .map(|x| x.uhs.clone())
        .ok_or_else(|| "Missing Xbox user hash".to_string())?;

    // 2. XSTS auth
    let xsts_payload = serde_json::json!({
        "Properties": {
            "SandboxId": "RETAIL",
            "UserTokens": [xbl.token]
        },
        "RelyingParty": "rp://api.minecraftservices.com/",
        "TokenType": "JWT"
    });

    let xsts_resp = client
        .post("https://xsts.auth.xboxlive.com/xsts/authorize")
        .header("Accept", "application/json")
        .json(&xsts_payload)
        .send()
        .await
        .map_err(|e| format!("XSTS auth failed: {e}"))?;

    if !xsts_resp.status().is_success() {
        let status = xsts_resp.status();
        let body = xsts_resp.text().await.unwrap_or_default();
        if let Ok(err) = serde_json::from_str::<XstsError>(&body) {
            return match err.x_err {
                Some(2148916233) => Err("This Microsoft account does not have an Xbox profile. Sign into xbox.com first.".to_string()),
                Some(2148916235) => Err("Xbox Live is unavailable in your account's region.".to_string()),
                Some(2148916236) | Some(2148916237) => Err("This Microsoft account requires adult verification on xbox.com.".to_string()),
                Some(2148916238) => Err("Child account requires adult approval in a Microsoft Family group.".to_string()),
                _ => Err(format!("XSTS authorization failed ({status}): {body}")),
            };
        }
        return Err(format!("XSTS authorization failed ({status}): {body}"));
    }

    let xsts = xsts_resp
        .json::<XblResponse>()
        .await
        .map_err(|e| format!("Invalid XSTS response: {e}"))?;

    // 3. Minecraft login with Xbox
    let mc_payload = serde_json::json!({
        "identityToken": format!("XBL3.0 x={uhs};{}", xsts.token)
    });

    let mc_resp = client
        .post("https://api.minecraftservices.com/authentication/login_with_xbox")
        .header("Accept", "application/json")
        .json(&mc_payload)
        .send()
        .await
        .map_err(|e| format!("Minecraft services login failed: {e}"))?;

    if !mc_resp.status().is_success() {
        let status = mc_resp.status();
        let txt = mc_resp.text().await.unwrap_or_default();
        return Err(format!("Minecraft auth failed ({status}): {}", txt.trim()));
    }

    let mc_auth = mc_resp
        .json::<McAuthResponse>()
        .await
        .map_err(|e| format!("Invalid Minecraft auth response: {e}"))?;

    // 4. Fetch Minecraft profile (verifies game ownership)
    let profile_resp = client
        .get("https://api.minecraftservices.com/minecraft/profile")
        .header("Accept", "application/json")
        .bearer_auth(&mc_auth.access_token)
        .send()
        .await
        .map_err(|e| format!("Failed fetching Minecraft profile: {e}"))?;

    if !profile_resp.status().is_success() {
        let status = profile_resp.status();
        if status.as_u16() == 404 {
            return Err("This Microsoft account does not own Minecraft: Java Edition.".to_string());
        }
        let txt = profile_resp.text().await.unwrap_or_default();
        return Err(format!("Failed loading Minecraft profile ({status}): {}", txt.trim()));
    }

    let profile = profile_resp
        .json::<McProfileResponse>()
        .await
        .map_err(|e| format!("Invalid Minecraft profile response: {e}"))?;

    Ok(MinecraftAccount {
        id: profile.id.clone(),
        username: profile.name,
        uuid: profile.id,
        access_token: mc_auth.access_token,
        refresh_token,
        account_type: "msa".to_string(),
        expires_at: Some(now_epoch_secs() + mc_auth.expires_in),
    })
}

pub fn create_offline_account(username: &str) -> Result<MinecraftAccount, String> {
    let trimmed = username.trim();
    if trimmed.is_empty() || trimmed.len() > 16 {
        return Err("Username must be 1–16 characters.".to_string());
    }
    if !trimmed.chars().all(|c| c.is_ascii_alphanumeric() || c == '_') {
        return Err("Username may only contain letters, numbers, and underscores.".to_string());
    }

    let uuid = Uuid::new_v3(
        &Uuid::NAMESPACE_OID,
        format!("OfflinePlayer:{trimmed}").as_bytes(),
    )
    .simple()
    .to_string();

    Ok(MinecraftAccount {
        id: format!("offline-{uuid}"),
        username: trimmed.to_string(),
        uuid,
        access_token: "0".to_string(),
        refresh_token: None,
        account_type: "offline".to_string(),
        expires_at: None,
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileSkinInfo {
    pub id: String,
    pub state: String,
    pub url: String,
    pub variant: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileCapeInfo {
    pub id: String,
    pub state: String,
    pub url: String,
    pub alias: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MinecraftProfileDetails {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub skins: Vec<ProfileSkinInfo>,
    #[serde(default)]
    pub capes: Vec<ProfileCapeInfo>,
}

async fn inline_cape_textures(
    client: &Client,
    mut profile: MinecraftProfileDetails,
) -> MinecraftProfileDetails {
    for cape in &mut profile.capes {
        let upgraded = upgrade_https(&cape.url);
        if upgraded.starts_with("data:") {
            continue;
        }
        if let Some(data_url) = fetch_skin_data_url(client, &upgraded).await {
            cape.url = data_url;
        } else {
            cape.url = upgraded;
        }
    }
    for skin in &mut profile.skins {
        let upgraded = upgrade_https(&skin.url);
        if upgraded.starts_with("data:") {
            continue;
        }
        if let Some(data_url) = fetch_skin_data_url(client, &upgraded).await {
            skin.url = data_url;
        } else {
            skin.url = upgraded;
        }
    }
    profile
}

pub async fn fetch_minecraft_profile(
    client: &Client,
    access_token: &str,
) -> Result<MinecraftProfileDetails, String> {
    let resp = client
        .get("https://api.minecraftservices.com/minecraft/profile")
        .bearer_auth(access_token)
        .send()
        .await
        .map_err(|e| format!("Failed loading Minecraft profile: {e}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("Minecraft profile error ({status}): {body}"));
    }

    let profile = resp
        .json::<MinecraftProfileDetails>()
        .await
        .map_err(|e| format!("Invalid Minecraft profile JSON: {e}"))?;
    Ok(inline_cape_textures(client, profile).await)
}

pub async fn upload_minecraft_skin(
    client: &Client,
    access_token: &str,
    variant: &str,
    png_bytes: Vec<u8>,
) -> Result<MinecraftProfileDetails, String> {
    if png_bytes.len() < 8 || &png_bytes[..8] != b"\x89PNG\r\n\x1a\n" {
        return Err("Skin file must be a valid PNG image.".to_string());
    }
    if png_bytes.len() > 256 * 1024 {
        return Err("Skin PNG file must be 256 KB or smaller.".to_string());
    }
    let clean_variant = if variant.eq_ignore_ascii_case("slim") {
        "slim"
    } else {
        "classic"
    };

    let boundary = format!("----SkyLauncherBoundary{}", Uuid::new_v4().simple());
    let mut body = Vec::with_capacity(png_bytes.len() + 512);
    body.extend_from_slice(
        format!(
            "--{boundary}\r\nContent-Disposition: form-data; name=\"variant\"\r\n\r\n{clean_variant}\r\n--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"skin.png\"\r\nContent-Type: image/png\r\n\r\n"
        )
        .as_bytes(),
    );
    body.extend_from_slice(&png_bytes);
    body.extend_from_slice(format!("\r\n--{boundary}--\r\n").as_bytes());

    let resp = client
        .post("https://api.minecraftservices.com/minecraft/profile/skins")
        .bearer_auth(access_token)
        .header(
            "Content-Type",
            format!("multipart/form-data; boundary={boundary}"),
        )
        .body(body)
        .send()
        .await
        .map_err(|e| format!("Failed uploading skin to Mojang: {e}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        return Err(format!("Skin upload failed ({status}): {text}"));
    }

    let profile = resp
        .json::<MinecraftProfileDetails>()
        .await
        .map_err(|e| format!("Invalid skin upload response: {e}"))?;
    Ok(inline_cape_textures(client, profile).await)
}

pub async fn update_minecraft_cape(
    client: &Client,
    access_token: &str,
    cape_id: Option<&str>,
) -> Result<MinecraftProfileDetails, String> {
    let resp = match cape_id {
        Some(id) if !id.trim().is_empty() => client
            .put("https://api.minecraftservices.com/minecraft/profile/capes/active")
            .bearer_auth(access_token)
            .json(&serde_json::json!({ "capeId": id.trim() }))
            .send()
            .await
            .map_err(|e| format!("Failed updating active cape: {e}"))?,
        _ => client
            .delete("https://api.minecraftservices.com/minecraft/profile/capes/active")
            .bearer_auth(access_token)
            .send()
            .await
            .map_err(|e| format!("Failed hiding cape: {e}"))?,
    };

    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        return Err(format!("Cape update failed ({status}): {text}"));
    }

    if let Ok(profile) = resp.json::<MinecraftProfileDetails>().await {
        return Ok(inline_cape_textures(client, profile).await);
    }
    fetch_minecraft_profile(client, access_token).await
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedPlayerSkin {
    pub username: String,
    pub uuid: Option<String>,
    pub texture_hash: Option<String>,
    pub skin_url: Option<String>,
    pub model: String,
    pub skin_data_url: Option<String>,
    pub head_url: Option<String>,
    pub body_url: Option<String>,
}

fn normalize_uuid_no_dashes(raw: &str) -> Option<String> {
    let clean: String = raw
        .trim()
        .chars()
        .filter(|c| *c != '-')
        .collect();
    if clean.len() == 32 && clean.chars().all(|c| c.is_ascii_hexdigit()) {
        Some(clean.to_ascii_lowercase())
    } else {
        None
    }
}

fn extract_texture_hash(skin_url: &str) -> Option<String> {
    let without_query = skin_url
        .split('?')
        .next()
        .unwrap_or(skin_url)
        .split('#')
        .next()
        .unwrap_or(skin_url);
    let seg = without_query.rsplit('/').next()?.trim();
    if seg.len() >= 16 && seg.chars().all(|c| c.is_ascii_hexdigit()) {
        Some(seg.to_string())
    } else {
        None
    }
}

fn upgrade_https(url: &str) -> String {
    if let Some(rest) = url.strip_prefix("http://") {
        format!("https://{rest}")
    } else {
        url.to_string()
    }
}

async fn fetch_skin_data_url(client: &Client, skin_url: &str) -> Option<String> {
    let resp = client
        .get(skin_url)
        .header("Cache-Control", "no-cache")
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let bytes = resp.bytes().await.ok()?;
    if bytes.len() < 8 || bytes.len() > 256 * 1024 || &bytes[..8] != b"\x89PNG\r\n\x1a\n" {
        return None;
    }
    Some(format!(
        "data:image/png;base64,{}",
        crate::utils::base64_encode(&bytes)
    ))
}

async fn resolve_via_mojang_session(
    client: &Client,
    username: &str,
    uuid: &str,
) -> Option<ResolvedPlayerSkin> {
    let url = format!("https://sessionserver.mojang.com/session/minecraft/profile/{uuid}");
    let resp = client
        .get(&url)
        .header("Cache-Control", "no-cache")
        .header("Pragma", "no-cache")
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let profile: Value = resp.json().await.ok()?;
    let props = profile.get("properties")?.as_array()?;
    let tex_b64 = props
        .iter()
        .find(|p| p.get("name").and_then(|v| v.as_str()) == Some("textures"))
        .and_then(|p| p.get("value"))
        .and_then(|v| v.as_str())?;

    let decoded = crate::utils::base64_decode(tex_b64).ok()?;
    let tex_json: Value = serde_json::from_slice(&decoded).ok()?;
    let skin_obj = tex_json.get("textures")?.get("SKIN")?;
    let raw_skin_url = skin_obj.get("url")?.as_str()?;
    let skin_url = upgrade_https(raw_skin_url);
    let model = if skin_obj
        .get("metadata")
        .and_then(|m| m.get("model"))
        .and_then(|v| v.as_str())
        .map(|s| s.eq_ignore_ascii_case("slim"))
        .unwrap_or(false)
    {
        "slim".to_string()
    } else {
        "classic".to_string()
    };

    let texture_hash = extract_texture_hash(&skin_url);
    let skin_data_url = fetch_skin_data_url(client, &skin_url).await;
    let model_param = if model == "slim" { "slim" } else { "wide" };
    let head_url = texture_hash
        .as_deref()
        .map(|h| format!("https://vzge.me/face/128/{h}.png"));
    let body_url = texture_hash
        .as_deref()
        .map(|h| format!("https://vzge.me/full/384/{h}.png?{model_param}"));

    Some(ResolvedPlayerSkin {
        username: profile
            .get("name")
            .and_then(|v| v.as_str())
            .unwrap_or(username)
            .to_string(),
        uuid: Some(uuid.to_string()),
        texture_hash,
        skin_url: Some(skin_url),
        model,
        skin_data_url,
        head_url,
        body_url,
    })
}

async fn resolve_via_ashcon(client: &Client, username: &str) -> Option<ResolvedPlayerSkin> {
    let url = format!(
        "https://api.ashcon.app/mojang/v2/user/{}",
        urlencoding::encode(username)
    );
    let resp = client
        .get(&url)
        .header("Cache-Control", "no-cache")
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let data: Value = resp.json().await.ok()?;
    let textures = data.get("textures")?;
    let model = if textures
        .get("slim")
        .and_then(|v| v.as_bool())
        .unwrap_or(false)
    {
        "slim".to_string()
    } else {
        "classic".to_string()
    };
    let skin_url = textures
        .get("skin")
        .and_then(|s| s.get("url"))
        .and_then(|v| v.as_str())
        .map(upgrade_https)?;
    let texture_hash = extract_texture_hash(&skin_url);
    let skin_data_url = textures
        .get("skin")
        .and_then(|s| s.get("data"))
        .and_then(|v| v.as_str())
        .filter(|b| !b.is_empty())
        .map(|b| format!("data:image/png;base64,{b}"));
    let final_data_url = match skin_data_url {
        Some(d) => Some(d),
        None => fetch_skin_data_url(client, &skin_url).await,
    };
    let model_param = if model == "slim" { "slim" } else { "wide" };
    let head_url = texture_hash
        .as_deref()
        .map(|h| format!("https://vzge.me/face/128/{h}.png"));
    let body_url = texture_hash
        .as_deref()
        .map(|h| format!("https://vzge.me/full/384/{h}.png?{model_param}"));

    Some(ResolvedPlayerSkin {
        username: data
            .get("username")
            .and_then(|v| v.as_str())
            .unwrap_or(username)
            .to_string(),
        uuid: data
            .get("uuid")
            .and_then(|v| v.as_str())
            .and_then(normalize_uuid_no_dashes),
        texture_hash,
        skin_url: Some(skin_url),
        model,
        skin_data_url: final_data_url,
        head_url,
        body_url,
    })
}

pub async fn resolve_live_player_skin(
    client: &Client,
    username: &str,
    uuid_hint: Option<&str>,
) -> Result<ResolvedPlayerSkin, String> {
    let clean_name = username.trim();
    if clean_name.is_empty() {
        return Err("Username is required.".to_string());
    }

    // 1. If we already have a verified online UUID (e.g. Microsoft account), query Mojang session server directly.
    if let Some(hint) = uuid_hint.and_then(normalize_uuid_no_dashes) {
        if let Some(skin) = resolve_via_mojang_session(client, clean_name, &hint).await {
            return Ok(skin);
        }
    }

    // 2. Otherwise look up the official Mojang UUID by username (same live source NameMC reads).
    let valid_mc_name = clean_name
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '_');
    if valid_mc_name {
        let lookup_url = format!(
            "https://api.mojang.com/users/profiles/minecraft/{}",
            urlencoding::encode(clean_name)
        );
        if let Ok(resp) = client
            .get(&lookup_url)
            .header("Cache-Control", "no-cache")
            .send()
            .await
        {
            if resp.status().is_success() {
                if let Ok(json) = resp.json::<Value>().await {
                    if let Some(id) = json
                        .get("id")
                        .and_then(|v| v.as_str())
                        .and_then(normalize_uuid_no_dashes)
                    {
                        if let Some(skin) = resolve_via_mojang_session(client, clean_name, &id).await
                        {
                            return Ok(skin);
                        }
                    }
                }
            }
        }

        // 3. Fallback to Ashcon only if Mojang rate-limited or failed transiently.
        if let Some(skin) = resolve_via_ashcon(client, clean_name).await {
            return Ok(skin);
        }
    }

    Ok(ResolvedPlayerSkin {
        username: clean_name.to_string(),
        uuid: uuid_hint.and_then(normalize_uuid_no_dashes),
        texture_hash: None,
        skin_url: None,
        model: "classic".to_string(),
        skin_data_url: None,
        head_url: None,
        body_url: None,
    })
}


