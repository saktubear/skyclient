package com.skyclient.modules.visuals;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.ModuleManager;
import com.skyclient.core.setting.ColorSetting;
import com.skyclient.core.setting.NumberSetting;
import com.skyclient.gui.RenderUtils;
import com.skyclient.modules.performance.PerformanceModeModule;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;

public class LowHealthWarningModule extends Module {
    public final NumberSetting thresholdHearts = addSetting(new NumberSetting("threshold", "HP Threshold", "Warn when health falls at or below this HP (20 = 10 hearts)", 6.0, 2.0, 14.0, 1.0, true, " HP"));
    public final NumberSetting maxOpacity = addSetting(new NumberSetting("opacity", "Max Opacity", "Maximum edge glow opacity", 0.35, 0.1, 0.8, 0.05, false, ""));
    public final ColorSetting color = addSetting(new ColorSetting("color", "Warning Color", "Vignette edge warning color", 0xFFEF4444));

    public LowHealthWarningModule() {
        super("low_health", "Low Health Warning", "Displays a subtle screen-edge alert when health drops low.", ModuleCategory.VISUALS, false);
    }

    public void renderOverlay(DrawContext ctx, MinecraftClient mc) {
        if (!isEnabled() || mc.player == null || mc.player.isCreative() || mc.player.isSpectator()) return;
        float hp = mc.player.getHealth();
        double thresh = thresholdHearts.getValue();
        if (hp > thresh || hp <= 0f) return;

        float severity = (float) Math.max(0.2, Math.min(1.0, (thresh - hp + 1.0) / thresh));
        PerformanceModeModule perf = ModuleManager.getInstance().get(PerformanceModeModule.class);
        float pulse = 1.0f;
        if (perf == null || !perf.isEnabled()) {
            pulse = 0.72f + 0.28f * (float) Math.sin(System.currentTimeMillis() / 220.0);
        }
        float alpha = severity * pulse * maxOpacity.getFloatValue();
        int w = ctx.getScaledWindowWidth();
        int h = ctx.getScaledWindowHeight();
        int edge = Math.max(14, Math.min(w, h) / 12);
        int solid = RenderUtils.withAlpha(color.getValue(), alpha);
        int clear = RenderUtils.withAlpha(color.getValue(), 0f);
        ctx.fillGradient(0, 0, w, edge, solid, clear);
        ctx.fillGradient(0, h - edge, w, h, clear, solid);
    }
}
