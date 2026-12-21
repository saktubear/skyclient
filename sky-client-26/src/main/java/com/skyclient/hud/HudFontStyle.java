package com.skyclient.hud;

public enum HudFontStyle {
    SHADOW("Shadow"),
    CLEAN("Clean"),
    SMOOTH("Smooth"),
    ACCENT_TAG("Accent");

    private final String label;

    HudFontStyle(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
