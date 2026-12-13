package com.skyclient.hud.elements;

import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;

public class FpsHudElement extends HudElement {
    private int lastFps = -1;
    public final BooleanSetting brackets = new BooleanSetting("brackets", "Brackets", "Wrap label in square brackets", false);

    public FpsHudElement() {
        super("fps", "FPS Counter", "fps", 0.015, 0.02, true);
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 250L;
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        int fps = editorPreview ? 240 : mc.getCurrentFps();
        if (fps != lastFps || cachedText.isEmpty()) {
            lastFps = fps;
            cachedText = brackets.getValue() ? ("[" + fps + " FPS]") : (fps + " FPS");
            cachedWidth = Math.max(44, Math.round(mc.textRenderer.getWidth(cachedText) * getTextSize()) + 10);
            cachedHeight = Math.max(13, Math.round(mc.textRenderer.fontHeight * getTextSize()) + 6);
        }
    }
}
