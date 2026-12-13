package com.skyclient.hud.elements;

import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;

public class MemoryHudElement extends HudElement {
    private boolean showMegabytes = true;
    private long lastPct = -1;

    public MemoryHudElement() {
        super("memory", "Memory Usage", "memory", 0.01, 0.32, false);
    }

    public void setShowMegabytes(boolean showMegabytes) {
        this.showMegabytes = showMegabytes;
        markDirty();
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 1000L;
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        Runtime rt = Runtime.getRuntime();
        long max = rt.maxMemory();
        long used = rt.totalMemory() - rt.freeMemory();
        long pct = max > 0 ? (used * 100L / max) : 0L;
        if (pct != lastPct || dirty) {
            lastPct = pct;
            if (showMegabytes) {
                long usedMb = used / (1024L * 1024L);
                long maxMb = max / (1024L * 1024L);
                cachedText = "Mem: " + pct + "% (" + usedMb + "/" + maxMb + " MB)";
            } else {
                cachedText = "Mem: " + pct + "%";
            }
            cachedWidth = Math.max(54, Math.round(mc.textRenderer.getWidth(cachedText) * getTextSize()) + 10);
            cachedHeight = Math.max(13, Math.round(mc.textRenderer.fontHeight * getTextSize()) + 6);
        }
    }
}
