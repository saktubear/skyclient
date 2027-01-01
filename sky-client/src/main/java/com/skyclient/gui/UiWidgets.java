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
 * Frosted teal-slate glass palette matching the Sky Client website screenshots.
 */
public final class UiWidgets {
    public static final int BG_WINDOW = 0xCC222222;
    public static final int BG_HEADER = 0xE6181818;
    public static final int BG_SIDEBAR = 0x7A161616;
    public static final int BG_CARD = 0xB8393732;
    public static final int BG_CARD_ON = 0xC4393732;
    public static final int BG_CARD_HOVER = 0xCC44423C;
    public static final int BG_CARD_ON_HOVER = 0xCC44423C;
    public static final int BG_CARD_ACTION = 0xE6524F48;
    public static final int BG_CARD_ACTION_HOVER = 0xFF605D56;
    public static final int BG_INPUT = 0xB82B2926;
    public static final int BORDER_SUBTLE = 0x1AFFFFFF;
    public static final int BORDER_STRONG = 0x33FFFFFF;
    public static final int BORDER_ON = 0x1AFFFFFF;
    public static final int BORDER_ACCENT = 0xFF4F7AC9;
    public static final int ACCENT_ICE = 0xFFFFFFFF;
    public static final int ACCENT_ICE_SOFT = 0xFFD4D4D4;
    public static final int BTN_ENABLED = 0xFF00B364;
    public static final int BTN_ENABLED_HOVER = 0xFF09C974;
    public static final int BTN_DISABLED = 0xFFB83232;
    public static final int BTN_DISABLED_HOVER = 0xFFCE3B3B;
    public static final int BTN_DANGER = 0xFFB83232;
    public static final int BTN_DANGER_HOVER = 0xFFCE3B3B;
    public static final int BTN_BLUE = 0xFF4F7AC9;
    public static final int BTN_BLUE_HOVER = 0xFF5D88D6;
    public static final int CAT_ALL = 0xFF4E85FF;
    public static final int CAT_NEW = 0xFF3D7829;
    public static final int CAT_TAG = 0xFF4E6484;
    public static final int TEXT_PRIMARY = 0xFFFFFFFF;
    public static final int TEXT_SECONDARY = 0xFFCFCFCF;
    public static final int TEXT_MUTED = 0xFF9A9A9A;

