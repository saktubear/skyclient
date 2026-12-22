package com.skyclient.modules.pvp;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.KeybindSetting;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import org.lwjgl.glfw.GLFW;

public class ToggleSneakModule extends Module {
    public final KeybindSetting sneakKey = addSetting(new KeybindSetting("sneakKey", "Sneak Toggle Key", "Optional dedicated key to toggle crouch active state", GLFW.GLFW_KEY_UNKNOWN));
    public final BooleanSetting disableInGui = addSetting(new BooleanSetting("disableInGui", "Pause in Menus", "Temporarily pause sneak while inventory/menus are open", true));
    public final BooleanSetting disableWhileFlying = addSetting(new BooleanSetting("disableFlying", "Pause While Flying", "Do not lock sneak while creative/elytra flying", true));

    private boolean sneakToggled = false;
    private boolean wasSneakKeyDown = false;
    private boolean forcedSneakKey = false;

    public ToggleSneakModule() {
        super("toggle_sneak", "Toggle Sneak", "Tap sneak key to toggle persistent crouching.", ModuleCategory.PVP, false);
    }

    public boolean isSneakToggled() {
        return sneakToggled;
    }

    public void toggleActiveState() {
        sneakToggled = !sneakToggled;
    }

    @Override
    protected void onDisable() {
        sneakToggled = false;
        wasSneakKeyDown = false;
        releaseForcedKey(MinecraftClient.getInstance());
    }

    private void releaseForcedKey(MinecraftClient mc) {
        if (forcedSneakKey && mc != null && mc.options != null) {
            mc.options.sneakKey.setPressed(isPhysicalKeyDown(mc, mc.options.sneakKey));
        }
        forcedSneakKey = false;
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
        if (mc.player == null || !mc.player.isAlive()) {
            releaseForcedKey(mc);
            wasSneakKeyDown = false;
            return;
        }

        boolean screenOpen = mc.currentScreen != null;
        boolean keyDown = !screenOpen && isPhysicalKeyDown(mc, mc.options.sneakKey);
        if (keyDown && !wasSneakKeyDown) {
            sneakToggled = !sneakToggled;
        }
        wasSneakKeyDown = keyDown;

        if ((disableInGui.getValue() && screenOpen)
                || (disableWhileFlying.getValue() && (mc.player.getAbilities().flying || mc.player.isGliding()))) {
            releaseForcedKey(mc);
            return;
        }

        if (sneakToggled) {
            mc.options.sneakKey.setPressed(true);
            forcedSneakKey = true;
        } else {
            releaseForcedKey(mc);
        }
    }
}
