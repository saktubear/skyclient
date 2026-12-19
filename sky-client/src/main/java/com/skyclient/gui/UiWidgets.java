package com.skyclient.gui;

import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gl.RenderPipelines;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.text.Style;
import net.minecraft.text.StyleSpriteSource;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;

import java.util.HashMap;
import java.util.Map;

/**
 * Shared UI drawing primitives for Sky Client screens.
 * Uses Pitch OLED black styling, smooth TTF text, and bilinear SDF rounded corners.
 */
public final class UiWidgets {
    public static final int BG_WINDOW = 0xD8000000;
    public static final int BG_SIDEBAR = 0xE6050507;
    public static final int BG_CARD = 0xE609090C;
    public static final int BG_CARD_HOVER = 0xF014141A;
    public static final int BORDER_SUBTLE = 0x2EFFFFFF;
    public static final int BORDER_ACCENT = 0xCCFACC15;
    public static final int ACCENT_ICE = 0xFFFACC15;
    public static final int ACCENT_ICE_SOFT = 0xFFFDE047;
    public static final int BTN_ENABLED = 0xFF00AF5C;
    public static final int BTN_DISABLED = 0xFFEF4444;
    public static final int TEXT_PRIMARY = 0xFFFFFFFF;
    public static final int TEXT_MUTED = 0xFFA1A1AA;

    public static final Identifier SKY_CREST_TEX = Identifier.of("skyclient", "icon.png");
    public static final StyleSpriteSource SMOOTH_FONT = new StyleSpriteSource.Font(Identifier.of("skyclient", "smooth"));
    public static final Style SMOOTH_STYLE = Style.EMPTY.withFont(SMOOTH_FONT);
    public static final Style SMOOTH_BOLD_STYLE = Style.EMPTY.withFont(SMOOTH_FONT).withBold(true);

    private static final int TEXT_CACHE_LIMIT = 256;
    private static final Map<String, Text> SMOOTH_TEXT_CACHE = new HashMap<>();
    private static final Map<String, Text> SMOOTH_BOLD_CACHE = new HashMap<>();

    private UiWidgets() {}

    public static Text smoothText(String text) {
        String key = text == null ? "" : text;
        Text cached = SMOOTH_TEXT_CACHE.get(key);
        if (cached != null) return cached;
        if (SMOOTH_TEXT_CACHE.size() >= TEXT_CACHE_LIMIT) {
            SMOOTH_TEXT_CACHE.clear();
        }
        Text created = Text.literal(key).setStyle(SMOOTH_STYLE);
        SMOOTH_TEXT_CACHE.put(key, created);
        return created;
    }

    public static Text smoothBoldText(String text) {
        String key = text == null ? "" : text;
        Text cached = SMOOTH_BOLD_CACHE.get(key);
        if (cached != null) return cached;
        if (SMOOTH_BOLD_CACHE.size() >= TEXT_CACHE_LIMIT) {
            SMOOTH_BOLD_CACHE.clear();
        }
        Text created = Text.literal(key).setStyle(SMOOTH_BOLD_STYLE);
        SMOOTH_BOLD_CACHE.put(key, created);
        return created;
    }

    public static int smoothWidth(TextRenderer tr, String text) {
        if (text == null || text.isEmpty()) return 0;
        return tr.getWidth(smoothText(text));
    }

    public static void drawSmooth(DrawContext ctx, TextRenderer tr, String text, int x, int y, int color, boolean shadow) {
        if (text == null || text.isEmpty()) return;
        ctx.drawText(tr, smoothText(text), x, y, color, shadow);
    }

    public static void drawSmoothBold(DrawContext ctx, TextRenderer tr, String text, int x, int y, int color, boolean shadow) {
        if (text == null || text.isEmpty()) return;
        ctx.drawText(tr, smoothBoldText(text), x, y, color, shadow);
    }

    public static void drawSkyCrest(DrawContext ctx, int x, int y, int size, int accent) {
        ctx.drawTexture(RenderPipelines.GUI_TEXTURED, SKY_CREST_TEX, x, y, 0f, 0f, size, size, 128, 128, 128, 128, 0xFFFFFFFF);
    }

    public static void drawGearIcon(DrawContext ctx, int cx, int cy, int color) {
        ctx.fill(cx - 1, cy - 5, cx + 1, cy + 5, color);
        ctx.fill(cx - 5, cy - 1, cx + 5, cy + 1, color);
        ctx.fill(cx - 4, cy - 4, cx - 2, cy - 2, color);
        ctx.fill(cx + 2, cy - 4, cx + 4, cy - 2, color);
        ctx.fill(cx - 4, cy + 2, cx - 2, cy + 4, color);
        ctx.fill(cx + 2, cy + 2, cx + 4, cy + 4, color);
        RenderUtils.drawRoundedRect(ctx, cx - 3, cy - 3, 6, 6, 3, color);
        RenderUtils.drawRoundedRect(ctx, cx - 1, cy - 1, 2, 2, 1, 0xFF09090C);
    }

