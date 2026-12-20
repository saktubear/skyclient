package com.skyclient;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import net.fabricmc.loader.api.FabricLoader;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

public class SkyConfig {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final Path CONFIG_PATH = FabricLoader.getInstance()
            .getConfigDir()
            .resolve("skyclient-26.json");

    private static SkyConfig INSTANCE;

    public boolean showFps = true;
    public boolean showCps = true;
    public boolean showCoords = true;
    public boolean showKeystrokes = true;
    public boolean showPing = true;
    public boolean showMemory = false;
    public boolean showReach = false;
    public boolean showCombo = false;
    public boolean showSprintStatus = true;
    public boolean toggleSprint = false;
    public boolean customCrosshair = false;
    public boolean hudBackground = true;
    public boolean hudShadow = true;

    public int crosshairStyle = 0; // 0 = Cross, 1 = Dot, 2 = Cross + Dot
    public int crosshairSize = 5;
    public int crosshairGap = 2;
    public int crosshairColor = 0xFFFFFFFF;
    public int accentColor = 0xFFFFD400;

    public int hudMarginX = 8;
    public int hudMarginY = 8;

    private transient boolean dirty = false;

    public static SkyConfig get() {
        if (INSTANCE == null) {
            INSTANCE = load();
        }
        return INSTANCE;
    }

    public void markDirty() {
        this.dirty = true;
    }

    public void saveIfDirty() {
        if (dirty) {
            dirty = false;
            save();
        }
    }

    public static SkyConfig load() {
        try {
            if (Files.exists(CONFIG_PATH)) {
                String json = Files.readString(CONFIG_PATH, StandardCharsets.UTF_8);
                SkyConfig parsed = GSON.fromJson(json, SkyConfig.class);
                if (parsed != null) {
                    return parsed;
                }
            }
        } catch (Throwable ignored) {
        }
        SkyConfig fresh = new SkyConfig();
        fresh.save();
        return fresh;
    }

    public void save() {
        try {
            Files.createDirectories(CONFIG_PATH.getParent());
            Files.writeString(CONFIG_PATH, GSON.toJson(this), StandardCharsets.UTF_8);
        } catch (Throwable ignored) {
        }
    }
}
