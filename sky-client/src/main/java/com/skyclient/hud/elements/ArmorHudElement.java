package com.skyclient.hud.elements;

import com.skyclient.gui.RenderUtils;
import com.skyclient.hud.HudAlignment;
import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;

public class ArmorHudElement extends HudElement {
    private static final EquipmentSlot[] ARMOR_SLOTS = {
        EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET
    };
    private static final int LOW_DURABILITY_THRESHOLD = 30;
    private static ItemStack[] previewStacks = null;

    private static ItemStack[] getPreviewStacks() {
        if (previewStacks == null) {
            previewStacks = new ItemStack[]{
                new ItemStack(Items.DIAMOND_HELMET),
                new ItemStack(Items.DIAMOND_CHESTPLATE),
                new ItemStack(Items.DIAMOND_LEGGINGS),
                new ItemStack(Items.DIAMOND_BOOTS),
                new ItemStack(Items.DIAMOND_SWORD)
            };
        }
        return previewStacks;
    }

    private boolean showHeldItem = true;
    private boolean showPercentage = false;
    private boolean horizontal = false;
    private boolean ukuStyle = true;

    private final ItemStack[] cachedStacks = new ItemStack[5];
    private final String[] cachedLabels = new String[5];
    private final int[] cachedColors = new int[5];
    private final float[] cachedRatios = new float[5];
    private final int[] cachedRemaining = new int[5];
    private final boolean[] cachedDamageable = new boolean[5];
    private final boolean[] cachedLow = new boolean[5];
    private boolean anyLowDurability = false;
    private int activeCount = 0;

    public ArmorHudElement() {
        super("armor", "Armor Status", "armor", 0.89, 0.836, true);
        configureDefaults(1.0f, 1.0f, 0.48f, 4, HudAlignment.RIGHT);
    }

    public void setShowHeldItem(boolean showHeldItem) {
        this.showHeldItem = showHeldItem;
        markDirty();
    }

    public void setShowPercentage(boolean showPercentage) {
        this.showPercentage = showPercentage;
        markDirty();
    }

    public void setHorizontal(boolean horizontal) {
        this.horizontal = horizontal;
        markDirty();
    }

    public void setUkuStyle(boolean ukuStyle) {
        this.ukuStyle = ukuStyle;
        markDirty();
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 150L;
    }

    /**
     * Smooth durability gradient matching uku's armor hud:
     * green at full (1.0) -> yellow (0.5) -> orange (0.25) -> bright red (0.0).
     */
    private static int durabilityColor(float ratio) {
        float r = Math.max(0f, Math.min(1f, ratio));
        if (r >= 0.5f) {
            return RenderUtils.lerpColor(0xFFFACC15, 0xFF22C55E, (r - 0.5f) / 0.5f);
        }
        if (r >= 0.25f) {
            return RenderUtils.lerpColor(0xFFF97316, 0xFFFACC15, (r - 0.25f) / 0.25f);
        }
        return RenderUtils.lerpColor(0xFFEF4444, 0xFFF97316, r / 0.25f);
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        activeCount = 0;
        anyLowDurability = false;
        TextRenderer tr = mc.textRenderer;
        int maxLabelW = 0;

        if (editorPreview || mc.player == null) {
            int count = showHeldItem ? 5 : 4;
            ItemStack[] previews = getPreviewStacks();
            float[] demoRatios = {1.0f, 0.72f, 0.45f, 0.05f, 0.96f};
            int[] demoRaw = {363, 380, 223, 22, 1498};
            for (int i = 0; i < count; i++) {
                cachedStacks[i] = previews[i];
                cachedRatios[i] = demoRatios[i];
                cachedRemaining[i] = demoRaw[i];
                cachedDamageable[i] = true;
                boolean low = demoRaw[i] < LOW_DURABILITY_THRESHOLD;
                cachedLow[i] = low;
                if (low) anyLowDurability = true;
                cachedLabels[i] = showPercentage ? (Math.round(demoRatios[i] * 100f) + "%") : String.valueOf(demoRaw[i]);
                cachedColors[i] = low ? 0xFFEF4444 : durabilityColor(demoRatios[i]);
                maxLabelW = Math.max(maxLabelW, tr.getWidth(cachedLabels[i]));
                activeCount++;
            }
        } else {
            for (EquipmentSlot slot : ARMOR_SLOTS) {
                ItemStack st = mc.player.getEquippedStack(slot);
                if (!st.isEmpty()) addEntry(st);
            }
            if (showHeldItem) {
                ItemStack main = mc.player.getMainHandStack();
                if (!main.isEmpty()) addEntry(main);
            }
            for (int i = 0; i < activeCount; i++) {
                maxLabelW = Math.max(maxLabelW, tr.getWidth(cachedLabels[i]));
            }
        }

        if (activeCount == 0) {
            cachedWidth = 42;
            cachedHeight = 20;
            return;
        }

        if (ukuStyle) {
            int slotW = 22;
            int slotH = 27;
            int gap = 2;
            if (horizontal) {
                cachedWidth = activeCount * slotW + (activeCount - 1) * gap + 4;
                cachedHeight = slotH + 4;
            } else {
                cachedWidth = slotW + 4;
                cachedHeight = activeCount * slotH + (activeCount - 1) * gap + 4;
            }
            return;
        }

        if (horizontal) {
            cachedWidth = activeCount * 36 + 6;
            cachedHeight = 24;
        } else {
            cachedWidth = 22 + maxLabelW + 14;
            cachedHeight = activeCount * 18 + 6;
        }
    }

