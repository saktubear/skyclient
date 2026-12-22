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
    public final NumberSetting bannerDuration = addSetting(new NumberSetting("duration", "Banner Duration", "Seconds to show the expiring alert banner", 2.5, 1.0, 6.0, 0.5, false, "s"));
    public final NumberSetting alertYOffset = addSetting(new NumberSetting("yOffset", "Vertical Offset", "Distance from top of screen", 34.0, 10.0, 160.0, 2.0, true, "px"));
    public final com.skyclient.core.setting.ColorSetting borderColor = addSetting(new com.skyclient.core.setting.ColorSetting("borderColor", "Border Color", "Banner outline color", 0xFF5B8DEF));
    public final com.skyclient.core.setting.ColorSetting textColor = addSetting(new com.skyclient.core.setting.ColorSetting("textColor", "Text Color", "Alert banner text color", 0xFFFACC15));

    private final Set<String> alerted = new HashSet<>();
    private net.minecraft.client.network.ClientPlayerEntity lastPlayerRef = null;
    private String activeAlertText = "";
    private long alertUntilMs = 0L;
    private long lastCheckMs = 0L;

    public PotionAlertModule() {
        super("potion_alert", "Potion Alerts", "Displays a non-intrusive banner when key PvP potions are expiring.", ModuleCategory.VISUALS, false);
    }

    public void renderOverlay(DrawContext ctx, MinecraftClient mc) {
        if (!isEnabled() || mc.player == null) {
            alerted.clear();
            lastPlayerRef = null;
            return;
        }
        if (mc.player != lastPlayerRef) {
            lastPlayerRef = mc.player;
            alerted.clear();
            alertUntilMs = 0L;
            activeAlertText = "";
        }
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
            int y = alertYOffset.getIntValue();
            RenderUtils.drawRoundedRect(ctx, x, y, bw, bh, 4, 0xCC16181C);
            RenderUtils.drawRoundedOutline(ctx, x, y, bw, bh, 4, RenderUtils.withAlpha(borderColor.getValue(), 0.85f));
            ctx.drawText(tr, activeAlertText, x + 8, y + 5, textColor.getValue(), true);
        }
    }

    private void checkEffects(MinecraftClient mc, long now) {
        int thresholdTicks = warnSeconds.getIntValue() * 20;
        Set<String> activeKeys = new HashSet<>();
        for (StatusEffectInstance inst : mc.player.getStatusEffects()) {
            if (inst.isInfinite()) continue;
            var type = inst.getEffectType();
            boolean keyPvpBuff = type.equals(StatusEffects.SPEED)
                    || type.equals(StatusEffects.STRENGTH)
                    || type.equals(StatusEffects.FIRE_RESISTANCE)
                    || type.equals(StatusEffects.REGENERATION);
            if (!keyPvpBuff) continue;

            String key = type.value().getTranslationKey();
            activeKeys.add(key);
            int dur = inst.getDuration();
            if (dur > 0 && dur <= thresholdTicks) {
                if (alerted.add(key)) {
                    activeAlertText = type.value().getName().getString() + " expiring (" + (dur / 20) + "s)";
                    alertUntilMs = now + Math.round(bannerDuration.getValue() * 1000.0);
                }
            } else if (dur > thresholdTicks + 40) {
                alerted.remove(key);
            }
        }
        alerted.retainAll(activeKeys);
    }
}
