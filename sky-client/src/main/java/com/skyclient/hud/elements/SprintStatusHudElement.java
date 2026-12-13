package com.skyclient.hud.elements;

import com.skyclient.core.ModuleManager;
import com.skyclient.hud.HudElement;
import com.skyclient.modules.pvp.ToggleSneakModule;
import com.skyclient.modules.pvp.ToggleSprintModule;
import net.minecraft.client.MinecraftClient;

public class SprintStatusHudElement extends HudElement {
    public SprintStatusHudElement() {
        super("sprint_status", "Sprint / Sneak Status", "toggle_sprint", 0.015, 0.96, false);
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 100L;
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        if (editorPreview) {
            cachedText = "[Sprinting (Toggled)]";
        } else {
            ToggleSprintModule ts = ModuleManager.getInstance().get(ToggleSprintModule.class);
            ToggleSneakModule sn = ModuleManager.getInstance().get(ToggleSneakModule.class);
            if (sn != null && sn.isEnabled() && sn.isSneakToggled()) {
                cachedText = "[Sneaking (Toggled)]";
            } else if (ts != null && ts.isEnabled() && ts.isSprintToggled()) {
                cachedText = "[Sprinting (Toggled)]";
            } else if (mc.player != null && mc.player.isSprinting()) {
                cachedText = "[Sprinting (Key Held)]";
            } else {
                cachedText = "";
            }
        }
        if (cachedText.isEmpty()) {
            cachedWidth = 40;
            cachedHeight = 13;
        } else {
            cachedWidth = Math.max(60, Math.round(mc.textRenderer.getWidth(cachedText) * getTextSize()) + 10);
            cachedHeight = Math.max(13, Math.round(mc.textRenderer.fontHeight * getTextSize()) + 6);
        }
    }

    @Override
    protected void drawCached(net.minecraft.client.gui.DrawContext ctx, MinecraftClient mc, boolean editorPreview) {
        if (cachedText.isEmpty() && !editorPreview) return;
        super.drawCached(ctx, mc, editorPreview);
    }
}
