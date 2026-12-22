package com.skyclient.modules.hud;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.ModuleManager;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.hud.HudManager;
import com.skyclient.hud.elements.*;

public final class HudModuleBootstrap {
    private HudModuleBootstrap() {}

    public static void registerAll() {
        HudManager hud = HudManager.getInstance();
        ModuleManager mods = ModuleManager.getInstance();

        // 1. FPS
        FpsHudElement fpsEl = new FpsHudElement();
        hud.register(fpsEl);
        mods.register(new ConfiguredHudModule("fps", "FPS", "Displays real-time frames per second.", true, false, fpsEl) {{
            addSetting(new BooleanSetting("brackets", "Brackets", "Wrap label in square brackets", false).onChange(v -> {
                fpsEl.brackets.setValue(v);
                fpsEl.markDirty();
            }));
            addSetting(new BooleanSetting("showLabel", "Show FPS Label", "Include 'FPS' text next to number", true).onChange(fpsEl::setShowLabel));
            addSetting(new BooleanSetting("dynamicColor", "Dynamic FPS Color", "Color-code FPS green, yellow, or red by threshold", false).onChange(fpsEl::setDynamicColor));
            addSetting(new com.skyclient.core.setting.NumberSetting("lowFpsThreshold", "Low FPS Threshold", "Show red below this FPS value", 60.0, 15.0, 240.0, 5.0, true, " FPS")
                    .onChange(v -> fpsEl.setLowFpsThreshold((int) Math.round(v))));
        }});

        // 2. CPS
        CpsHudElement cpsEl = new CpsHudElement();
        hud.register(cpsEl);
        mods.register(new ConfiguredHudModule("cps", "CPS", "Tracks left and right clicks per second.", true, false, cpsEl) {{
            addSetting(new BooleanSetting("showRmb", "Show Right Click", "Display both LMB and RMB CPS", true).onChange(cpsEl::setShowRightClick));
            addSetting(new BooleanSetting("brackets", "Brackets", "Wrap CPS readout in square brackets", false).onChange(cpsEl::setBrackets));
            addSetting(new BooleanSetting("showLabel", "Show CPS Label", "Append 'CPS' suffix", true).onChange(cpsEl::setShowLabel));
        }});

        // 3. Ping
        PingHudElement pingEl = new PingHudElement();
        hud.register(pingEl);
        mods.register(new ConfiguredHudModule("ping", "Ping", "Displays server latency in milliseconds.", true, false, pingEl) {{
            addSetting(new BooleanSetting("brackets", "Brackets", "Wrap latency readout in square brackets", false).onChange(pingEl::setBrackets));
            addSetting(new BooleanSetting("showSuffix", "Show 'ms' Unit", "Display ms unit after latency value", true).onChange(pingEl::setShowSuffix));
            addSetting(new BooleanSetting("colorCode", "Color-Code Latency", "Green (<60ms), yellow (<130ms), or red", false).onChange(pingEl::setColorCode));
        }});

        // 4. Coordinates
        CoordinatesHudElement coordsEl = new CoordinatesHudElement();
        hud.register(coordsEl);
        mods.register(new ConfiguredHudModule("coordinates", "Coordinates", "Displays X / Y / Z coordinates and Nether equivalents.", true, false, coordsEl) {{
            addSetting(new BooleanSetting("showNether", "Nether Coords", "Show Overworld/Nether coordinate conversion", true).onChange(coordsEl::setShowNether));
            addSetting(new BooleanSetting("showFacing", "Facing Tag", "Show cardinal direction tag", true).onChange(coordsEl::setShowDirection));
        }});

        // 5. Armor Status
        ArmorHudElement armorEl = new ArmorHudElement();
        hud.register(armorEl);
        mods.register(new ConfiguredHudModule("armor", "Armor Status", "Displays equipped armor and item durability.", true, false, armorEl) {{
            addSetting(new BooleanSetting("ukuStyle", "Uku's Armor Style", "Compact icon slots with thin durability bar underneath", false).onChange(armorEl::setUkuStyle));
            addSetting(new BooleanSetting("showHeld", "Show Held Item", "Include main-hand item durability", true).onChange(armorEl::setShowHeldItem));
            addSetting(new BooleanSetting("percent", "Percentage Mode", "Show percentage instead of raw durability", false).onChange(armorEl::setShowPercentage));
            addSetting(new BooleanSetting("horizontal", "Horizontal Layout", "Arrange armor slots horizontally", false).onChange(armorEl::setHorizontal));
        }});

        // 6. Potion Effects
        PotionHudElement potionEl = new PotionHudElement();
        hud.register(potionEl);
        mods.register(new ConfiguredHudModule("potions", "Potion Effects", "Displays active potion icons, amplifiers, and timers.", true, false, potionEl) {{
            addSetting(new BooleanSetting("statusTimerStyle", "Status Effect Timer", "Compact icon tiles with timer underneath", false).onChange(potionEl::setStatusTimerStyle));
            addSetting(new BooleanSetting("showName", "Show Effect Name", "Display effect name beside icon", true).onChange(potionEl::setShowEffectName));
            addSetting(new BooleanSetting("compact", "Compact Rows", "Single-line compact potion layout", false).onChange(potionEl::setCompact));
        }});

        // 7. Keystrokes
        KeystrokesHudElement keystrokesEl = new KeystrokesHudElement();
        hud.register(keystrokesEl);
        mods.register(new ConfiguredHudModule("keystrokes", "Keystrokes", "Real-time WASD, mouse click, space, shift, and sprint display.", true, false, keystrokesEl) {{
            addSetting(new BooleanSetting("mouse", "Show Mouse Buttons", "Display LMB and RMB with CPS", true).onChange(keystrokesEl::setShowMouseButtons));
            addSetting(new BooleanSetting("space", "Show Spacebar", "Display jump bar", true).onChange(keystrokesEl::setShowSpacebar));
            addSetting(new BooleanSetting("shiftSprint", "Show Shift & Sprint", "Display sneak and sprint keys", true).onChange(keystrokesEl::setShowShiftSprint));
        }});

        // 8. Direction Compass
        CompassHudElement compassEl = new CompassHudElement();
        hud.register(compassEl);
        mods.register(new HudFeatureModule("compass", "Direction Compass", "Clean cardinal compass tape across the top HUD.", false, compassEl));

        // 9. Reach Display
        ReachHudElement reachEl = new ReachHudElement();
        hud.register(reachEl);
        mods.register(new HudFeatureModule("reach", "Reach Display", "Shows last melee hit distance in blocks.", true, true, reachEl));

        // 10. Combo Counter
        ComboHudElement comboEl = new ComboHudElement();
        hud.register(comboEl);
        mods.register(new HudFeatureModule("combo", "Combo Counter", "Tracks consecutive melee hits landed without getting hit.", false, true, comboEl));

        // 11. Health HUD
        HealthHudElement healthEl = new HealthHudElement();
        hud.register(healthEl);
        mods.register(new ConfiguredHudModule("health", "Health HUD", "Numeric health and absorption display with progress bar.", false, false, healthEl) {{
            addSetting(new BooleanSetting("showBar", "Progress Bar", "Render health bar underneath text", true).onChange(healthEl::setShowBar));
        }});

        // 12. Hunger HUD
        HungerHudElement hungerEl = new HungerHudElement();
        hud.register(hungerEl);
        mods.register(new ConfiguredHudModule("hunger", "Hunger HUD", "Displays food level and saturation bar.", false, false, hungerEl) {{
            addSetting(new BooleanSetting("showSat", "Show Saturation", "Display saturation value next to hunger", true).onChange(hungerEl::setShowSaturation));
        }});

        // 13. Clock
        ClockHudElement clockEl = new ClockHudElement();
        hud.register(clockEl);
        mods.register(new ConfiguredHudModule("clock", "Clock", "Displays real-world time and optional Minecraft day clock.", false, false, clockEl) {{
            addSetting(new BooleanSetting("24h", "24-Hour Format", "Use 24-hour clock format", false).onChange(clockEl::setUse24Hour));
            addSetting(new BooleanSetting("mcTime", "Show MC Time", "Append in-game Minecraft time", false).onChange(clockEl::setShowGameTime));
        }});

        // 14. Memory Usage
        MemoryHudElement memEl = new MemoryHudElement();
        hud.register(memEl);
        mods.register(new ConfiguredHudModule("memory", "Memory Usage", "Displays JVM heap allocation percentage and MB.", false, false, memEl) {{
            addSetting(new BooleanSetting("showMb", "Show Megabytes", "Display used/max MB beside percentage", true).onChange(memEl::setShowMegabytes));
        }});

        // 15. Biome Display
        BiomeHudElement biomeEl = new BiomeHudElement();
        hud.register(biomeEl);
        mods.register(new HudFeatureModule("biome", "Biome Display", "Displays the current world biome.", false, biomeEl));

        // 16. Sprint Status HUD element (linked to toggle_sprint module)
        SprintStatusHudElement sprintEl = new SprintStatusHudElement();
        hud.register(sprintEl);

        // 17. Media Player / Spotify Overlay (Linux playerctl + Windows GSMTC + macOS osascript)
        MediaPlayerHudElement mediaEl = new MediaPlayerHudElement();
        hud.register(mediaEl);
        mods.register(new ConfiguredHudModule("media_player", "Media Player", "Clean Spotify & Now Playing overlay for Linux and Windows.", false, true, mediaEl) {{
            addSetting(new BooleanSetting("showProgressBar", "Progress Bar", "Display playback progress bar and elapsed time", true).onChange(mediaEl::setShowProgressBar));
            addSetting(new BooleanSetting("showStatus", "Show Status", "Display Playing/Paused label when length is unavailable", true).onChange(mediaEl::setShowStatus));
            addSetting(new BooleanSetting("showWhenPaused", "Show When Paused", "Keep overlay visible while music is paused", true).onChange(mediaEl::setShowWhenPaused));
            addSetting(new BooleanSetting("hideWhenIdle", "Hide When Idle", "Hide overlay when no media player is active", true).onChange(mediaEl::setHideWhenIdle));
            addSetting(new BooleanSetting("compact", "Compact Mode", "Single-line minimal track title overlay", false).onChange(mediaEl::setCompact));
            addSetting(new BooleanSetting("accentProgress", "Use Theme Accent", "Use client accent color instead of Spotify green", false).onChange(mediaEl::setAccentProgress));
        }});
    }

    private static class ConfiguredHudModule extends HudFeatureModule {
        ConfiguredHudModule(String id, String name, String description, boolean defaultEnabled, boolean isNew, com.skyclient.hud.HudElement hudElement) {
            super(id, name, description, defaultEnabled, isNew, hudElement);
        }
    }
}
