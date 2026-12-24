package com.skyclient.modules.general;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.KeybindSetting;
import com.skyclient.gui.RenderUtils;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.ContainerComponent;
import net.minecraft.item.ItemStack;
import net.minecraft.registry.Registries;
import net.minecraft.screen.slot.Slot;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Identifier;
import org.lwjgl.glfw.GLFW;

import java.lang.reflect.Field;
import java.util.List;

/**
 * Renders a compact 9x3 visual slot grid preview when hovering a Shulker Box in any inventory
 * or container screen, with optional dye-color tinting and compact text tooltip summary.
 */
public class ShulkerTooltipModule extends Module {
    public final BooleanSetting visualGrid = addSetting(new BooleanSetting("visualGrid", "Visual 9x3 Grid", "Show a visual 27-slot shulker preview grid while hovering", true));
    public final BooleanSetting requireHoldKey = addSetting(new BooleanSetting("requireHoldKey", "Require Hold Key", "Only show the 9x3 shulker preview while holding the preview key", true));
    public final KeybindSetting previewKey = addSetting(new KeybindSetting("previewKey", "Preview Key", "Hold this key while hovering a shulker box to preview its contents", GLFW.GLFW_KEY_LEFT_SHIFT));
    public final BooleanSetting textSummary = addSetting(new BooleanSetting("textSummary", "Text Summary", "Append a compact contents summary to shulker tooltips", false));
    public final BooleanSetting tintByColor = addSetting(new BooleanSetting("tintByColor", "Dye-Color Tint", "Tint the preview panel border using the shulker box color", true));
    public final BooleanSetting showTitle = addSetting(new BooleanSetting("showTitle", "Show Header", "Display the shulker name and slot count above the grid", true));
    public final BooleanSetting showEmpty = addSetting(new BooleanSetting("showEmpty", "Preview Empty Boxes", "Show the empty 9x3 frame even when a shulker has no items", true));

    private static boolean slotFieldResolved = false;
    private static Field focusedSlotField = null;

    public ShulkerTooltipModule() {
        super("shulker_tooltips", "Shulker Box Tooltips", "Shows a visual 9x3 inventory preview while holding the preview key (default Left Shift).", ModuleCategory.GENERAL, true, true);
    }

    public static boolean isShulkerBox(ItemStack stack) {
        if (stack == null || stack.isEmpty()) return false;
        Identifier id = Registries.ITEM.getId(stack.getItem());
        return id != null && id.getPath().endsWith("shulker_box");
    }

    public boolean isPreviewKeyDown() {
        return previewKey.isUnbound() || previewKey.isDown();
    }

    public void appendTooltip(ItemStack stack, List<Text> lines) {
        if (!isEnabled() || !isShulkerBox(stack) || lines == null) return;
        if (visualGrid.getValue() && requireHoldKey.getValue() && !previewKey.isUnbound() && !previewKey.isDown()) {
            lines.add(Text.literal("Hold " + previewKey.getDisplayName() + " to preview contents").formatted(Formatting.ITALIC, Formatting.GRAY));
        }
        if (!textSummary.getValue()) return;
        ContainerComponent container = stack.get(DataComponentTypes.CONTAINER);
        if (container == null) return;

        List<ItemStack> items = container.stream().toList();
        int nonEmpty = 0;
        int shown = 0;
        for (ItemStack inner : items) {
            if (inner == null || inner.isEmpty()) continue;
            nonEmpty++;
            if (shown < 5) {
                lines.add(Text.literal("  ").append(inner.getName().copy().formatted(Formatting.GRAY))
                        .append(Text.literal(" x" + inner.getCount()).formatted(Formatting.DARK_GRAY)));
                shown++;
            }
        }
        int remaining = nonEmpty - shown;
        if (remaining > 0) {
            lines.add(Text.literal("  and " + remaining + " more slot" + (remaining == 1 ? "" : "s") + "...").formatted(Formatting.ITALIC, Formatting.DARK_GRAY));
        } else if (nonEmpty == 0 && showEmpty.getValue()) {
            lines.add(Text.literal("  Empty").formatted(Formatting.ITALIC, Formatting.DARK_GRAY));
        }
    }

    public void renderScreenOverlay(Screen screen, DrawContext ctx, int mouseX, int mouseY) {
        if (!(screen instanceof HandledScreen<?> handled)) return;
        renderForSlot(getFocusedSlotSafe(handled), ctx, mouseX, mouseY);
    }

    public boolean renderForSlot(Slot hovered, DrawContext ctx, int mouseX, int mouseY) {
        if (!isEnabled() || !visualGrid.getValue()) return false;
        if (requireHoldKey.getValue() && !isPreviewKeyDown()) return false;
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc == null || mc.textRenderer == null) return false;

        if (hovered == null || !hovered.hasStack()) return false;
        ItemStack stack = hovered.getStack();
        if (!isShulkerBox(stack)) return false;

        ContainerComponent container = stack.get(DataComponentTypes.CONTAINER);
        List<ItemStack> items = container != null ? container.stream().toList() : List.of();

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

        int screenW = ctx.getScaledWindowWidth();
        int screenH = ctx.getScaledWindowHeight();

        // Position neatly above or below the cursor to avoid fighting the vanilla text tooltip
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

        TextRenderer tr = mc.textRenderer;
        if (showTitle.getValue()) {
            String countLabel = occupied + "/27";
            int countW = tr.getWidth(countLabel);
            String title = RenderUtils.trimToWidth(tr, stack.getName().getString(), panelW - pad * 2 - countW - 8);
            ctx.drawText(tr, title, px + pad + 1, py + 4, 0xFFF1F5F9, true);
            ctx.drawText(tr, countLabel, px + panelW - pad - countW - 1, py + 4, RenderUtils.withAlpha(accent, 0.95f), true);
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
                        ctx.drawItem(inner, sx + 1, sy + 1);
                        ctx.drawStackOverlay(tr, inner, sx + 1, sy + 1);
                    }
                }
            }
        }
        return true;
    }

    private static Slot getFocusedSlotSafe(HandledScreen<?> screen) {
        if (!slotFieldResolved) {
            slotFieldResolved = true;
            for (String name : new String[]{"focusedSlot", "field_2787"}) {
                try {
                    Field f = HandledScreen.class.getDeclaredField(name);
                    f.setAccessible(true);
                    focusedSlotField = f;
                    break;
                } catch (Throwable ignored) {}
            }
            if (focusedSlotField == null) {
                for (Field f : HandledScreen.class.getDeclaredFields()) {
                    if (Slot.class.isAssignableFrom(f.getType())) {
                        f.setAccessible(true);
                        focusedSlotField = f;
                        break;
                    }
                }
            }
        }
        if (focusedSlotField == null) return null;
        try {
            return (Slot) focusedSlotField.get(screen);
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static int resolveShulkerTint(ItemStack stack) {
        Identifier id = Registries.ITEM.getId(stack.getItem());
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
