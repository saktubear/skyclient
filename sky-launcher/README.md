# Sky Launcher

Lightweight Minecraft desktop launcher built for **Sky Client** (`1.21.11` Fabric) targeting **Windows** (`.exe` / `.msi`) and **Linux** (`.AppImage` / `.deb`).

## Architecture

- **Tauri v2 + Rust** backend (`src-tauri/`) using OS native WebView — no bundled Chromium/Electron (~8–15 MB installers, low idle memory).
- **Microsoft Xbox Live / Minecraft OAuth** (Device Code flow) + offline profile support.
- **Automated Minecraft + Fabric Provisioning** with SHA-1 verified library/asset downloads, OS-specific LWJGL native extraction, and automatic Adoptium Java 21 JRE provisioning if not installed.
- **Modrinth Integration** that auto-syncs **Sky Client** (`https://modrinth.com/mod/sky-client`) and lets you toggle optimization mods (`Fabric API`, `Sodium`, `Lithium`, `FerriteCore`, `ImmediatelyFast`, `Iris`) or install additional Fabric mods directly from Modrinth.

## Prerequisites (Local Build)

1. **Node.js 20+** and **Rust** (`https://rustup.rs`)
2. **Linux only**:
   ```bash
   sudo apt-get install -y libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf libssl-dev libxdo-dev
   ```
3. **Windows only**: Visual Studio Build Tools (C++ workload) + WebView2 (preinstalled on Windows 10/11).

## Development & Building

```bash
cd sky-launcher
npm install
npm run tauri dev      # Run desktop launcher locally
npm run tauri build    # Build .exe/.msi on Windows or .AppImage/.deb on Linux
```

## Notes on Microsoft Sign-In

In **Settings → Microsoft Azure Client ID**, you can supply your own registered Azure App Client ID (with `XboxLive.signin offline_access` mobile/desktop public client flow enabled) if needed.
