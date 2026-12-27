package com.skyclient.core;

import com.skyclient.core.setting.KeybindSetting;
import com.skyclient.gui.HudEditorScreen;
import com.skyclient.gui.WaypointsScreen;
import com.skyclient.modules.pvp.FreelookModule;
import com.skyclient.modules.pvp.ToggleSneakModule;
import com.skyclient.modules.pvp.ToggleSprintModule;
import com.skyclient.modules.pvp.ZoomModule;
import com.skyclient.modules.settings.ClientThemeModule;
import com.skyclient.modules.visuals.WaypointsModule;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Identifier;
import org.lwjgl.glfw.GLFW;

public final class KeybindManager {
    private static final KeybindManager INSTANCE = new KeybindManager();

    public static final KeyBinding.Category SKY_CATEGORY = KeyBinding.Category.create(Identifier.of("skyclient", "general"));

    private KeyBinding openHudEditorKey;
    private KeyBinding freelookKey;
    private KeyBinding zoomKey;
    private KeyBinding toggleSprintKey;
    private KeyBinding toggleSneakKey;
    private KeyBinding newWaypointKey;
    private KeyBinding waypointsMenuKey;

    private KeybindManager() {}

    public static KeybindManager getInstance() {
        return INSTANCE;
    }

    public void register() {
        openHudEditorKey = KeyBindingHelper.registerKeyBinding(new KeyBinding(
                "key.skyclient.open_hud_editor",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_RIGHT_SHIFT,
                SKY_CATEGORY
        ));

        freelookKey = KeyBindingHelper.registerKeyBinding(new KeyBinding(
                "key.skyclient.freelook",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_V,
                SKY_CATEGORY
        ));

        zoomKey = KeyBindingHelper.registerKeyBinding(new KeyBinding(
                "key.skyclient.zoom",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_C,
                SKY_CATEGORY
        ));

        toggleSprintKey = KeyBindingHelper.registerKeyBinding(new KeyBinding(
                "key.skyclient.toggle_sprint",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_UNKNOWN,
                SKY_CATEGORY
        ));

        toggleSneakKey = KeyBindingHelper.registerKeyBinding(new KeyBinding(
                "key.skyclient.toggle_sneak",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_UNKNOWN,
                SKY_CATEGORY
        ));

        newWaypointKey = KeyBindingHelper.registerKeyBinding(new KeyBinding(
                "key.skyclient.new_waypoint",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_B,
                SKY_CATEGORY
        ));

        waypointsMenuKey = KeyBindingHelper.registerKeyBinding(new KeyBinding(
                "key.skyclient.waypoints_menu",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_U,
                SKY_CATEGORY
        ));
    }

    public KeyBinding getOpenHudEditorKey() {
        return openHudEditorKey;
    }

    public KeyBinding getFreelookKey() {
        return freelookKey;
    }

    public KeyBinding getZoomKey() {
        return zoomKey;
    }

