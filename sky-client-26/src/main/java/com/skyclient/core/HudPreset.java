package com.skyclient.core;

public enum HudPreset {
    DEFAULT("Default", "Default lightweight PvP HUD layout and module configuration");

    private final String displayName;
    private final String description;

    HudPreset(String displayName, String description) {
        this.displayName = displayName;
        this.description = description;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getDescription() {
        return description;
    }
}
