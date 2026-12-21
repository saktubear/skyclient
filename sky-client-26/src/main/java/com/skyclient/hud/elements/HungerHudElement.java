package com.skyclient.hud.elements;

import com.skyclient.gui.RenderUtils;
import com.skyclient.hud.HudElement;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.world.food.FoodData;

public class HungerHudElement extends HudElement {
    private int lastFood = -1;
    private float lastSat = -1f;
    private boolean showSaturation = true;

    public HungerHudElement() {
        super("hunger", "Hunger HUD", "hunger", 0.985, 0.90, false);
    }

    public void setShowSaturation(boolean showSaturation) {
        this.showSaturation = showSaturation;
        markDirty();
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 200L;
    }

    @Override
    protected void refreshCache(Minecraft mc, boolean editorPreview) {
        int food = 19;
        float sat = 12.4f;
        if (!editorPreview && mc.player != null) {
            FoodData hm = mc.player.getFoodData();
            food = hm.getFoodLevel();
            sat = hm.getSaturationLevel();
        }
        if (food != lastFood || Math.abs(sat - lastSat) > 0.1f || dirty) {
            lastFood = food;
            lastSat = sat;
            cachedText = showSaturation
                    ? String.format(java.util.Locale.ROOT, "Food %d/20 (%.1f Sat)", food, sat)
                    : ("Food " + food + "/20");
            cachedWidth = Math.max(70, Math.round(mc.font.width(cachedText) * getTextSize()) + 10);
            cachedHeight = 22;
        }
    }

    @Override
    protected void drawCached(GuiGraphicsExtractor ctx, Minecraft mc, boolean editorPreview) {
        drawElementFrame(ctx);
        drawScaledText(ctx, mc.font, cachedText, 5, 3, cachedWidth - 10, resolveTextColor());
        int barW = cachedWidth - 10;
        int barY = cachedHeight - 6;
        ctx.fill(5, barY, 5 + barW, barY + 3, RenderUtils.withAlpha(0xFF14141A, getOpacity()));
        float ratio = Math.max(0f, Math.min(1f, lastFood / 20f));
        int fillW = Math.round(barW * ratio);
        int barCol = lastFood <= 6 ? 0xFFEF4444 : 0xFFFACC15;
        if (fillW > 0) {
            ctx.fill(5, barY, 5 + fillW, barY + 3, RenderUtils.withAlpha(barCol, getOpacity()));
        }
    }
}
