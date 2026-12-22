package com.skyclient.hud.elements;

import com.skyclient.core.ModuleManager;
import com.skyclient.gui.RenderUtils;
import com.skyclient.gui.UiWidgets;
import com.skyclient.hud.HudAlignment;
import com.skyclient.hud.HudElement;
import com.skyclient.modules.settings.ClientThemeModule;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Clean Spotify / Now Playing HUD overlay working across Linux (playerctl / MPRIS),
 * Windows (WinRT GSMTC with Spotify window-title fallback), and macOS (osascript).
 * Uses a single lightweight daemon thread that only polls while the overlay is enabled
 * and actively rendered in-world, keeping render-thread overhead near zero.
 */
public class MediaPlayerHudElement extends HudElement {
    private static final int SPOTIFY_GREEN = 0xFF1DB954;
    private static final int MAX_PROC_OUTPUT = 1024;
    private static final String OS_NAME = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
    private static final boolean IS_WINDOWS = OS_NAME.contains("win");
    private static final boolean IS_MAC = OS_NAME.contains("mac");
    private static final boolean IS_LINUX = OS_NAME.contains("linux") || OS_NAME.contains("nux") || OS_NAME.contains("nix");

    private static final String WINDOWS_GSMTC_SCRIPT =
            "try { " +
            "Add-Type -AssemblyName System.Runtime.WindowsRuntime; " +
            "$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]; " +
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
            "if ($props.Title) { Write-Output ($status + '|||' + $props.Artist + '|||' + $props.Title + '|||' + $pos + '|||' + $dur); exit 0 } " +
            "} " +
            "} catch {}; " +
            "$proc = Get-Process Spotify -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -ne '' -and $_.MainWindowTitle -ne 'Spotify' -and $_.MainWindowTitle -ne 'Spotify Free' -and $_.MainWindowTitle -ne 'Spotify Premium' } | Select-Object -First 1; " +
            "if ($proc) { $t = $proc.MainWindowTitle; $parts = $t -split ' - ', 2; if ($parts.Count -eq 2) { Write-Output ('Playing|||' + $parts[0] + '|||' + $parts[1] + '|||0|||0') } else { Write-Output ('Playing|||Spotify|||' + $t + '|||0|||0') } }";

    private static final TrackSnapshot EMPTY = new TrackSnapshot(false, false, "", "", 0L, 0L);
    private static final TrackSnapshot PREVIEW = new TrackSnapshot(true, true, "Midnight Sky", "Sky Client Radio", 84L, 192L);

    private volatile TrackSnapshot snapshot = EMPTY;
    private volatile long lastActiveRenderMs = 0L;
    private volatile boolean playerctlMissing = false;
    private final AtomicBoolean pollerRunning = new AtomicBoolean(false);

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
        this.cachedWidth = 172;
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
                    snapshot = next != null ? next : EMPTY;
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

