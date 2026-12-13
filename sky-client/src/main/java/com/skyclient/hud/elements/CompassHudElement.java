package com.skyclient.hud.elements;

import com.skyclient.gui.RenderUtils;
import com.skyclient.hud.HudAlignment;
import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;

public class CompassHudElement extends HudElement {
    private static final String[] CARDINALS = {"S", "SW", "W", "NW", "N", "NE", "E", "SE"};

    public CompassHudElement() {
        super("compass", "Direction Compass", "compass", 0.39, 0.03, false);
        configureDefaults(1.0f, 1.0f, 0.48f, 4, HudAlignment.CENTER);
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        cachedWidth = 170;
        cachedHeight = 20;
    }

    @Override
    protected void drawCached(DrawContext ctx, MinecraftClient mc, boolean editorPreview) {
        drawElementFrame(ctx);

        float yaw = (!editorPreview && mc.player != null) ? mc.player.getYaw() : 180.0f;
        float normYaw = ((yaw % 360f) + 360f) % 360f;
        int centerX = cachedWidth / 2;
        TextRenderer tr = mc.textRenderer;

        // Center notch indicator
        ctx.fill(centerX, 1, centerX + 1, 5, resolveAccentColor());

        ctx.enableScissor(
                getRenderX(ctx.getScaledWindowWidth()) + 4,
                getRenderY(ctx.getScaledWindowHeight()),
                getRenderX(ctx.getScaledWindowWidth()) + Math.round((cachedWidth - 4) * getScaleX()),
                getRenderY(ctx.getScaledWindowHeight()) + Math.round(cachedHeight * getScaleY())
        );

        float pxPerDeg = 1.15f;
        for (int i = 0; i < 8; i++) {
            float targetDeg = i * 45.0f;
            float diff = wrapAngle(targetDeg - normYaw);
            if (Math.abs(diff) > 85f) continue;
            int drawX = Math.round(centerX + diff * pxPerDeg);
            String label = CARDINALS[i];
            boolean cardinal = (i % 2 == 0);
            int col = cardinal ? resolveTextColor() : RenderUtils.withAlpha(0x94A3B8, getOpacity());
            int lw = tr.getWidth(label);
            ctx.drawText(tr, label, drawX - lw / 2, 7, col, useDropShadow());
        }

        ctx.disableScissor();
    }

    private static float wrapAngle(float deg) {
        deg %= 360f;
        if (deg >= 180f) deg -= 360f;
        if (deg < -180f) deg += 360f;
        return deg;
    }
}