    private void addEntry(ItemStack st) {
        if (activeCount >= 5) return;
        cachedStacks[activeCount] = st;
        if (st.isDamageable() && st.getMaxDamage() > 0) {
            int max = st.getMaxDamage();
            int rem = Math.max(0, max - st.getDamage());
            float ratio = Math.max(0f, Math.min(1f, (float) rem / max));
            boolean low = rem < LOW_DURABILITY_THRESHOLD;
            cachedDamageable[activeCount] = true;
            cachedRatios[activeCount] = ratio;
            cachedRemaining[activeCount] = rem;
            cachedLow[activeCount] = low;
            if (low) anyLowDurability = true;
            cachedLabels[activeCount] = showPercentage ? (Math.round(ratio * 100f) + "%") : String.valueOf(rem);
            cachedColors[activeCount] = low ? 0xFFEF4444 : durabilityColor(ratio);
        } else {
            cachedDamageable[activeCount] = false;
            cachedRatios[activeCount] = 1f;
            cachedRemaining[activeCount] = Integer.MAX_VALUE;
            cachedLow[activeCount] = false;
            cachedLabels[activeCount] = st.getCount() > 1 ? ("x" + st.getCount()) : "";
            cachedColors[activeCount] = 0xFFFFFFFF;
        }
        activeCount++;
    }

    private void drawWarningIcon(DrawContext ctx, int x, int y, float op, float pulse) {
        int bg = RenderUtils.withAlpha(0xFFDC2626, op * (0.78f + 0.22f * pulse));
        int border = RenderUtils.withAlpha(0xFFFCA5A5, op * (0.70f + 0.30f * pulse));
        RenderUtils.drawRoundedRect(ctx, x, y, 8, 8, 2, bg);
        RenderUtils.drawRoundedOutline(ctx, x, y, 8, 8, 2, border);
        // Crisp exclamation mark
        int fg = RenderUtils.withAlpha(0xFFFFFFFF, op);
        ctx.fill(x + 3, y + 1, x + 5, y + 5, fg);
        ctx.fill(x + 3, y + 6, x + 5, y + 7, fg);
    }

