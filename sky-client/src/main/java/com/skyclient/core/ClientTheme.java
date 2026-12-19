package com.skyclient.core;

public enum ClientTheme {
    DARK_GLASS("OLED Black", 0xD8000000, 0xFFFACC15, 0xFFFFFFFF, 0xAA000000),
    OBSIDIAN("Crimson OLED", 0xEC000000, 0xFFEF4444, 0xFFFFFFFF, 0xCC09090C),
    SMOKE_GREY("Carbon Surface", 0xD809090C, 0xFFFACC15, 0xFFFFFFFF, 0x9909090C),
    PURE_MINIMAL("Pure Minimal", 0xC8000000, 0xFFFFFFFF, 0xFFFFFFFF, 0x00000000);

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
