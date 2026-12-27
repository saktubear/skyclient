package com.skyclient.hud.elements;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.FilterMode;
import com.skyclient.core.ModuleManager;
import com.skyclient.gui.RenderUtils;
import com.skyclient.gui.UiWidgets;
import com.skyclient.hud.HudAlignment;
import com.skyclient.hud.HudElement;
import com.skyclient.modules.settings.ClientThemeModule;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gl.RenderPipelines;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.texture.NativeImage;
import net.minecraft.client.texture.NativeImageBackedTexture;
import net.minecraft.util.Identifier;

import javax.imageio.ImageIO;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Clean Spotify / Now Playing HUD overlay working across Linux (playerctl / MPRIS),
 * Windows (WinRT GSMTC with Spotify window-title fallback), and macOS (osascript).
 * Fetches and displays real Spotify track album artwork decoded off the render thread.
 */
public class MediaPlayerHudElement extends HudElement {
    private static final int SPOTIFY_GREEN = 0xFF1DB954;
    private static final int MAX_PROC_OUTPUT = 4096;
    private static final int MAX_ART_BYTES = 2 * 1024 * 1024;
    private static final int ART_SIZE = 64;
    private static final Identifier COVER_ID = Identifier.of("skyclient", "media/cover");

    private static final String OS_NAME = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
    private static final boolean IS_WINDOWS = OS_NAME.contains("win");
    private static final boolean IS_MAC = OS_NAME.contains("mac");
    private static final boolean IS_LINUX = OS_NAME.contains("linux") || OS_NAME.contains("nux") || OS_NAME.contains("nix");

    private static final String WINDOWS_GSMTC_SCRIPT =
            "try { " +
            "Add-Type -AssemblyName System.Runtime.WindowsRuntime; " +
            "$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]; " +
            "$null = [Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime]; " +
            "$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]; " +
            "$op = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync(); " +
            "$mgr = $asTask.MakeGenericMethod([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]).Invoke($null, @($op)).GetAwaiter().GetResult(); " +
            "$sessions = $mgr.GetSessions(); " +
            "$sess = $sessions | Where-Object { $_.SourceAppUserModelId -match 'Spotify' } | Select-Object -First 1; " +
            "if (-not $sess) { $sess = $mgr.GetCurrentSession() }; " +
            "if ($sess) { " +
            "$pOp = $sess.TryGetMediaPropertiesAsync(); " +
            "$props = $asTask.MakeGenericMethod([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]).Invoke($null, @($pOp)).GetAwaiter().GetResult(); " +
            "$pb = $sess.GetPlaybackInfo(); " +
            "$tl = $sess.GetTimelineProperties(); " +
            "$status = if ($pb.PlaybackStatus -eq 'Playing') { 'Playing' } else { 'Paused' }; " +
            "$pos = [long]$tl.Position.TotalSeconds; " +
            "$dur = [long]$tl.EndTime.TotalSeconds; " +
            "$artPath = ''; " +
            "try { if ($props.Thumbnail) { " +
            "$tOp = $props.Thumbnail.OpenReadAsync(); " +
            "$ras = $asTask.MakeGenericMethod([Windows.Storage.Streams.IRandomAccessStreamWithContentType]).Invoke($null, @($tOp)).GetAwaiter().GetResult(); " +
            "$netStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($ras); " +
            "$tmp = Join-Path $env:TEMP 'skyclient_cover.img'; " +
            "$fs = [System.IO.File]::Create($tmp); " +
            "$netStream.CopyTo($fs); " +
            "$fs.Close(); $netStream.Close(); $ras.Dispose(); " +
            "$artPath = $tmp " +
            "} } catch {}; " +
            "if ($props.Title) { Write-Output ($status + '|||' + $props.Artist + '|||' + $props.Title + '|||' + $pos + '|||' + $dur + '|||' + $artPath); exit 0 } " +
            "} " +
            "} catch {}; " +
            "$proc = Get-Process Spotify -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -ne '' -and $_.MainWindowTitle -ne 'Spotify' -and $_.MainWindowTitle -ne 'Spotify Free' -and $_.MainWindowTitle -ne 'Spotify Premium' } | Select-Object -First 1; " +
            "if ($proc) { $t = $proc.MainWindowTitle; $parts = $t -split ' - ', 2; if ($parts.Count -eq 2) { Write-Output ('Playing|||' + $parts[0] + '|||' + $parts[1] + '|||0|||0|||') } else { Write-Output ('Playing|||Spotify|||' + $t + '|||0|||0|||') } }";

