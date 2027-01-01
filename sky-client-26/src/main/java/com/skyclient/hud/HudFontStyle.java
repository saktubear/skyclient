package com.skyclient.hud;

public enum HudFontStyle {
    SHADOW("Minecraft Shadow"),
    CLEAN("Minecraft Clean"),
    SMOOTH("Smooth Sans"),
    ACCENT_TAG("Minecraft Tag");

    private final String label;

    HudFontStyle(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
