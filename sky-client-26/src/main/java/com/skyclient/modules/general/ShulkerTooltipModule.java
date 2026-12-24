package com.skyclient.modules.general;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.KeybindSetting;
import com.skyclient.gui.RenderUtils;
import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.core.NonNullList;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.component.ItemContainerContents;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

/**
 * Renders a compact 9x3 visual slot grid preview when hovering a Shulker Box in any inventory
 * or container screen, with optional dye-color tinting and compact text tooltip summary.
 */
public class ShulkerTooltipModule extends Module {
    public final BooleanSetting visualGrid = addSetting(new BooleanSetting("visualGrid", "Visual 9x3 Grid", "Show a visual 27-slot shulker preview grid while hovering", true));
    public final BooleanSetting requireHoldKey = addSetting(new BooleanSetting("requireHoldKey", "Require Hold Key", "Only show the 9x3 shulker preview while holding the preview key", true));
    public final KeybindSetting previewKey = addSetting(new KeybindSetting("previewKey", "Preview Key", "Hold this key while hovering a shulker box to preview its contents", InputConstants.KEY_LSHIFT));
    public final BooleanSetting textSummary = addSetting(new BooleanSetting("textSummary", "Text Summary", "Append a compact contents summary to shulker tooltips", false));
    public final BooleanSetting tintByColor = addSetting(new BooleanSetting("tintByColor", "Dye-Color Tint", "Tint the preview panel border using the shulker box color", true));
    public final BooleanSetting showTitle = addSetting(new BooleanSetting("showTitle", "Show Header", "Display the shulker name and slot count above the grid", true));
    public final BooleanSetting showEmpty = addSetting(new BooleanSetting("showEmpty", "Preview Empty Boxes", "Show the empty 9x3 frame even when a shulker has no items", true));

    private static boolean slotFieldResolved = false;
    private static Field hoveredSlotField = null;

    public ShulkerTooltipModule() {
        super("shulker_tooltips", "Shulker Box Tooltips", "Shows a visual 9x3 inventory preview while holding the preview key (default Left Shift).", ModuleCategory.GENERAL, true, true);
    }

    public static boolean isShulkerBox(ItemStack stack) {
        if (stack == null || stack.isEmpty()) return false;
        Identifier id = BuiltInRegistries.ITEM.getKey(stack.getItem());
        return id != null && id.getPath().endsWith("shulker_box");
    }

    public boolean isPreviewKeyDown() {
        return previewKey.isUnbound() || previewKey.isDown();
    }

    public void appendTooltip(ItemStack stack, List<Component> lines) {
        if (!isEnabled() || !isShulkerBox(stack) || lines == null) return;
        if (visualGrid.getValue() && requireHoldKey.getValue() && !previewKey.isUnbound() && !previewKey.isDown()) {
            lines.add(Component.literal("Hold " + previewKey.getDisplayName() + " to preview contents").withStyle(ChatFormatting.ITALIC, ChatFormatting.GRAY));
        }
        if (!textSummary.getValue()) return;
        ItemContainerContents container = stack.get(DataComponents.CONTAINER);
        if (container == null) return;

        List<ItemStack> items = extractItems(container);
        int nonEmpty = 0;
        int shown = 0;
        for (ItemStack inner : items) {
            if (inner == null || inner.isEmpty()) continue;
            nonEmpty++;
            if (shown < 5) {
                lines.add(Component.literal("  ").append(inner.getHoverName().copy().withStyle(ChatFormatting.GRAY))
                        .append(Component.literal(" x" + inner.getCount()).withStyle(ChatFormatting.DARK_GRAY)));
                shown++;
            }
        }
        int remaining = nonEmpty - shown;
        if (remaining > 0) {
            lines.add(Component.literal("  and " + remaining + " more slot" + (remaining == 1 ? "" : "s") + "...").withStyle(ChatFormatting.ITALIC, ChatFormatting.DARK_GRAY));
        } else if (nonEmpty == 0 && showEmpty.getValue()) {
            lines.add(Component.literal("  Empty").withStyle(ChatFormatting.ITALIC, ChatFormatting.DARK_GRAY));
        }
    }

    public void renderScreenOverlay(Screen screen, GuiGraphicsExtractor ctx, int mouseX, int mouseY) {
        if (!(screen instanceof AbstractContainerScreen<?> containerScreen)) return;
        renderForSlot(getHoveredSlotSafe(containerScreen), ctx, mouseX, mouseY);
    }

    public boolean renderForSlot(Slot hovered, GuiGraphicsExtractor ctx, int mouseX, int mouseY) {
        if (!isEnabled() || !visualGrid.getValue()) return false;
        if (requireHoldKey.getValue() && !isPreviewKeyDown()) return false;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.font == null) return false;

