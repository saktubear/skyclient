package com.skyclient.modules.hud;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.ColorSetting;
import com.skyclient.core.setting.NumberSetting;
import com.skyclient.gui.RenderUtils;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.food.FoodData;
import net.minecraft.world.food.FoodProperties;
import net.minecraft.world.item.ItemStack;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.List;
import java.util.Locale;

/**
 * AppleSkin-style saturation overlay, held-food restoration preview, exhaustion strip,
 * and food nutrition/saturation tooltip module.
 */
public class SaturationModule extends Module {
    public final BooleanSetting showOverlay = addSetting(new BooleanSetting("showOverlay", "Saturation Overlay", "Draw golden saturation borders on top of the vanilla hunger bar", true));
    public final BooleanSetting showFoodPreview = addSetting(new BooleanSetting("showFoodPreview", "Food Restore Preview", "Pulse the hunger and saturation a held food item would restore", true));
    public final BooleanSetting showExhaustion = addSetting(new BooleanSetting("showExhaustion", "Exhaustion Strip", "Draw a subtle exhaustion bar directly beneath the hunger bar", true));
    public final BooleanSetting showTooltip = addSetting(new BooleanSetting("showTooltip", "Food Tooltip", "Show hunger and saturation values on edible item tooltips", true));
    public final BooleanSetting showNumeric = addSetting(new BooleanSetting("showNumeric", "Numeric Readout", "Display compact saturation value above the hunger bar", false));
    public final ColorSetting saturationColor = addSetting(new ColorSetting("saturationColor", "Saturation Color", "Outline color for active saturation", 0xFFFACC15));
    public final ColorSetting previewColor = addSetting(new ColorSetting("previewColor", "Preview Color", "Pulse color for held-food hunger restoration", 0xFF22C55E));
    public final ColorSetting exhaustionColor = addSetting(new ColorSetting("exhaustionColor", "Exhaustion Color", "Fill color for the exhaustion progress strip", 0xFFCBD5E1));
    public final NumberSetting overlayOpacity = addSetting(new NumberSetting("overlayOpacity", "Overlay Opacity", "Opacity of the hunger bar overlays", 0.92, 0.25, 1.0, 0.05));

    private static boolean exhaustionLookupDone = false;
    private static Method exhaustionMethod = null;
    private static Field exhaustionField = null;

    public SaturationModule() {
        super("saturation", "Saturation Overlay", "AppleSkin-style saturation borders, held-food preview, exhaustion bar, and food tooltips.", ModuleCategory.HUD, true, true);
    }

