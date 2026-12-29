package com.skyclient.modules.hud;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.FilterMode;
import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.ColorSetting;
import com.skyclient.core.setting.NumberSetting;
import com.skyclient.gui.RenderUtils;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gl.RenderPipelines;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.texture.NativeImage;
import net.minecraft.client.texture.NativeImageBackedTexture;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.FoodComponent;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.HungerManager;
import net.minecraft.item.ItemStack;
import net.minecraft.resource.Resource;
import net.minecraft.resource.ResourceManager;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Identifier;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * AppleSkin-style saturation overlay that automatically reads the active resource pack's
 * hunger bar icon texture (any shape or resolution) and generates a crisp outline & fill
 * overlay directly over the hunger bar, plus held-food preview, exhaustion strip, and tooltips.
 */
public class SaturationModule extends Module {
    // Fallback 9x9 silhouette used only if no food texture can be read from the ResourceManager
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

    private static final Identifier FOOD_FULL_TEX = Identifier.of("minecraft", "textures/gui/sprites/hud/food_full.png");
    private static final Identifier FOOD_HALF_TEX = Identifier.of("minecraft", "textures/gui/sprites/hud/food_half.png");
    private static final Identifier FOOD_EMPTY_TEX = Identifier.of("minecraft", "textures/gui/sprites/hud/food_empty.png");
    private static final Identifier LEGACY_ICONS_TEX = Identifier.of("minecraft", "textures/gui/icons.png");

    private static final Identifier OUT_FULL_ID = Identifier.of("skyclient", "hud/sat_outline_full");
    private static final Identifier FILL_FULL_ID = Identifier.of("skyclient", "hud/sat_fill_full");
    private static final Identifier OUT_HALF_ID = Identifier.of("skyclient", "hud/sat_outline_half");
    private static final Identifier FILL_HALF_ID = Identifier.of("skyclient", "hud/sat_fill_half");

    public final BooleanSetting showOverlay = addSetting(new BooleanSetting("showOverlay", "Saturation Overlay", "Automatically outline the active hunger bar texture for saturation", true));
    public final BooleanSetting outlineOnly = addSetting(new BooleanSetting("outlineOnly", "Outline Only", "Show only the crisp saturation outline without interior tint", false));
    public final BooleanSetting showFoodPreview = addSetting(new BooleanSetting("showFoodPreview", "Food Restore Preview", "Pulse the hunger and saturation a held food item would restore", true));
    public final BooleanSetting showExhaustion = addSetting(new BooleanSetting("showExhaustion", "Exhaustion Strip", "Draw a subtle exhaustion bar directly beneath the hunger bar", false));
    public final BooleanSetting showTooltip = addSetting(new BooleanSetting("showTooltip", "Food Tooltip", "Show hunger and saturation values on edible item tooltips", true));
    public final BooleanSetting showNumeric = addSetting(new BooleanSetting("showNumeric", "Numeric Readout", "Display compact saturation value above the hunger bar", false));
    public final ColorSetting saturationColor = addSetting(new ColorSetting("saturationColor", "Saturation Color", "Color for the automatic saturation outline and tint", 0xFFFACC15));
    public final ColorSetting previewColor = addSetting(new ColorSetting("previewColor", "Preview Color", "Pulse color for held-food hunger restoration", 0xFF22C55E));
    public final ColorSetting exhaustionColor = addSetting(new ColorSetting("exhaustionColor", "Exhaustion Color", "Fill color for the exhaustion progress strip", 0xFFCBD5E1));
    public final NumberSetting overlayOpacity = addSetting(new NumberSetting("overlayOpacity", "Overlay Opacity", "Opacity of the saturation outline and tint", 0.95, 0.25, 1.0, 0.05));

    private static boolean exhaustionLookupDone = false;
    private static Method exhaustionMethod = null;
    private static Field exhaustionField = null;

