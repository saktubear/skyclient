package com.skyclient.core;

public enum ClientTheme {
    DARK_GLASS("Dark Glass", 0xA808080A, 0xFFD4D4D8, 0xFFF4F4F5, 0x7A0B0F17),
    OBSIDIAN("Obsidian Black", 0xC8050507, 0xFFA1A1AA, 0xFFF4F4F5, 0x99060608),
    SMOKE_GREY("Smoke Grey", 0x9C141417, 0xFFE4E4E7, 0xFFFAFAFA, 0x66121215),
    PURE_MINIMAL("Pure Minimal", 0x8E09090B, 0xFFFFFFFF, 0xFFF4F4F5, 0x00000000);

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
