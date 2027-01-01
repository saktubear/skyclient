package com.skyclient.gui;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.FilterMode;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gl.RenderPipelines;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.texture.NativeImage;
import net.minecraft.client.texture.NativeImageBackedTexture;
import net.minecraft.text.Style;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;

/**
 * Lightweight 2D rendering helpers built exclusively on Minecraft's DrawContext & RenderPipelines.
 * Uses hardware bilinear-filtered SDF corner atlases so every rounded block & outline has smooth
 * anti-aliased corners while staying 100% compatible with Sodium and Iris.
 */
public final class RenderUtils {
    private static final int TILE = 32;
    private static final int PAD = 2;
    private static final int CELL = TILE + PAD * 2; // 36
    private static final int MIN_RADIUS = 2;
    private static final int MAX_RADIUS = 8;
    private static final int RADIUS_COUNT = MAX_RADIUS - MIN_RADIUS + 1; // 7
    private static final int ATLAS_W = 4 * CELL; // 144
    private static final int ATLAS_H = RADIUS_COUNT * CELL; // 252

    private static final Identifier FILL_ATLAS_ID = Identifier.of("skyclient", "ui/smooth_corners_fill");
    private static final Identifier OUTLINE_ATLAS_ID = Identifier.of("skyclient", "ui/smooth_corners_outline");

    private static boolean atlasesInitialized = false;

    private RenderUtils() {}

    private static void ensureAtlases() {
        if (atlasesInitialized) return;
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc == null || mc.getTextureManager() == null) return;
        atlasesInitialized = true;

