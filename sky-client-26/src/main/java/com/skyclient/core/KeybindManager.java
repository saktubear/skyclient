package com.skyclient.core;

import com.mojang.blaze3d.platform.InputConstants;
import com.skyclient.core.setting.KeybindSetting;
import com.skyclient.gui.HudEditorScreen;
import com.skyclient.gui.WaypointsScreen;
import com.skyclient.modules.pvp.FreelookModule;
import com.skyclient.modules.pvp.ToggleSneakModule;
import com.skyclient.modules.pvp.ToggleSprintModule;
import com.skyclient.modules.pvp.ZoomModule;
import com.skyclient.modules.settings.ClientThemeModule;
import com.skyclient.modules.visuals.WaypointsModule;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.minecraft.ChatFormatting;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;

public final class KeybindManager {
    private static final KeybindManager INSTANCE = new KeybindManager();

    public static final KeyMapping.Category SKY_CATEGORY = KeyMapping.Category.register(Identifier.fromNamespaceAndPath("skyclient", "general"));

    private KeyMapping openHudEditorKey;
    private KeyMapping freelookKey;
    private KeyMapping zoomKey;
    private KeyMapping toggleSprintKey;
    private KeyMapping toggleSneakKey;
    private KeyMapping newWaypointKey;
    private KeyMapping waypointsMenuKey;

    private KeybindManager() {}

    public static KeybindManager getInstance() {
        return INSTANCE;
    }

    public void register() {
        openHudEditorKey = KeyMappingHelper.registerKeyMapping(new KeyMapping(
                "key.skyclient.open_hud_editor",
                InputConstants.Type.KEYBOARD,
                InputConstants.KEY_RSHIFT,
                SKY_CATEGORY
        ));

        freelookKey = KeyMappingHelper.registerKeyMapping(new KeyMapping(
                "key.skyclient.freelook",
                InputConstants.Type.KEYBOARD,
                InputConstants.KEY_V,
                SKY_CATEGORY
        ));

        zoomKey = KeyMappingHelper.registerKeyMapping(new KeyMapping(
                "key.skyclient.zoom",
                InputConstants.Type.KEYBOARD,
                InputConstants.KEY_C,
                SKY_CATEGORY
        ));

        toggleSprintKey = KeyMappingHelper.registerKeyMapping(new KeyMapping(
                "key.skyclient.toggle_sprint",
                InputConstants.Type.KEYBOARD,
                InputConstants.UNKNOWN.getValue(),
                SKY_CATEGORY
        ));

        toggleSneakKey = KeyMappingHelper.registerKeyMapping(new KeyMapping(
                "key.skyclient.toggle_sneak",
                InputConstants.Type.KEYBOARD,
                InputConstants.UNKNOWN.getValue(),
                SKY_CATEGORY
        ));

        newWaypointKey = KeyMappingHelper.registerKeyMapping(new KeyMapping(
                "key.skyclient.new_waypoint",
                InputConstants.Type.KEYBOARD,
                InputConstants.KEY_B,
                SKY_CATEGORY
        ));

        waypointsMenuKey = KeyMappingHelper.registerKeyMapping(new KeyMapping(
                "key.skyclient.waypoints_menu",
                InputConstants.Type.KEYBOARD,
                InputConstants.KEY_U,
                SKY_CATEGORY
        ));
    }

    public KeyMapping getOpenHudEditorKey() {
        return openHudEditorKey;
    }

    public KeyMapping getFreelookKey() {
        return freelookKey;
    }

    public KeyMapping getZoomKey() {
        return zoomKey;
    }

    public void syncToVanillaBindings() {
        ModuleManager mods = ModuleManager.getInstance();
        ClientThemeModule theme = mods.get(ClientThemeModule.class);
        if (openHudEditorKey != null && theme != null) {
            openHudEditorKey.setKey(theme.menuKey.toInputKey());
        }
        FreelookModule freelook = mods.get(FreelookModule.class);
        if (freelookKey != null && freelook != null) {
            freelookKey.setKey(freelook.freelookKey.toInputKey());
        }
        ZoomModule zoom = mods.get(ZoomModule.class);
        if (zoomKey != null && zoom != null) {
            zoomKey.setKey(zoom.zoomKey.toInputKey());
        }
        ToggleSprintModule sprint = mods.get(ToggleSprintModule.class);
        if (toggleSprintKey != null && sprint != null) {
            toggleSprintKey.setKey(sprint.sprintKey.toInputKey());
        }
        ToggleSneakModule sneak = mods.get(ToggleSneakModule.class);
        if (toggleSneakKey != null && sneak != null) {
            toggleSneakKey.setKey(sneak.sneakKey.toInputKey());
        }
        WaypointsModule waypoints = mods.get(WaypointsModule.class);
        if (newWaypointKey != null && waypoints != null) {
            newWaypointKey.setKey(waypoints.addWaypointKey.toInputKey());
        }
        if (waypointsMenuKey != null && waypoints != null) {
            waypointsMenuKey.setKey(waypoints.openMenuKey.toInputKey());
        }
        KeyMapping.resetMapping();
    }

