use crate::config::{MinecraftAccount, DEFAULT_MS_CLIENT_ID};
use reqwest::Client;
use serde::{Deserialize, Serialize};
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

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthPollResult {
    pub status: String, // "pending" | "authorized" | "expired"
    pub account: Option<MinecraftAccount>,
    pub message: Option<String>,
}

#[derive(Deserialize)]
struct MsTokenResponse {
    access_token: Option<String>,
    refresh_token: Option<String>,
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

pub async fn start_device_code(client: &Client, client_id: &str) -> Result<DeviceCodeResponse, String> {
    let cid = effective_client_id(client_id);
    let resp = client
        .post("https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode")
        .form(&[
            ("client_id", cid),
            ("scope", "XboxLive.signin offline_access"),
        ])
        .send()
        .await
        .map_err(|e| format!("Microsoft login request failed: {e}"))?;

    if !resp.status().is_success() {
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("Device code failed: {body}"));
    }

    resp.json::<DeviceCodeResponse>()
        .await
        .map_err(|e| format!("Invalid device code response: {e}"))
}

pub async fn poll_device_code(
    client: &Client,
    client_id: &str,
    device_code: &str,
) -> Result<AuthPollResult, String> {
    let cid = effective_client_id(client_id);
    let resp = client
        .post("https://login.microsoftonline.com/consumers/oauth2/v2.0/token")
        .form(&[
            ("grant_type", "urn:ietf:params:oauth:grant-type:device_code"),
            ("client_id", cid),
            ("device_code", device_code),
        ])
        .send()
        .await
        .map_err(|e| format!("Token poll failed: {e}"))?;

    let token_resp = resp
        .json::<MsTokenResponse>()
        .await
        .map_err(|e| format!("Invalid Microsoft token response: {e}"))?;

    if let Some(err) = token_resp.error.as_deref() {
        return match err {
            "authorization_pending" | "slow_down" => Ok(AuthPollResult {
                status: "pending".to_string(),
                account: None,
                message: None,
            }),
            "expired_token" | "authorization_declined" => Ok(AuthPollResult {
                status: "expired".to_string(),
                account: None,
                message: token_resp.error_description,
            }),
            other => Err(format!(
                "Microsoft auth error ({other}): {}",
                token_resp.error_description.unwrap_or_default()
            )),
        };
    }

    let msa_token = token_resp
        .access_token
        .ok_or_else(|| "Missing Microsoft access token".to_string())?;
    let account = exchange_msa_for_minecraft(client, &msa_token, token_resp.refresh_token).await?;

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
    let resp = client
        .post("https://login.microsoftonline.com/consumers/oauth2/v2.0/token")
        .form(&[
            ("grant_type", "refresh_token"),
            ("client_id", cid),
            ("refresh_token", refresh_token),
            ("scope", "XboxLive.signin offline_access"),
        ])
        .send()
        .await
        .map_err(|e| format!("Token refresh failed: {e}"))?;

    if !resp.status().is_success() {
        return Err("Microsoft session expired. Please sign in again.".to_string());
    }

    let token_resp = resp
        .json::<MsTokenResponse>()
        .await
        .map_err(|e| format!("Invalid refresh response: {e}"))?;

    let msa_token = token_resp
        .access_token
        .ok_or_else(|| "Missing refreshed access token".to_string())?;

    exchange_msa_for_minecraft(
        client,
        &msa_token,
        token_resp.refresh_token.or_else(|| account.refresh_token.clone()),
    )
    .await
}

async fn exchange_msa_for_minecraft(
    client: &Client,
    msa_token: &str,
    refresh_token: Option<String>,
) -> Result<MinecraftAccount, String> {
    // 1. Xbox Live auth
    let xbl_payload = serde_json::json!({
        "Properties": {
            "AuthMethod": "RPS",
            "SiteName": "user.auth.xboxlive.com",
            "RpsTicket": format!("d={msa_token}")
        },
        "RelyingParty": "http://auth.xboxlive.com",
        "TokenType": "JWT"
    });

    let xbl_resp = client
        .post("https://user.auth.xboxlive.com/user/authenticate")
        .json(&xbl_payload)
        .send()
        .await
        .map_err(|e| format!("Xbox Live auth failed: {e}"))?;

    if !xbl_resp.status().is_success() {
        let txt = xbl_resp.text().await.unwrap_or_default();
        return Err(format!("Xbox Live rejected token: {txt}"));
    }

    let xbl = xbl_resp
        .json::<XblResponse>()
        .await
        .map_err(|e| format!("Invalid XBL response: {e}"))?;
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
        .json(&mc_payload)
        .send()
        .await
        .map_err(|e| format!("Minecraft services login failed: {e}"))?;

    if !mc_resp.status().is_success() {
        let txt = mc_resp.text().await.unwrap_or_default();
        return Err(format!("Minecraft auth failed: {txt}"));
    }

    let mc_auth = mc_resp
        .json::<McAuthResponse>()
        .await
        .map_err(|e| format!("Invalid Minecraft auth response: {e}"))?;

    // 4. Fetch Minecraft profile (verifies game ownership)
    let profile_resp = client
        .get("https://api.minecraftservices.com/minecraft/profile")
        .bearer_auth(&mc_auth.access_token)
        .send()
        .await
        .map_err(|e| format!("Failed fetching Minecraft profile: {e}"))?;

    if !profile_resp.status().is_success() {
        return Err("This Microsoft account does not own Minecraft: Java Edition.".to_string());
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
