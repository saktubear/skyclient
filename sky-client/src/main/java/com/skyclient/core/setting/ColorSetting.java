package com.skyclient.core.setting;

import com.google.gson.JsonElement;
import com.google.gson.JsonPrimitive;

public class ColorSetting extends Setting<Integer> {
    public static final int[] PALETTE_PRESETS = {
        0xFFFFFFFF, // Pure White
        0xFFFACC15, // Canary Yellow
        0xFFFDE047, // Bright Yellow
        0xFFEF4444, // Crimson Red
        0xFF00AF5C, // Modrinth Green
        0xFFA1A1AA, // Muted Zinc
        0xFF38BDF8, // Sky Blue
        0xFFA78BFA  // Soft Violet
    };

    public static final int[] BG_PALETTE_PRESETS = {
        0xFF000000, // Pitch OLED Black
        0xFF09090C, // Surface Black
        0xFF111116, // Tray Surface
        0xFF14141A, // Elevated Dark
        0xFF1F1905, // Deep Yellow Tint
        0xFF1F0909, // Deep Crimson
        0xFF051A0F, // Deep Modrinth Green
        0xFF0F172A  // Midnight Slate
    };

    public ColorSetting(String id, String name, String description, int defaultArgb) {
        super(id, name, description, defaultArgb);
    }

    public int getRgb() {
        return getValue() & 0x00FFFFFF;
    }

    public int getAlpha() {
        return (getValue() >>> 24) & 0xFF;
    }

    public int withAlpha(float alphaNormalized) {
        int a = Math.max(0, Math.min(255, Math.round(alphaNormalized * 255f)));
        return (a << 24) | getRgb();
    }

    public String toHex() {
        return String.format("#%08X", getValue());
    }

    @Override
    public JsonElement toJson() {
        return new JsonPrimitive(toHex());
    }

    @Override
    public void fromJson(JsonElement element) {
        if (element != null && element.isJsonPrimitive()) {
            try {
                if (element.getAsJsonPrimitive().isNumber()) {
                    setValue(element.getAsInt());
                } else {
                    String s = element.getAsString().trim();
                    if (s.startsWith("#")) s = s.substring(1);
                    long parsed = Long.parseLong(s, 16);
                    if (s.length() <= 6) parsed |= 0xFF000000L;
                    setValue((int) parsed);
                }
            } catch (NumberFormatException ignored) {
            }
        }
    }
}