    public void syncAllWhileInScreen() {
        ModuleManager mods = ModuleManager.getInstance();
        ClientThemeModule theme = mods.get(ClientThemeModule.class);
        if (theme != null) theme.menuKey.syncWhileInScreen();

        ToggleSprintModule sprint = mods.get(ToggleSprintModule.class);
        if (sprint != null) sprint.sprintKey.syncWhileInScreen();

        ToggleSneakModule sneak = mods.get(ToggleSneakModule.class);
        if (sneak != null) sneak.sneakKey.syncWhileInScreen();

        WaypointsModule waypoints = mods.get(WaypointsModule.class);
        if (waypoints != null) {
            waypoints.addWaypointKey.syncWhileInScreen();
            waypoints.openMenuKey.syncWhileInScreen();
        }

        for (Module m : mods.getAll()) {
            if (m.hasToggleKey()) {
                m.getToggleKey().syncWhileInScreen();
            }
        }
    }

    public void handleTick(Minecraft client) {
        ModuleManager mods = ModuleManager.getInstance();
        ClientThemeModule theme = mods.get(ClientThemeModule.class);
        FreelookModule freelook = mods.get(FreelookModule.class);
        ZoomModule zoom = mods.get(ZoomModule.class);
        ToggleSprintModule sprint = mods.get(ToggleSprintModule.class);
        ToggleSneakModule sneak = mods.get(ToggleSneakModule.class);
        WaypointsModule waypoints = mods.get(WaypointsModule.class);

        if (client.gui.screen() != null) {
            drainPressed(openHudEditorKey);
            drainPressed(toggleSprintKey);
            drainPressed(toggleSneakKey);
            drainPressed(freelookKey);
            drainPressed(zoomKey);
            drainPressed(newWaypointKey);
            drainPressed(waypointsMenuKey);
            syncAllWhileInScreen();
            if (freelook != null) freelook.handleKeyInput(client);
            if (zoom != null) zoom.handleKeyInput(client);
            return;
        }

        boolean openMenu = (theme != null && theme.menuKey.pollPressed());
        if (!openMenu && openHudEditorKey != null) {
            while (openHudEditorKey.consumeClick()) {
                if (theme == null || theme.menuKey.isUnbound()) {
                    openMenu = true;
                }
            }
        }
        if (openMenu) {
            if (theme != null) theme.menuKey.suppressBriefly();
            client.gui.setScreen(new HudEditorScreen());
            return;
        }

        if (client.player != null && client.level != null) {
            boolean openNewWp = (waypoints != null && waypoints.addWaypointKey.pollPressed());
            if (!openNewWp && newWaypointKey != null) {
                while (newWaypointKey.consumeClick()) {
                    if (waypoints == null || waypoints.addWaypointKey.isUnbound()) {
                        openNewWp = true;
                    }
                }
            }
            if (openNewWp) {
                if (waypoints != null) waypoints.addWaypointKey.suppressBriefly();
                client.gui.setScreen(new WaypointsScreen(null, true));
                return;
            }

            boolean openWpMenu = (waypoints != null && waypoints.openMenuKey.pollPressed());
            if (!openWpMenu && waypointsMenuKey != null) {
                while (waypointsMenuKey.consumeClick()) {
                    if (waypoints == null || waypoints.openMenuKey.isUnbound()) {
                        openWpMenu = true;
                    }
                }
            }
            if (openWpMenu) {
                if (waypoints != null) waypoints.openMenuKey.suppressBriefly();
                client.gui.setScreen(new WaypointsScreen(null));
                return;
            }
        }

        for (Module m : mods.getAll()) {
            if (!m.hasToggleKey()) continue;
            KeybindSetting tk = m.getToggleKey();
            if (tk.pollPressed()) {
                m.toggle();
                if (client.gui != null && client.gui.hud != null) {
                    Component msg = Component.literal(m.getName() + ": ")
                            .withStyle(ChatFormatting.GRAY)
                            .append(Component.literal(m.isEnabled() ? "ON" : "OFF")
                                    .withStyle(m.isEnabled() ? ChatFormatting.GREEN : ChatFormatting.RED));
                    client.gui.hud.setOverlayMessage(msg, false);
                }
            }
        }

        if (sprint != null) {
            boolean toggleState = sprint.sprintKey.pollPressed();
            if (!toggleState && toggleSprintKey != null) {
                while (toggleSprintKey.consumeClick()) {
                    if (sprint.sprintKey.isUnbound()) toggleState = true;
                }
            }
            if (toggleState && sprint.isEnabled()) {
                sprint.toggleActiveState();
            }
        }

        if (sneak != null) {
            boolean toggleState = sneak.sneakKey.pollPressed();
            if (!toggleState && toggleSneakKey != null) {
                while (toggleSneakKey.consumeClick()) {
                    if (sneak.sneakKey.isUnbound()) toggleState = true;
                }
            }
            if (toggleState && sneak.isEnabled()) {
                sneak.toggleActiveState();
            }
        }

        if (freelook != null) {
            freelook.handleKeyInput(client);
        }

        if (zoom != null) {
            zoom.handleKeyInput(client);
        }
    }

    private static void drainPressed(KeyMapping kb) {
        if (kb != null) {
            while (kb.consumeClick()) {
                // ignore
            }
        }
    }
}
