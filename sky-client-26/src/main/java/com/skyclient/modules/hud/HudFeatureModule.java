package com.skyclient.modules.hud;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.hud.HudElement;

public class HudFeatureModule extends Module {
    private final HudElement hudElement;

    public HudFeatureModule(String id, String name, String description, boolean defaultEnabled, boolean isNew, HudElement hudElement) {
        super(id, name, description, ModuleCategory.HUD, defaultEnabled, isNew);
        this.hudElement = hudElement;
    }

    public HudFeatureModule(String id, String name, String description, boolean defaultEnabled, HudElement hudElement) {
        this(id, name, description, defaultEnabled, false, hudElement);
    }

    public HudElement getHudElement() {
        return hudElement;
    }

    @Override
    protected void onEnable() {
        if (hudElement != null) {
            hudElement.setVisible(true);
            hudElement.markDirty();
        }
    }

    @Override
    protected void onDisable() {
        if (hudElement != null) {
            hudElement.setVisible(false);
        }
    }
}
