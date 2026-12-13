package com.skyclient.hud.elements;

import com.skyclient.gui.RenderUtils;
import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;

public class CoordinatesHudElement extends HudElement {
    private int lastX = Integer.MIN_VALUE;
    private int lastY = Integer.MIN_VALUE;
    private int lastZ = Integer.MIN_VALUE;
    private String lastDim = "";
    private String line1 = "XYZ: 0 / 64 / 0";
    private String line2 = "";
    private boolean showNether = true;
    private boolean showDirection = true;
    private String lastFacing = "";

    public CoordinatesHudElement() {
        super("coordinates", "Coordinates", "coordinates", 0.02, 0.27, true);
    }

    public void setShowNether(boolean showNether) {
        this.showNether = showNether;
        markDirty();
    }

    public void setShowDirection(boolean showDirection) {
        this.showDirection = showDirection;
        markDirty();
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 100L;
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        int bx = 128, by = 64, bz = -240;
        String dim = "overworld";
        String facing = "N";
        if (!editorPreview && mc.player != null && mc.world != null) {
            bx = mc.player.getBlockX();
            by = mc.player.getBlockY();
            bz = mc.player.getBlockZ();
            dim = mc.world.getRegistryKey().getValue().getPath();
            facing = getCardinal(mc.player.getYaw());
        }

        if (bx != lastX || by != lastY || bz != lastZ || !dim.equals(lastDim) || !facing.equals(lastFacing) || dirty) {
            lastX = bx;
            lastY = by;
            lastZ = bz;
            lastDim = dim;
            lastFacing = facing;

            line1 = "XYZ: " + bx + " / " + by + " / " + bz + (showDirection ? (" [" + facing + "]") : "");
            if (showNether && ("overworld".equals(dim) || "the_nether".equals(dim))) {
                boolean inNether = "the_nether".equals(dim);
                int nx = inNether ? bx * 8 : Math.floorDiv(bx, 8);
                int nz = inNether ? bz * 8 : Math.floorDiv(bz, 8);
                line2 = (inNether ? "OW: " : "Nether: ") + nx + " / " + nz;
            } else {
                line2 = "";
            }

            TextRenderer tr = mc.textRenderer;
            int w1 = Math.round(tr.getWidth(line1) * getTextSize());
            int w2 = line2.isEmpty() ? 0 : Math.round(tr.getWidth(line2) * getTextSize());
            cachedWidth = Math.max(80, Math.max(w1, w2) + 10);
            int lines = line2.isEmpty() ? 1 : 2;
            cachedHeight = Math.max(14, Math.round(tr.fontHeight * getTextSize()) * lines + (lines == 2 ? 9 : 6));
        }
    }

    @Override
    protected void drawCached(DrawContext ctx, MinecraftClient mc, boolean editorPreview) {
        drawElementFrame(ctx);
        TextRenderer tr = mc.textRenderer;
        drawScaledText(ctx, tr, line1, 5, 3, cachedWidth - 10, resolveTextColor());
        if (!line2.isEmpty()) {
            int y2 = 3 + Math.round(tr.fontHeight * getTextSize()) + 2;
            drawScaledText(ctx, tr, line2, 5, y2, cachedWidth - 10, resolveAccentColor());
        }
    }

    private static String getCardinal(float yaw) {
        float norm = ((yaw % 360f) + 360f) % 360f;
        if (norm >= 337.5f || norm < 22.5f) return "S";
        if (norm < 67.5f) return "SW";
        if (norm < 112.5f) return "W";
        if (norm < 157.5f) return "NW";
        if (norm < 202.5f) return "N";
        if (norm < 247.5f) return "NE";
        if (norm < 292.5f) return "E";
        return "SE";
    }
}