    // Dynamic auto-outline texture cache
    private boolean texturesReady = false;
    private boolean hasHalfTexture = false;
    private int fullTexW = 9;
    private int fullTexH = 9;
    private int halfTexW = 9;
    private int halfTexH = 9;
    private int lastPackSignature = 0;
    private long lastCheckMs = 0L;
    private boolean wasReloading = false;
    private NativeImageBackedTexture fullOutlineTex = null;
    private NativeImageBackedTexture fullFillTex = null;
    private NativeImageBackedTexture halfOutlineTex = null;
    private NativeImageBackedTexture halfFillTex = null;

    public SaturationModule() {
        super("saturation", "Saturation Overlay", "Automatically outlines the active hunger bar texture (AppleSkin style) with customizable color.", ModuleCategory.HUD, true, true);
    }

    public void invalidateTextureCache() {
        texturesReady = false;
        lastPackSignature = 0;
        lastCheckMs = 0L;
    }

    public void renderOverlay(DrawContext ctx, MinecraftClient mc) {
        if (!isEnabled() || mc == null || mc.player == null || mc.world == null) return;
        if (mc.options == null || mc.options.hudHidden) return;
        if (mc.player.isCreative() || mc.player.isSpectator()) return;
        if (mc.player.getVehicle() instanceof LivingEntity) return;

        ensureOutlineTextures(mc);

        HungerManager hm = mc.player.getHungerManager();
        int food = hm.getFoodLevel();
        float sat = hm.getSaturationLevel();
        float maxOp = overlayOpacity.getFloatValue();
        boolean drawFill = !outlineOnly.getValue();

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

        // Held-food hunger restoration preview using the active resource pack shape
        if (showPreview && previewFoodTotal > food) {
            int pOutline = RenderUtils.withAlpha(prevColor, (0.55f + 0.35f * pulse) * maxOp);
            int pFill = drawFill ? RenderUtils.withAlpha(prevColor, (0.24f + 0.28f * pulse) * maxOp) : 0;
            for (int i = 0; i < 10; i++) {
                int halfStart = i * 2;
                int x = rightX - i * 8 - 9;
                if (previewFoodTotal > halfStart && food <= halfStart + 1) {
                    boolean fullFill = previewFoodTotal >= halfStart + 2 && food <= halfStart;
                    boolean leftHalf = food == halfStart + 1 && previewFoodTotal >= halfStart + 2;
                    boolean rightHalf = food <= halfStart && previewFoodTotal == halfStart + 1;
                    if (fullFill) {
                        drawAutoOverlay(ctx, x, baseY, pOutline, pFill, true, true);
                    } else if (leftHalf) {
                        drawAutoOverlay(ctx, x, baseY, pOutline, pFill, true, false);
                    } else if (rightHalf) {
                        drawAutoOverlay(ctx, x, baseY, pOutline, pFill, false, true);
                    }
                }
            }
        }

        // Auto-outlined saturation overlay matching whatever food bar texture is currently active
        if (showOverlay.getValue() && sat > 0.01f) {
            int satRim = RenderUtils.withAlpha(satColor, maxOp);
            int satTint = drawFill ? RenderUtils.withAlpha(satColor, 0.26f * maxOp) : 0;
            for (int i = 0; i < 10; i++) {
                float rem = sat - i * 2f;
                if (rem <= 0.05f) break;
                int x = rightX - i * 8 - 9;
                if (rem >= 1.95f) {
                    drawAutoOverlay(ctx, x, baseY, satRim, satTint, true, true);
                } else if (rem >= 0.95f) {
                    // Vanilla fills food icons right-to-left
                    drawAutoOverlay(ctx, x, baseY, satRim, satTint, false, true);
                } else {
                    drawAutoOverlay(ctx, x, baseY,
                            RenderUtils.withAlpha(satColor, 0.55f * maxOp),
                            drawFill ? RenderUtils.withAlpha(satColor, 0.14f * maxOp) : 0,
                            false, true);
                }
            }
        }

        // Pulsing saturation preview beyond current saturation using the active texture outline
        if (showPreview && showOverlay.getValue() && previewSatTotal > sat + 0.05f) {
            int prevRim = RenderUtils.withAlpha(satColor, (0.35f + 0.55f * pulse) * maxOp);
            int prevTint = drawFill ? RenderUtils.withAlpha(satColor, (0.10f + 0.20f * pulse) * maxOp) : 0;
            for (int i = 0; i < 10; i++) {
                float curRem = sat - i * 2f;
                float futRem = previewSatTotal - i * 2f;
                if (futRem <= 0.05f || curRem >= 1.95f) continue;
                int x = rightX - i * 8 - 9;
                boolean wantRight = futRem >= 0.95f && curRem < 0.95f;
                boolean wantLeft = futRem >= 1.95f && curRem < 1.95f;
                if (wantLeft || wantRight) {
                    drawAutoOverlay(ctx, x, baseY, prevRim, prevTint, wantLeft, wantRight);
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

    private void drawAutoOverlay(DrawContext ctx, int x, int y, int rimColor, int fillColor, boolean left, boolean right) {
        if (!texturesReady) {
            drawShankOverlayFallback(ctx, x, y, rimColor, fillColor, left, right);
            return;
        }

        if (left && right) {
            if ((fillColor >>> 24) > 0) {
                ctx.drawTexture(RenderPipelines.GUI_TEXTURED, FILL_FULL_ID, x, y, 0f, 0f, 9, 9, fullTexW, fullTexH, fullTexW, fullTexH, fillColor);
            }
            ctx.drawTexture(RenderPipelines.GUI_TEXTURED, OUT_FULL_ID, x, y, 0f, 0f, 9, 9, fullTexW, fullTexH, fullTexW, fullTexH, rimColor);
            return;
        }

        // Right half (vanilla half hunger icon fills from the right)
        if (!left && right && hasHalfTexture) {
            if ((fillColor >>> 24) > 0) {
                ctx.drawTexture(RenderPipelines.GUI_TEXTURED, FILL_HALF_ID, x, y, 0f, 0f, 9, 9, halfTexW, halfTexH, halfTexW, halfTexH, fillColor);
            }
            ctx.drawTexture(RenderPipelines.GUI_TEXTURED, OUT_HALF_ID, x, y, 0f, 0f, 9, 9, halfTexW, halfTexH, halfTexW, halfTexH, rimColor);
            return;
        }

        // Half crop directly from the extracted full food outline texture
        if (left) {
            int regionW = Math.max(1, (fullTexW + 1) / 2);
            if ((fillColor >>> 24) > 0) {
                ctx.drawTexture(RenderPipelines.GUI_TEXTURED, FILL_FULL_ID, x, y, 0f, 0f, 5, 9, regionW, fullTexH, fullTexW, fullTexH, fillColor);
            }
            ctx.drawTexture(RenderPipelines.GUI_TEXTURED, OUT_FULL_ID, x, y, 0f, 0f, 5, 9, regionW, fullTexH, fullTexW, fullTexH, rimColor);
        } else {
            int uStart = Math.max(0, fullTexW / 2 - (fullTexW >= 18 ? 1 : 0));
            int regionW = Math.max(1, fullTexW - uStart);
            if ((fillColor >>> 24) > 0) {
                ctx.drawTexture(RenderPipelines.GUI_TEXTURED, FILL_FULL_ID, x + 4, y, (float) uStart, 0f, 5, 9, regionW, fullTexH, fullTexW, fullTexH, fillColor);
            }
            ctx.drawTexture(RenderPipelines.GUI_TEXTURED, OUT_FULL_ID, x + 4, y, (float) uStart, 0f, 5, 9, regionW, fullTexH, fullTexW, fullTexH, rimColor);
        }
    }

    private void ensureOutlineTextures(MinecraftClient mc) {
        if (mc.getResourceManager() == null || mc.getTextureManager() == null) return;

        // Immediately detect resource pack reloads (F3+T or resource pack screen)
        boolean reloading = mc.getOverlay() != null;
        if (wasReloading && !reloading) {
            invalidateTextureCache();
        }
        wasReloading = reloading;

        long now = System.currentTimeMillis();
        if (texturesReady && now - lastCheckMs < 2000L) {
            return;
        }
        lastCheckMs = now;

        ResourceManager rm = mc.getResourceManager();
        byte[] fullBytes = readResourceBytes(rm, FOOD_FULL_TEX);
        if (fullBytes == null) {
            fullBytes = readResourceBytes(rm, FOOD_EMPTY_TEX);
        }
        byte[] halfBytes = readResourceBytes(rm, FOOD_HALF_TEX);
        byte[] legacyBytes = fullBytes == null ? readResourceBytes(rm, LEGACY_ICONS_TEX) : null;

        int sig = Arrays.hashCode(fullBytes) * 31 + Arrays.hashCode(halfBytes) * 17 + Arrays.hashCode(legacyBytes);
        if (texturesReady && sig == lastPackSignature) {
            return;
        }
        lastPackSignature = sig;

        NativeImage fullSrc = null;
        NativeImage halfSrc = null;
        try {
            if (fullBytes != null) {
                fullSrc = NativeImage.read(new ByteArrayInputStream(fullBytes));
            } else if (legacyBytes != null) {
                fullSrc = cropLegacyFoodIcon(legacyBytes);
            }
            if (halfBytes != null) {
                halfSrc = NativeImage.read(new ByteArrayInputStream(halfBytes));
            }

            if (fullSrc == null) {
                fullSrc = buildFallbackShankImage();
            }

            int fw = Math.max(1, fullSrc.getWidth());
            int fh = Math.max(1, fullSrc.getHeight());
            NativeImage outFullImg = buildOutlineMask(fullSrc, false);
            NativeImage fillFullImg = buildOutlineMask(fullSrc, true);

            replaceTexture(mc, OUT_FULL_ID, fullOutlineTex, outFullImg, true);
            replaceTexture(mc, FILL_FULL_ID, fullFillTex, fillFullImg, false);
            fullTexW = fw;
            fullTexH = fh;

            if (halfSrc != null && halfSrc.getWidth() > 0 && halfSrc.getHeight() > 0) {
                int hw = halfSrc.getWidth();
                int hh = halfSrc.getHeight();
                NativeImage outHalfImg = buildOutlineMask(halfSrc, false);
                NativeImage fillHalfImg = buildOutlineMask(halfSrc, true);
                replaceHalfTexture(mc, OUT_HALF_ID, true, outHalfImg);
                replaceHalfTexture(mc, FILL_HALF_ID, false, fillHalfImg);
                halfTexW = hw;
                halfTexH = hh;
                hasHalfTexture = true;
            } else {
                hasHalfTexture = false;
            }

            texturesReady = true;
        } catch (Throwable ignored) {
            texturesReady = false;
        } finally {
            if (fullSrc != null) fullSrc.close();
            if (halfSrc != null) halfSrc.close();
        }
    }

    private void replaceTexture(MinecraftClient mc, Identifier id, NativeImageBackedTexture oldTex, NativeImage img, boolean isOutline) {
        NativeImageBackedTexture newTex = new OutlineTexture(id.getPath(), img);
        mc.getTextureManager().registerTexture(id, newTex);
        if (oldTex != null) {
            try { oldTex.close(); } catch (Throwable ignored) {}
        }
        if (isOutline) {
            fullOutlineTex = newTex;
        } else {
            fullFillTex = newTex;
        }
    }

    private void replaceHalfTexture(MinecraftClient mc, Identifier id, boolean isOutline, NativeImage img) {
        NativeImageBackedTexture oldTex = isOutline ? halfOutlineTex : halfFillTex;
        NativeImageBackedTexture newTex = new OutlineTexture(id.getPath(), img);
        mc.getTextureManager().registerTexture(id, newTex);
        if (oldTex != null) {
            try { oldTex.close(); } catch (Throwable ignored) {}
        }
        if (isOutline) {
            halfOutlineTex = newTex;
        } else {
            halfFillTex = newTex;
        }
    }

    private static NativeImage buildOutlineMask(NativeImage src, boolean fillInterior) {
        int w = src.getWidth();
        int h = src.getHeight();
        NativeImage out = new NativeImage(NativeImage.Format.RGBA, w, h, false);

        boolean[][] opaque = new boolean[w][h];
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                int alpha = (src.getColorArgb(x, y) >>> 24) & 0xFF;
                opaque[x][y] = alpha > 16;
            }
        }

        // Scale border thickness proportionally for HD resource packs (16x/32x/64x)
        int thickness = Math.max(1, Math.round(Math.min(w, h) / 9f));
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                if (!opaque[x][y]) {
                    out.setColorArgb(x, y, 0x00000000);
                    continue;
                }
                boolean isEdge = false;
                for (int d = 1; d <= thickness && !isEdge; d++) {
                    if (x - d < 0 || !opaque[x - d][y]
                            || x + d >= w || !opaque[x + d][y]
                            || y - d < 0 || !opaque[x][y - d]
                            || y + d >= h || !opaque[x][y + d]) {
                        isEdge = true;
                    }
                }
                if (fillInterior) {
                    out.setColorArgb(x, y, isEdge ? 0x00000000 : 0xFFFFFFFF);
                } else {
                    out.setColorArgb(x, y, isEdge ? 0xFFFFFFFF : 0x00000000);
                }
            }
        }
        return out;
    }

