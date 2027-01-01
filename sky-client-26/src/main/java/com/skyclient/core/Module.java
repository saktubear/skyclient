package com.skyclient.core;

import com.mojang.blaze3d.platform.InputConstants;
import com.skyclient.core.setting.KeybindSetting;
import com.skyclient.core.setting.Setting;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public abstract class Module {
    private final String id;
    private final String name;
    private final String description;
    private final ModuleCategory category;
    private final boolean defaultEnabled;
    private final boolean isNew;
    private final List<Setting<?>> settings = new ArrayList<>();
    private final KeybindSetting toggleKey = new KeybindSetting(
            "keybind",
            "Toggle Keybind",
            "Key or mouse button to toggle this module on or off",
            InputConstants.UNKNOWN.getValue()
    );
    private boolean enabled;

    protected Module(String id, String name, String description, ModuleCategory category, boolean defaultEnabled, boolean isNew) {
        this.id = id;
        this.name = name;
        this.description = description;
        this.category = category;
        this.defaultEnabled = defaultEnabled;
        this.enabled = defaultEnabled;
        this.isNew = isNew;
    }

    protected Module(String id, String name, String description, ModuleCategory category, boolean defaultEnabled) {
        this(id, name, description, category, defaultEnabled, false);
    }

    protected <S extends Setting<?>> S addSetting(S setting) {
        settings.add(setting);
        return setting;
    }

    protected boolean supportsToggleKey() {
        return false;
    }

    public boolean hasToggleKey() {
        return supportsToggleKey();
    }

    public KeybindSetting getToggleKey() {
        return toggleKey;
    }

    public String getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public ModuleCategory getCategory() {
        return category;
    }

    public boolean isDefaultEnabled() {
        return defaultEnabled;
    }

    public boolean isNew() {
        return isNew;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        if (this.enabled == enabled) return;
        this.enabled = enabled;
        if (enabled) {
            onEnable();
        } else {
            onDisable();
        }
        ModuleManager.getInstance().rebuildEnabledCache();
        ConfigManager.getInstance().markDirty();
    }

    public void toggle() {
        setEnabled(!enabled);
    }

    public List<Setting<?>> getSettings() {
        if (!supportsToggleKey()) {
            return Collections.unmodifiableList(settings);
        }
        List<Setting<?>> combined = new ArrayList<>(settings.size() + 1);
        combined.addAll(settings);
        combined.add(toggleKey);
        return Collections.unmodifiableList(combined);
    }

    public Setting<?> getSetting(String id) {
        for (Setting<?> s : settings) {
            if (s.getId().equalsIgnoreCase(id)) return s;
        }
        if (supportsToggleKey() && toggleKey.getId().equalsIgnoreCase(id)) {
            return toggleKey;
        }
        return null;
    }

    public void resetToDefaults() {
        for (Setting<?> setting : settings) {
            setting.reset();
        }
        if (supportsToggleKey()) {
            toggleKey.reset();
        }
        setEnabled(defaultEnabled);
    }

    protected void onEnable() {}

    protected void onDisable() {}

    public void onTick() {}
}