    /**
     * Syncs Sky Client KeybindSettings into the registered vanilla KeyBindings so
     * Minecraft's Controls menu displays accurate bindings.
     */
    public void syncToVanillaBindings() {
        ModuleManager mods = ModuleManager.getInstance();
        ClientThemeModule theme = mods.get(ClientThemeModule.class);
        if (openHudEditorKey != null && theme != null) {
            openHudEditorKey.setBoundKey(theme.menuKey.toInputKey());
        }
        FreelookModule freelook = mods.get(FreelookModule.class);
        if (freelookKey != null && freelook != null) {
            freelookKey.setBoundKey(freelook.freelookKey.toInputKey());
        }
        ZoomModule zoom = mods.get(ZoomModule.class);
        if (zoomKey != null && zoom != null) {
            zoomKey.setBoundKey(zoom.zoomKey.toInputKey());
        }
        ToggleSprintModule sprint = mods.get(ToggleSprintModule.class);
        if (toggleSprintKey != null && sprint != null) {
            toggleSprintKey.setBoundKey(sprint.sprintKey.toInputKey());
        }
        ToggleSneakModule sneak = mods.get(ToggleSneakModule.class);
        if (toggleSneakKey != null && sneak != null) {
            toggleSneakKey.setBoundKey(sneak.sneakKey.toInputKey());
        }
        WaypointsModule waypoints = mods.get(WaypointsModule.class);
        if (newWaypointKey != null && waypoints != null) {
            newWaypointKey.setBoundKey(waypoints.addWaypointKey.toInputKey());
        }
        if (waypointsMenuKey != null && waypoints != null) {
            waypointsMenuKey.setBoundKey(waypoints.openMenuKey.toInputKey());
        }
        KeyBinding.updateKeysByCode();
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

    public void handleTick(MinecraftClient client) {
        ModuleManager mods = ModuleManager.getInstance();
        ClientThemeModule theme = mods.get(ClientThemeModule.class);
        FreelookModule freelook = mods.get(FreelookModule.class);
        ZoomModule zoom = mods.get(ZoomModule.class);
        ToggleSprintModule sprint = mods.get(ToggleSprintModule.class);
        ToggleSneakModule sneak = mods.get(ToggleSneakModule.class);
        WaypointsModule waypoints = mods.get(WaypointsModule.class);

        if (client.currentScreen != null) {
            // Drain vanilla key presses and keep Sky Client key edges suppressed while a GUI is open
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

        // 1. Open HUD Editor / Menu keybind
        boolean openMenu = (theme != null && theme.menuKey.pollPressed());
        if (!openMenu && openHudEditorKey != null) {
            while (openHudEditorKey.wasPressed()) {
                if (theme == null || theme.menuKey.isUnbound()) {
                    openMenu = true;
                }
            }
        }
        if (openMenu) {
            if (theme != null) theme.menuKey.suppressBriefly();
            client.setScreen(new HudEditorScreen());
            return;
        }

        // 1b. Waypoint Quick Add (B) & Waypoints Manager (U)
        if (client.player != null && client.world != null) {
            boolean openNewWp = (waypoints != null && waypoints.addWaypointKey.pollPressed());
            if (!openNewWp && newWaypointKey != null) {
                while (newWaypointKey.wasPressed()) {
                    if (waypoints == null || waypoints.addWaypointKey.isUnbound()) {
                        openNewWp = true;
                    }
                }
            }
            if (openNewWp) {
                if (waypoints != null) waypoints.addWaypointKey.suppressBriefly();
                client.setScreen(new WaypointsScreen(null, true));
                return;
            }

            boolean openWpMenu = (waypoints != null && waypoints.openMenuKey.pollPressed());
            if (!openWpMenu && waypointsMenuKey != null) {
                while (waypointsMenuKey.wasPressed()) {
                    if (waypoints == null || waypoints.openMenuKey.isUnbound()) {
                        openWpMenu = true;
                    }
                }
            }
            if (openWpMenu) {
                if (waypoints != null) waypoints.openMenuKey.suppressBriefly();
                client.setScreen(new WaypointsScreen(null));
                return;
            }
        }

        // 2. Per-module toggle keybinds for every toggleable mod
        for (Module m : mods.getAll()) {
            if (!m.hasToggleKey()) continue;
            KeybindSetting tk = m.getToggleKey();
            if (tk.pollPressed()) {
                m.toggle();
                if (client.inGameHud != null) {
                    Text msg = Text.literal(m.getName() + ": ")
                            .formatted(Formatting.GRAY)
                            .append(Text.literal(m.isEnabled() ? "ON" : "OFF")
                                    .formatted(m.isEnabled() ? Formatting.GREEN : Formatting.RED));
                    client.inGameHud.setOverlayMessage(msg, false);
                }
            }
        }

        // 3. Dedicated action keybinds (Toggle Sprint/Sneak state, Freelook, Zoom)
        if (sprint != null) {
            boolean toggleState = sprint.sprintKey.pollPressed();
            if (!toggleState && toggleSprintKey != null) {
                while (toggleSprintKey.wasPressed()) {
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
                while (toggleSneakKey.wasPressed()) {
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

    private static void drainPressed(KeyBinding kb) {
        if (kb != null) {
            while (kb.wasPressed()) {
                // ignore
            }
        }
    }
}