    private TrackSnapshot querySystemMedia() {
        if (IS_LINUX) {
            if (playerctlMissing) return EMPTY;
            String out = runCommand(new String[]{
                    "playerctl", "-p", "spotify", "metadata", "--format",
                    "{{status}}|||{{artist}}|||{{title}}|||{{position}}|||{{mpris:length}}"
            }, true);
            if (out.isEmpty()) {
                out = runCommand(new String[]{
                        "playerctl", "metadata", "--format",
                        "{{status}}|||{{artist}}|||{{title}}|||{{position}}|||{{mpris:length}}"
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
                    "(player state as string) & \"|||\" & artist of current track & \"|||\" & name of current track & \"|||\" & " +
                    "(player position as integer) & \"|||\" & ((duration of current track) / 1000 as integer)";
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
        if (p.length >= 4) posSec = parseLongSafe(p[3].trim());
        if (p.length >= 5) durSec = parseLongSafe(p[4].trim());
        if (micros) {
            posSec /= 1_000_000L;
            durSec /= 1_000_000L;
        }
        return new TrackSnapshot(true, playing, title, artist, Math.max(0L, posSec), Math.max(0L, durSec));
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
                cachedWidth = 136;
                cachedHeight = compact ? 22 : 34;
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
            int maxW = compact ? 156 : 168;
            cachedTitle = UiWidgets.cachedTrimSmooth(mc.textRenderer, title, maxW - 34);
            cachedArtist = UiWidgets.cachedTrimSmooth(mc.textRenderer, artist, maxW - 34);
            cachedTime = timeStr;
            int contentW = Math.max(UiWidgets.smoothWidth(mc.textRenderer, cachedTitle),
                    compact ? 0 : UiWidgets.smoothWidth(mc.textRenderer, cachedArtist));
            if (compact) {
                cachedWidth = Math.max(122, Math.min(200, contentW + 46));
                cachedHeight = 22;
            } else {
                cachedWidth = Math.max(150, Math.min(210, contentW + 46));
                cachedHeight = (showProgressBar && cur.durSec > 0) ? 38 : 30;
            }
        }
    }

    @Override
    protected void drawCached(DrawContext ctx, MinecraftClient mc, boolean editorPreview) {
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

        // Play / pause badge on left
        int badgeSize = compact ? 14 : 20;
        int bx = 6;
        int by = compact ? 4 : 5;
        RenderUtils.drawRoundedRect(ctx, bx, by, badgeSize, badgeSize, 4,
                RenderUtils.withAlpha(stateCol, op * 0.22f));
        RenderUtils.drawRoundedOutline(ctx, bx, by, badgeSize, badgeSize, 4,
                RenderUtils.withAlpha(stateCol, op * 0.65f));

        int icx = bx + badgeSize / 2;
        int icy = by + badgeSize / 2;
        int iconInk = RenderUtils.withAlpha(stateCol, op);
        if (cur.playing) {
            // Simple crisp equalizer bars
            ctx.fill(icx - 3, icy + 1, icx - 1, icy + 4, iconInk);
            ctx.fill(icx - 1, icy - 3, icx + 1, icy + 4, iconInk);
            ctx.fill(icx + 1, icy - 1, icx + 3, icy + 4, iconInk);
        } else {
            // Simple crisp pause bars
            ctx.fill(icx - 3, icy - 3, icx - 1, icy + 3, iconInk);
            ctx.fill(icx + 1, icy - 3, icx + 3, icy + 3, iconInk);
        }

        int tx = bx + badgeSize + 7;
        int titleCol = resolveTextColor();
        int mutedCol = RenderUtils.withAlpha(0xFF94A3B8, op);
        if (compact) {
            UiWidgets.drawSmoothBold(ctx, mc.textRenderer, cachedTitle, tx, 7, titleCol, isTextShadow());
            return;
        }

        UiWidgets.drawSmoothBold(ctx, mc.textRenderer, cachedTitle, tx, 5, titleCol, isTextShadow());
        UiWidgets.drawSmooth(ctx, mc.textRenderer, cachedArtist, tx, 15, mutedCol, isTextShadow());

        if (showProgressBar && cur.durSec > 0) {
            int barX = 6;
            int barW = cachedWidth - 12;
            int barY = cachedHeight - 7;
            float pct = Math.max(0f, Math.min(1f, (float) cur.posSec / (float) cur.durSec));
            RenderUtils.drawRoundedRect(ctx, barX, barY, barW, 3, 2, RenderUtils.withAlpha(0xFF1F242E, op));
            int fillW = Math.round(barW * pct);
            if (fillW > 0) {
                RenderUtils.drawRoundedRect(ctx, barX, barY, Math.max(3, fillW), 3, 2, RenderUtils.withAlpha(barCol, op));
            }
            if (!cachedTime.isEmpty()) {
                int tw = UiWidgets.smoothWidth(mc.textRenderer, cachedTime);
                if (tx + UiWidgets.smoothWidth(mc.textRenderer, cachedArtist) + 8 < cachedWidth - tw - 6) {
                    UiWidgets.drawSmooth(ctx, mc.textRenderer, cachedTime, cachedWidth - tw - 6, 15, mutedCol, isTextShadow());
                }
            }
        }
    }

    private record TrackSnapshot(boolean active, boolean playing, String title, String artist, long posSec, long durSec) {}
}
