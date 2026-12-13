package com.skyclient.core;

public enum ModuleCategory {
    HUD("HUD"),
    PVP("PvP"),
    VISUALS("Visuals"),
    PERFORMANCE("Performance"),
    GENERAL("General"),
    SETTINGS("Settings");

    private final String displayName;

    ModuleCategory(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }
}
