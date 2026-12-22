package com.skyclient.hud.elements;

import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.gui.RenderUtils;
import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;

public class FpsHudElement extends HudElement {
    private int lastFps = -1;
    public final BooleanSetting brackets = new BooleanSetting("brackets", "Brackets", "Wrap label in square brackets", false);
    private boolean showLabel = true;
    private boolean dynamicColor = false;
    private int lowFpsThreshold = 60;

    public FpsHudElement() {
        super("fps", "FPS Counter", "fps", 0.015, 0.02, true);
    }

    public void setShowLabel(boolean showLabel) { this.showLabel = showLabel; markDirty(); }
    public void setDynamicColor(boolean dynamicColor) { this.dynamicColor = dynamicColor; markDirty(); }
    public void setLowFpsThreshold(int threshold) { this.lowFpsThreshold = Math.max(15, Math.min(240, threshold)); markDirty(); }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 250L;
    }

    @Override
    protected int resolveTextColor() {
        if (dynamicColor && lastFps >= 0) {
            int col = lastFps < lowFpsThreshold ? 0xFFEF4444 : (lastFps < lowFpsThreshold * 2 ? 0xFFFACC15 : 0xFF00B86B);
            return RenderUtils.withAlpha(col, getOpacity());
        }
        return super.resolveTextColor();
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        int fps = editorPreview ? 240 : mc.getCurrentFps();
        if (dirty || fps != lastFps || cachedText.isEmpty()) {
            lastFps = fps;
            String core = showLabel ? (fps + " FPS") : String.valueOf(fps);
            cachedText = brackets.getValue() ? ("[" + core + "]") : core;
            cachedWidth = Math.max(36, Math.round(mc.textRenderer.getWidth(cachedText) * getTextSize()) + getPaddingX() * 2);
            cachedHeight = Math.max(13, Math.round(mc.textRenderer.fontHeight * getTextSize()) + getPaddingY() * 2);
        }
    }
}