    public static void drawEyeIcon(DrawContext ctx, int cx, int cy, boolean visible, int color) {
        RenderUtils.drawRoundedOutline(ctx, cx - 5, cy - 3, 10, 6, 3, color);
        RenderUtils.drawRoundedRect(ctx, cx - 1, cy - 1, 2, 2, 1, visible ? color : 0xFF71717A);
        if (!visible) {
            for (int i = -4; i <= 4; i++) {
                ctx.fill(cx + i, cy - i, cx + i + 1, cy - i + 1, 0xFFEF4444);
            }
        }
    }

    public static void drawSlider(DrawContext ctx, TextRenderer tr, int x, int y, int w, int h,
                                  String label, String valueText, double normalized, boolean hovered, int accent) {
        normalized = Math.max(0.0, Math.min(1.0, normalized));
        drawSmooth(ctx, tr, label, x, y, TEXT_PRIMARY, false);
        int vw = smoothWidth(tr, valueText);
        drawSmooth(ctx, tr, valueText, x + w - vw, y, ACCENT_ICE_SOFT, false);

        int barY = y + 11;
        int barH = Math.max(4, h - 14);
        RenderUtils.drawRoundedRect(ctx, x, barY, w, barH, 2, 0xCC14141A);
        int fillW = (int) Math.round(w * normalized);
        if (fillW > 0) {
            RenderUtils.drawRoundedRect(ctx, x, barY, Math.max(4, fillW), barH, 2, accent);
        }
        int knobX = Math.max(x, Math.min(x + w - 7, x + fillW - 3));
        RenderUtils.drawRoundedRect(ctx, knobX, barY - 2, 7, barH + 4, 3, hovered ? 0xFFFFFFFF : 0xFFE4E4E7);
    }

    public static void drawToggleRow(DrawContext ctx, TextRenderer tr, int x, int y, int w, int h,
                                     String label, boolean value, boolean hovered, int accent) {
        int bg = hovered ? BG_CARD_HOVER : BG_CARD;
        RenderUtils.drawRoundedRect(ctx, x, y, w, h, 5, bg);
        RenderUtils.drawRoundedOutline(ctx, x, y, w, h, 5, value ? RenderUtils.withAlpha(accent, 0.65f) : BORDER_SUBTLE);
        drawSmooth(ctx, tr, label, x + 9, y + (h - tr.fontHeight) / 2 + 1, TEXT_PRIMARY, false);

        int pillW = 30;
        int pillH = 14;
        int px = x + w - pillW - 8;
        int py = y + (h - pillH) / 2;
        RenderUtils.drawRoundedRect(ctx, px, py, pillW, pillH, 7, value ? accent : 0xCC1E1E26);
        int knobX = value ? (px + pillW - 12) : (px + 2);
        RenderUtils.drawRoundedRect(ctx, knobX, py + 2, 10, 10, 5, value ? 0xFF000000 : 0xFFFFFFFF);
    }

    public static void drawButton(DrawContext ctx, TextRenderer tr, int x, int y, int w, int h,
                                  String label, int bg, int border, int textCol) {
        RenderUtils.drawRoundedRect(ctx, x, y, w, h, 4, bg);
        if ((border >>> 24) > 0) {
            RenderUtils.drawRoundedOutline(ctx, x, y, w, h, 4, border);
        }
        int tw = smoothWidth(tr, label);
        drawSmooth(ctx, tr, label, x + (w - tw) / 2, y + (h - tr.fontHeight) / 2 + 1, textCol, false);
    }

    public static boolean hit(double mx, double my, int x, int y, int w, int h) {
        return mx >= x && mx <= x + w && my >= y && my <= y + h;
    }

