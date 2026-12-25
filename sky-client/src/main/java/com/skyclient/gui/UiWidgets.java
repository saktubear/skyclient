package com.skyclient.gui;

import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gl.RenderPipelines;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.text.Style;
import net.minecraft.text.StyleSpriteSource;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Shared UI drawing primitives for Sky Client screens.
 * Designed around a crisp translucent slate-charcoal layout with emerald/crimson status bars,
 * cached text measurements, and minimal GPU draw overhead.
 */
public final class UiWidgets {
    public static final int BG_WINDOW = 0xF00B0E14;
    public static final int BG_HEADER = 0xF5090C11;
    public static final int BG_SIDEBAR = 0xF20A0D13;
    public static final int BG_CARD = 0xEB131822;
    public static final int BG_CARD_HOVER = 0xF51A2130;
    public static final int BG_CARD_ACTION = 0xEE0F131B;
    public static final int BG_INPUT = 0xF2090C12;
    public static final int BORDER_SUBTLE = 0x1EFFFFFF;
    public static final int BORDER_STRONG = 0x38FFFFFF;
    public static final int BORDER_ACCENT = 0xCCFACC15;
    public static final int ACCENT_ICE = 0xFF38BDF8;
    public static final int ACCENT_ICE_SOFT = 0xFF7DD3FC;
    public static final int BTN_ENABLED = 0xFF10B981;
    public static final int BTN_ENABLED_HOVER = 0xFF34D399;
    public static final int BTN_DISABLED = 0xFFEF4444;
    public static final int BTN_DISABLED_HOVER = 0xFFF87171;
    public static final int CAT_ALL = 0xFF38BDF8;
    public static final int CAT_NEW = 0xFF10B981;
    public static final int CAT_TAG = 0xFF171D29;
    public static final int TEXT_PRIMARY = 0xFFF1F5F9;
    public static final int TEXT_SECONDARY = 0xFFCBD5E1;
    public static final int TEXT_MUTED = 0xFF7F8DA3;

    public static final Identifier SKY_CREST_TEX = Identifier.of("skyclient", "icon.png");
    public static final StyleSpriteSource SMOOTH_FONT = new StyleSpriteSource.Font(Identifier.of("skyclient", "smooth"));
    // Use crisp, normal Minecraft text instead of oversampled TTF / smeared bold for sharp readability
    public static final Style SMOOTH_STYLE = Style.EMPTY;
    public static final Style SMOOTH_BOLD_STYLE = Style.EMPTY;

