package com.skyclient.modules.hud;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.ColorSetting;
import com.skyclient.core.setting.NumberSetting;
import com.skyclient.gui.RenderUtils;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.FoodComponent;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.HungerManager;
import net.minecraft.item.ItemStack;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.List;
import java.util.Locale;

/**
 * AppleSkin-style saturation overlay, held-food restoration preview, exhaustion strip,
 * and food nutrition/saturation tooltip module for Fabric 1.21.11.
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

    public void renderOverlay(DrawContext ctx, MinecraftClient mc) {
        if (!isEnabled() || mc == null || mc.player == null || mc.world == null) return;
        if (mc.options == null || mc.options.hudHidden) return;
        if (mc.player.isCreative() || mc.player.isSpectator()) return;
        if (mc.player.getVehicle() instanceof LivingEntity) return;

        HungerManager hm = mc.player.getHungerManager();
        int food = hm.getFoodLevel();
        float sat = hm.getSaturationLevel();
        float maxOp = overlayOpacity.getFloatValue();

        int screenW = ctx.getScaledWindowWidth();
        int screenH = ctx.getScaledWindowHeight();
        int rightX = screenW / 2 + 91;
        int baseY = screenH - 39;

        // Subtle exhaustion strip beneath the food bar (vanilla exhausts at 4.0f)
        if (showExhaustion.getValue()) {
            float exhaustion = readExhaustionSafe(hm);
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
        FoodComponent heldFood = null;
        if (showFoodPreview.getValue()) {
            heldFood = getHeldFood(mc.player.getMainHandStack());
            if (heldFood == null) {
                heldFood = getHeldFood(mc.player.getOffHandStack());
            }
        }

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

        if (showOverlay.getValue() && sat > 0.01f) {
            int satMain = RenderUtils.withAlpha(satColor, maxOp);
            int satGlow = RenderUtils.withAlpha(satColor, 0.24f * maxOp);
            for (int i = 0; i < 10; i++) {
                float rem = sat - i * 2f;
                if (rem <= 0.05f) break;
                int x = rightX - i * 8 - 9;
                if (rem >= 1.95f) {
                    drawShankBorder(ctx, x, baseY, satMain, satGlow, true, true);
                } else if (rem >= 0.95f) {
                    drawShankBorder(ctx, x, baseY, satMain, satGlow, false, true);
                } else {
                    ctx.fill(x + 5, baseY + 7, x + 8, baseY + 8, satMain);
                }
            }
        }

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

        if (showNumeric.getValue()) {
            TextRenderer tr = mc.textRenderer;
            String text;
            if (showPreview) {
                text = String.format(Locale.ROOT, "Sat %.1f \u2192 %.1f", sat, previewSatTotal);
            } else {
                text = String.format(Locale.ROOT, "Sat %.1f", sat);
            }
            int ny = baseY - (mc.player.getAir() < mc.player.getMaxAir() ? 20 : 10);
            int tw = tr.getWidth(text);
            int tx = rightX - tw;
            ctx.fill(tx - 2, ny - 1, rightX + 1, ny + 9, RenderUtils.withAlpha(0xFF09090C, 0.50f * maxOp));
            ctx.drawText(tr, text, tx, ny, RenderUtils.withAlpha(satColor, maxOp), true);
        }
    }

    public void appendTooltip(ItemStack stack, List<Text> lines) {
        if (!isEnabled() || !showTooltip.getValue() || stack == null || stack.isEmpty() || lines == null) return;
        FoodComponent food = stack.get(DataComponentTypes.FOOD);
        if (food == null) return;

        int nutrition = food.nutrition();
        float sat = food.saturation();
        String shanks = formatHalfUnits(nutrition);
        String satText = String.format(Locale.ROOT, "%.1f", sat);

        lines.add(Text.literal("Food: ").formatted(Formatting.GRAY)
                .append(Text.literal("+" + nutrition + " (" + shanks + " shanks)").formatted(Formatting.GREEN)));
        lines.add(Text.literal("Saturation: ").formatted(Formatting.GRAY)
                .append(Text.literal("+" + satText).formatted(Formatting.YELLOW)));
    }

    private static FoodComponent getHeldFood(ItemStack stack) {
        if (stack == null || stack.isEmpty()) return null;
        return stack.get(DataComponentTypes.FOOD);
    }

    private static String formatHalfUnits(int halfUnits) {
        if (halfUnits % 2 == 0) {
            return String.valueOf(halfUnits / 2);
        }
        return String.format(Locale.ROOT, "%.1f", halfUnits / 2.0f);
    }

    private static void drawShankBorder(DrawContext ctx, int x, int y, int border, int fill, boolean left, boolean right) {
        if (left && right) {
            ctx.fill(x + 1, y + 1, x + 8, y + 8, fill);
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

    private static void drawBoxOutline(DrawContext ctx, int x, int y, int w, int h, int color) {
        ctx.fill(x, y, x + w, y + 1, color);
        ctx.fill(x, y + h - 1, x + w, y + h, color);
        ctx.fill(x, y + 1, x + 1, y + h - 1, color);
        ctx.fill(x + w - 1, y + 1, x + w, y + h - 1, color);
    }

    private static float readExhaustionSafe(HungerManager hm) {
        if (!exhaustionLookupDone) {
            exhaustionLookupDone = true;
            for (String mName : new String[]{"getExhaustion", "getExhaustionLevel"}) {
                try {
                    Method m = hm.getClass().getMethod(mName);
                    m.setAccessible(true);
                    exhaustionMethod = m;
                    break;
                } catch (Throwable ignored) {}
            }
            if (exhaustionMethod == null) {
                for (String fName : new String[]{"exhaustion", "exhaustionLevel"}) {
                    try {
                        Field f = hm.getClass().getDeclaredField(fName);
                        f.setAccessible(true);
                        exhaustionField = f;
                        break;
                    } catch (Throwable ignored) {}
                }
            }
        }
        try {
            if (exhaustionMethod != null && exhaustionMethod.invoke(hm) instanceof Float f) {
                return f;
            }
            if (exhaustionField != null) {
                return exhaustionField.getFloat(hm);
            }
        } catch (Throwable ignored) {}
        return -1f;
    }
}
