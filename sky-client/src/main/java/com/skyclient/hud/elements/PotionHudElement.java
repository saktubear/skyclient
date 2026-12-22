package com.skyclient.hud.elements;

import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gl.RenderPipelines;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.hud.InGameHud;
import net.minecraft.client.network.ClientPlayerEntity;
import net.minecraft.entity.effect.StatusEffect;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffectUtil;
import net.minecraft.entity.effect.StatusEffects;
import net.minecraft.registry.entry.RegistryEntry;
import net.minecraft.util.Identifier;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public class PotionHudElement extends HudElement {
    private record Entry(Identifier sprite, String title, String duration, int sortDuration) {}

    private static final long EMPTY_GRACE_MS = 150L;

    private List<Entry> entries = new ArrayList<>();
    private boolean showEffectName = true;
    private boolean compact = false;
    private boolean lastPreview = false;
    private ClientPlayerEntity lastPlayerRef = null;
    private long lastNonEmptyMs = 0L;
    private boolean lastHadLongEffect = false;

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
        return 100L;
    }

    @Override
    protected boolean ignorePerfThrottle() {
        return true;
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        TextRenderer tr = mc.textRenderer;
        int padX = getPaddingX();
        int padY = getPaddingY();
        float tScale = getTextSize();
        long now = System.currentTimeMillis();

        boolean preview = editorPreview || mc.player == null;
        if (preview != lastPreview) {
            lastPreview = preview;
            lastNonEmptyMs = 0L;
            lastHadLongEffect = false;
        }

        List<Entry> next = new ArrayList<>();
        if (preview) {
            lastPlayerRef = null;
            next.add(new Entry(InGameHud.getEffectTexture(StatusEffects.SPEED), "Speed II", "1:42", 2040));
            next.add(new Entry(InGameHud.getEffectTexture(StatusEffects.STRENGTH), "Strength II", "1:15", 1500));
            next.add(new Entry(InGameHud.getEffectTexture(StatusEffects.FIRE_RESISTANCE), "Fire Res", "4:20", 5200));
        } else {
            ClientPlayerEntity player = mc.player;
            boolean samePlayer = player == lastPlayerRef;
            if (!samePlayer) {
                lastPlayerRef = player;
                lastNonEmptyMs = 0L;
                lastHadLongEffect = false;
                entries = new ArrayList<>();
            }

            float tickRate = 20.0f;
            if (mc.world != null) {
                try {
                    float trVal = mc.world.getTickManager().getTickRate();
                    if (trVal > 0.0f && Float.isFinite(trVal)) {
                        tickRate = trVal;
                    }
                } catch (Throwable ignored) {}
            }

            boolean sawLong = false;
            try {
                List<StatusEffectInstance> snapshot = new ArrayList<>(player.getStatusEffects());
                for (StatusEffectInstance inst : snapshot) {
                    if (inst == null) continue;
                    try {
                        RegistryEntry<StatusEffect> type = inst.getEffectType();
                        if (type == null) continue;
                        Identifier sprite = InGameHud.getEffectTexture(type);
                        if (sprite == null) continue;
                        String name = type.value().getName().getString();
                        int amp = inst.getAmplifier();
                        String roman = switch (amp) {
                            case 0 -> "";
                            case 1 -> " II";
                            case 2 -> " III";
                            case 3 -> " IV";
                            default -> amp > 0 ? " " + (amp + 1) : "";
                        };
                        boolean inf = inst.isInfinite();
                        int rawDur = inst.getDuration();
                        if (inf || rawDur > 30) {
                            sawLong = true;
                        }
                        String dur = inf ? "**:**" : StatusEffectUtil.getDurationText(inst, 1.0f, tickRate).getString();
                        next.add(new Entry(sprite, name + roman, dur, inf ? Integer.MAX_VALUE : rawDur));
                    } catch (Throwable ignored) {}
                }
            } catch (Throwable ignored) {
                // Keep previous entries on transient CME/state swap mid-fight
                return;
            }

            next.sort(Comparator.comparing(Entry::title).thenComparingInt(Entry::sortDuration));

            if (!next.isEmpty()) {
                entries = next;
                lastNonEmptyMs = now;
                lastHadLongEffect = sawLong;
            } else if (samePlayer && player.isAlive() && !entries.isEmpty() && lastHadLongEffect
                    && (now - lastNonEmptyMs) < EMPTY_GRACE_MS) {
                return;
            } else {
                entries = next;
                lastHadLongEffect = false;
            }
        }

        if (preview) {
            entries = next;
        }

        if (entries.isEmpty()) {
            cachedWidth = 80;
            cachedHeight = 20;
            return;
        }

        int rowH = compact ? Math.max(16, Math.round(14 * tScale) + 4) : Math.max(20, Math.round(18 * tScale) + 4);
        int maxW = 54;
        for (Entry e : entries) {
            int textW;
            if (compact || !showEffectName) {
                String rowText = showEffectName ? (e.title + " " + e.duration) : e.duration;
                textW = Math.round(tr.getWidth(rowText) * tScale);
            } else {
                int w1 = Math.round(tr.getWidth(e.title) * tScale);
                int w2 = Math.round(tr.getWidth(e.duration) * tScale);
                textW = Math.max(w1, w2);
            }
            maxW = Math.max(maxW, padX + 20 + textW + padX);
        }
        cachedWidth = maxW;
        cachedHeight = entries.size() * rowH + padY * 2;
    }

    @Override
    protected void drawCached(DrawContext ctx, MinecraftClient mc, boolean editorPreview) {
        if (!editorPreview && mc.player == null) return;
        if (entries.isEmpty() && !editorPreview) return;
        drawElementFrame(ctx);
        TextRenderer tr = mc.textRenderer;
        int padX = getPaddingX();
        int padY = getPaddingY();
        float tScale = getTextSize();
        int rowH = compact ? Math.max(16, Math.round(14 * tScale) + 4) : Math.max(20, Math.round(18 * tScale) + 4);
        int textColor = resolveTextColor();
        int textBoxW = Math.max(10, cachedWidth - (padX + 20) - padX);

        for (int i = 0; i < entries.size(); i++) {
            Entry e = entries.get(i);
            int y = padY + i * rowH;
            int iconY = y + Math.max(0, (rowH - 16) / 2);
            if (e.sprite != null) {
                ctx.drawGuiTexture(RenderPipelines.GUI_TEXTURED, e.sprite, padX, iconY, 16, 16);
            }
            if (compact || !showEffectName) {
                String text = showEffectName ? (e.title + " " + e.duration) : e.duration;
                int ty = y + Math.max(0, (rowH - Math.round(9 * tScale)) / 2);
                drawScaledText(ctx, tr, text, padX + 20, ty, textBoxW, textColor);
            } else {
                drawScaledText(ctx, tr, e.title, padX + 20, y + 1, textBoxW, textColor);
                drawScaledText(ctx, tr, e.duration, padX + 20, y + 1 + Math.round(10 * tScale), textBoxW, textColor);
            }
        }
    }
}