        try {
            NativeImage fillImg = buildCornerAtlas(false);
            NativeImage outlineImg = buildCornerAtlas(true);
            mc.getTextureManager().registerTexture(FILL_ATLAS_ID, new SmoothAtlasTexture("skyclient_fill_atlas", fillImg));
            mc.getTextureManager().registerTexture(OUTLINE_ATLAS_ID, new SmoothAtlasTexture("skyclient_outline_atlas", outlineImg));
        } catch (Throwable ignored) {
            // Fallback cleanly if called outside GL context
            atlasesInitialized = false;
        }
    }

    private static NativeImage buildCornerAtlas(boolean outline) {
        NativeImage img = new NativeImage(NativeImage.Format.RGBA, ATLAS_W, ATLAS_H, false);
        for (int idx = 0; idx < RADIUS_COUNT; idx++) {
            int r = MIN_RADIUS + idx;
            int cellY = idx * CELL;
            for (int q = 0; q < 4; q++) {
                int cellX = q * CELL;
                for (int py = 0; py < CELL; py++) {
                    double v = clamp01(((py - PAD) + 0.5) / TILE);
                    for (int px = 0; px < CELL; px++) {
                        double u = clamp01(((px - PAD) + 0.5) / TILE);
                        double lx = (q == 0 || q == 2) ? (u * r) : ((1.0 - u) * r);
                        double ly = (q == 0 || q == 1) ? (v * r) : ((1.0 - v) * r);
                        double dist = Math.hypot(r - lx, r - ly);

                        double alpha;
                        if (!outline) {
                            alpha = smoothstep(r + 0.15, r - 0.35, dist);
                        } else {
                            double outer = smoothstep(r + 0.28, r - 0.22, dist);
                            double inner = smoothstep(r - 1.28, r - 0.78, dist);
                            alpha = clamp01(outer * inner);
                        }
                        int aByte = Math.max(0, Math.min(255, (int) Math.round(alpha * 255.0)));
                        img.setColorArgb(cellX + px, cellY + py, (aByte << 24) | 0x00FFFFFF);
                    }
                }
            }
        }
        return img;
    }

    private static final class SmoothAtlasTexture extends NativeImageBackedTexture {
        SmoothAtlasTexture(String name, NativeImage image) {
            super(() -> name, image);
            this.sampler = RenderSystem.getSamplerCache().get(FilterMode.LINEAR);
        }
    }

    private static double clamp01(double v) {
        return v < 0.0 ? 0.0 : (v > 1.0 ? 1.0 : v);
    }

    private static double smoothstep(double edge0, double edge1, double x) {
        double t = clamp01((x - edge0) / (edge1 - edge0));
        return t * t * (3.0 - 2.0 * t);
    }

    public static void drawRoundedRect(DrawContext ctx, int x, int y, int width, int height, int radius, int color) {
        if (width <= 0 || height <= 0 || (color >>> 24) == 0) return;
        int r = Math.min(MAX_RADIUS, Math.min(radius, Math.min(width / 2, height / 2)));
        if (r < MIN_RADIUS) {
            ctx.fill(x, y, x + width, y + height, color);
            return;
        }
        ensureAtlases();
        if (!atlasesInitialized) {
            ctx.fill(x, y, x + width, y + height, color);
            return;
        }

        float v = (r - MIN_RADIUS) * CELL + PAD;
        // 4 anti-aliased corners
        ctx.drawTexture(RenderPipelines.GUI_TEXTURED, FILL_ATLAS_ID, x, y, 0 * CELL + PAD, v, r, r, TILE, TILE, ATLAS_W, ATLAS_H, color);
        ctx.drawTexture(RenderPipelines.GUI_TEXTURED, FILL_ATLAS_ID, x + width - r, y, 1 * CELL + PAD, v, r, r, TILE, TILE, ATLAS_W, ATLAS_H, color);
        ctx.drawTexture(RenderPipelines.GUI_TEXTURED, FILL_ATLAS_ID, x, y + height - r, 2 * CELL + PAD, v, r, r, TILE, TILE, ATLAS_W, ATLAS_H, color);
        ctx.drawTexture(RenderPipelines.GUI_TEXTURED, FILL_ATLAS_ID, x + width - r, y + height - r, 3 * CELL + PAD, v, r, r, TILE, TILE, ATLAS_W, ATLAS_H, color);

        // Zero-overlap interior bands
        if (width > r * 2) {
            ctx.fill(x + r, y, x + width - r, y + r, color);
            ctx.fill(x + r, y + height - r, x + width - r, y + height, color);
        }
        if (height > r * 2) {
            ctx.fill(x, y + r, x + width, y + height - r, color);
        }
    }

    public static void drawBottomLeftRoundedRect(DrawContext ctx, int x, int y, int width, int height, int radius, int color, boolean lowDetail) {
        if (width <= 0 || height <= 0 || (color >>> 24) == 0) return;
        int r = Math.min(MAX_RADIUS, Math.min(radius, Math.min(width / 2, height / 2)));
        if (lowDetail || r < MIN_RADIUS) {
            ctx.fill(x, y, x + width, y + height, color);
            return;
        }
        ensureAtlases();
        if (!atlasesInitialized) {
            ctx.fill(x, y, x + width, y + height, color);
            return;
        }
        float v = (r - MIN_RADIUS) * CELL + PAD;
        ctx.fill(x, y, x + width, y + height - r, color);
        ctx.drawTexture(RenderPipelines.GUI_TEXTURED, FILL_ATLAS_ID, x, y + height - r, 2 * CELL + PAD, v, r, r, TILE, TILE, ATLAS_W, ATLAS_H, color);
        ctx.fill(x + r, y + height - r, x + width, y + height, color);
    }

    public static void drawBottomRightRoundedRect(DrawContext ctx, int x, int y, int width, int height, int radius, int color, boolean lowDetail) {
        if (width <= 0 || height <= 0 || (color >>> 24) == 0) return;
        int r = Math.min(MAX_RADIUS, Math.min(radius, Math.min(width / 2, height / 2)));
        if (lowDetail || r < MIN_RADIUS) {
            ctx.fill(x, y, x + width, y + height, color);
            return;
        }
        ensureAtlases();
        if (!atlasesInitialized) {
            ctx.fill(x, y, x + width, y + height, color);
            return;
        }
        float v = (r - MIN_RADIUS) * CELL + PAD;
        ctx.fill(x, y, x + width, y + height - r, color);
        ctx.fill(x, y + height - r, x + width - r, y + height, color);
        ctx.drawTexture(RenderPipelines.GUI_TEXTURED, FILL_ATLAS_ID, x + width - r, y + height - r, 3 * CELL + PAD, v, r, r, TILE, TILE, ATLAS_W, ATLAS_H, color);
    }

    public static void drawRoundedOutline(DrawContext ctx, int x, int y, int width, int height, int radius, int borderColor) {
        if (width <= 2 || height <= 2 || (borderColor >>> 24) == 0) return;
        int r = Math.min(MAX_RADIUS, Math.min(radius, Math.min(width / 2, height / 2)));
        if (r < MIN_RADIUS) {
            drawRectOutline(ctx, x, y, width, height, borderColor);
            return;
        }
        ensureAtlases();
        if (!atlasesInitialized) {
            drawRectOutline(ctx, x, y, width, height, borderColor);
            return;
        }

        float v = (r - MIN_RADIUS) * CELL + PAD;
        // 4 anti-aliased curved corner arcs
        ctx.drawTexture(RenderPipelines.GUI_TEXTURED, OUTLINE_ATLAS_ID, x, y, 0 * CELL + PAD, v, r, r, TILE, TILE, ATLAS_W, ATLAS_H, borderColor);
        ctx.drawTexture(RenderPipelines.GUI_TEXTURED, OUTLINE_ATLAS_ID, x + width - r, y, 1 * CELL + PAD, v, r, r, TILE, TILE, ATLAS_W, ATLAS_H, borderColor);
        ctx.drawTexture(RenderPipelines.GUI_TEXTURED, OUTLINE_ATLAS_ID, x, y + height - r, 2 * CELL + PAD, v, r, r, TILE, TILE, ATLAS_W, ATLAS_H, borderColor);
        ctx.drawTexture(RenderPipelines.GUI_TEXTURED, OUTLINE_ATLAS_ID, x + width - r, y + height - r, 3 * CELL + PAD, v, r, r, TILE, TILE, ATLAS_W, ATLAS_H, borderColor);

        // Straight 1px edges joining the smooth corner arcs cleanly
        if (width > r * 2) {
            ctx.fill(x + r, y, x + width - r, y + 1, borderColor);
            ctx.fill(x + r, y + height - 1, x + width - r, y + height, borderColor);
        }
        if (height > r * 2) {
            ctx.fill(x, y + r, x + 1, y + height - r, borderColor);
            ctx.fill(x + width - 1, y + r, x + width, y + height - r, borderColor);
        }
    }

    public static void drawGlassPanel(DrawContext ctx, int x, int y, int w, int h, int radius, int fillColor, int borderColor) {
        drawRoundedRect(ctx, x, y, w, h, radius, fillColor);
        if ((borderColor >>> 24) > 0) {
            drawRoundedOutline(ctx, x, y, w, h, radius, borderColor);
        }
    }

    public static void drawCardBox(DrawContext ctx, int x, int y, int w, int h, int radius, int fillColor, int borderColor, boolean lowDetail) {
        if (lowDetail) {
            if ((fillColor >>> 24) > 0) ctx.fill(x, y, x + w, y + h, fillColor);
            if ((borderColor >>> 24) > 0) drawRectOutline(ctx, x, y, w, h, borderColor);
            return;
        }
        drawRoundedRect(ctx, x, y, w, h, radius, fillColor);
        if ((borderColor >>> 24) > 0) {
            drawRoundedOutline(ctx, x, y, w, h, radius, borderColor);
        }
    }

    public static void drawGlassCard(DrawContext ctx, int x, int y, int w, int h, int radius,
                                     int topFill, int bottomFill, int sheenColor, int borderColor, boolean lowDetail) {
        // Pure flat translucent surface — no gradient interpolation, no glossy sheen bar
        if (lowDetail) {
            if ((topFill >>> 24) > 0) ctx.fill(x, y, x + w, y + h, topFill);
            if ((borderColor >>> 24) > 0) drawRectOutline(ctx, x, y, w, h, borderColor);
            return;
        }
        drawRoundedRect(ctx, x, y, w, h, radius, topFill);
        if ((borderColor >>> 24) > 0) {
            drawRoundedOutline(ctx, x, y, w, h, radius, borderColor);
        }
    }

    public static void drawGlowHalo(DrawContext ctx, int x, int y, int w, int h, int radius, int glowColor) {
        // Intentionally disabled — clean UI uses crisp hairline borders instead of glow halos
    }

    public static void drawRectOutline(DrawContext ctx, int x, int y, int width, int height, int color) {
        ctx.fill(x, y, x + width, y + 1, color);
        ctx.fill(x, y + height - 1, x + width, y + height, color);
        ctx.fill(x, y + 1, x + 1, y + height - 1, color);
        ctx.fill(x + width - 1, y + 1, x + width, y + height - 1, color);
    }

    private static com.skyclient.modules.performance.PerformanceModeModule cachedPerf;
    private static long lastPerfLookupMs = 0L;

    public static void drawSoftShadow(DrawContext ctx, int x, int y, int width, int height, int radius) {
        long now = System.currentTimeMillis();
        if (cachedPerf == null || now - lastPerfLookupMs > 2000L) {
            cachedPerf = com.skyclient.core.ModuleManager.getInstance().get(com.skyclient.modules.performance.PerformanceModeModule.class);
            lastPerfLookupMs = now;
        }
        if (cachedPerf != null && cachedPerf.shouldSkipSoftShadows()) {
            return;
        }
        drawRoundedRect(ctx, x - 2, y - 1, width + 4, height + 4, Math.min(8, radius + 1), 0x28000000);
    }

    public static int multiplyAlpha(int argb, float factor) {
        int a = (argb >>> 24) & 0xFF;
        int na = Math.max(0, Math.min(255, Math.round(a * factor)));
        return (na << 24) | (argb & 0x00FFFFFF);
    }

    public static int withAlpha(int rgbOrArgb, float alpha) {
        int a = Math.max(0, Math.min(255, Math.round(alpha * 255f)));
        return (a << 24) | (rgbOrArgb & 0x00FFFFFF);
    }

    public static int lerpColor(int a, int b, float t) {
        t = Math.max(0f, Math.min(1f, t));
        int aa = (a >>> 24) & 0xFF, ra = (a >>> 16) & 0xFF, ga = (a >>> 8) & 0xFF, ba = a & 0xFF;
        int ab = (b >>> 24) & 0xFF, rb = (b >>> 16) & 0xFF, gb = (b >>> 8) & 0xFF, bb = b & 0xFF;
        int oa = Math.round(aa + (ab - aa) * t);
        int or = Math.round(ra + (rb - ra) * t);
        int og = Math.round(ga + (gb - ga) * t);
        int ob = Math.round(ba + (bb - ba) * t);
        return (oa << 24) | (or << 16) | (og << 8) | ob;
    }

    public static String trimToWidth(TextRenderer tr, String text, int maxWidth) {
        if (tr.getWidth(text) <= maxWidth) return text;
        String ellipsis = "...";
        int ew = tr.getWidth(ellipsis);
        return tr.trimToWidth(text, Math.max(0, maxWidth - ew)) + ellipsis;
    }

    public static String trimSmoothToWidth(TextRenderer tr, String text, int maxWidth, Style smoothStyle) {
        if (text == null || text.isEmpty()) return "";
        Text full = Text.literal(text).setStyle(smoothStyle);
        if (tr.getWidth(full) <= maxWidth) return text;
        String ellipsis = "...";
        int ew = tr.getWidth(Text.literal(ellipsis).setStyle(smoothStyle));
        int target = Math.max(0, maxWidth - ew);
        int len = text.length();
        while (len > 0 && tr.getWidth(Text.literal(text.substring(0, len)).setStyle(smoothStyle)) > target) {
            len--;
        }
        return text.substring(0, len) + ellipsis;
    }
}
