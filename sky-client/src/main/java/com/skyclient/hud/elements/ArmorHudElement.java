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
    private boolean ukuStyle = false;

    private final ItemStack[] cachedStacks = new ItemStack[5];
    private final String[] cachedLabels = new String[5];
    private final int[] cachedColors = new int[5];
    private final float[] cachedRatios = new float[5];
    private final boolean[] cachedDamageable = new boolean[5];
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
        return 200L;
    }

    private static int durabilityColor(float ratio) {
        if (ratio > 0.65f) return 0xFF22C55E;
        if (ratio > 0.40f) return 0xFFEAB308;
        if (ratio > 0.20f) return 0xFFF97316;
        return 0xFFEF4444;
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        activeCount = 0;
        TextRenderer tr = mc.textRenderer;
        int maxLabelW = 0;

        if (editorPreview || mc.player == null) {
            int count = showHeldItem ? 5 : 4;
            ItemStack[] previews = getPreviewStacks();
            float[] demoRatios = {0.94f, 0.78f, 0.46f, 0.88f, 0.96f};
            String[] demoRaw = {"341", "412", "228", "377", "1498"};
            for (int i = 0; i < count; i++) {
                cachedStacks[i] = previews[i];
                cachedRatios[i] = demoRatios[i];
                cachedDamageable[i] = true;
                cachedLabels[i] = showPercentage ? (Math.round(demoRatios[i] * 100f) + "%") : demoRaw[i];
                cachedColors[i] = ukuStyle ? durabilityColor(demoRatios[i]) : (demoRatios[i] > 0.5f ? 0xFFFFFFFF : 0xFFFACC15);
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
            cachedWidth = 22 + maxLabelW + 10;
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
            cachedDamageable[activeCount] = true;
            cachedRatios[activeCount] = ratio;
            cachedLabels[activeCount] = showPercentage ? (Math.round(ratio * 100f) + "%") : String.valueOf(rem);
            if (ukuStyle) {
                cachedColors[activeCount] = durabilityColor(ratio);
            } else {
                if (ratio > 0.5f) cachedColors[activeCount] = 0xFFFFFFFF;
                else if (ratio > 0.2f) cachedColors[activeCount] = 0xFFFACC15;
                else cachedColors[activeCount] = 0xFFEF4444;
            }
        } else {
            cachedDamageable[activeCount] = false;
            cachedRatios[activeCount] = 1f;
            cachedLabels[activeCount] = st.getCount() > 1 ? ("x" + st.getCount()) : "";
            cachedColors[activeCount] = 0xFFFFFFFF;
        }
        activeCount++;
    }

    @Override
    protected void drawCached(DrawContext ctx, MinecraftClient mc, boolean editorPreview) {
        if (activeCount == 0 && !editorPreview) return;
        TextRenderer tr = mc.textRenderer;
        float op = getOpacity();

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

                // Clean compact slot chip inspired by uku's armor hud
                RenderUtils.drawRoundedRect(ctx, sx, sy, slotW, slotH, 3,
                        RenderUtils.withAlpha(0xFF0C1018, op * 0.52f));
                RenderUtils.drawRoundedOutline(ctx, sx, sy, slotW, slotH, 3,
                        RenderUtils.withAlpha(0xFFFFFFFF, op * 0.14f));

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
            }
        } else {
            for (int i = 0; i < activeCount; i++) {
                int iy = 3 + i * 18;
                ctx.drawItem(cachedStacks[i], 4, iy);
                if (!cachedLabels[i].isEmpty()) {
                    int col = RenderUtils.withAlpha(cachedColors[i], op);
                    ctx.drawText(tr, cachedLabels[i], 23, iy + 5, col, useDropShadow());
                }
            }
        }
    }
}
