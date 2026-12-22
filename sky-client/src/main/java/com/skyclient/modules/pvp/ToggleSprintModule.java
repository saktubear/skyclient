package com.skyclient.modules.pvp;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.KeybindSetting;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.ClientPlayerEntity;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import org.lwjgl.glfw.GLFW;

public class ToggleSprintModule extends Module {
    public final BooleanSetting alwaysAutoSprint = addSetting(new BooleanSetting("alwaysAutoSprint", "Auto-Sprint Forever", "Keep auto-sprint permanently active across death, respawn, and server rejoins; ignores sprint key taps", true));
    public final KeybindSetting sprintKey = addSetting(new KeybindSetting("sprintKey", "Sprint Toggle Key", "Optional dedicated key to toggle sprint active state when Auto-Sprint Forever is off", GLFW.GLFW_KEY_UNKNOWN));
    public final BooleanSetting defaultOn = addSetting(new BooleanSetting("defaultOn", "Start Active", "Enable sprint toggle automatically on join", true));
    public final BooleanSetting disableInWater = addSetting(new BooleanSetting("disableInWater", "Pause in Water", "Do not force-sprint while swimming in water", false));
    public final BooleanSetting keepSprintInGui = addSetting(new BooleanSetting("keepInGui", "Allow in Menus", "Keep sprint toggle active when GUI closes", true));

    private boolean sprintToggled = true;
    private boolean wasSprintKeyDown = false;
    private boolean forcedSprintKey = false;
    private ClientPlayerEntity lastPlayerRef = null;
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
        releaseForcedKey(MinecraftClient.getInstance());
        lastPlayerRef = null;
        lastAlive = false;
    }

    private void releaseForcedKey(MinecraftClient mc) {
        if (forcedSprintKey && mc != null && mc.options != null) {
            boolean physicallyDown = isPhysicalKeyDown(mc, mc.options.sprintKey);
            mc.options.sprintKey.setPressed(physicallyDown);
        }
        forcedSprintKey = false;
    }

    private static boolean isPhysicalKeyDown(MinecraftClient mc, KeyBinding binding) {
        if (mc == null || mc.getWindow() == null || binding == null) return false;
        try {
            InputUtil.Key key = KeyBindingHelper.getBoundKeyOf(binding);
            if (key == null || key.equals(InputUtil.UNKNOWN_KEY)) return false;
            int code = key.getCode();
            if (key.getCategory() == InputUtil.Type.MOUSE) {
                return GLFW.glfwGetMouseButton(mc.getWindow().getHandle(), code) == GLFW.GLFW_PRESS;
            }
            if (key.getCategory() == InputUtil.Type.KEYSYM && code != GLFW.GLFW_KEY_UNKNOWN) {
                return InputUtil.isKeyPressed(mc.getWindow(), code);
            }
        } catch (Throwable ignored) {}
        return false;
    }

    @Override
    public void onTick() {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc.options == null) return;
        ClientPlayerEntity player = mc.player;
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

        boolean screenOpen = mc.currentScreen != null;
        if (alwaysAutoSprint.getValue()) {
            sprintToggled = true;
            wasSprintKeyDown = false;
        } else {
            boolean keyDown = !screenOpen && isPhysicalKeyDown(mc, mc.options.sprintKey);
            if (keyDown && !wasSprintKeyDown) {
                sprintToggled = !sprintToggled;
            }
            wasSprintKeyDown = keyDown;
        }

        boolean blockedInWater = disableInWater.getValue() && player.isTouchingWater();
        boolean allowedInScreen = !screenOpen || keepSprintInGui.getValue();
        boolean canSprintNow = sprintToggled
                && allowedInScreen
                && !blockedInWater
                && !player.isSneaking()
                && !player.isUsingItem();

        if (canSprintNow) {
            if (!screenOpen) {
                mc.options.sprintKey.setPressed(true);
                forcedSprintKey = true;
            } else {
                releaseForcedKey(mc);
            }
            if (player.input != null && player.input.hasForwardMovement()) {
                player.setSprinting(true);
            }
        } else {
            releaseForcedKey(mc);
        }
    }
}
