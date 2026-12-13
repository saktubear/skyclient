package com.skyclient.core.setting;

import com.google.gson.JsonElement;
import com.google.gson.JsonPrimitive;

public class ColorSetting extends Setting<Integer> {
    public static final int[] PALETTE_PRESETS = {
        0xFFFFFFFF, // Pure White
        0xFF38BDF8, // Sky Icy Blue
        0xFF7DD3FC, // Glacier Ice
        0xFF22D3EE, // Arctic Cyan
        0xFF34D399, // Emerald
        0xFFFBBF24, // Amber
        0xFFF43F5E, // Crimson Rose
        0xFFA78BFA  // Soft Violet
    };

    public static final int[] BG_PALETTE_PRESETS = {
        0xFF0B0F17, // Obsidian
        0xFF000000, // Pure Black
        0xFF0F172A, // Midnight Slate
        0xFF1E293B, // Cool Slate
        0xFF0C2238, // Deep Ice
        0xFF1A1026, // Dark Violet
        0xFF08241C, // Deep Emerald
        0xFF280E16  // Deep Crimson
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
