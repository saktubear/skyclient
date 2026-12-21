package com.skyclient.hud;

public enum HudAlignment {
    LEFT("Left"),
    CENTER("Center"),
    RIGHT("Right");

    private final String label;

    HudAlignment(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