    @Override
    protected void drawCached(DrawContext ctx, MinecraftClient mc, boolean editorPreview) {
        if (activeCount == 0 && !editorPreview) return;
        TextRenderer tr = mc.textRenderer;
        float op = getOpacity();
        float pulse = 0.5f + 0.5f * (float) Math.sin((System.currentTimeMillis() % 800L) / 800.0 * Math.PI * 2.0);

        if (ukuStyle) {
            if (isShowBackground()) {
                drawElementFrame(ctx);
            }
            int slotW = 22;
            int slotH = 27;
            int gap = 2;
            for (int i = 0; i < activeCount; i++) {
                int sx = horizontal ? 2 + i * (slotW + gap) : 2;
                int sy = horizontal ? 2 : 2 + i * (slotH + gap);
                boolean low = cachedLow[i];

                // Compact slot chip matching uku's armor hud with red warning outline when < 30 dura
                int chipBg = low
                        ? RenderUtils.withAlpha(0xFF3F0A0A, op * (0.60f + 0.16f * pulse))
                        : RenderUtils.withAlpha(0xFF0C1018, op * 0.54f);
                int chipBorder = low
                        ? RenderUtils.withAlpha(0xFFEF4444, op * (0.70f + 0.30f * pulse))
                        : RenderUtils.withAlpha(0xFFFFFFFF, op * 0.14f);

                RenderUtils.drawRoundedRect(ctx, sx, sy, slotW, slotH, 3, chipBg);
                RenderUtils.drawRoundedOutline(ctx, sx, sy, slotW, slotH, 3, chipBorder);

                ctx.drawItem(cachedStacks[i], sx + 3, sy + 1);

                if (cachedDamageable[i]) {
                    int barX = sx + 3;
                    int barY = sy + 18;
                    int barW = 16;
                    int fillW = Math.max(1, Math.round(barW * cachedRatios[i]));
                    ctx.fill(barX, barY, barX + barW, barY + 2, RenderUtils.withAlpha(0xFF1A1E26, op * 0.9f));
                    ctx.fill(barX, barY, barX + fillW, barY + 2, RenderUtils.withAlpha(cachedColors[i], op));
                }

                String label = cachedLabels[i];
                if (!label.isEmpty()) {
                    float scale = 0.58f;
                    int lw = tr.getWidth(label);
                    float drawX = sx + (slotW - lw * scale) / 2f;
                    float drawY = sy + 21f;
                    int col = RenderUtils.withAlpha(cachedColors[i], op);
                    ctx.getMatrices().pushMatrix();
                    try {
                        ctx.getMatrices().translate(drawX, drawY);
                        ctx.getMatrices().scale(scale, scale);
                        ctx.drawText(tr, label, 0, 0, col, useDropShadow());
                    } finally {
                        ctx.getMatrices().popMatrix();
                    }
                }

                if (low) {
                    drawWarningIcon(ctx, sx + slotW - 7, sy - 2, op, pulse);
                }
            }

            if (anyLowDurability) {
                String warnText = "! LOW";
                int ww = tr.getWidth(warnText) + 8;
                int wx = (cachedWidth - ww) / 2;
                int wy = -13;
                RenderUtils.drawRoundedRect(ctx, wx, wy, ww, 11, 3,
                        RenderUtils.withAlpha(0xFF7F1D1D, op * (0.78f + 0.18f * pulse)));
                RenderUtils.drawRoundedOutline(ctx, wx, wy, ww, 11, 3,
                        RenderUtils.withAlpha(0xFFEF4444, op * (0.75f + 0.25f * pulse)));
                ctx.drawText(tr, warnText, wx + 4, wy + 2, RenderUtils.withAlpha(0xFFFFFFFF, op), true);
            }
            return;
        }

        drawElementFrame(ctx);
        if (horizontal) {
            for (int i = 0; i < activeCount; i++) {
                int ix = 4 + i * 36;
                ctx.drawItem(cachedStacks[i], ix, 3);
                if (!cachedLabels[i].isEmpty()) {
                    int col = RenderUtils.withAlpha(cachedColors[i], op);
                    ctx.drawText(tr, cachedLabels[i], ix + 17, 8, col, useDropShadow());
                }
                if (cachedLow[i]) {
                    drawWarningIcon(ctx, ix + 10, 0, op, pulse);
                }
            }
        } else {
            for (int i = 0; i < activeCount; i++) {
                int iy = 3 + i * 18;
                ctx.drawItem(cachedStacks[i], 4, iy);
                if (!cachedLabels[i].isEmpty()) {
                    int col = RenderUtils.withAlpha(cachedColors[i], op);
                    ctx.drawText(tr, cachedLabels[i], 23, iy + 5, col, useDropShadow());
                }
                if (cachedLow[i]) {
                    drawWarningIcon(ctx, cachedWidth - 11, iy + 5, op, pulse);
                }
            }
        }

        if (anyLowDurability) {
            String warnText = "! LOW";
            int ww = tr.getWidth(warnText) + 8;
            int wx = (cachedWidth - ww) / 2;
            int wy = -13;
            RenderUtils.drawRoundedRect(ctx, wx, wy, ww, 11, 3,
                    RenderUtils.withAlpha(0xFF7F1D1D, op * (0.78f + 0.18f * pulse)));
            RenderUtils.drawRoundedOutline(ctx, wx, wy, ww, 11, 3,
                    RenderUtils.withAlpha(0xFFEF4444, op * (0.75f + 0.25f * pulse)));
            ctx.drawText(tr, warnText, wx + 4, wy + 2, RenderUtils.withAlpha(0xFFFFFFFF, op), true);
        }
    }
}
