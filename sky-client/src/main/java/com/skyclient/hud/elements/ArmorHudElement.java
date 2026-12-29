package com.skyclient.hud.elements;

import com.skyclient.gui.RenderUtils;
import com.skyclient.gui.UiWidgets;
import com.skyclient.hud.HudAlignment;
import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;

public class ArmorHudElement extends HudElement {
    private static final int MAX_SLOTS = 6;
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
                new ItemStack(Items.DIAMOND_SWORD),
                new ItemStack(Items.SHIELD)
            };
        }
        return previewStacks;
    }

    private boolean showHeldItem = true;
    private boolean showOffhandItem = true;
    private boolean showPercentage = false;
    private boolean horizontal = false;
    private boolean ukuStyle = true;

    private final ItemStack[] cachedStacks = new ItemStack[MAX_SLOTS];
    private final String[] cachedLabels = new String[MAX_SLOTS];
    private final int[] cachedColors = new int[MAX_SLOTS];
    private final float[] cachedRatios = new float[MAX_SLOTS];
    private final int[] cachedRemaining = new int[MAX_SLOTS];
    private final boolean[] cachedDamageable = new boolean[MAX_SLOTS];
    private final boolean[] cachedLow = new boolean[MAX_SLOTS];
    private int activeCount = 0;

    public ArmorHudElement() {
        super("armor", "Armor Status", "armor", 0.89, 0.836, true);
        configureDefaults(1.0f, 1.0f, 0.48f, 4, HudAlignment.RIGHT);
    }

    public void setShowHeldItem(boolean showHeldItem) {
        this.showHeldItem = showHeldItem;
        markDirty();
    }

    public void setShowOffhandItem(boolean showOffhandItem) {
        this.showOffhandItem = showOffhandItem;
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
        TextRenderer tr = mc.textRenderer;
        int maxLabelW = 0;

        if (editorPreview || mc.player == null) {
            ItemStack[] previews = getPreviewStacks();
            float[] demoRatios = {1.0f, 0.72f, 0.45f, 0.05f, 0.96f, 0.62f};
            int[] demoRaw = {363, 380, 223, 22, 1498, 208};
            for (int i = 0; i < 4; i++) {
                addPreviewEntry(previews[i], demoRatios[i], demoRaw[i], tr);
            }
            if (showHeldItem) {
                addPreviewEntry(previews[4], demoRatios[4], demoRaw[4], tr);
            }
            if (showOffhandItem) {
                addPreviewEntry(previews[5], demoRatios[5], demoRaw[5], tr);
            }
            for (int i = 0; i < activeCount; i++) {
                maxLabelW = Math.max(maxLabelW, UiWidgets.smoothWidth(tr, cachedLabels[i]));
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
            if (showOffhandItem) {
                ItemStack off = mc.player.getOffHandStack();
                if (!off.isEmpty()) addEntry(off);
            }
            for (int i = 0; i < activeCount; i++) {
                maxLabelW = Math.max(maxLabelW, UiWidgets.smoothWidth(tr, cachedLabels[i]));
            }
        }

        if (activeCount == 0) {
            cachedWidth = 42;
            cachedHeight = 20;
            return;
        }

        if (ukuStyle) {
            int slotW = 26;
            int slotH = 30;
            int gap = 3;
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
            cachedWidth = activeCount * 42 + 6;
            cachedHeight = 28;
        } else {
            int textColW = Math.max(maxLabelW, 24);
            cachedWidth = 22 + textColW + 14;
            cachedHeight = activeCount * 20 + 6;
        }
    }

    private void addPreviewEntry(ItemStack st, float ratio, int raw, TextRenderer tr) {
        if (activeCount >= MAX_SLOTS) return;
        cachedStacks[activeCount] = st;
        cachedRatios[activeCount] = ratio;
        cachedRemaining[activeCount] = raw;
        cachedDamageable[activeCount] = true;
        boolean low = raw < LOW_DURABILITY_THRESHOLD;
        cachedLow[activeCount] = low;
        cachedLabels[activeCount] = showPercentage ? (Math.round(ratio * 100f) + "%") : String.valueOf(raw);
        cachedColors[activeCount] = low ? 0xFFEF4444 : durabilityColor(ratio);
        activeCount++;
    }

    private void addEntry(ItemStack st) {
        if (activeCount >= MAX_SLOTS) return;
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

    private void drawDurabilityBar(DrawContext ctx, int x, int y, int width, int height, float ratio, int color, float op) {
        int fillW = Math.max(1, Math.round(width * Math.max(0f, Math.min(1f, ratio))));
        ctx.fill(x, y, x + width, y + height, RenderUtils.withAlpha(0xFF1A1E26, op * 0.92f));
        ctx.fill(x, y, x + fillW, y + height, RenderUtils.withAlpha(color, op));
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
            int slotW = 26;
            int slotH = 30;
            int gap = 3;
            for (int i = 0; i < activeCount; i++) {
                int sx = horizontal ? 2 + i * (slotW + gap) : 2;
                int sy = horizontal ? 2 : 2 + i * (slotH + gap);
                boolean low = cachedLow[i];

                // Compact slot chip matching uku's armor hud with red warning outline when < 30 dura
                int chipBg = low
                        ? RenderUtils.withAlpha(0xFF3F0A0A, op * (0.60f + 0.16f * pulse))
                        : RenderUtils.withAlpha(0xFF0C1018, op * 0.56f);
                int chipBorder = low
                        ? RenderUtils.withAlpha(0xFFEF4444, op * (0.72f + 0.28f * pulse))
                        : RenderUtils.withAlpha(0xFFFFFFFF, op * 0.14f);

                RenderUtils.drawRoundedRect(ctx, sx, sy, slotW, slotH, 3, chipBg);
                RenderUtils.drawRoundedOutline(ctx, sx, sy, slotW, slotH, 3, chipBorder);

                ctx.drawItem(cachedStacks[i], sx + 5, sy + 1);

                if (cachedDamageable[i]) {
                    drawDurabilityBar(ctx, sx + 4, sy + 18, 18, 2, cachedRatios[i], cachedColors[i], op);
                }

                String label = cachedLabels[i];
                if (!label.isEmpty()) {
                    float scale = 0.72f;
                    int lw = UiWidgets.smoothWidth(tr, label);
                    float drawX = sx + (slotW - lw * scale) / 2f;
                    float drawY = sy + 21.5f;
                    int col = RenderUtils.withAlpha(cachedColors[i], op);
                    ctx.getMatrices().pushMatrix();
                    try {
                        ctx.getMatrices().translate(drawX, drawY);
                        ctx.getMatrices().scale(scale, scale);
                        ctx.drawText(tr, UiWidgets.smoothText(label), 0, 0, col, useDropShadow());
                    } finally {
                        ctx.getMatrices().popMatrix();
                    }
                }

                if (low) {
                    drawWarningIcon(ctx, sx + slotW - 7, sy - 2, op, pulse);
                }
            }
            return;
        }

        drawElementFrame(ctx);
        if (horizontal) {
            for (int i = 0; i < activeCount; i++) {
                int ix = 4 + i * 42;
                ctx.drawItem(cachedStacks[i], ix, 3);
                if (!cachedLabels[i].isEmpty()) {
                    int col = RenderUtils.withAlpha(cachedColors[i], op);
                    UiWidgets.drawSmooth(ctx, tr, cachedLabels[i], ix + 18, 7, col, useDropShadow());
                }
                if (cachedDamageable[i]) {
                    drawDurabilityBar(ctx, ix + 1, 21, 36, 2, cachedRatios[i], cachedColors[i], op);
                }
                if (cachedLow[i]) {
                    drawWarningIcon(ctx, ix + 10, 0, op, pulse);
                }
            }
        } else {
            int barW = Math.max(24, cachedWidth - 36);
            for (int i = 0; i < activeCount; i++) {
                int iy = 3 + i * 20;
                ctx.drawItem(cachedStacks[i], 4, iy + 1);
                if (!cachedLabels[i].isEmpty()) {
                    int col = RenderUtils.withAlpha(cachedColors[i], op);
                    UiWidgets.drawSmooth(ctx, tr, cachedLabels[i], 23, iy + 2, col, useDropShadow());
                }
                if (cachedDamageable[i]) {
                    drawDurabilityBar(ctx, 23, iy + 13, barW, 2, cachedRatios[i], cachedColors[i], op);
                }
                if (cachedLow[i]) {
                    drawWarningIcon(ctx, cachedWidth - 11, iy + 5, op, pulse);
                }
            }
        }
    }
}
