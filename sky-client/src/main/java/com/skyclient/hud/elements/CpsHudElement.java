package com.skyclient.hud.elements;

import com.skyclient.hud.HudAlignment;
import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;

/**
 * Zero-allocation circular ring buffer CPS tracker for Left & Right clicks.
 */
public class CpsHudElement extends HudElement {
    private static final int CAPACITY = 128;
    private final long[] leftClicks = new long[CAPACITY];
    private final long[] rightClicks = new long[CAPACITY];
    private int leftHead = 0;
    private int rightHead = 0;
    private int lastLeftCps = -1;
    private int lastRightCps = -1;
    private boolean showRightClick = true;
    private boolean brackets = false;
    private boolean showLabel = true;

    public CpsHudElement() {
        super("cps", "CPS Counter", "cps", 0.441, 0.02, true);
        configureDefaults(1.0f, 0.95f, 0.48f, 4, HudAlignment.LEFT);
    }

    public void setShowRightClick(boolean showRightClick) {
        this.showRightClick = showRightClick;
        markDirty();
    }

    public void setBrackets(boolean brackets) {
        this.brackets = brackets;
        markDirty();
    }

    public void setShowLabel(boolean showLabel) {
        this.showLabel = showLabel;
        markDirty();
    }

    public void recordLeftClick() {
        leftClicks[leftHead] = System.currentTimeMillis();
        leftHead = (leftHead + 1) & (CAPACITY - 1);
        markDirty();
    }

    public void recordRightClick() {
        rightClicks[rightHead] = System.currentTimeMillis();
        rightHead = (rightHead + 1) & (CAPACITY - 1);
        markDirty();
    }

    public int getLeftCps() {
        return countRecent(leftClicks);
    }

    public int getRightCps() {
        return countRecent(rightClicks);
    }

    private int countRecent(long[] buffer) {
        long cutoff = System.currentTimeMillis() - 1000L;
        int count = 0;
        for (int i = 0; i < CAPACITY; i++) {
            if (buffer[i] >= cutoff) count++;
        }
        return count;
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 100L; // Decay stale clicks smoothly every 100ms
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        int l = editorPreview ? 12 : getLeftCps();
        int r = editorPreview ? 8 : getRightCps();
        if (dirty || l != lastLeftCps || r != lastRightCps || cachedText.isEmpty()) {
            lastLeftCps = l;
            lastRightCps = r;
            String core = showRightClick ? (l + " | " + r) : String.valueOf(l);
            if (showLabel) core += " CPS";
            cachedText = brackets ? ("[" + core + "]") : core;
            cachedWidth = Math.max(44, Math.round(mc.textRenderer.getWidth(cachedText) * getTextSize()) + getPaddingX() * 2);
            cachedHeight = Math.max(13, Math.round(mc.textRenderer.fontHeight * getTextSize()) + getPaddingY() * 2);
        }
    }
}