        if (hovered == null || !hovered.hasItem()) return false;
        ItemStack stack = hovered.getItem();
        if (!isShulkerBox(stack)) return false;

        ItemContainerContents container = stack.get(DataComponents.CONTAINER);
        List<ItemStack> items = container != null ? extractItems(container) : List.of();

        int occupied = 0;
        for (ItemStack s : items) {
            if (s != null && !s.isEmpty()) occupied++;
        }
        if (occupied == 0 && !showEmpty.getValue()) return false;

        final int cols = 9;
        final int rows = 3;
        final int cell = 18;
        final int pad = 5;
        final int headerH = showTitle.getValue() ? 13 : 0;
        final int panelW = cols * cell + pad * 2;
        final int panelH = rows * cell + pad * 2 + headerH;

        int screenW = ctx.guiWidth();
        int screenH = ctx.guiHeight();

        int px = mouseX + 12;
        int py = mouseY - panelH - 14;
        if (py < 4) {
            py = mouseY + 24;
        }
        if (px + panelW > screenW - 4) {
            px = Math.max(4, screenW - panelW - 4);
        }
        if (py + panelH > screenH - 4) {
            py = Math.max(4, screenH - panelH - 4);
        }

        int accent = tintByColor.getValue() ? resolveShulkerTint(stack) : 0xFF38BDF8;
        int bgColor = 0xEE101319;
        int borderColor = RenderUtils.withAlpha(accent, 0.72f);

        RenderUtils.drawSoftShadow(ctx, px, py, panelW, panelH, 6);
        RenderUtils.drawGlassPanel(ctx, px, py, panelW, panelH, 6, bgColor, borderColor);

        Font tr = mc.font;
        if (showTitle.getValue()) {
            String countLabel = occupied + "/27";
            int countW = tr.width(countLabel);
            String title = RenderUtils.trimToWidth(tr, stack.getHoverName().getString(), panelW - pad * 2 - countW - 8);
            ctx.text(tr, title, px + pad + 1, py + 4, 0xFFF1F5F9, true);
            ctx.text(tr, countLabel, px + panelW - pad - countW - 1, py + 4, RenderUtils.withAlpha(accent, 0.95f), true);
        }

        int gridX = px + pad;
        int gridY = py + pad + headerH;

        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                int idx = r * cols + c;
                int sx = gridX + c * cell;
                int sy = gridY + r * cell;
                RenderUtils.drawRoundedRect(ctx, sx + 1, sy + 1, cell - 2, cell - 2, 2, 0xB8181D26);
                RenderUtils.drawRoundedOutline(ctx, sx + 1, sy + 1, cell - 2, cell - 2, 2, 0x26FFFFFF);

