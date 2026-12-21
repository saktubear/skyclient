package com.skyclient.hud.elements;

import com.skyclient.gui.RenderUtils;
import com.skyclient.hud.HudAlignment;
import com.skyclient.hud.HudElement;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

public class ArmorHudElement extends HudElement {
    private static final EquipmentSlot[] ARMOR_SLOTS = {
        EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET
    };
    private static ItemStack[] previewStacks = null;

    private static ItemStack[] getPreviewStacks() {
        if (previewStacks == null) {
            previewStacks = new ItemStack[] {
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

    private final ItemStack[] cachedStacks = new ItemStack[5];
    private final String[] cachedLabels = new String[5];
    private final int[] cachedColors = new int[5];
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

    @Override
    protected long getMinRefreshIntervalMs() {
        return 200L;
    }

    @Override
    protected void refreshCache(Minecraft mc, boolean editorPreview) {
        activeCount = 0;
        Font tr = mc.font;
        int maxLabelW = 0;

        if (editorPreview || mc.player == null) {
            ItemStack[] preview = getPreviewStacks();
            int count = showHeldItem ? 5 : 4;
            for (int i = 0; i < count; i++) {
                cachedStacks[i] = preview[i];
                cachedLabels[i] = showPercentage ? "94%" : "384";
                cachedColors[i] = 0xFF00AF5C;
                maxLabelW = Math.max(maxLabelW, tr.width(cachedLabels[i]));
                activeCount++;
            }
        } else {
            for (EquipmentSlot slot : ARMOR_SLOTS) {
                ItemStack st = mc.player.getItemBySlot(slot);
                if (!st.isEmpty()) addEntry(st, tr);
            }
            if (showHeldItem) {
                ItemStack main = mc.player.getMainHandItem();
                if (!main.isEmpty()) addEntry(main, tr);
            }
            for (int i = 0; i < activeCount; i++) {
                maxLabelW = Math.max(maxLabelW, tr.width(cachedLabels[i]));
            }
        }

        if (activeCount == 0) {
            cachedWidth = 42;
            cachedHeight = 20;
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

    private void addEntry(ItemStack st, Font tr) {
        if (activeCount >= 5) return;
        cachedStacks[activeCount] = st;
        if (st.isDamageableItem() && st.getMaxDamage() > 0) {
            int max = st.getMaxDamage();
            int rem = Math.max(0, max - st.getDamageValue());
            float ratio = (float) rem / max;
            cachedLabels[activeCount] = showPercentage ? (Math.round(ratio * 100f) + "%") : String.valueOf(rem);
            if (ratio > 0.5f) cachedColors[activeCount] = 0xFFFFFFFF;
            else if (ratio > 0.2f) cachedColors[activeCount] = 0xFFFACC15;
            else cachedColors[activeCount] = 0xFFEF4444;
        } else {
            cachedLabels[activeCount] = st.getCount() > 1 ? ("x" + st.getCount()) : "";
            cachedColors[activeCount] = 0xFFFFFFFF;
        }
        activeCount++;
    }

    @Override
    protected void drawCached(GuiGraphicsExtractor ctx, Minecraft mc, boolean editorPreview) {
        if (activeCount == 0 && !editorPreview) return;
        drawElementFrame(ctx);
        Font tr = mc.font;
        if (horizontal) {
            for (int i = 0; i < activeCount; i++) {
                int ix = 4 + i * 36;
                ctx.item(cachedStacks[i], ix, 3);
                if (!cachedLabels[i].isEmpty()) {
                    int col = RenderUtils.withAlpha(cachedColors[i], getOpacity());
                    ctx.text(tr, cachedLabels[i], ix + 17, 8, col, useDropShadow());
                }
            }
        } else {
            for (int i = 0; i < activeCount; i++) {
                int iy = 3 + i * 18;
                ctx.item(cachedStacks[i], 4, iy);
                if (!cachedLabels[i].isEmpty()) {
                    int col = RenderUtils.withAlpha(cachedColors[i], getOpacity());
                    ctx.text(tr, cachedLabels[i], 23, iy + 5, col, useDropShadow());
                }
            }
        }
    }
}
