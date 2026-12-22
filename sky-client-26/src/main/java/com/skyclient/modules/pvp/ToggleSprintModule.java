package com.skyclient.modules.pvp;

import com.mojang.blaze3d.platform.InputConstants;
import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.KeybindSetting;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;

public class ToggleSprintModule extends Module {
    public final BooleanSetting alwaysAutoSprint = addSetting(new BooleanSetting("alwaysAutoSprint", "Auto-Sprint Forever", "Keep auto-sprint permanently active across death, respawn, and server rejoins; ignores sprint key taps", true));
    public final KeybindSetting sprintKey = addSetting(new KeybindSetting("sprintKey", "Sprint Toggle Key", "Optional dedicated key to toggle sprint active state when Auto-Sprint Forever is off", InputConstants.UNKNOWN.getValue()));
    public final BooleanSetting defaultOn = addSetting(new BooleanSetting("defaultOn", "Start Active", "Enable sprint toggle automatically on join", true));
    public final BooleanSetting disableInWater = addSetting(new BooleanSetting("disableInWater", "Pause in Water", "Do not force-sprint while swimming in water", false));
    public final BooleanSetting keepSprintInGui = addSetting(new BooleanSetting("keepInGui", "Allow in Menus", "Keep sprint toggle active when GUI closes", true));

    private boolean sprintToggled = true;
    private boolean wasSprintKeyDown = false;
    private boolean forcedSprintKey = false;
    private LocalPlayer lastPlayerRef = null;
    private boolean lastAlive = false;

    public ToggleSprintModule() {
        super("toggle_sprint", "Toggle Sprint", "Automatically maintains sprint forever across deaths and rejoins.", ModuleCategory.PVP, true);
    }

    public boolean isSprintToggled() {
        return alwaysAutoSprint.getValue() || sprintToggled;
    }

    public void toggleActiveState() {
        if (alwaysAutoSprint.getValue()) {
            sprintToggled = true;
            return;
        }
        sprintToggled = !sprintToggled;
    }

    @Override
    protected void onEnable() {
        sprintToggled = alwaysAutoSprint.getValue() || defaultOn.getValue();
        wasSprintKeyDown = false;
        forcedSprintKey = false;
        lastPlayerRef = null;
        lastAlive = false;
    }

    @Override
    protected void onDisable() {
        sprintToggled = false;
        wasSprintKeyDown = false;
        releaseForcedKey(Minecraft.getInstance());
        lastPlayerRef = null;
        lastAlive = false;
    }

    private void releaseForcedKey(Minecraft mc) {
        if (forcedSprintKey && mc != null && mc.options != null) {
            boolean physicallyDown = isPhysicalKeyDown(mc.options.keySprint);
            mc.options.keySprint.setDown(physicallyDown);
        }
        forcedSprintKey = false;
    }

    private static boolean isPhysicalKeyDown(KeyMapping mapping) {
        if (mapping == null) return false;
        try {
            InputConstants.Key key = KeyMappingHelper.getBoundKeyOf(mapping);
            if (key == null || key.equals(InputConstants.UNKNOWN)) return false;
            int code = key.getValue();
            if (key.getType() == InputConstants.Type.MOUSE) {
                return KeybindSetting.isMouseButtonDown(code);
            }
            if (key.getType() == InputConstants.Type.KEYBOARD && code >= 0 && code < 512) {
                return InputConstants.isKeyDown(code);
            }
        } catch (Throwable ignored) {}
        return false;
    }

    @Override
    public void onTick() {
        Minecraft mc = Minecraft.getInstance();
        if (mc.options == null) return;
        LocalPlayer player = mc.player;
        if (player == null) {
            releaseForcedKey(mc);
            lastPlayerRef = null;
            lastAlive = false;
            wasSprintKeyDown = false;
            return;
        }

        boolean alive = player.isAlive();
        if (player != lastPlayerRef || (!lastAlive && alive)) {
            lastPlayerRef = player;
            lastAlive = alive;
            wasSprintKeyDown = false;
            releaseForcedKey(mc);
            if (alwaysAutoSprint.getValue() || defaultOn.getValue()) {
                sprintToggled = true;
            }
        } else {
            lastAlive = alive;
        }

        if (!alive) {
            releaseForcedKey(mc);
            return;
        }

        boolean screenOpen = mc.gui.screen() != null;
        if (alwaysAutoSprint.getValue()) {
            sprintToggled = true;
            wasSprintKeyDown = false;
        } else {
            boolean keyDown = !screenOpen && isPhysicalKeyDown(mc.options.keySprint);
            if (keyDown && !wasSprintKeyDown) {
                sprintToggled = !sprintToggled;
            }
            wasSprintKeyDown = keyDown;
        }

        boolean blockedInWater = disableInWater.getValue() && player.isInWater();
        boolean allowedInScreen = !screenOpen || keepSprintInGui.getValue();
        boolean canSprintNow = sprintToggled
                && allowedInScreen
                && !blockedInWater
                && !player.isShiftKeyDown()
                && !player.isUsingItem();

        if (canSprintNow) {
            if (!screenOpen) {
                mc.options.keySprint.setDown(true);
                forcedSprintKey = true;
            } else {
                releaseForcedKey(mc);
            }
            if (player.input != null && player.input.hasForwardImpulse()) {
                player.setSprinting(true);
            }
        } else {
            releaseForcedKey(mc);
        }
    }
}