    public void renderOverlay(GuiGraphicsExtractor ctx, Minecraft mc) {
        if (!isEnabled() || mc == null || mc.player == null || mc.level == null) return;
        if (mc.gui == null || mc.gui.hud == null || mc.gui.hud.isHidden()) return;
        if (mc.player.isCreative() || mc.player.isSpectator()) return;
        if (mc.player.getVehicle() instanceof LivingEntity) return;
        if (mc.gameMode != null && !mc.gameMode.canHurtPlayer()) return;

        FoodData fd = mc.player.getFoodData();
        int food = fd.getFoodLevel();
        float sat = fd.getSaturationLevel();
        float maxOp = overlayOpacity.getFloatValue();

        int screenW = ctx.guiWidth();
        int screenH = ctx.guiHeight();
        int rightX = screenW / 2 + 91;
        int baseY = screenH - 39;

        // Subtle exhaustion strip beneath the food bar (vanilla exhausts at 4.0f)
        if (showExhaustion.getValue()) {
            float exhaustion = readExhaustionSafe(fd);
            if (exhaustion >= 0f) {
                float frac = Math.max(0f, Math.min(1f, exhaustion / 4.0f));
                int barLeft = rightX - 81;
                int barY = baseY + 10;
                ctx.fill(barLeft, barY, rightX, barY + 2, RenderUtils.withAlpha(0xFF09090C, 0.55f * maxOp));
                int fillW = Math.round(81f * frac);
                if (fillW > 0) {
                    ctx.fill(rightX - fillW, barY, rightX, barY + 2, RenderUtils.withAlpha(exhaustionColor.getValue(), 0.80f * maxOp));
                }
            }
        }

        // Check held food item for pulsing preview
        FoodProperties heldFood = null;
        if (showFoodPreview.getValue()) {
            heldFood = getHeldFood(mc.player.getMainHandItem());
            if (heldFood == null) {
                heldFood = getHeldFood(mc.player.getOffhandItem());
            }
        }

        // 0..1 smooth pulse for food preview
        float pulse = 0.5f + 0.5f * (float) Math.sin((System.currentTimeMillis() % 1200L) / 1200.0 * Math.PI * 2.0);
        int satColor = saturationColor.getValue();
        int prevColor = previewColor.getValue();

        int previewFoodTotal = food;
        float previewSatTotal = sat;
        boolean showPreview = false;
        if (heldFood != null && (food < 20 || heldFood.canAlwaysEat())) {
            int addFood = Math.max(0, heldFood.nutrition());
            previewFoodTotal = Math.min(20, food + addFood);
            previewSatTotal = Math.min(previewFoodTotal, sat + Math.max(0f, heldFood.saturation()));
            showPreview = previewFoodTotal > food || previewSatTotal > sat + 0.05f;
        }

        // Render held-food hunger restoration preview pips
        if (showPreview && previewFoodTotal > food) {
            int pCol = RenderUtils.withAlpha(prevColor, (0.35f + 0.50f * pulse) * maxOp);
            int pBorder = RenderUtils.withAlpha(prevColor, (0.60f + 0.35f * pulse) * maxOp);
            for (int i = 0; i < 10; i++) {
                int halfStart = i * 2;
                int x = rightX - i * 8 - 9;
                if (previewFoodTotal > halfStart && food <= halfStart + 1) {
                    boolean fullFill = previewFoodTotal >= halfStart + 2 && food <= halfStart;
                    boolean leftHalf = food == halfStart + 1 && previewFoodTotal >= halfStart + 2;
                    boolean rightHalf = food <= halfStart && previewFoodTotal == halfStart + 1;
                    if (fullFill) {
                        ctx.fill(x + 1, baseY + 1, x + 8, baseY + 8, pCol);
                        drawBoxOutline(ctx, x, baseY, 9, 9, pBorder);
                    } else if (leftHalf) {
                        ctx.fill(x + 1, baseY + 1, x + 5, baseY + 8, pCol);
                    } else if (rightHalf) {
                        ctx.fill(x + 5, baseY + 1, x + 8, baseY + 8, pCol);
                    }
                }
            }
        }

        // Render current golden saturation overlay (vanilla draws right-to-left)
        if (showOverlay.getValue() && sat > 0.01f) {
            int satMain = RenderUtils.withAlpha(satColor, maxOp);
            int satGlow = RenderUtils.withAlpha(satColor, 0.24f * maxOp);
            for (int i = 0; i < 10; i++) {
                float rem = sat - i * 2f;
                if (rem <= 0.05f) break;
                int x = rightX - i * 8 - 9;
                if (rem >= 1.95f) {
                    // Full shank golden outline + subtle shimmer corner
                    drawShankBorder(ctx, x, baseY, satMain, satGlow, true, true);
                } else if (rem >= 0.95f) {
                    // Half shank (vanilla right side fills first)
                    drawShankBorder(ctx, x, baseY, satMain, satGlow, false, true);
                } else {
                    // Partial sliver indicator
                    ctx.fill(x + 5, baseY + 7, x + 8, baseY + 8, satMain);
                }
            }
        }

        // Render pulsing saturation preview beyond current saturation
        if (showPreview && showOverlay.getValue() && previewSatTotal > sat + 0.05f) {
            int prevSatCol = RenderUtils.withAlpha(satColor, (0.30f + 0.60f * pulse) * maxOp);
            int prevSatGlow = RenderUtils.withAlpha(satColor, (0.10f + 0.20f * pulse) * maxOp);
            for (int i = 0; i < 10; i++) {
                float curRem = sat - i * 2f;
                float futRem = previewSatTotal - i * 2f;
                if (futRem <= 0.05f || curRem >= 1.95f) continue;
                int x = rightX - i * 8 - 9;
                boolean wantRight = futRem >= 0.95f && curRem < 0.95f;
                boolean wantLeft = futRem >= 1.95f && curRem < 1.95f;
                if (wantLeft || wantRight) {
                    drawShankBorder(ctx, x, baseY, prevSatCol, prevSatGlow, wantLeft, wantRight);
                }
            }
        }

        // Optional compact numeric readout above right side of food bar
        if (showNumeric.getValue()) {
            Font tr = mc.font;
            String text;
            if (showPreview) {
                text = String.format(Locale.ROOT, "Sat %.1f \u2192 %.1f", sat, previewSatTotal);
            } else {
                text = String.format(Locale.ROOT, "Sat %.1f", sat);
            }
            int ny = baseY - (mc.player.getAirSupply() < mc.player.getMaxAirSupply() ? 20 : 10);
            int tw = tr.width(text);
            int tx = rightX - tw;
            ctx.fill(tx - 2, ny - 1, rightX + 1, ny + 9, RenderUtils.withAlpha(0xFF09090C, 0.50f * maxOp));
            ctx.text(tr, text, tx, ny, RenderUtils.withAlpha(satColor, maxOp), true);
        }
    }

