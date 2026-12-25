package com.skyclient.modules.pvp;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.ColorSetting;
import com.skyclient.core.setting.NumberSetting;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.option.Perspective;

/**
 * Simplified Crosshair Studio: keeps the classic vanilla crosshair shape
 * and lets you adjust only its size, color, or keep the original vanilla color.
 */
public class CrosshairModule extends Module {
    public final NumberSetting size = addSetting(new NumberSetting(
            "size",
            "Crosshair Size",
            "Scale multiplier for the vanilla crosshair",
            1.0, 0.5, 2.5, 0.1, false, "x"
    ));
    public final BooleanSetting keepVanillaColor = addSetting(new BooleanSetting(
            "keepVanillaColor",
            "Keep Vanilla Color",
            "Preserve vanilla crosshair color and screen inversion",
            true
    ));
    public final ColorSetting color = addSetting(new ColorSetting(
            "color",
            "Color",
            "Custom crosshair color (used when Keep Vanilla Color is off)",
            0xFFFFFFFF
    ));
    public final BooleanSetting showInThirdPerson = addSetting(new BooleanSetting(
            "thirdPerson",
            "Show in 3rd Person",
            "Keep crosshair visible in third person",
            false
    ));

    public CrosshairModule() {
        super("crosshair", "Crosshair Studio", "Adjust the vanilla crosshair size and color, or keep vanilla color.", ModuleCategory.PVP, false, true);
    }

    public void renderCrosshair(DrawContext ctx, Runnable renderVanilla) {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc == null || mc.options == null || mc.options.hudHidden) return;
        if (!showInThirdPerson.getValue() && mc.options.getPerspective() != Perspective.FIRST_PERSON) return;

        float scale = size.getFloatValue();
        int cx = ctx.getScaledWindowWidth() / 2;
        int cy = ctx.getScaledWindowHeight() / 2;

        if (keepVanillaColor.getValue()) {
            if (Math.abs(scale - 1.0f) < 0.02f) {
                renderVanilla.run();
                return;
            }
            ctx.getMatrices().pushMatrix();
            try {
                ctx.getMatrices().translate(cx, cy);
                ctx.getMatrices().scale(scale, scale);
                ctx.getMatrices().translate(-cx, -cy);
                renderVanilla.run();
            } finally {
                ctx.getMatrices().popMatrix();
            }
            return;
        }

        // Classic vanilla 9x9 '+' crosshair silhouette tinted to the chosen custom color
        int col = color.getValue();
        ctx.getMatrices().pushMatrix();
        try {
            ctx.getMatrices().translate(cx, cy);
            if (Math.abs(scale - 1.0f) >= 0.02f) {
                ctx.getMatrices().scale(scale, scale);
            }
            // Horizontal bar (9px wide, 1px tall, centered at 0)
            ctx.fill(-4, 0, 5, 1, col);
            // Vertical bar (1px wide, 9px tall, centered at 0; skip center pixel to avoid double alpha)
            ctx.fill(0, -4, 1, 0, col);
            ctx.fill(0, 1, 1, 5, col);
        } finally {
            ctx.getMatrices().popMatrix();
        }
    }

    public void renderCustomCrosshair(DrawContext ctx) {
        renderCrosshair(ctx, () -> {});
    }
}
