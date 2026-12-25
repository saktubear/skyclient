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
 * AppleSkin-style saturation overlay using the exact 9x9 vanilla drumstick (shank) icon shape
 * drawn in yellow directly over the hunger bar, plus held-food preview, exhaustion strip, and tooltips.
 */
public class SaturationModule extends Module {
    // Exact 9x9 vanilla hunger drumstick silhouette:
    // 'O' = outer border/rim, 'F' = interior meat/highlight, '.' = transparent
    private static final String[] SHANK_MASK = {
            ".....OO..",
            "....OFFO.",
            "...OFFFO.",
            "..OFFFFO.",
            "..OFFFFO.",
            ".OFFFFO..",
            ".OFFOO...",
            "OFOO.....",
            ".OO......"
    };

    public final BooleanSetting showOverlay = addSetting(new BooleanSetting("showOverlay", "Saturation Overlay", "Overlay yellow drumstick-shaped saturation icons on the hunger bar", true));
    public final BooleanSetting showFoodPreview = addSetting(new BooleanSetting("showFoodPreview", "Food Restore Preview", "Pulse the hunger and saturation a held food item would restore", true));
    public final BooleanSetting showExhaustion = addSetting(new BooleanSetting("showExhaustion", "Exhaustion Strip", "Draw a subtle exhaustion bar directly beneath the hunger bar", false));
    public final BooleanSetting showTooltip = addSetting(new BooleanSetting("showTooltip", "Food Tooltip", "Show hunger and saturation values on edible item tooltips", true));
    public final BooleanSetting showNumeric = addSetting(new BooleanSetting("showNumeric", "Numeric Readout", "Display compact saturation value above the hunger bar", false));
    public final ColorSetting saturationColor = addSetting(new ColorSetting("saturationColor", "Saturation Color", "Color for saturation drumstick overlays", 0xFFFACC15));
    public final ColorSetting previewColor = addSetting(new ColorSetting("previewColor", "Preview Color", "Pulse color for held-food hunger restoration", 0xFF22C55E));
    public final ColorSetting exhaustionColor = addSetting(new ColorSetting("exhaustionColor", "Exhaustion Color", "Fill color for the exhaustion progress strip", 0xFFCBD5E1));
    public final NumberSetting overlayOpacity = addSetting(new NumberSetting("overlayOpacity", "Overlay Opacity", "Opacity of the saturation drumstick overlays", 0.85, 0.25, 1.0, 0.05));

    private static boolean exhaustionLookupDone = false;
    private static Method exhaustionMethod = null;
    private static Field exhaustionField = null;

    public SaturationModule() {
        super("saturation", "Saturation Overlay", "Yellow drumstick-shaped saturation overlay over the hunger bar.", ModuleCategory.HUD, true, true);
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

        // Held-food hunger restoration preview using drumstick mask
        if (showPreview && previewFoodTotal > food) {
            int pOutline = RenderUtils.withAlpha(prevColor, (0.55f + 0.35f * pulse) * maxOp);
            int pFill = RenderUtils.withAlpha(prevColor, (0.28f + 0.32f * pulse) * maxOp);
            for (int i = 0; i < 10; i++) {
                int halfStart = i * 2;
                int x = rightX - i * 8 - 9;
                if (previewFoodTotal > halfStart && food <= halfStart + 1) {
                    boolean fullFill = previewFoodTotal >= halfStart + 2 && food <= halfStart;
                    boolean leftHalf = food == halfStart + 1 && previewFoodTotal >= halfStart + 2;
                    boolean rightHalf = food <= halfStart && previewFoodTotal == halfStart + 1;
                    if (fullFill) {
                        drawShankOverlay(ctx, x, baseY, pOutline, pFill, true, true);
                    } else if (leftHalf) {
                        drawShankOverlay(ctx, x, baseY, pOutline, pFill, true, false);
                    } else if (rightHalf) {
                        drawShankOverlay(ctx, x, baseY, pOutline, pFill, false, true);
                    }
                }
            }
        }

        // Yellow drumstick-shaped saturation overlay directly on top of vanilla hunger icons
        if (showOverlay.getValue() && sat > 0.01f) {
            int satRim = RenderUtils.withAlpha(satColor, maxOp);
            int satTint = RenderUtils.withAlpha(satColor, 0.32f * maxOp);
            for (int i = 0; i < 10; i++) {
                float rem = sat - i * 2f;
                if (rem <= 0.05f) break;
                int x = rightX - i * 8 - 9;
                if (rem >= 1.95f) {
                    drawShankOverlay(ctx, x, baseY, satRim, satTint, true, true);
                } else if (rem >= 0.95f) {
                    // Vanilla fills food icons right-to-left
                    drawShankOverlay(ctx, x, baseY, satRim, satTint, false, true);
                } else {
                    drawShankOverlay(ctx, x, baseY, RenderUtils.withAlpha(satColor, 0.55f * maxOp),
                            RenderUtils.withAlpha(satColor, 0.18f * maxOp), false, true);
                }
            }
        }

        // Pulsing saturation preview beyond current saturation using drumstick mask
        if (showPreview && showOverlay.getValue() && previewSatTotal > sat + 0.05f) {
            int prevRim = RenderUtils.withAlpha(satColor, (0.35f + 0.55f * pulse) * maxOp);
            int prevTint = RenderUtils.withAlpha(satColor, (0.12f + 0.22f * pulse) * maxOp);
            for (int i = 0; i < 10; i++) {
                float curRem = sat - i * 2f;
                float futRem = previewSatTotal - i * 2f;
                if (futRem <= 0.05f || curRem >= 1.95f) continue;
                int x = rightX - i * 8 - 9;
                boolean wantRight = futRem >= 0.95f && curRem < 0.95f;
                boolean wantLeft = futRem >= 1.95f && curRem < 1.95f;
                if (wantLeft || wantRight) {
                    drawShankOverlay(ctx, x, baseY, prevRim, prevTint, wantLeft, wantRight);
                }
            }
        }

        if (showNumeric.getValue()) {
            TextRenderer tr = mc.textRenderer;
            String text = showPreview
                    ? String.format(Locale.ROOT, "Sat %.1f \u2192 %.1f", sat, previewSatTotal)
                    : String.format(Locale.ROOT, "Sat %.1f", sat);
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

    private static void drawShankOverlay(DrawContext ctx, int x, int y, int rimColor, int fillColor, boolean left, boolean right) {
        int startCol = left ? 0 : 4;
        int endCol = right ? 9 : 5;
        for (int row = 0; row < SHANK_MASK.length; row++) {
            String line = SHANK_MASK[row];
            for (int col = startCol; col < endCol; col++) {
                char c = line.charAt(col);
                if (c == 'O') {
                    ctx.fill(x + col, y + row, x + col + 1, y + row + 1, rimColor);
                } else if (c == 'F') {
                    ctx.fill(x + col, y + row, x + col + 1, y + row + 1, fillColor);
                }
            }
        }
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