    public void appendTooltip(ItemStack stack, List<Component> lines) {
        if (!isEnabled() || !showTooltip.getValue() || stack == null || stack.isEmpty() || lines == null) return;
        FoodProperties food = stack.get(DataComponents.FOOD);
        if (food == null) return;

        int nutrition = food.nutrition();
        float sat = food.saturation();
        String shanks = formatHalfUnits(nutrition);
        String satText = String.format(Locale.ROOT, "%.1f", sat);

        lines.add(Component.literal("Food: ").withStyle(ChatFormatting.GRAY)
                .append(Component.literal("+" + nutrition + " (" + shanks + " shanks)").withStyle(ChatFormatting.GREEN)));
        lines.add(Component.literal("Saturation: ").withStyle(ChatFormatting.GRAY)
                .append(Component.literal("+" + satText).withStyle(ChatFormatting.YELLOW)));
    }

    private static FoodProperties getHeldFood(ItemStack stack) {
        if (stack == null || stack.isEmpty()) return null;
        return stack.get(DataComponents.FOOD);
    }

    private static String formatHalfUnits(int halfUnits) {
        if (halfUnits % 2 == 0) {
            return String.valueOf(halfUnits / 2);
        }
        return String.format(Locale.ROOT, "%.1f", halfUnits / 2.0f);
    }

    private static void drawShankBorder(GuiGraphicsExtractor ctx, int x, int y, int border, int fill, boolean left, boolean right) {
        if (left && right) {
            ctx.fill(x + 1, y + 1, x + 8, y + 8, fill);
            // Outer pixel ring approximating a crisp shank badge
            ctx.fill(x + 1, y, x + 8, y + 1, border);
            ctx.fill(x + 1, y + 8, x + 8, y + 9, border);
            ctx.fill(x, y + 1, x + 1, y + 8, border);
            ctx.fill(x + 8, y + 1, x + 9, y + 8, border);
        } else if (right) {
            ctx.fill(x + 4, y + 1, x + 8, y + 8, fill);
            ctx.fill(x + 4, y, x + 8, y + 1, border);
            ctx.fill(x + 4, y + 8, x + 8, y + 9, border);
            ctx.fill(x + 8, y + 1, x + 9, y + 8, border);
        } else if (left) {
            ctx.fill(x + 1, y + 1, x + 5, y + 8, fill);
            ctx.fill(x + 1, y, x + 5, y + 1, border);
            ctx.fill(x + 1, y + 8, x + 5, y + 9, border);
            ctx.fill(x, y + 1, x + 1, y + 8, border);
        }
    }

    private static void drawBoxOutline(GuiGraphicsExtractor ctx, int x, int y, int w, int h, int color) {
        ctx.fill(x, y, x + w, y + 1, color);
        ctx.fill(x, y + h - 1, x + w, y + h, color);
        ctx.fill(x, y + 1, x + 1, y + h - 1, color);
        ctx.fill(x + w - 1, y + 1, x + w, y + h - 1, color);
    }

    private static float readExhaustionSafe(FoodData fd) {
        if (!exhaustionLookupDone) {
            exhaustionLookupDone = true;
            try {
                Method m = fd.getClass().getMethod("getExhaustionLevel");
                m.setAccessible(true);
                exhaustionMethod = m;
            } catch (Throwable ignored) {
                try {
                    Field f = fd.getClass().getDeclaredField("exhaustionLevel");
                    f.setAccessible(true);
                    exhaustionField = f;
                } catch (Throwable ignored2) {}
            }
        }
        try {
            if (exhaustionMethod != null && exhaustionMethod.invoke(fd) instanceof Float f) {
                return f;
            }
            if (exhaustionField != null) {
                return exhaustionField.getFloat(fd);
            }
        } catch (Throwable ignored) {}
        return -1f;
    }
}
