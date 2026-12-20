package com.skyclient.modules.pvp;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.KeybindSetting;
import net.minecraft.client.MinecraftClient;
import org.lwjgl.glfw.GLFW;

public class ToggleSneakModule extends Module {
    public final KeybindSetting sneakKey = addSetting(new KeybindSetting("sneakKey", "Sneak Toggle Key", "Optional dedicated key to toggle crouch active state", GLFW.GLFW_KEY_UNKNOWN));
    public final BooleanSetting disableInGui = addSetting(new BooleanSetting("disableInGui", "Pause in Menus", "Temporarily pause sneak while inventory/menus are open", true));
    public final BooleanSetting disableWhileFlying = addSetting(new BooleanSetting("disableFlying", "Pause While Flying", "Do not lock sneak while creative/elytra flying", true));

    private boolean sneakToggled = false;
    private boolean wasSneakKeyDown = false;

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
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc.options != null) {
            mc.options.sneakKey.setPressed(false);
        }
    }

    @Override
    public void onTick() {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc.player == null) return;

        boolean keyDown = mc.options.sneakKey.isPressed();
        if (keyDown && !wasSneakKeyDown && mc.currentScreen == null) {
            sneakToggled = !sneakToggled;
        }
        wasSneakKeyDown = keyDown;

        if (disableInGui.getValue() && mc.currentScreen != null) {
            return;
        }
        if (disableWhileFlying.getValue() && (mc.player.getAbilities().flying || mc.player.isGliding())) {
            return;
        }
        if (sneakToggled) {
            mc.options.sneakKey.setPressed(true);
        }
    }
}
