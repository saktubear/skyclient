package com.skyclient.hud.elements;

import com.skyclient.gui.RenderUtils;
import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;

public class HealthHudElement extends HudElement {
    private float lastHp = -1f;
    private float lastMax = -1f;
    private float lastAbs = -1f;
    private boolean showBar = true;

    public HealthHudElement() {
        super("health", "Health HUD", "health", 0.50, 0.72, false);
    }

    public void setShowBar(boolean showBar) {
        this.showBar = showBar;
        markDirty();
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 100L;
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        float hp = 18.5f, max = 20.0f, abs = 4.0f;
        if (!editorPreview && mc.player != null) {
            hp = mc.player.getHealth();
            max = mc.player.getMaxHealth();
            abs = mc.player.getAbsorptionAmount();
        }
        if (hp != lastHp || max != lastMax || abs != lastAbs || dirty) {
            lastHp = hp;
            lastMax = max;
            lastAbs = abs;
            if (abs > 0.05f) {
                cachedText = String.format(java.util.Locale.ROOT, "HP %.1f/%.0f (+%.0f)", hp, max, abs);
            } else {
                cachedText = String.format(java.util.Locale.ROOT, "HP %.1f/%.0f", hp, max);
            }
            cachedWidth = Math.max(76, Math.round(mc.textRenderer.getWidth(cachedText) * getTextSize()) + 12);
            cachedHeight = showBar ? 22 : 15;
        }
    }

    @Override
    protected void drawCached(DrawContext ctx, MinecraftClient mc, boolean editorPreview) {
        drawElementFrame(ctx);
        float ratio = lastMax > 0 ? Math.max(0f, Math.min(1f, lastHp / lastMax)) : 1f;
        int labelCol = ratio < 0.3f ? RenderUtils.withAlpha(0xFFEF4444, getOpacity()) : resolveTextColor();
        drawScaledText(ctx, mc.textRenderer, cachedText, 5, 3, cachedWidth - 10, labelCol);

        if (showBar) {
            int barW = cachedWidth - 10;
            int barY = cachedHeight - 6;
            ctx.fill(5, barY, 5 + barW, barY + 3, RenderUtils.withAlpha(0xFF14141A, getOpacity()));
            int fillW = Math.round(barW * ratio);
            int barCol = ratio < 0.3f ? 0xFFEF4444 : (lastAbs > 0 ? 0xFFFACC15 : 0xFF00AF5C);
            if (fillW > 0) {
                ctx.fill(5, barY, 5 + fillW, barY + 3, RenderUtils.withAlpha(barCol, getOpacity()));
            }
        }
    }
}
