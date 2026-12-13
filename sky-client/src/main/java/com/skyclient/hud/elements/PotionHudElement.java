package com.skyclient.hud.elements;

import com.skyclient.gui.RenderUtils;
import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gl.RenderPipelines;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.hud.InGameHud;
import net.minecraft.entity.effect.StatusEffect;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffectUtil;
import net.minecraft.entity.effect.StatusEffects;
import net.minecraft.registry.entry.RegistryEntry;
import net.minecraft.util.Identifier;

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
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        entries.clear();
        TextRenderer tr = mc.textRenderer;
        int maxW = 54;

        if (editorPreview || mc.player == null) {
            entries.add(new Entry(InGameHud.getEffectTexture(StatusEffects.SPEED), "Speed II", "1:42", 0xFF38BDF8));
            entries.add(new Entry(InGameHud.getEffectTexture(StatusEffects.STRENGTH), "Strength II", "1:15", 0xFFF43F5E));
            entries.add(new Entry(InGameHud.getEffectTexture(StatusEffects.FIRE_RESISTANCE), "Fire Res", "4:20", 0xFFFBBF24));
        } else {
            float tickRate = mc.world != null ? mc.world.getTickManager().getTickRate() : 20.0f;
            for (StatusEffectInstance inst : mc.player.getStatusEffects()) {
                RegistryEntry<StatusEffect> type = inst.getEffectType();
                Identifier sprite = InGameHud.getEffectTexture(type);
                String name = type.value().getName().getString();
                int amp = inst.getAmplifier();
                String roman = switch (amp) {
                    case 0 -> "";
                    case 1 -> " II";
                    case 2 -> " III";
                    case 3 -> " IV";
                    default -> " " + (amp + 1);
                };
                String dur = inst.isInfinite() ? "**:**" : StatusEffectUtil.getDurationText(inst, 1.0f, tickRate).getString();
                int color = inst.getDuration() > 0 && inst.getDuration() < 200 ? 0xFFF43F5E : resolveTextColor();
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
            maxW = Math.max(maxW, 24 + tr.getWidth(rowText) + 8);
        }
        cachedWidth = maxW;
        cachedHeight = entries.size() * rowH + 6;
    }

    @Override
    protected void drawCached(DrawContext ctx, MinecraftClient mc, boolean editorPreview) {
        if (entries.isEmpty() && !editorPreview) return;
        drawElementFrame(ctx);
        TextRenderer tr = mc.textRenderer;
        int rowH = compact ? 18 : 22;
        for (int i = 0; i < entries.size(); i++) {
            Entry e = entries.get(i);
            int y = 3 + i * rowH;
            ctx.drawGuiTexture(RenderPipelines.GUI_TEXTURED, e.sprite, 4, y + 1, 16, 16);
            if (compact || !showEffectName) {
                String text = showEffectName ? (e.title + " " + e.duration) : e.duration;
                ctx.drawText(tr, text, 24, y + 5, RenderUtils.withAlpha(e.color, getOpacity()), useDropShadow());
            } else {
                ctx.drawText(tr, e.title, 24, y + 1, RenderUtils.withAlpha(e.color, getOpacity()), useDropShadow());
                ctx.drawText(tr, e.duration, 24, y + 11, RenderUtils.withAlpha(0xFF94A3B8, getOpacity()), useDropShadow());
            }
        }
    }
}
