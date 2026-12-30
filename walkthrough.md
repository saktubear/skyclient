# Security Summary

**Reviewed Files**: 11 (`index.html`, `vercel.json`, `.env.example`, `package.json`, `api/share.ts`, `src/utils/analytics.ts`, `src/components/ArchitecturalFooter.tsx`, `sky-launcher/src-tauri/src/lib.rs`, `sky-launcher/src-tauri/src/config.rs`, `sky-launcher/src-tauri/src/auth.rs`, `public/robots.txt`)
**Issues Resolved**: 3

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Login Token Exposure | `sky-launcher/src-tauri/src/lib.rs` | 308 | `poll_microsoft_login` returned the full account object including `access_token` and `refresh_token` directly to the launcher WebView on successful sign-in. | High | Fixed | Cleared `access_token` and `refresh_token` on the returned response immediately after storing the real credentials in Rust state and owner-only disk storage. |
| Optional Analytics Signals | `src/utils/analytics.ts` | 41 | If `VITE_GA_MEASUREMENT_ID` is configured later, Google Analytics 4 did not explicitly disable Google Signals or ad personalization. | Low | Fixed | Added `allow_google_signals: false` and `allow_ad_personalization_signals: false` alongside `anonymize_ip: true`. |
| Outdated Privacy Copy | `src/components/ArchitecturalFooter.tsx` | 276 | The Privacy modal still referenced a removed client-side Discord RPC mod and server IP toggle. | Low | Fixed | Updated the disclosure to match current launcher-only RPC behavior (local IPC only, displaying launcher status or instance name). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Billing | `package.json`, `.env.example`, `src/`, `api/` | Zero paid SDK calls (`@google/genai`, Stripe, Ads, Maps, Firebase, or Cloud SQL) are invoked in the app. Optional GA4 and KV share storage stay completely disabled when env vars are blank. |
| Profile Share API | `api/share.ts` | Strict origin allowlist (`skyclient.cyou`, `www.skyclient.cyou`, or same-host), salted HMAC-SHA256 rate-limit keys (no raw IPs stored), HTTPS-only upstream validation blocking private/loopback/metadata hosts, 5-second request timeouts, 90-day TTL, and generic error messages. |
| Security Headers & SEO | `vercel.json`, `index.html`, `public/robots.txt` | HSTS with preload, scoped CSP, `Permissions-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` on API routes, `Referrer-Policy: no-referrer` on API routes, `noindex` on preview routes, and clear Mojang/Microsoft/Discord non-affiliation disclaimers. |
| Launcher Token Storage | `sky-launcher/src-tauri/src/lib.rs`, `sky-launcher/src-tauri/src/config.rs` | `build_snapshot` and `poll_microsoft_login` strip `access_token` and `refresh_token` before returning data to the WebView; `launcher_config.json` is written with owner-only `0o600` permissions on Unix. |
| Client-Side Rendering | `src/`, `api/`, `sky-launcher/src/` | No unsafe raw HTML sinks (`innerHTML`, `dangerouslySetInnerHTML`, `eval`, or `javascript:` URLs) were found. |
| Dependencies | `package.json`, `bun.lock` | `bun audit` reported 0 vulnerabilities across 262 packages. |

## PoC Verification

### Microsoft Login Token Redaction on IPC Return

#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive Credential Exposure Across IPC Boundary |
| Impact | High |
| Affected File | `sky-launcher/src-tauri/src/lib.rs:308` |
| Test Scenario | User completes Microsoft device-code sign-in and the WebView receives the response from `poll_microsoft_login`. |

#### How It Was Fixed
After saving the real credentials in Rust state and `launcher_config.json` (mode `0o600` on Unix), `poll_microsoft_login` clears both `access_token` and `refresh_token` before serializing `AuthPollResult` back to the WebView.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `auth::poll_device_code` returns `status: "authorized"` with a populated `MinecraftAccount`. | Credentials enter Rust backend memory. |
| 2 | Backend locks `state.config`, saves the full account in memory and writes `launcher_config.json` (`0o600` on Unix). | Launcher retains working session internally. |
| 3 | Lines 317–318 set `account.access_token = String::new()` and `account.refresh_token = None` on the mutable `res` before `Ok(res)`. | **No tokens leave Rust into the WebView.** |

#### Conclusion
**Fix Verified** - Neither initial snapshots nor successful Microsoft sign-in responses expose account tokens to the launcher frontend.

### Optional GA4 Signal Suppression

#### Summary
| Field | Value |
|---|---|
| Issue Type | Privacy Configuration Hardening |
| Impact | Low |
| Affected File | `src/utils/analytics.ts:41` |
| Test Scenario | Site owner sets a valid `VITE_GA_MEASUREMENT_ID` in deployment env vars. |

#### How It Was Fixed
Explicitly disabled Google Signals and ad personalization signals alongside IP anonymization inside `gtag('config', ...)`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | When `VITE_GA_MEASUREMENT_ID` is empty (default), `initAnalytics()` returns immediately at line 31. | **Zero external analytics requests or cookies.** |
| 2 | When a valid `G-...` ID is provided, `gtag('config', ...)` runs with `anonymize_ip: true`, `allow_google_signals: false`, and `allow_ad_personalization_signals: false`. | Aggregate metrics only; ad/cross-device profiling disabled. |

#### Conclusion
**Fix Verified** - Analytics remains completely off by default and strictly minimized if ever enabled.
