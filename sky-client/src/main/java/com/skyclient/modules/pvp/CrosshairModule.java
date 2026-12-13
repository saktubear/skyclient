package com.skyclient.modules.pvp;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.ColorSetting;
import com.skyclient.core.setting.EnumSetting;
import com.skyclient.core.setting.NumberSetting;
import com.skyclient.gui.RenderUtils;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.option.Perspective;

public class CrosshairModule extends Module {
    public enum Style {
        CROSS("Cross"),
        DOT("Dot"),
        T_SHAPE("T-Shape"),
        CIRCLE("Circle"),
        ARROW("Chevron");

        private final String label;
        Style(String label) { this.label = label; }
        public String getLabel() { return label; }
    }

    public final EnumSetting<Style> style = addSetting(new EnumSetting<>("style", "Style", "Crosshair shape preset", Style.CROSS));
    public final NumberSetting size = addSetting(new NumberSetting("size", "Arm Length", "Length of crosshair arms in pixels", 5.0, 2.0, 16.0, 1.0, true, "px"));
    public final NumberSetting thickness = addSetting(new NumberSetting("thickness", "Thickness", "Line thickness in pixels", 1.0, 1.0, 4.0, 1.0, true, "px"));
    public final NumberSetting gap = addSetting(new NumberSetting("gap", "Center Gap", "Gap from screen center in pixels", 3.0, 0.0, 12.0, 1.0, true, "px"));
    public final BooleanSetting centerDot = addSetting(new BooleanSetting("centerDot", "Center Dot", "Draw a crisp center pixel dot", true));
    public final BooleanSetting outline = addSetting(new BooleanSetting("outline", "Outline", "Draw 1px dark outline around crosshair", true));
    public final BooleanSetting dynamicSpread = addSetting(new BooleanSetting("dynamicSpread", "Dynamic Spread", "Expand gap slightly while sprinting or on attack cooldown", true));
    public final BooleanSetting showInThirdPerson = addSetting(new BooleanSetting("thirdPerson", "Show in 3rd Person", "Keep crosshair visible in third person", false));
    public final ColorSetting color = addSetting(new ColorSetting("color", "Color", "Primary crosshair color", 0xFF38BDF8));
    public final ColorSetting outlineColor = addSetting(new ColorSetting("outlineColor", "Outline Color", "Outline stroke color", 0xD0090D16));

    public CrosshairModule() {
        super("crosshair", "Crosshair Studio", "Custom crosshair shapes, outlines, gaps, colors, and dynamic spread.", ModuleCategory.PVP, false, true);
    }

    public void renderCustomCrosshair(DrawContext ctx) {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc.options.hudHidden) return;
        if (!showInThirdPerson.getValue() && mc.options.getPerspective() != Perspective.FIRST_PERSON) return;

        int cx = ctx.getScaledWindowWidth() / 2;
        int cy = ctx.getScaledWindowHeight() / 2;
        int len = size.getIntValue();
        int thick = thickness.getIntValue();
        int g = gap.getIntValue();

        if (dynamicSpread.getValue() && mc.player != null) {
            if (mc.player.isSprinting()) g += 2;
            float cooldown = mc.player.getAttackCooldownProgress(0.5f);
            if (cooldown < 0.95f) {
                g += Math.round((1.0f - cooldown) * 4.0f);
            }
        }

        int col = color.getValue();
        int outCol = outlineColor.getValue();
        boolean hasOut = outline.getValue();
        int halfT = thick / 2;

        switch (style.getValue()) {
            case DOT -> drawOutlinedRect(ctx, cx - halfT, cy - halfT, thick, thick, col, outCol, hasOut);
            case CROSS -> {
                // Top
                drawOutlinedRect(ctx, cx - halfT, cy - g - len, thick, len, col, outCol, hasOut);
                // Bottom
                drawOutlinedRect(ctx, cx - halfT, cy + g + (thick % 2 == 0 ? 0 : 1), thick, len, col, outCol, hasOut);
                // Left
                drawOutlinedRect(ctx, cx - g - len, cy - halfT, len, thick, col, outCol, hasOut);
                // Right
                drawOutlinedRect(ctx, cx + g + (thick % 2 == 0 ? 0 : 1), cy - halfT, len, thick, col, outCol, hasOut);
                if (centerDot.getValue()) {
                    drawOutlinedRect(ctx, cx - halfT, cy - halfT, thick, thick, col, outCol, hasOut);
                }
            }
            case T_SHAPE -> {
                drawOutlinedRect(ctx, cx - halfT, cy + g + 1, thick, len, col, outCol, hasOut);
                drawOutlinedRect(ctx, cx - g - len, cy - halfT, len, thick, col, outCol, hasOut);
                drawOutlinedRect(ctx, cx + g + 1, cy - halfT, len, thick, col, outCol, hasOut);
                if (centerDot.getValue()) {
                    drawOutlinedRect(ctx, cx - halfT, cy - halfT, thick, thick, col, outCol, hasOut);
                }
            }
            case CIRCLE -> {
                int r = Math.max(3, g + len / 2);
                int segments = 24;
                for (int i = 0; i < segments; i++) {
                    double a = (2.0 * Math.PI * i) / segments;
                    int px = cx + (int) Math.round(Math.cos(a) * r);
                    int py = cy + (int) Math.round(Math.sin(a) * r);
                    drawOutlinedRect(ctx, px - halfT, py - halfT, Math.max(1, thick), Math.max(1, thick), col, outCol, hasOut);
                }
                if (centerDot.getValue()) {
                    drawOutlinedRect(ctx, cx - halfT, cy - halfT, thick, thick, col, outCol, hasOut);
                }
            }
            case ARROW -> {
                for (int i = 0; i < len; i++) {
                    drawOutlinedRect(ctx, cx - i - 1, cy + g + i, thick, thick, col, outCol, hasOut);
                    drawOutlinedRect(ctx, cx + i + 1, cy + g + i, thick, thick, col, outCol, hasOut);
                }
                if (centerDot.getValue()) {
                    drawOutlinedRect(ctx, cx - halfT, cy - halfT, thick, thick, col, outCol, hasOut);
                }
            }
        }
    }

    private void drawOutlinedRect(DrawContext ctx, int x, int y, int w, int h, int col, int outCol, boolean hasOut) {
        if (hasOut) {
            RenderUtils.drawRectOutline(ctx, x - 1, y - 1, w + 2, h + 2, outCol);
        }
        ctx.fill(x, y, x + w, y + h, col);
    }
}