                if (idx < items.size()) {
                    ItemStack inner = items.get(idx);
                    if (inner != null && !inner.isEmpty()) {
                        ctx.item(inner, sx + 1, sy + 1);
                        ctx.itemDecorations(tr, inner, sx + 1, sy + 1);
                    }
                }
            }
        }
        return true;
    }

    private static Slot getHoveredSlotSafe(AbstractContainerScreen<?> screen) {
        if (!slotFieldResolved) {
            slotFieldResolved = true;
            for (String name : new String[]{"hoveredSlot", "focusedSlot"}) {
                try {
                    Field f = AbstractContainerScreen.class.getDeclaredField(name);
                    f.setAccessible(true);
                    hoveredSlotField = f;
                    break;
                } catch (Throwable ignored) {}
            }
            if (hoveredSlotField == null) {
                for (Field f : AbstractContainerScreen.class.getDeclaredFields()) {
                    if (Slot.class.isAssignableFrom(f.getType())) {
                        f.setAccessible(true);
                        hoveredSlotField = f;
                        break;
                    }
                }
            }
        }
        if (hoveredSlotField == null) return null;
        try {
            return (Slot) hoveredSlotField.get(screen);
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static boolean containerExtractorResolved = false;
    private static Method cachedCopyIntoMethod = null;
    private static Method cachedStreamOrIterMethod = null;
    private static Field cachedItemsField = null;
    private static Method cachedTemplateCreateMethod = null;

    private static List<ItemStack> extractItems(ItemContainerContents container) {
        if (container == null) return List.of();
        if (!containerExtractorResolved) {
            containerExtractorResolved = true;
            Class<?> cls = container.getClass();
            try {
                Method m = cls.getMethod("copyInto", NonNullList.class);
                cachedCopyIntoMethod = m;
            } catch (Throwable ignored) {}
            if (cachedCopyIntoMethod == null) {
                for (String name : new String[]{
                        "allItemsCopyStream", "itemsCopyStream", "stream", "nonEmptyItemCopyStream",
                        "allItemsCopy", "itemsCopy", "items", "nonEmptyItemsCopy", "nonEmptyItems"
                }) {
                    try {
                        Method m = cls.getMethod(name);
                        if (Stream.class.isAssignableFrom(m.getReturnType())
                                || Iterable.class.isAssignableFrom(m.getReturnType())) {
                            cachedStreamOrIterMethod = m;
                            break;
                        }
                    } catch (Throwable ignored) {}
                }
            }
            if (cachedCopyIntoMethod == null && cachedStreamOrIterMethod == null) {
                for (Field f : cls.getDeclaredFields()) {
                    if (List.class.isAssignableFrom(f.getType())) {
                        try {
                            f.setAccessible(true);
                            cachedItemsField = f;
                            break;
                        } catch (Throwable ignored) {}
                    }
                }
            }
        }

        if (cachedCopyIntoMethod != null) {
            try {
                NonNullList<ItemStack> list = NonNullList.withSize(27, ItemStack.EMPTY);
                cachedCopyIntoMethod.invoke(container, list);
                return list;
            } catch (Throwable ignored) {}
        }

        Iterable<?> rawIterable = null;
        if (cachedStreamOrIterMethod != null) {
            try {
                Object result = cachedStreamOrIterMethod.invoke(container);
                if (result instanceof Stream<?> st) {
                    rawIterable = st.toList();
                } else if (result instanceof Iterable<?> it) {
                    rawIterable = it;
                }
            } catch (Throwable ignored) {}
        } else if (cachedItemsField != null) {
            try {
                Object result = cachedItemsField.get(container);
                if (result instanceof Iterable<?> it) {
                    rawIterable = it;
                }
            } catch (Throwable ignored) {}
        }

        if (rawIterable == null) return List.of();
        List<ItemStack> out = new ArrayList<>(27);
        for (Object elem : rawIterable) {
            out.add(unwrapItemStack(elem));
            if (out.size() >= 27) break;
        }
        return out;
    }

    private static ItemStack unwrapItemStack(Object elem) {
        if (elem == null) return ItemStack.EMPTY;
        if (elem instanceof Optional<?> opt) {
            elem = opt.orElse(null);
            if (elem == null) return ItemStack.EMPTY;
        }
        if (elem instanceof ItemStack stack) {
            return stack;
        }
        try {
            if (cachedTemplateCreateMethod == null || !cachedTemplateCreateMethod.getDeclaringClass().isInstance(elem)) {
                for (String mName : new String[]{"create", "createItemStack", "toItemStack", "copy"}) {
                    try {
                        Method m = elem.getClass().getMethod(mName);
                        if (ItemStack.class.isAssignableFrom(m.getReturnType())) {
                            cachedTemplateCreateMethod = m;
                            break;
                        }
                    } catch (Throwable ignored) {}
                }
            }
            if (cachedTemplateCreateMethod != null) {
                Object created = cachedTemplateCreateMethod.invoke(elem);
                if (created instanceof ItemStack stack) return stack;
            }
        } catch (Throwable ignored) {}
        return ItemStack.EMPTY;
    }

    private static int resolveShulkerTint(ItemStack stack) {
        Identifier id = BuiltInRegistries.ITEM.getKey(stack.getItem());
        String path = id != null ? id.getPath() : "";
        if (path.startsWith("white_")) return 0xFFE2E8F0;
        if (path.startsWith("orange_")) return 0xFFFB923C;
        if (path.startsWith("magenta_")) return 0xFFE879F9;
        if (path.startsWith("light_blue_")) return 0xFF38BDF8;
        if (path.startsWith("yellow_")) return 0xFFFACC15;
        if (path.startsWith("lime_")) return 0xFFA3E635;
        if (path.startsWith("pink_")) return 0xFFF472B6;
        if (path.startsWith("gray_")) return 0xFF94A3B8;
        if (path.startsWith("light_gray_")) return 0xFFCBD5E1;
        if (path.startsWith("cyan_")) return 0xFF22D3EE;
        if (path.startsWith("purple_")) return 0xFFC084FC;
        if (path.startsWith("blue_")) return 0xFF60A5FA;
        if (path.startsWith("brown_")) return 0xFFB47850;
        if (path.startsWith("green_")) return 0xFF4ADE80;
        if (path.startsWith("red_")) return 0xFFF87171;
        if (path.startsWith("black_")) return 0xFF64748B;
        return 0xFFC084FC;
    }
}