    private static final int TEXT_CACHE_LIMIT = 320;
    private static final Map<String, Text> SMOOTH_TEXT_CACHE = new LinkedHashMap<>(128, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Text> eldest) {
            return size() > TEXT_CACHE_LIMIT;
        }
    };
    private static final Map<String, Text> SMOOTH_BOLD_CACHE = new LinkedHashMap<>(128, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Text> eldest) {
            return size() > TEXT_CACHE_LIMIT;
        }
    };
    private static final Map<String, Integer> WIDTH_CACHE = new LinkedHashMap<>(128, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Integer> eldest) {
            return size() > TEXT_CACHE_LIMIT;
        }
    };
    private static final Map<String, String> TRIM_CACHE = new LinkedHashMap<>(128, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, String> eldest) {
            return size() > TEXT_CACHE_LIMIT;
        }
    };

    private UiWidgets() {}

    public static int contrastInk(int argb) {
        int r = (argb >>> 16) & 0xFF;
        int g = (argb >>> 8) & 0xFF;
        int b = argb & 0xFF;
        int lum = (r * 299 + g * 587 + b * 114) / 1000;
        return lum >= 165 ? 0xFF0A0D12 : 0xFFFFFFFF;
    }

    public static Text smoothText(String text) {
        String key = text == null ? "" : text;
        Text cached = SMOOTH_TEXT_CACHE.get(key);
        if (cached != null) return cached;
        Text created = Text.literal(key).setStyle(SMOOTH_STYLE);
        SMOOTH_TEXT_CACHE.put(key, created);
        return created;
    }

    public static Text smoothBoldText(String text) {
        String key = text == null ? "" : text;
        Text cached = SMOOTH_BOLD_CACHE.get(key);
        if (cached != null) return cached;
        Text created = Text.literal(key).setStyle(SMOOTH_BOLD_STYLE);
        SMOOTH_BOLD_CACHE.put(key, created);
        return created;
    }

    public static int smoothWidth(TextRenderer tr, String text) {
        if (text == null || text.isEmpty()) return 0;
        Integer cached = WIDTH_CACHE.get(text);
        if (cached != null) return cached;
        int w = tr.getWidth(smoothText(text));
        WIDTH_CACHE.put(text, w);
        return w;
    }

    public static String cachedTrimSmooth(TextRenderer tr, String text, int maxWidth) {
        if (text == null || text.isEmpty()) return "";
        String key = maxWidth + "|" + text;
        String cached = TRIM_CACHE.get(key);
        if (cached != null) return cached;
        String trimmed = RenderUtils.trimSmoothToWidth(tr, text, maxWidth, SMOOTH_STYLE);
        TRIM_CACHE.put(key, trimmed);
        return trimmed;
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
        RenderUtils.drawRoundedRect(ctx, cx - 1, cy - 1, 2, 2, 1, 0xFF1F2227);
    }

    public static void drawDoubleGearIcon(DrawContext ctx, int cx, int cy, int color) {
        drawGearIcon(ctx, cx - 1, cy + 1, color);
        ctx.fill(cx + 2, cy - 5, cx + 4, cy - 1, color);
        ctx.fill(cx + 1, cy - 4, cx + 5, cy - 2, color);
        ctx.fill(cx + 2, cy - 3, cx + 3, cy - 2, 0xFF1F2227);
    }

    public static void drawPencilIcon(DrawContext ctx, int cx, int cy, int color) {
        for (int i = -3; i <= 2; i++) {
            ctx.fill(cx + i, cy - i, cx + i + 2, cy - i + 1, color);
        }
        ctx.fill(cx - 4, cy + 3, cx - 2, cy + 4, color);
    }

    public static void drawGridIcon(DrawContext ctx, int cx, int cy, int color) {
        for (int r = -1; r <= 1; r++) {
            for (int c = -1; c <= 1; c++) {
                ctx.fill(cx + c * 4 - 1, cy + r * 4 - 1, cx + c * 4 + 1, cy + r * 4 + 1, color);
            }
        }
    }

    public static void drawSortIcon(DrawContext ctx, int cx, int cy, int color) {
        // Up arrow
        ctx.fill(cx - 3, cy - 4, cx - 2, cy + 4, color);
        ctx.fill(cx - 4, cy - 3, cx - 1, cy - 2, color);
        // Down arrow
        ctx.fill(cx + 2, cy - 4, cx + 3, cy + 4, color);
        ctx.fill(cx + 1, cy + 2, cx + 4, cy + 3, color);
    }

    public static void drawSearchIcon(DrawContext ctx, int cx, int cy, int color) {
        RenderUtils.drawRoundedOutline(ctx, cx - 4, cy - 4, 6, 6, 3, color);
        ctx.fill(cx + 1, cy + 1, cx + 3, cy + 3, color);
        ctx.fill(cx + 2, cy + 2, cx + 4, cy + 4, color);
    }

    public static void drawCloseIcon(DrawContext ctx, int cx, int cy, int color) {
        for (int i = -3; i <= 3; i++) {
            ctx.fill(cx + i, cy + i, cx + i + 2, cy + i + 1, color);
            ctx.fill(cx + i, cy - i, cx + i + 2, cy - i + 1, color);
        }
    }

    public static void drawEyeIcon(DrawContext ctx, int cx, int cy, boolean visible, int color) {
        RenderUtils.drawRoundedOutline(ctx, cx - 5, cy - 3, 10, 6, 3, color);
        RenderUtils.drawRoundedRect(ctx, cx - 1, cy - 1, 2, 2, 1, visible ? color : 0xFF71717A);
        if (!visible) {
            for (int i = -4; i <= 4; i++) {
                ctx.fill(cx + i, cy - i, cx + i + 1, cy - i + 1, BTN_DISABLED);
            }
        }
    }

    public static void drawSlider(DrawContext ctx, TextRenderer tr, int x, int y, int w, int h,
                                  String label, String valueText, double normalized, boolean hovered, int accent) {
        normalized = Math.max(0.0, Math.min(1.0, normalized));
        drawSmooth(ctx, tr, label, x, y, TEXT_SECONDARY, false);
        int vw = smoothWidth(tr, valueText);
        drawSmooth(ctx, tr, valueText, x + w - vw, y, hovered ? TEXT_PRIMARY : ACCENT_ICE_SOFT, false);

        int barY = y + 11;
        int barH = Math.max(4, h - 14);
        RenderUtils.drawRoundedRect(ctx, x, barY, w, barH, 2, 0xCC0D1016);
        RenderUtils.drawRoundedOutline(ctx, x, barY, w, barH, 2, 0x14FFFFFF);
        int fillW = (int) Math.round(w * normalized);
        if (fillW > 0) {
            RenderUtils.drawRoundedRect(ctx, x, barY, Math.max(4, fillW), barH, 2, accent);
        }
        int knobX = Math.max(x, Math.min(x + w - 8, x + fillW - 4));
        RenderUtils.drawRoundedRect(ctx, knobX - 1, barY - 3, 10, barH + 6, 4, 0x55000000);
        RenderUtils.drawRoundedRect(ctx, knobX, barY - 2, 8, barH + 4, 3, hovered ? 0xFFFFFFFF : 0xFFE6EAF0);
    }

    public static void drawToggleRow(DrawContext ctx, TextRenderer tr, int x, int y, int w, int h,
                                     String label, boolean value, boolean hovered, int accent) {
        int bg = hovered ? BG_CARD_HOVER : BG_CARD;
        RenderUtils.drawRoundedRect(ctx, x, y, w, h, 5, bg);
        RenderUtils.drawRoundedOutline(ctx, x, y, w, h, 5, hovered ? BORDER_STRONG : BORDER_SUBTLE);
        drawSmooth(ctx, tr, label, x + 10, y + (h - tr.fontHeight) / 2 + 1, hovered ? TEXT_PRIMARY : TEXT_SECONDARY, false);

        int pillW = 30;
        int pillH = 14;
        int px = x + w - pillW - 9;
        int py = y + (h - pillH) / 2;
        RenderUtils.drawRoundedRect(ctx, px, py, pillW, pillH, 7, value ? BTN_ENABLED : 0xFF2B303A);
        if (!value) {
            RenderUtils.drawRoundedOutline(ctx, px, py, pillW, pillH, 7, 0x22FFFFFF);
        }
        int knobX = value ? (px + pillW - 12) : (px + 2);
        RenderUtils.drawRoundedRect(ctx, knobX, py + 2, 10, 10, 5, 0xFFFFFFFF);
    }

    /** Crisp crimson dashed curved arrow inspired by the Sky Client website motif. */
    public static void drawRedDashedArrow(DrawContext ctx, int x, int y, int w, int h, int color) {
        int segments = 14;
        for (int i = 0; i < segments; i += 2) {
            float t0 = i / (float) segments;
            float t1 = Math.min(1f, (i + 1.15f) / (float) segments);
            for (float t = t0; t <= t1; t += 0.04f) {
                float u = 1f - t;
                // Gentle S-curve pointing up-left like the website arrow
                float px = x + u * u * w + 2 * u * t * (w * 0.45f) + t * t * 2;
                float py = y + u * u * (h * 0.25f) + 2 * u * t * (h * 1.15f) + t * t * (h * 0.15f);
                ctx.fill((int) px, (int) py, (int) px + 2, (int) py + 1, color);
            }
        }
        // Arrowhead at top-left end
        ctx.fill(x + 1, y + (int) (h * 0.15f), x + 3, y + (int) (h * 0.15f) + 3, color);
        ctx.fill(x + 1, y + (int) (h * 0.15f), x + 4, y + (int) (h * 0.15f) + 1, color);
        ctx.fill(x, y + (int) (h * 0.15f) + 2, x + 2, y + (int) (h * 0.15f) + 4, color);
    }

    public static void drawButton(DrawContext ctx, TextRenderer tr, int x, int y, int w, int h,
                                  String label, int bg, int border, int textCol) {
        RenderUtils.drawRoundedRect(ctx, x, y, w, h, 4, bg);
        if (w > 12 && h >= 16 && (bg >>> 24) > 0x40) {
            ctx.fill(x + 4, y + 1, x + w - 4, y + 2, 0x16FFFFFF);
        }
        if ((border >>> 24) > 0) {
            RenderUtils.drawRoundedOutline(ctx, x, y, w, h, 4, border);
        }
        int tw = smoothWidth(tr, label);
        drawSmooth(ctx, tr, label, x + (w - tw) / 2, y + (h - tr.fontHeight) / 2 + 1, textCol, false);
    }

    public static boolean hit(double mx, double my, int x, int y, int w, int h) {
        return mx >= x && mx <= x + w && my >= y && my <= y + h;
    }

    public static void drawModuleGlyphLarge(DrawContext ctx, String moduleId, int cx, int cy, int color) {
        ctx.getMatrices().pushMatrix();
        ctx.getMatrices().translate(cx, cy);
        ctx.getMatrices().scale(1.85f, 1.85f);
        drawModuleGlyph(ctx, moduleId, 0, 0, color);
        ctx.getMatrices().popMatrix();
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
                ctx.fill(cx - 5, cy - 5, cx + 5, cy - 3, color);
                ctx.fill(cx - 5, cy - 3, cx - 3, cy + 1, color);
                ctx.fill(cx + 3, cy - 3, cx + 5, cy + 1, color);
                ctx.fill(cx - 4, cy + 1, cx - 2, cy + 3, color);
                ctx.fill(cx + 2, cy + 1, cx + 4, cy + 3, color);
                ctx.fill(cx - 2, cy + 3, cx + 2, cy + 5, color);
                RenderUtils.drawRoundedRect(ctx, cx - 2, cy - 2, 4, 4, 1, RenderUtils.withAlpha(color, 0.35f));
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
            case "clock", "time_changer" -> {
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
            case "performance_mode", "unfocused_fps" -> {
                ctx.fill(cx + 1, cy - 5, cx + 3, cy - 2, color);
                ctx.fill(cx - 2, cy - 2, cx + 3, cy, color);
                ctx.fill(cx - 3, cy, cx + 1, cy + 2, color);
                ctx.fill(cx - 2, cy + 2, cx, cy + 5, color);
            }
            case "fullbright" -> {
                RenderUtils.drawRoundedOutline(ctx, cx - 3, cy - 3, 6, 6, 3, color);
                ctx.fill(cx, cy - 6, cx + 1, cy - 4, color);
                ctx.fill(cx, cy + 4, cx + 1, cy + 6, color);
                ctx.fill(cx - 6, cy, cx - 4, cy + 1, color);
                ctx.fill(cx + 4, cy, cx + 6, cy + 1, color);
            }
            case "reach", "combo" -> {
                ctx.fill(cx - 5, cy - 1, cx + 5, cy + 1, color);
                ctx.fill(cx + 3, cy - 3, cx + 5, cy + 3, color);
                ctx.fill(cx - 5, cy - 3, cx - 3, cy + 3, color);
            }
            case "hunger" -> {
                RenderUtils.drawRoundedRect(ctx, cx - 4, cy - 3, 8, 6, 3, color);
                ctx.fill(cx - 1, cy + 2, cx + 1, cy + 5, color);
            }
            case "saturation" -> {
                RenderUtils.drawRoundedOutline(ctx, cx - 5, cy - 5, 10, 10, 4, color);
                RenderUtils.drawRoundedRect(ctx, cx - 2, cy - 2, 5, 4, 2, color);
            }
            case "memory" -> {
                RenderUtils.drawRoundedOutline(ctx, cx - 5, cy - 4, 10, 8, 2, color);
                ctx.fill(cx - 3, cy - 2, cx - 1, cy + 2, color);
                ctx.fill(cx + 1, cy - 2, cx + 3, cy + 2, color);
            }
            case "biome" -> {
                ctx.fill(cx - 1, cy + 1, cx + 1, cy + 5, color);
                RenderUtils.drawRoundedRect(ctx, cx - 4, cy - 4, 8, 6, 3, color);
            }
            case "scoreboard_pos", "chat_pos" -> {
                RenderUtils.drawRoundedOutline(ctx, cx - 5, cy - 4, 10, 8, 2, color);
                ctx.fill(cx - 3, cy - 2, cx + 3, cy - 1, color);
                ctx.fill(cx - 3, cy + 1, cx + 1, cy + 2, color);
            }
            case "media_player" -> {
                ctx.fill(cx - 4, cy + 2, cx - 2, cy + 5, color);
                ctx.fill(cx + 2, cy + 1, cx + 4, cy + 4, color);
                ctx.fill(cx - 2, cy - 4, cx - 1, cy + 4, color);
                ctx.fill(cx + 3, cy - 5, cx + 4, cy + 3, color);
                ctx.fill(cx - 2, cy - 5, cx + 4, cy - 3, color);
            }
            default -> RenderUtils.drawRoundedRect(ctx, cx - 4, cy - 4, 8, 8, 3, color);
        }
    }
}
