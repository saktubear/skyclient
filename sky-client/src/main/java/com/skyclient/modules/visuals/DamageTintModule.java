package com.skyclient.modules.visuals;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.ColorSetting;
import com.skyclient.core.setting.NumberSetting;
import com.skyclient.gui.RenderUtils;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;

public class DamageTintModule extends Module {
    public final ColorSetting tintColor = addSetting(new ColorSetting("color", "Tint Color", "Color of the hurt screen-edge vignette", 0xFFF43F5E));
    public final NumberSetting intensity = addSetting(new NumberSetting("intensity", "Intensity", "Maximum edge tint opacity on hit", 0.35, 0.05, 0.85, 0.05, false, ""));
    public final NumberSetting edgeWidth = addSetting(new NumberSetting("edgeWidth", "Vignette Depth", "Thickness of the screen-edge hurt gradient", 1.0, 0.5, 2.5, 0.25, false, "x"));
    public final BooleanSetting reduceHurtTilt = addSetting(new BooleanSetting("reduceTilt", "Reduce Hurt Shake", "Softens camera shake when taking damage", false));

    public DamageTintModule() {
        super("damage_tint", "Damage Tint", "Custom screen-edge vignette tint when taking damage.", ModuleCategory.VISUALS, true);
    }

    public void renderOverlay(DrawContext ctx, MinecraftClient mc) {
        if (!isEnabled() || mc.player == null || mc.player.hurtTime <= 0) return;
        float progress = mc.player.hurtTime / 10.0f;
        float alpha = Math.max(0f, Math.min(1f, progress * intensity.getFloatValue()));
        if (alpha <= 0.01f) return;

        int w = ctx.getScaledWindowWidth();
        int h = ctx.getScaledWindowHeight();
        int edge = Math.max(16, Math.round(Math.min(w, h) / 10f * edgeWidth.getFloatValue()));
        int solid = RenderUtils.withAlpha(tintColor.getValue(), alpha);
        int clear = RenderUtils.withAlpha(tintColor.getValue(), 0f);

        ctx.fillGradient(0, 0, w, edge, solid, clear);
        ctx.fillGradient(0, h - edge, w, h, clear, solid);
    }
}
