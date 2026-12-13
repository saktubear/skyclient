package com.skyclient.modules.visuals;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.NumberSetting;
import com.skyclient.gui.RenderUtils;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffects;

import java.util.HashSet;
import java.util.Set;

public class PotionAlertModule extends Module {
    public final NumberSetting warnSeconds = addSetting(new NumberSetting("warnSeconds", "Warn Seconds", "Alert when tracked buff drops below this many seconds", 10.0, 3.0, 30.0, 1.0, true, "s"));

    private final Set<String> alerted = new HashSet<>();
    private String activeAlertText = "";
    private long alertUntilMs = 0L;
    private long lastCheckMs = 0L;

    public PotionAlertModule() {
        super("potion_alert", "Potion Alerts", "Displays a non-intrusive banner when key PvP potions are expiring.", ModuleCategory.VISUALS, false);
    }

    public void renderOverlay(DrawContext ctx, MinecraftClient mc) {
        if (!isEnabled() || mc.player == null) return;
        long now = System.currentTimeMillis();
        if (now - lastCheckMs >= 500L) {
            lastCheckMs = now;
            checkEffects(mc, now);
        }

        if (now < alertUntilMs && !activeAlertText.isEmpty()) {
            TextRenderer tr = mc.textRenderer;
            int tw = tr.getWidth(activeAlertText);
            int bw = tw + 16;
            int bh = 18;
            int x = (ctx.getScaledWindowWidth() - bw) / 2;
            int y = 34;
            RenderUtils.drawRoundedRect(ctx, x, y, bw, bh, 4, 0xCC0D1119);
            RenderUtils.drawRoundedOutline(ctx, x, y, bw, bh, 4, 0xCC38BDF8);
            ctx.drawText(tr, activeAlertText, x + 8, y + 5, 0xFFFBBF24, true);
        }
    }

    private void checkEffects(MinecraftClient mc, long now) {
        int thresholdTicks = warnSeconds.getIntValue() * 20;
        for (StatusEffectInstance inst : mc.player.getStatusEffects()) {
            if (inst.isInfinite()) continue;
            var type = inst.getEffectType();
            boolean keyPvpBuff = type.equals(StatusEffects.SPEED)
                    || type.equals(StatusEffects.STRENGTH)
                    || type.equals(StatusEffects.FIRE_RESISTANCE)
                    || type.equals(StatusEffects.REGENERATION);
            if (!keyPvpBuff) continue;

            String key = type.value().getTranslationKey();
            int dur = inst.getDuration();
            if (dur > 0 && dur <= thresholdTicks) {
                if (alerted.add(key)) {
                    activeAlertText = type.value().getName().getString() + " expiring (" + (dur / 20) + "s)";
                    alertUntilMs = now + 2600L;
                }
            } else if (dur > thresholdTicks + 40) {
                alerted.remove(key);
            }
        }
    }
}