    private static NativeImage cropLegacyFoodIcon(byte[] iconsPngBytes) {
        NativeImage sheet = null;
        try {
            sheet = NativeImage.read(new ByteArrayInputStream(iconsPngBytes));
            int sw = sheet.getWidth();
            int sh = sheet.getHeight();
            if (sw < 64 || sh < 40) return null;
            double scale = sw / 256.0;
            int ux = (int) Math.round(52 * scale);
            int uy = (int) Math.round(27 * scale);
            int cw = Math.max(1, (int) Math.round(9 * scale));
            int ch = Math.max(1, (int) Math.round(9 * scale));
            if (ux + cw > sw || uy + ch > sh) return null;

            NativeImage cropped = new NativeImage(NativeImage.Format.RGBA, cw, ch, false);
            for (int y = 0; y < ch; y++) {
                for (int x = 0; x < cw; x++) {
                    cropped.setColorArgb(x, y, sheet.getColorArgb(ux + x, uy + y));
                }
            }
            return cropped;
        } catch (Throwable ignored) {
            return null;
        } finally {
            if (sheet != null) sheet.close();
        }
    }

    private static NativeImage buildFallbackShankImage() {
        NativeImage img = new NativeImage(NativeImage.Format.RGBA, 9, 9, false);
        for (int y = 0; y < 9; y++) {
            String row = SHANK_MASK[y];
            for (int x = 0; x < 9; x++) {
                img.setColorArgb(x, y, row.charAt(x) == '.' ? 0x00000000 : 0xFFFFFFFF);
            }
        }
        return img;
    }

    private static byte[] readResourceBytes(ResourceManager rm, Identifier id) {
        try {
            Optional<Resource> opt = rm.getResource(id);
            if (opt.isEmpty()) return null;
            try (InputStream in = opt.get().getInputStream()) {
                return in.readAllBytes();
            }
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static final class OutlineTexture extends NativeImageBackedTexture {
        OutlineTexture(String name, NativeImage image) {
            super(() -> name, image);
            this.sampler = RenderSystem.getSamplerCache().get(FilterMode.NEAREST);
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

    private static void drawShankOverlayFallback(DrawContext ctx, int x, int y, int rimColor, int fillColor, boolean left, boolean right) {
        int startCol = left ? 0 : 4;
        int endCol = right ? 9 : 5;
        for (int row = 0; row < SHANK_MASK.length; row++) {
            String line = SHANK_MASK[row];
            for (int col = startCol; col < endCol; col++) {
                char c = line.charAt(col);
                if (c == 'O') {
                    ctx.fill(x + col, y + row, x + col + 1, y + row + 1, rimColor);
                } else if (c == 'F' && (fillColor >>> 24) > 0) {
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
