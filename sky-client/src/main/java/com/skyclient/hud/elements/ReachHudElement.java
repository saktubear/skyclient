package com.skyclient.hud.elements;

import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;

public class ReachHudElement extends HudElement {
    private double lastReach = 0.0;
    private long lastHitMs = 0L;
    private net.minecraft.client.network.ClientPlayerEntity lastPlayerRef = null;

    public ReachHudElement() {
        super("reach", "Reach Display", "reach", 0.426, 0.364, true);
    }

    public void recordHit(double distance) {
        this.lastReach = distance;
        this.lastHitMs = System.currentTimeMillis();
        markDirty();
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 250L;
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        if (editorPreview) {
            cachedText = "2.89 blocks";
        } else {
            if (mc.player != lastPlayerRef) {
                lastPlayerRef = mc.player;
                lastReach = 0.0;
                lastHitMs = 0L;
            }
            boolean recent = System.currentTimeMillis() - lastHitMs <= 4000L && lastReach > 0.0;
            cachedText = recent
                    ? String.format(java.util.Locale.ROOT, "%.2f blocks", lastReach)
                    : "0.00 blocks";
        }
        cachedWidth = Math.max(66, Math.round(mc.textRenderer.getWidth(cachedText) * getTextSize()) + getPaddingX() * 2);
        cachedHeight = Math.max(13, Math.round(mc.textRenderer.fontHeight * getTextSize()) + getPaddingY() * 2);
    }
}