    private static final TrackSnapshot EMPTY = new TrackSnapshot(false, false, "", "", 0L, 0L, "");
    private static final TrackSnapshot PREVIEW = new TrackSnapshot(true, true, "Midnight Sky", "Sky Client Radio", 84L, 192L, "");

    private volatile TrackSnapshot snapshot = EMPTY;
    private volatile long lastActiveRenderMs = 0L;
    private volatile boolean playerctlMissing = false;
    private final AtomicBoolean pollerRunning = new AtomicBoolean(false);

    // Album cover state (pixels decoded on poller thread, uploaded on render thread)
    private String lastArtCacheKey = "";
    private volatile int[] pendingArtPixels = null;
    private volatile boolean clearArtRequested = false;
    private boolean hasArtTexture = false;
    private NativeImageBackedTexture activeCoverTex = null;

    private boolean showProgressBar = true;
    private boolean showStatus = true;
    private boolean showWhenPaused = true;
    private boolean hideWhenIdle = true;
    private boolean compact = false;
    private boolean accentProgress = false;

    private String lastRenderedKey = "";
    private String cachedTitle = "";
    private String cachedArtist = "";
    private String cachedTime = "";

    public MediaPlayerHudElement() {
        super("media_player", "Media Player", "media_player", 0.015, 0.90, false);
        configureDefaults(1.0f, 1.0f, 0.72f, 6, HudAlignment.LEFT);
        this.cachedWidth = 178;
        this.cachedHeight = 36;
    }