    public static final Identifier SKY_CREST_TEX = Identifier.of("skyclient", "icon.png");
    public static final Identifier MODULE_ICONS_TEX = Identifier.of("skyclient", "textures/gui/module_icons.png");
    public static final Identifier DIRT_TEX = Identifier.of("minecraft", "textures/block/dirt.png");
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
        ctx.drawText(tr, smoothBoldText(text), x, y, color, true);
    }

    public static void drawSkyCrest(DrawContext ctx, int x, int y, int size, int accent) {
        ctx.drawTexture(RenderPipelines.GUI_TEXTURED, SKY_CREST_TEX, x, y, 0f, 0f, size, size, 128, 128, 128, 128, 0xFFFFFFFF);
    }

    public static void drawGearIcon(DrawContext ctx, int cx, int cy, int color) {
        drawGearIcon(ctx, cx, cy, color, BG_CARD_ACTION);
    }

    public static void drawGearIcon(DrawContext ctx, int cx, int cy, int color, int holeColor) {
        // Crisp symmetrical 8x8 pixel gear with 8 clean balanced cogs
        // Cardinal cogs (top, bottom, left, right)
        ctx.fill(cx - 1, cy - 4, cx + 1, cy + 4, color);
        ctx.fill(cx - 4, cy - 1, cx + 4, cy + 1, color);
        // Inner ring connecting cogs cleanly
        ctx.fill(cx - 2, cy - 2, cx + 2, cy + 2, color);
        ctx.fill(cx - 3, cy - 1, cx + 3, cy + 1, color);
        ctx.fill(cx - 1, cy - 3, cx + 1, cy + 3, color);
        // Diagonal corner cogs
        ctx.fill(cx - 3, cy - 3, cx - 2, cy - 2, color);
        ctx.fill(cx + 2, cy - 3, cx + 3, cy - 2, color);
        ctx.fill(cx - 3, cy + 2, cx - 2, cy + 3, color);
        ctx.fill(cx + 2, cy + 2, cx + 3, cy + 3, color);
        // Clean centered shaft cutout matching button fill
        ctx.fill(cx - 1, cy - 1, cx + 1, cy + 1, holeColor);
    }

    public static void drawDoubleGearIcon(DrawContext ctx, int cx, int cy, int color) {
        drawGearIcon(ctx, cx - 1, cy + 1, color, BG_CARD_ACTION);
        ctx.fill(cx + 2, cy - 5, cx + 4, cy - 1, color);
        ctx.fill(cx + 1, cy - 4, cx + 5, cy - 2, color);
        ctx.fill(cx + 2, cy - 3, cx + 3, cy - 2, BG_CARD_ACTION);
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

    public static void drawMinimizeIcon(DrawContext ctx, int cx, int cy, int color) {
        ctx.fill(cx - 4, cy, cx + 4, cy + 1, color);
    }

    public static void drawModulesTabIcon(DrawContext ctx, int cx, int cy, int color) {
        // Clean 2x2 rounded grid symbol for the Modules tab
        RenderUtils.drawRoundedOutline(ctx, cx - 5, cy - 5, 4, 4, 1, color);
        RenderUtils.drawRoundedOutline(ctx, cx + 1, cy - 5, 4, 4, 1, color);
        RenderUtils.drawRoundedOutline(ctx, cx - 5, cy + 1, 4, 4, 1, color);
        RenderUtils.drawRoundedOutline(ctx, cx + 1, cy + 1, 4, 4, 1, color);
    }

    public static void drawPinIcon(DrawContext ctx, int cx, int cy, int color, int holeColor) {
        // Crisp map-pin symbol for the Waypoints tab
        RenderUtils.drawRoundedRect(ctx, cx - 4, cy - 5, 8, 7, 3, color);
        ctx.fill(cx - 3, cy + 1, cx + 3, cy + 3, color);
        ctx.fill(cx - 2, cy + 3, cx + 2, cy + 4, color);
        ctx.fill(cx - 1, cy + 4, cx + 1, cy + 6, color);
        RenderUtils.drawRoundedRect(ctx, cx - 1, cy - 3, 2, 2, 1, holeColor);
    }

    public static void drawEyeIcon(DrawContext ctx, int cx, int cy, boolean visible, int color) {
        RenderUtils.drawRoundedOutline(ctx, cx - 5, cy - 3, 10, 6, 3, color);
        RenderUtils.drawRoundedRect(ctx, cx - 1, cy - 1, 2, 2, 1, visible ? color : 0xFF71717A);
        if (!visible) {
            for (int i = -4; i <= 4; i++) {
                ctx.fill(cx + i, cy - i, cx + i + 1, cy - i + 1, BTN_DANGER);
            }
        }
    }

    public static void drawSlider(DrawContext ctx, TextRenderer tr, int x, int y, int w, int h,
                                  String label, String valueText, double normalized, boolean hovered, int accent) {
        normalized = Math.max(0.0, Math.min(1.0, normalized));
        int vw = smoothWidth(tr, valueText);
        String trimmedLabel = cachedTrimSmooth(tr, label, Math.max(20, w - vw - 8));
        drawSmooth(ctx, tr, trimmedLabel, x, y, TEXT_SECONDARY, false);
        drawSmooth(ctx, tr, valueText, x + w - vw, y, hovered ? TEXT_PRIMARY : ACCENT_ICE_SOFT, false);

        int barY = y + 11;
        int barH = Math.max(4, h - 14);
        RenderUtils.drawRoundedRect(ctx, x, barY, w, barH, 2, 0x7A09090B);
        RenderUtils.drawRoundedOutline(ctx, x, barY, w, barH, 2, 0x1AFFFFFF);
        int fillW = (int) Math.round(w * normalized);
        if (fillW > 0) {
            RenderUtils.drawRoundedRect(ctx, x, barY, Math.max(4, fillW), barH, 2, accent);
        }
        int knobX = Math.max(x, Math.min(x + w - 8, x + fillW - 4));
        RenderUtils.drawRoundedRect(ctx, knobX, barY - 2, 8, barH + 4, 3, hovered ? 0xFFFFFFFF : 0xFFE4E4E7);
    }

    public static void drawToggleRow(DrawContext ctx, TextRenderer tr, int x, int y, int w, int h,
                                     String label, boolean value, boolean hovered, int accent) {
        int bg = hovered ? BG_CARD_HOVER : BG_CARD;
        RenderUtils.drawRoundedRect(ctx, x, y, w, h, 4, bg);
        RenderUtils.drawRoundedOutline(ctx, x, y, w, h, 4, hovered ? BORDER_STRONG : BORDER_SUBTLE);
        String trimmedLabel = cachedTrimSmooth(tr, label, Math.max(20, w - 54));
        drawSmooth(ctx, tr, trimmedLabel, x + 10, y + (h - tr.fontHeight) / 2 + 1, hovered ? TEXT_PRIMARY : TEXT_SECONDARY, false);

        int pillW = 30;
        int pillH = 14;
        int px = x + w - pillW - 9;
        int py = y + (h - pillH) / 2;
        RenderUtils.drawRoundedRect(ctx, px, py, pillW, pillH, 7, value ? BTN_ENABLED : 0x8C18181C);
        RenderUtils.drawRoundedOutline(ctx, px, py, pillW, pillH, 7, value ? 0x66FFFFFF : BORDER_SUBTLE);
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
        if ((border >>> 24) > 0) {
            RenderUtils.drawRoundedOutline(ctx, x, y, w, h, 4, border);
        }
        int tw = smoothWidth(tr, label);
        boolean shadow = (textCol == 0xFFFFFFFF);
        drawSmooth(ctx, tr, label, x + (w - tw) / 2, y + (h - tr.fontHeight) / 2 + 1, textCol, shadow);
    }

    public static boolean hit(double mx, double my, int x, int y, int w, int h) {
        return mx >= x && mx <= x + w && my >= y && my <= y + h;
    }

    public static void drawChevronDownIcon(DrawContext ctx, int cx, int cy, int color) {
        ctx.fill(cx - 3, cy - 1, cx - 2, cy, color);
        ctx.fill(cx - 2, cy, cx - 1, cy + 1, color);
        ctx.fill(cx - 1, cy + 1, cx + 1, cy + 2, color);
        ctx.fill(cx + 1, cy, cx + 2, cy + 1, color);
        ctx.fill(cx + 2, cy - 1, cx + 3, cy, color);
    }

    /** Printable GLFW key codes shared by GLFW (1.21.11) and InputConstants (26.3) for tick edge-polling fallback. */
    public static final int[] POLL_PRINTABLE_KEYS = {
            65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77,
            78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90,
            48, 49, 50, 51, 52, 53, 54, 55, 56, 57,
            320, 321, 322, 323, 324, 325, 326, 327, 328, 329,
            32, 45, 61, 91, 93, 92, 59, 39, 44, 46, 47, 96,
            330, 331, 332, 333, 334
    };

    public static int pollKeyIndex(int key) {
        for (int i = 0; i < POLL_PRINTABLE_KEYS.length; i++) {
            if (POLL_PRINTABLE_KEYS[i] == key) return i;
        }
        return -1;
    }

    /**
     * Maps physical GLFW key codes (shared by GLFW and Mojmap InputConstants) to a printable fallback
     * character so textboxes keep working even when charTyped is skipped or filtered by an OS/launcher.
     */
    public static String mapKeyToFallbackChar(int key, boolean shift) {
        return mapKeyToFallbackChar(key, shift, false);
    }

    public static String mapKeyToFallbackChar(int key, boolean shift, boolean capsLock) {
        if (key >= 65 && key <= 90) { // A-Z
            boolean upper = shift ^ capsLock;
            char c = (char) (upper ? key : (key + 32));
            return String.valueOf(c);
        }
        if (key >= 48 && key <= 57) { // 0-9
            if (!shift) return String.valueOf((char) key);
            return switch (key) {
                case 48 -> ")";
                case 49 -> "!";
                case 50 -> "@";
                case 51 -> "#";
                case 52 -> "$";
                case 53 -> "%";
                case 54 -> "^";
                case 55 -> "&";
                case 56 -> "*";
                case 57 -> "(";
                default -> null;
            };
        }
        if (key >= 320 && key <= 329) { // KP_0..KP_9
            return String.valueOf((char) ('0' + (key - 320)));
        }
        return switch (key) {
            case 32 -> " ";              // SPACE
            case 45 -> shift ? "_" : "-"; // - _
            case 61 -> shift ? "+" : "="; // = +
            case 91 -> shift ? "{" : "["; // [ {
            case 93 -> shift ? "}" : "]"; // ] }
            case 92 -> shift ? "|" : "\\"; // \ |
            case 59 -> shift ? ":" : ";"; // ; :
            case 39 -> shift ? "\"" : "'"; // ' "
            case 44 -> shift ? "<" : ","; // , <
            case 46 -> shift ? ">" : "."; // . >
            case 47 -> shift ? "?" : "/"; // / ?
            case 96 -> shift ? "~" : "`"; // ` ~
            case 330 -> ".";              // KP_DECIMAL
            case 331 -> "/";              // KP_DIVIDE
            case 332 -> "*";              // KP_MULTIPLY
            case 333 -> "-";              // KP_SUBTRACT
            case 334 -> "+";              // KP_ADD
            default -> null;
        };
    }

    private static int moduleIconIndex(String moduleId) {
        if (moduleId == null) return -1;
        return switch (moduleId) {
            case "armor" -> 0;
            case "fullbright" -> 1;
            case "combo" -> 2;
            case "coordinates" -> 3;
            case "cps" -> 4;
            case "crosshair" -> 5;
            case "chat_pos" -> 6;
            case "fps" -> 7;
            case "keystrokes" -> 8;
            case "freelook" -> 9;
            case "potions" -> 10;
            case "saturation" -> 11;
            case "shulker_tooltips" -> 12;
            case "toggle_sprint" -> 13;
            case "zoom" -> 14;
            case "waypoints" -> 15;
            case "ping" -> 16;
            case "compass" -> 17;
            case "reach" -> 18;
            case "health" -> 19;
            case "clock" -> 20;
            case "memory" -> 21;
            case "biome" -> 22;
            case "media_player" -> 23;
            case "toggle_sneak" -> 24;
            case "hitboxes" -> 25;
            case "damage_tint" -> 26;
            case "nametags" -> 27;
            case "performance_mode" -> 28;
            case "unfocused_fps" -> 29;
            case "scoreboard_pos" -> 30;
            case "time_changer" -> 31;
            case "screenshot" -> 32;
            case "client_theme" -> 33;
            default -> -1;
        };
    }

    private static void drawModuleIconSized(DrawContext ctx, String moduleId, int cx, int cy, int size, int color) {
        int idx = moduleIconIndex(moduleId);
        if (idx < 0) {
            int half = Math.max(3, size / 4);
            RenderUtils.drawRoundedRect(ctx, cx - half, cy - half, half * 2, half * 2, 3, color);
            return;
        }
        int col = idx & 7;
        int row = idx >>> 3;
        float u = col * 64f;
        float v = row * 64f;
        int x = cx - size / 2;
        int y = cy - size / 2;
        ctx.drawTexture(RenderPipelines.GUI_TEXTURED, MODULE_ICONS_TEX, x, y, u, v, size, size, 64, 64, 512, 512, color);
    }

    public static void drawModuleGlyphLarge(DrawContext ctx, String moduleId, int cx, int cy, int color) {
        drawModuleIconSized(ctx, moduleId, cx, cy, 26, color);
    }

    /** Crisp anti-aliased symbol for every Sky Client module drawn from module_icons.png (16x16 centered box). */
    public static void drawModuleGlyph(DrawContext ctx, String moduleId, int cx, int cy, int color) {
        drawModuleIconSized(ctx, moduleId, cx, cy, 16, color);
    }

    /** Renders a tiled Minecraft dirt profile banner with crisp active gold-to-white border highlight. */
    public static void drawDirtBanner(DrawContext ctx, int x, int y, int w, int h, boolean active, boolean hovered) {
        int tile = 24;
        ctx.enableScissor(x + 1, y + 1, x + w - 1, y + h - 1);
        for (int ty = y; ty < y + h; ty += tile) {
            for (int tx = x; tx < x + w; tx += tile) {
                ctx.drawTexture(RenderPipelines.GUI_TEXTURED, DIRT_TEX, tx, ty, 0f, 0f, tile, tile, 16, 16, 16, 16, 0xFFFFFFFF);
            }
        }
        ctx.disableScissor();

        // Darken dirt tile for crisp uppercase white profile label readability
        int scrim = active ? 0x48100A04 : (hovered ? 0x58100A04 : 0x7A100A04);
        ctx.fill(x + 1, y + 1, x + w - 1, y + h - 1, scrim);

        if (active) {
            // Subtle warm amber inner glow along top/bottom matching the reference screenshot
            ctx.fill(x + 1, y + 1, x + w - 1, y + 2, 0xFFFFFFFF);
            ctx.fill(x + 1, y + h - 2, x + w - 1, y + h - 1, 0xFFCE7711);
            ctx.fill(x, y, x + w, y + 1, 0xFFFFE5B0);
            ctx.fill(x, y + h - 1, x + w, y + h, 0xFFCE7711);
            ctx.fill(x, y, x + 1, y + h, 0xFFE89B2E);
            ctx.fill(x + w - 1, y, x + w, y + h, 0xFFE89B2E);
            // Bright crisp upper side corners
            ctx.fill(x, y, x + 1, y + Math.max(4, h / 3), 0xFFFFFFFF);
            ctx.fill(x + w - 1, y, x + w, y + Math.max(4, h / 3), 0xFFFFFFFF);
        } else {
            int border = hovered ? 0xCCCE7711 : 0x33FFFFFF;
            ctx.fill(x, y, x + w, y + 1, border);
            ctx.fill(x, y + h - 1, x + w, y + h, border);
            ctx.fill(x, y, x + 1, y + h, border);
            ctx.fill(x + w - 1, y, x + w, y + h, border);
        }
    }
}
