package com.skyclient.core;

public enum ClientTheme {
    DARK_GLASS("OLED Slate", 0xE20A0C10, 0xFFFACC15, 0xFFFFFFFF, 0xC4080A0D),
    OBSIDIAN("Pure OLED", 0xEE050608, 0xFFFACC15, 0xFFFFFFFF, 0xCC040507),
    SMOKE_GREY("Graphite", 0xE614161B, 0xFF00AF5C, 0xFFFFFFFF, 0xB80E1014),
    PURE_MINIMAL("Minimal Clear", 0xC4080A0D, 0xFFFFFFFF, 0xFFFFFFFF, 0x00000000);

    private final String displayName;
    private final int panelBackground;
    private final int accentColor;
    private final int textColor;
    private final int hudBackground;

    ClientTheme(String displayName, int panelBackground, int accentColor, int textColor, int hudBackground) {
        this.displayName = displayName;
        this.panelBackground = panelBackground;
        this.accentColor = accentColor;
        this.textColor = textColor;
        this.hudBackground = hudBackground;
    }

    public String getDisplayName() {
        return displayName;
    }

    public int getPanelBackground() {
        return panelBackground;
    }

    public int getAccentColor() {
        return accentColor;
    }

    public int getTextColor() {
        return textColor;
    }

    public int getHudBackground() {
        return hudBackground;
    }
}
