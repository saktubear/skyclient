package com.skyclient.hud.elements;

import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;

public class ComboHudElement extends HudElement {
    private int comboCount = 0;
    private long lastHitMs = 0L;
    private net.minecraft.client.network.ClientPlayerEntity lastPlayerRef = null;

    public ComboHudElement() {
        super("combo", "Combo Counter", "combo", 0.02, 0.48, false);
    }

    public void incrementCombo() {
        long now = System.currentTimeMillis();
        if (now - lastHitMs > 4500L) {
            comboCount = 1;
        } else {
            comboCount++;
        }
        lastHitMs = now;
        markDirty();
    }

    public void resetCombo() {
        if (comboCount != 0) {
            comboCount = 0;
            markDirty();
        }
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 250L;
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        if (editorPreview) {
            cachedText = "5 Hit Combo";
        } else {
            if (mc.player != lastPlayerRef) {
                lastPlayerRef = mc.player;
                comboCount = 0;
                lastHitMs = 0L;
            }
            if (comboCount > 0 && System.currentTimeMillis() - lastHitMs > 4500L) {
                comboCount = 0;
            }
            cachedText = comboCount > 0 ? (comboCount + " Hit Combo") : "No Combo";
        }
        cachedWidth = Math.max(64, Math.round(mc.textRenderer.getWidth(cachedText) * getTextSize()) + getPaddingX() * 2);
        cachedHeight = Math.max(13, Math.round(mc.textRenderer.fontHeight * getTextSize()) + getPaddingY() * 2);
    }
}
