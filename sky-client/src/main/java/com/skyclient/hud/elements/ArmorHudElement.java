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

    @Override
    protected long getMinRefreshIntervalMs() {
        return 150L;
    }

    /**
     * Vanilla Minecraft durability color:
     * HSV(ratio / 3.0, 1.0, 1.0) -> green (#00FF00) at 100%, yellow (#FFFF00) at 50%, red (#FF0000) at 0%.
     */
    private static int durabilityColor(float ratio) {
        float f = Math.max(0f, Math.min(1f, ratio));
        float hue = f / 3.0f;
        float h = hue * 6.0f;
        int sector = (int) Math.floor(h);
        float frac = h - sector;
        float q = 1.0f - frac;
        float r;
        float g;
        float b;
        switch (sector % 6) {
            case 0 -> { r = 1f; g = frac; b = 0f; }
            case 1 -> { r = q; g = 1f; b = 0f; }
            case 2 -> { r = 0f; g = 1f; b = frac; }
            case 3 -> { r = 0f; g = q; b = 1f; }
            case 4 -> { r = frac; g = 0f; b = 1f; }
            default -> { r = 1f; g = 0f; b = q; }
        }
        return 0xFF000000 | (Math.round(r * 255f) << 16) | (Math.round(g * 255f) << 8) | Math.round(b * 255f);
    }

    /**
     * Only include damageable tools/equipment in main-hand and offhand slots
     * (excludes Totems of Undying, food, blocks, crystals, pearls, potions, etc.).
     */
    private static boolean isToolItem(ItemStack st) {
        return !st.isEmpty() && st.isDamageable() && st.getMaxDamage() > 0;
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
                addPreviewEntry(previews[i], demoRatios[i], demoRaw[i]);
            }
            if (showHeldItem) {
                addPreviewEntry(previews[4], demoRatios[4], demoRaw[4]);
            }
            if (showOffhandItem) {
                addPreviewEntry(previews[5], demoRatios[5], demoRaw[5]);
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
                if (isToolItem(main)) addEntry(main);
            }
            if (showOffhandItem) {
                ItemStack off = mc.player.getOffHandStack();
                if (isToolItem(off)) addEntry(off);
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

        if (horizontal) {
            cachedWidth = activeCount * 44 + 6;
            cachedHeight = 25;
        } else {
            int textColW = Math.max(maxLabelW, 20);
            cachedWidth = 24 + textColW + 14;
            cachedHeight = activeCount * 20 + 4;
        }
    }

    private void addPreviewEntry(ItemStack st, float ratio, int raw) {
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
        int fg = RenderUtils.withAlpha(0xFFFFFFFF, op);
        ctx.fill(x + 3, y + 1, x + 5, y + 5, fg);
        ctx.fill(x + 3, y + 6, x + 5, y + 7, fg);
    }

    /**
     * Exact vanilla Minecraft durability bar: 13x2 black track with a 1px HSV-colored fill bar on top.
     */
    private void drawVanillaDurabilityBar(DrawContext ctx, int x, int y, float ratio, float op) {
        int fillW = Math.round(Math.max(0f, Math.min(1f, ratio)) * 13.0f);
        int bg = RenderUtils.withAlpha(0xFF000000, op);
        int barCol = RenderUtils.withAlpha(vanillaDurabilityBarColor(ratio), op);
        ctx.fill(x, y, x + 13, y + 2, bg);
        if (fillW > 0) {
            ctx.fill(x, y, x + fillW, y + 1, barCol);
        }
    }

    private static int vanillaDurabilityBarColor(float ratio) {
        return durabilityColor(ratio);
    }

    @Override
    protected void drawCached(DrawContext ctx, MinecraftClient mc, boolean editorPreview) {
        if (activeCount == 0 && !editorPreview) return;
        TextRenderer tr = mc.textRenderer;
        float op = getOpacity();
        float pulse = 0.5f + 0.5f * (float) Math.sin((System.currentTimeMillis() % 800L) / 800.0 * Math.PI * 2.0);

        drawElementFrame(ctx);
        if (horizontal) {
            for (int i = 0; i < activeCount; i++) {
                int ix = 4 + i * 44;
                ctx.drawItem(cachedStacks[i], ix, 3);
                if (cachedDamageable[i]) {
                    drawVanillaDurabilityBar(ctx, ix + 2, 19, cachedRatios[i], op);
                }
                if (!cachedLabels[i].isEmpty()) {
                    int col = RenderUtils.withAlpha(cachedColors[i], op);
                    UiWidgets.drawSmooth(ctx, tr, cachedLabels[i], ix + 18, 8, col, useDropShadow());
                }
                if (cachedLow[i]) {
                    drawWarningIcon(ctx, ix + 11, 0, op, pulse);
                }
            }
        } else {
            for (int i = 0; i < activeCount; i++) {
                int iy = 3 + i * 20;
                ctx.drawItem(cachedStacks[i], 4, iy);
                if (cachedDamageable[i]) {
                    drawVanillaDurabilityBar(ctx, 6, iy + 16, cachedRatios[i], op);
                }
                if (!cachedLabels[i].isEmpty()) {
                    int col = RenderUtils.withAlpha(cachedColors[i], op);
                    UiWidgets.drawSmooth(ctx, tr, cachedLabels[i], 24, iy + 5, col, useDropShadow());
                }
                if (cachedLow[i]) {
                    drawWarningIcon(ctx, cachedWidth - 11, iy + 5, op, pulse);
                }
            }
        }
    }
}
