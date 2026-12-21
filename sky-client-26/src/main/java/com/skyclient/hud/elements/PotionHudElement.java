package com.skyclient.hud.elements;

import com.skyclient.gui.RenderUtils;
import com.skyclient.hud.HudElement;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.Hud;
import net.minecraft.world.effect.MobEffect;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffectUtil;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.core.Holder;
import net.minecraft.resources.Identifier;

import java.util.ArrayList;
import java.util.List;

public class PotionHudElement extends HudElement {
    private record Entry(Identifier sprite, String title, String duration, int color) {}

    private final List<Entry> entries = new ArrayList<>();
    private boolean showEffectName = true;
    private boolean compact = false;

    public PotionHudElement() {
        super("potions", "Potion Effects", "potions", 0.821, 0.02, true);
    }

    public void setShowEffectName(boolean showEffectName) {
        this.showEffectName = showEffectName;
        markDirty();
    }

    public void setCompact(boolean compact) {
        this.compact = compact;
        markDirty();
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 500L;
    }

    @Override
    protected void refreshCache(Minecraft mc, boolean editorPreview) {
        entries.clear();
        Font tr = mc.font;
        int maxW = 54;

        if (editorPreview || mc.player == null) {
            entries.add(new Entry(Hud.getMobEffectSprite(MobEffects.SPEED), "Speed II", "1:42", 0xFFFACC15));
            entries.add(new Entry(Hud.getMobEffectSprite(MobEffects.STRENGTH), "Strength II", "1:15", 0xFFEF4444));
            entries.add(new Entry(Hud.getMobEffectSprite(MobEffects.FIRE_RESISTANCE), "Fire Res", "4:20", 0xFFFBBF24));
        } else {
            float tickRate = mc.level != null ? mc.level.tickRateManager().tickrate() : 20.0f;
            for (MobEffectInstance inst : mc.player.getActiveEffects()) {
                Holder<MobEffect> type = inst.getEffect();
                Identifier sprite = Hud.getMobEffectSprite(type);
                String name = type.value().getDisplayName().getString();
                int amp = inst.getAmplifier();
                String roman = switch (amp) {
                    case 0 -> "";
                    case 1 -> " II";
                    case 2 -> " III";
                    case 3 -> " IV";
                    default -> " " + (amp + 1);
                };
                String dur = inst.isInfiniteDuration() ? "**:**" : MobEffectUtil.formatDuration(inst, 1.0f, tickRate).getString();
                int color = inst.getDuration() > 0 && inst.getDuration() < 200 ? 0xFFEF4444 : resolveTextColor();
                entries.add(new Entry(sprite, name + roman, dur, color));
            }
        }

        if (entries.isEmpty()) {
            cachedWidth = 80;
            cachedHeight = 20;
            return;
        }

        int rowH = compact ? 18 : 22;
        for (Entry e : entries) {
            String rowText = showEffectName ? (e.title + " " + e.duration) : e.duration;
            maxW = Math.max(maxW, 24 + tr.width(rowText) + 8);
        }
        cachedWidth = maxW;
        cachedHeight = entries.size() * rowH + 6;
    }

    @Override
    protected void drawCached(GuiGraphicsExtractor ctx, Minecraft mc, boolean editorPreview) {
        if (entries.isEmpty() && !editorPreview) return;
        drawElementFrame(ctx);
        Font tr = mc.font;
        int rowH = compact ? 18 : 22;
        for (int i = 0; i < entries.size(); i++) {
            Entry e = entries.get(i);
            int y = 3 + i * rowH;
            ctx.blitSprite(RenderPipelines.GUI_TEXTURED, e.sprite, 4, y + 1, 16, 16);
            if (compact || !showEffectName) {
                String text = showEffectName ? (e.title + " " + e.duration) : e.duration;
                ctx.text(tr, text, 24, y + 5, RenderUtils.withAlpha(e.color, getOpacity()), useDropShadow());
            } else {
                ctx.text(tr, e.title, 24, y + 1, RenderUtils.withAlpha(e.color, getOpacity()), useDropShadow());
                ctx.text(tr, e.duration, 24, y + 11, RenderUtils.withAlpha(0xFF94A3B8, getOpacity()), useDropShadow());
            }
        }
    }
}