    public void setShowProgressBar(boolean v) { this.showProgressBar = v; markDirty(); }
    public void setShowStatus(boolean v) { this.showStatus = v; markDirty(); }
    public void setShowWhenPaused(boolean v) { this.showWhenPaused = v; markDirty(); }
    public void setHideWhenIdle(boolean v) { this.hideWhenIdle = v; markDirty(); }
    public void setCompact(boolean v) { this.compact = v; markDirty(); }
    public void setAccentProgress(boolean v) { this.accentProgress = v; markDirty(); }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 250L;
    }

    @Override
    protected boolean ignorePerfThrottle() {
        return true;
    }

    private void ensurePollerRunning() {
        if (!pollerRunning.compareAndSet(false, true)) return;
        Thread t = new Thread(this::pollLoop, "SkyClient-MediaPoller");
        t.setDaemon(true);
        t.start();
    }

    private void pollLoop() {
        try {
            while (isModuleEnabled() && (System.currentTimeMillis() - lastActiveRenderMs < 15000L)) {
                try {
                    TrackSnapshot next = querySystemMedia();
                    TrackSnapshot resolved = next != null ? next : EMPTY;
                    snapshot = resolved;
                    updateArtworkAsync(resolved);
                    markDirty();
                } catch (Throwable ignored) {
                    snapshot = EMPTY;
                }
                long sleepMs = snapshot.active ? 1500L : 3000L;
                Thread.sleep(sleepMs);
            }
        } catch (InterruptedException ignored) {
        } finally {
            pollerRunning.set(false);
        }
    }

    private void updateArtworkAsync(TrackSnapshot track) {
        if (!track.active || track.artUrl.isEmpty()) {
            if (!lastArtCacheKey.isEmpty()) {
                lastArtCacheKey = "";
                pendingArtPixels = null;
                clearArtRequested = true;
            }
            return;
        }
        String cacheKey = track.title + "|" + track.artist + "|" + track.artUrl;
        if (cacheKey.equals(lastArtCacheKey)) {
            return;
        }
        lastArtCacheKey = cacheKey;
        int[] decoded = loadAndResizeArt(track.artUrl);
        if (decoded != null) {
            clearArtRequested = false;
            pendingArtPixels = decoded;
        } else {
            pendingArtPixels = null;
            clearArtRequested = true;
        }
    }

    private static int[] loadAndResizeArt(String artSource) {
        try {
            byte[] rawBytes = readArtBytes(artSource);
            if (rawBytes == null || rawBytes.length == 0) return null;
            BufferedImage src = ImageIO.read(new ByteArrayInputStream(rawBytes));
            if (src == null || src.getWidth() <= 0 || src.getHeight() <= 0) return null;

            int sw = src.getWidth();
            int sh = src.getHeight();
            int side = Math.min(sw, sh);
            int sx = (sw - side) / 2;
            int sy = (sh - side) / 2;

            BufferedImage scaled = new BufferedImage(ART_SIZE, ART_SIZE, BufferedImage.TYPE_INT_ARGB);
            Graphics2D g = scaled.createGraphics();
            try {
                g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
                g.drawImage(src, 0, 0, ART_SIZE, ART_SIZE, sx, sy, sx + side, sy + side, null);
            } finally {
                g.dispose();
            }
            int[] pixels = new int[ART_SIZE * ART_SIZE];
            scaled.getRGB(0, 0, ART_SIZE, ART_SIZE, pixels, 0, ART_SIZE);
            return pixels;
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static byte[] readArtBytes(String artSource) {
        try {
            String trimmed = artSource.trim();
            if (trimmed.isEmpty()) return null;
            if (trimmed.startsWith("file://")) {
                Path p = Paths.get(URI.create(trimmed));
                if (Files.isRegularFile(p) && Files.size(p) <= MAX_ART_BYTES) {
                    return Files.readAllBytes(p);
                }
                return null;
            }
            if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
                URL url = URI.create(trimmed).toURL();
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setConnectTimeout(2500);
                conn.setReadTimeout(3000);
                conn.setInstanceFollowRedirects(true);
                conn.setRequestProperty("User-Agent", "SkyClient/1.0");
                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) return null;
                try (InputStream is = conn.getInputStream();
                     ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                    byte[] buf = new byte[4096];
                    int total = 0;
                    int n;
                    while ((n = is.read(buf)) != -1) {
                        total += n;
                        if (total > MAX_ART_BYTES) return null;
                        out.write(buf, 0, n);
                    }
                    return out.toByteArray();
                } finally {
                    conn.disconnect();
                }
            }
            Path localPath = Paths.get(trimmed);
            if (Files.isRegularFile(localPath) && Files.size(localPath) <= MAX_ART_BYTES) {
                return Files.readAllBytes(localPath);
            }
        } catch (Throwable ignored) {}
        return null;
    }

    private void syncCoverTextureOnRenderThread(MinecraftClient mc) {
        if (clearArtRequested) {
            clearArtRequested = false;
            hasArtTexture = false;
        }
        int[] pixels = pendingArtPixels;
        if (pixels == null) return;
        pendingArtPixels = null;
        if (mc == null || mc.getTextureManager() == null) return;
        try {
            NativeImage img = new NativeImage(NativeImage.Format.RGBA, ART_SIZE, ART_SIZE, false);
            for (int y = 0; y < ART_SIZE; y++) {
                int row = y * ART_SIZE;
                for (int x = 0; x < ART_SIZE; x++) {
                    img.setColorArgb(x, y, pixels[row + x]);
                }
            }
            CoverTexture nextTex = new CoverTexture("skyclient_media_cover", img);
            NativeImageBackedTexture oldTex = activeCoverTex;
            mc.getTextureManager().registerTexture(COVER_ID, nextTex);
            activeCoverTex = nextTex;
            hasArtTexture = true;
            if (oldTex != null && oldTex != nextTex) {
                try {
                    oldTex.close();
                } catch (Throwable ignored) {}
            }
        } catch (Throwable ignored) {
            hasArtTexture = false;
        }
    }

    private static final class CoverTexture extends NativeImageBackedTexture {
        CoverTexture(String name, NativeImage image) {
            super(() -> name, image);
            this.sampler = RenderSystem.getSamplerCache().get(FilterMode.LINEAR);
        }
    }

    private TrackSnapshot querySystemMedia() {
        if (IS_LINUX) {
            if (playerctlMissing) return EMPTY;
            String out = runCommand(new String[]{
                    "playerctl", "-p", "spotify", "metadata", "--format",
                    "{{status}}|||{{artist}}|||{{title}}|||{{position}}|||{{mpris:length}}|||{{mpris:artUrl}}"
            }, true);
            if (out.isEmpty()) {
                out = runCommand(new String[]{
                        "playerctl", "metadata", "--format",
                        "{{status}}|||{{artist}}|||{{title}}|||{{position}}|||{{mpris:length}}|||{{mpris:artUrl}}"
                }, true);
            }
            return parseDelimited(out, true);
        }
        if (IS_WINDOWS) {
            String out = runCommand(new String[]{
                    "powershell.exe", "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden",
                    "-Command", WINDOWS_GSMTC_SCRIPT
            }, false);
            return parseDelimited(out, false);
        }
        if (IS_MAC) {
            String script = "if application \"Spotify\" is running then tell application \"Spotify\" to " +
                    "set artUrl to \"\"\n" +
                    "try\n" +
                    "tell application \"Spotify\" to set artUrl to artwork url of current track\n" +
                    "end try\n" +
                    "if application \"Spotify\" is running then tell application \"Spotify\" to " +
                    "(player state as string) & \"|||\" & artist of current track & \"|||\" & name of current track & \"|||\" & " +
                    "(player position as integer) & \"|||\" & ((duration of current track) / 1000 as integer) & \"|||\" & artUrl";
            String out = runCommand(new String[]{"osascript", "-e", script}, false);
            return parseDelimited(out, false);
        }
        return EMPTY;
    }

    private String runCommand(String[] cmd, boolean checkPlayerctlMissing) {
        Process proc = null;
        try {
            ProcessBuilder pb = new ProcessBuilder(cmd);
            pb.redirectError(ProcessBuilder.Redirect.DISCARD);
            proc = pb.start();
            byte[] buf = new byte[512];
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream is = proc.getInputStream()) {
                int total = 0;
                int n;
                while (total < MAX_PROC_OUTPUT && (n = is.read(buf, 0, Math.min(buf.length, MAX_PROC_OUTPUT - total))) != -1) {
                    out.write(buf, 0, n);
                    total += n;
                }
            }
            boolean finished = proc.waitFor(2500L, TimeUnit.MILLISECONDS);
            if (!finished) {
                proc.destroyForcibly();
                return "";
            }
            if (proc.exitValue() != 0) return "";
            return out.toString(StandardCharsets.UTF_8).trim();
        } catch (java.io.IOException e) {
            if (checkPlayerctlMissing) {
                playerctlMissing = true;
            }
            return "";
        } catch (Exception ignored) {
            if (proc != null) proc.destroyForcibly();
            return "";
        }
    }

    private static TrackSnapshot parseDelimited(String raw, boolean micros) {
        if (raw == null || raw.isEmpty()) return EMPTY;
        String firstLine = raw.split("\\R", 2)[0].trim();
        String[] p = firstLine.split("\\|\\|\\|", -1);
        if (p.length < 3) return EMPTY;
        String status = p[0].trim().toLowerCase(Locale.ROOT);
        boolean playing = status.startsWith("playing");
        String artist = p[1].trim();
        String title = p[2].trim();
        if (title.isEmpty()) return EMPTY;
        long posSec = 0L;
        long durSec = 0L;
        String artUrl = "";
        if (p.length >= 4) posSec = parseLongSafe(p[3].trim());
        if (p.length >= 5) durSec = parseLongSafe(p[4].trim());
        if (p.length >= 6) artUrl = p[5].trim();
        if (micros) {
            posSec /= 1_000_000L;
            durSec /= 1_000_000L;
        }
        return new TrackSnapshot(true, playing, title, artist, Math.max(0L, posSec), Math.max(0L, durSec), artUrl);
    }

    private static long parseLongSafe(String s) {
        if (s == null || s.isEmpty()) return 0L;
        try {
            int dot = s.indexOf('.');
            if (dot >= 0) s = s.substring(0, dot);
            return Long.parseLong(s);
        } catch (NumberFormatException e) {
            return 0L;
        }
    }

    private static String formatTime(long sec) {
        if (sec < 0) sec = 0;
        long m = sec / 60L;
        long s = sec % 60L;
        return s < 10 ? (m + ":0" + s) : (m + ":" + s);
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        if (!editorPreview) {
            lastActiveRenderMs = System.currentTimeMillis();
            ensurePollerRunning();
        }
        TrackSnapshot cur = editorPreview ? PREVIEW : snapshot;
        boolean visibleState = cur.active && (cur.playing || showWhenPaused);
        if (!editorPreview && !visibleState && hideWhenIdle) {
            if (!lastRenderedKey.equals("HIDDEN")) {
                lastRenderedKey = "HIDDEN";
                cachedTitle = "";
                cachedArtist = "";
                cachedTime = "";
                cachedWidth = 142;
                cachedHeight = compact ? 22 : 36;
            }
            return;
        }

        String title = cur.active ? cur.title : "Nothing playing";
        String artist = cur.active
                ? (cur.artist.isEmpty() ? (cur.playing ? "Playing" : "Paused") : cur.artist)
                : (playerctlMissing ? "Install playerctl" : "Open Spotify to sync");
        String timeStr = (cur.durSec > 0 && showProgressBar)
                ? (formatTime(cur.posSec) + " / " + formatTime(cur.durSec))
                : (showStatus && cur.active ? (cur.playing ? "Playing" : "Paused") : "");

        String key = title + "|" + artist + "|" + timeStr + "|" + compact + "|" + showProgressBar;
        if (dirty || !key.equals(lastRenderedKey)) {
            lastRenderedKey = key;
            int artSize = compact ? 16 : 26;
            int textAreaMax = compact ? 132 : 148;
            cachedTitle = UiWidgets.cachedTrimSmooth(mc.textRenderer, title, textAreaMax);
            cachedArtist = UiWidgets.cachedTrimSmooth(mc.textRenderer, artist, textAreaMax);
            cachedTime = timeStr;
            int artistLineW = compact ? 0 : UiWidgets.smoothWidth(mc.textRenderer, cachedArtist)
                    + (timeStr.isEmpty() ? 0 : UiWidgets.smoothWidth(mc.textRenderer, timeStr) + 10);
            int contentW = Math.max(UiWidgets.smoothWidth(mc.textRenderer, cachedTitle), artistLineW);
            if (compact) {
                cachedWidth = Math.max(128, Math.min(208, contentW + artSize + 19));
                cachedHeight = 22;
            } else {
                cachedWidth = Math.max(162, Math.min(224, contentW + artSize + 19));
                cachedHeight = (showProgressBar && cur.durSec > 0) ? 38 : 34;
            }
        }
    }

    @Override
    protected void drawCached(DrawContext ctx, MinecraftClient mc, boolean editorPreview) {
        syncCoverTextureOnRenderThread(mc);

        TrackSnapshot cur = editorPreview ? PREVIEW : snapshot;
        boolean visibleState = cur.active && (cur.playing || showWhenPaused);
        if (!editorPreview && !visibleState && hideWhenIdle) {
            return;
        }

        drawElementFrame(ctx);

        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        int barCol = accentProgress && theme != null ? theme.getAccentColor() : SPOTIFY_GREEN;
        int stateCol = cur.active && cur.playing ? barCol : 0xFF64748B;
        float op = getOpacity();

        int artSize = compact ? 16 : 26;
        int bx = compact ? 4 : 5;
        int by = Math.max(3, (cachedHeight - artSize) / 2);

        if (hasArtTexture && (cur.active || editorPreview)) {
            ctx.drawTexture(RenderPipelines.GUI_TEXTURED, COVER_ID, bx, by, 0f, 0f,
                    artSize, artSize, ART_SIZE, ART_SIZE, ART_SIZE, ART_SIZE,
                    RenderUtils.withAlpha(0xFFFFFFFF, op));
            RenderUtils.drawRoundedOutline(ctx, bx, by, artSize, artSize, 2,
                    RenderUtils.withAlpha(0xFFFFFFFF, op * 0.22f));
        } else if (editorPreview) {
            // Clean procedural album cover preview in HUD editor when no song is playing
            RenderUtils.drawRoundedRect(ctx, bx, by, artSize, artSize, 3,
                    RenderUtils.withAlpha(0xFF172554, op));
            RenderUtils.drawRoundedRect(ctx, bx + 2, by + artSize / 2 - 2, artSize - 4, artSize / 2, 2,
                    RenderUtils.withAlpha(barCol, op * 0.72f));
            RenderUtils.drawRoundedRect(ctx, bx + artSize / 2 - 4, by + 4, 8, 8, 4,
                    RenderUtils.withAlpha(0xFF38BDF8, op * 0.85f));
            RenderUtils.drawRoundedOutline(ctx, bx, by, artSize, artSize, 3,
                    RenderUtils.withAlpha(0xFFFFFFFF, op * 0.25f));
        } else {
            // Fallback equalizer / pause badge when no artwork is available
            RenderUtils.drawRoundedRect(ctx, bx, by, artSize, artSize, 4,
                    RenderUtils.withAlpha(stateCol, op * 0.22f));
            RenderUtils.drawRoundedOutline(ctx, bx, by, artSize, artSize, 4,
                    RenderUtils.withAlpha(stateCol, op * 0.65f));
            int icx = bx + artSize / 2;
            int icy = by + artSize / 2;
            int iconInk = RenderUtils.withAlpha(stateCol, op);
            if (cur.playing) {
                ctx.fill(icx - 3, icy + 1, icx - 1, icy + 4, iconInk);
                ctx.fill(icx - 1, icy - 3, icx + 1, icy + 4, iconInk);
                ctx.fill(icx + 1, icy - 1, icx + 3, icy + 4, iconInk);
            } else {
                ctx.fill(icx - 3, icy - 3, icx - 1, icy + 3, iconInk);
                ctx.fill(icx + 1, icy - 3, icx + 3, icy + 3, iconInk);
            }
        }

        int tx = bx + artSize + 7;
        int titleCol = resolveTextColor();
        int mutedCol = RenderUtils.withAlpha(0xFF94A3B8, op);
        if (compact) {
            UiWidgets.drawSmoothBold(ctx, mc.textRenderer, cachedTitle, tx, 7, titleCol, useDropShadow());
            return;
        }

        boolean hasBar = showProgressBar && cur.durSec > 0;
        UiWidgets.drawSmoothBold(ctx, mc.textRenderer, cachedTitle, tx, hasBar ? 6 : 8, titleCol, useDropShadow());
        UiWidgets.drawSmooth(ctx, mc.textRenderer, cachedArtist, tx, hasBar ? 16 : 18, mutedCol, useDropShadow());

        if (hasBar) {
            int barX = tx;
            int barW = Math.max(20, cachedWidth - barX - 6);
            int barY = cachedHeight - 8;
            float pct = Math.max(0f, Math.min(1f, (float) cur.posSec / (float) cur.durSec));
            RenderUtils.drawRoundedRect(ctx, barX, barY, barW, 3, 2, RenderUtils.withAlpha(0xFF1F242E, op));
            int fillW = Math.round(barW * pct);
            if (fillW > 0) {
                RenderUtils.drawRoundedRect(ctx, barX, barY, Math.max(3, fillW), 3, 2, RenderUtils.withAlpha(barCol, op));
            }
            if (!cachedTime.isEmpty()) {
                int tw = UiWidgets.smoothWidth(mc.textRenderer, cachedTime);
                if (tx + UiWidgets.smoothWidth(mc.textRenderer, cachedArtist) + 8 < cachedWidth - tw - 6) {
                    UiWidgets.drawSmooth(ctx, mc.textRenderer, cachedTime, cachedWidth - tw - 6, 16, mutedCol, useDropShadow());
                }
            }
        }
    }

    private record TrackSnapshot(boolean active, boolean playing, String title, String artist, long posSec, long durSec, String artUrl) {}
}