    public static void drawModuleGlyph(DrawContext ctx, String moduleId, int cx, int cy, int color) {
        switch (moduleId) {
            case "fps" -> {
                RenderUtils.drawRoundedOutline(ctx, cx - 6, cy - 4, 12, 8, 4, color);
                ctx.fill(cx - 1, cy - 1, cx + 4, cy + 1, color);
                ctx.fill(cx - 1, cy, cx + 1, cy + 2, color);
            }
            case "cps", "keystrokes" -> {
                RenderUtils.drawRoundedOutline(ctx, cx - 4, cy - 5, 8, 10, 3, color);
                ctx.fill(cx - 3, cy - 1, cx + 3, cy, color);
                ctx.fill(cx, cy - 4, cx + 1, cy - 1, color);
            }
            case "zoom" -> {
                RenderUtils.drawRoundedOutline(ctx, cx - 5, cy - 5, 8, 8, 4, color);
                for (int i = 0; i < 4; i++) {
                    ctx.fill(cx + 1 + i, cy + 1 + i, cx + 3 + i, cy + 3 + i, color);
                }
            }
            case "armor" -> {
                RenderUtils.drawRoundedOutline(ctx, cx - 5, cy - 5, 10, 10, 3, color);
                RenderUtils.drawRoundedRect(ctx, cx - 2, cy - 2, 4, 4, 2, RenderUtils.withAlpha(color, 0.45f));
            }
            case "crosshair" -> {
                ctx.fill(cx - 1, cy - 5, cx + 1, cy - 2, color);
                ctx.fill(cx - 1, cy + 2, cx + 1, cy + 5, color);
                ctx.fill(cx - 5, cy - 1, cx - 2, cy + 1, color);
                ctx.fill(cx + 2, cy - 1, cx + 5, cy + 1, color);
            }
            case "freelook" -> {
                RenderUtils.drawRoundedOutline(ctx, cx - 6, cy - 3, 12, 6, 3, color);
                RenderUtils.drawRoundedRect(ctx, cx - 2, cy - 2, 4, 4, 2, color);
            }
            case "potions", "potion_alert" -> {
                ctx.fill(cx - 2, cy - 5, cx + 2, cy - 3, color);
                RenderUtils.drawRoundedRect(ctx, cx - 4, cy - 2, 8, 7, 3, RenderUtils.withAlpha(color, 0.35f));
                RenderUtils.drawRoundedOutline(ctx, cx - 4, cy - 2, 8, 7, 3, color);
            }
            case "hitboxes" -> {
                RenderUtils.drawRoundedOutline(ctx, cx - 5, cy - 5, 10, 10, 2, color);
                ctx.fill(cx - 2, cy - 2, cx + 2, cy + 2, RenderUtils.withAlpha(color, 0.4f));
            }
            case "screenshot" -> {
                RenderUtils.drawRoundedOutline(ctx, cx - 6, cy - 4, 12, 9, 2, color);
                RenderUtils.drawRoundedOutline(ctx, cx - 2, cy - 2, 4, 4, 2, color);
                ctx.fill(cx - 3, cy - 5, cx + 3, cy - 4, color);
            }
            case "coordinates", "compass" -> {
                ctx.fill(cx, cy - 5, cx + 1, cy + 1, color);
                ctx.fill(cx - 4, cy + 3, cx, cy + 4, color);
                ctx.fill(cx + 1, cy + 3, cx + 5, cy + 4, color);
                ctx.fill(cx - 2, cy + 1, cx + 3, cy + 3, color);
            }
            case "toggle_sprint", "toggle_sneak" -> {
                ctx.fill(cx + 1, cy - 5, cx + 3, cy - 3, color);
                ctx.fill(cx - 2, cy - 2, cx + 3, cy, color);
                ctx.fill(cx - 4, cy + 1, cx - 1, cy + 4, color);
                ctx.fill(cx + 2, cy + 1, cx + 5, cy + 4, color);
            }
            case "clock" -> {
                RenderUtils.drawRoundedOutline(ctx, cx - 5, cy - 5, 10, 10, 5, color);
                ctx.fill(cx, cy - 3, cx + 1, cy + 1, color);
                ctx.fill(cx, cy, cx + 3, cy + 1, color);
            }
            case "ping" -> {
                ctx.fill(cx - 5, cy + 2, cx - 3, cy + 5, color);
                ctx.fill(cx - 1, cy - 1, cx + 1, cy + 5, color);
                ctx.fill(cx + 3, cy - 4, cx + 5, cy + 5, color);
            }
            case "health", "low_health", "damage_tint" -> {
                ctx.fill(cx - 4, cy - 3, cx - 1, cy, color);
                ctx.fill(cx + 1, cy - 3, cx + 4, cy, color);
                ctx.fill(cx - 5, cy - 1, cx + 5, cy + 2, color);
                ctx.fill(cx - 3, cy + 2, cx + 3, cy + 4, color);
                ctx.fill(cx - 1, cy + 4, cx + 1, cy + 5, color);
            }
            default -> RenderUtils.drawRoundedRect(ctx, cx - 4, cy - 4, 8, 8, 4, color);
        }
    }
}
