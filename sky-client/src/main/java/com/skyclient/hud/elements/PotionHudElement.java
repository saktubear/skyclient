package com.skyclient.hud.elements;

import com.skyclient.gui.RenderUtils;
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
    private record Entry(Identifier sprite, String title, String ampBadge, String duration, String shortTimer, int sortDuration, boolean low) {}

    private static final long EMPTY_GRACE_MS = 150L;

    private List<Entry> entries = new ArrayList<>();
    private boolean showEffectName = true;
    private boolean compact = false;
    private boolean statusTimerStyle = false;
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

    public void setStatusTimerStyle(boolean statusTimerStyle) {
        this.statusTimerStyle = statusTimerStyle;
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

    private static String romanBadge(int amp) {
        return switch (amp) {
            case 0 -> "";
            case 1 -> "II";
            case 2 -> "III";
            case 3 -> "IV";
            case 4 -> "V";
            default -> amp > 0 ? String.valueOf(amp + 1) : "";
        };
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
            next.add(new Entry(InGameHud.getEffectTexture(StatusEffects.SPEED), "Speed II", "II", "1:42", "1:42", 2040, false));
            next.add(new Entry(InGameHud.getEffectTexture(StatusEffects.STRENGTH), "Strength II", "II", "0:08", "0:08", 160, true));
            next.add(new Entry(InGameHud.getEffectTexture(StatusEffects.FIRE_RESISTANCE), "Fire Res", "", "4:20", "4:20", 5200, false));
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
                        String badge = romanBadge(amp);
                        String roman = badge.isEmpty() ? "" : (" " + badge);
                        boolean inf = inst.isInfinite();
                        int rawDur = inst.getDuration();
                        if (inf || rawDur > 30) {
                            sawLong = true;
                        }
                        String dur = inf ? "**:**" : StatusEffectUtil.getDurationText(inst, 1.0f, tickRate).getString();
                        String shortDur = inf ? "INF" : dur;
                        boolean low = !inf && rawDur > 0 && rawDur <= 200;
                        next.add(new Entry(sprite, name + roman, badge, dur, shortDur, inf ? Integer.MAX_VALUE : rawDur, low));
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

        if (statusTimerStyle) {
            int tileW = 24;
            int tileH = 26;
            int gap = 3;
            cachedWidth = entries.size() * tileW + (entries.size() - 1) * gap + 4;
            cachedHeight = tileH + 4;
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
        TextRenderer tr = mc.textRenderer;
        float op = getOpacity();

        if (statusTimerStyle) {
            if (isShowBackground()) {
                drawElementFrame(ctx);
            }
            int tileW = 24;
            int tileH = 26;
            int gap = 3;
            boolean pulse = (System.currentTimeMillis() / 320L) % 2L == 0L;
            int baseTextCol = resolveTextColor();

            for (int i = 0; i < entries.size(); i++) {
                Entry e = entries.get(i);
                int tx = 2 + i * (tileW + gap);
                int ty = 2;

                int tileBg = e.low && pulse ? 0x803B1116 : 0x700D111A;
                int tileBorder = e.low ? (pulse ? 0xBBFF5555 : 0x66EF4444) : 0x26FFFFFF;
                RenderUtils.drawRoundedRect(ctx, tx, ty, tileW, tileH, 3, RenderUtils.multiplyAlpha(tileBg, op));
                RenderUtils.drawRoundedOutline(ctx, tx, ty, tileW, tileH, 3, RenderUtils.multiplyAlpha(tileBorder, op));

                if (e.sprite != null) {
                    ctx.drawGuiTexture(RenderPipelines.GUI_TEXTURED, e.sprite, tx + 3, ty + 1, 18, 18);
                }

                // Tiny Roman numeral amplifier badge pinned top-right of icon tile
                if (!e.ampBadge.isEmpty()) {
                    float bs = 0.56f;
                    int bw = tr.getWidth(e.ampBadge);
                    float bx = tx + tileW - bw * bs - 2f;
                    float by = ty + 2f;
                    ctx.getMatrices().pushMatrix();
                    try {
                        ctx.getMatrices().translate(bx, by);
                        ctx.getMatrices().scale(bs, bs);
                        ctx.drawText(tr, e.ampBadge, 0, 0, RenderUtils.withAlpha(0xFFFFFFFF, op), useDropShadow());
                    } finally {
                        ctx.getMatrices().popMatrix();
                    }
                }

                // Short timer centered underneath effect icon
                float ts = 0.62f;
                int dw = tr.getWidth(e.shortTimer);
                float dx = tx + (tileW - dw * ts) / 2f;
                float dy = ty + 19.5f;
                int timerCol = e.low
                        ? RenderUtils.withAlpha(pulse ? 0xFFFF6B6B : 0xFFEF4444, op)
                        : baseTextCol;
                ctx.getMatrices().pushMatrix();
                try {
                    ctx.getMatrices().translate(dx, dy);
                    ctx.getMatrices().scale(ts, ts);
                    ctx.drawText(tr, e.shortTimer, 0, 0, timerCol, useDropShadow());
                } finally {
                    ctx.getMatrices().popMatrix();
                }
            }
            return;
        }

        drawElementFrame(ctx);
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
