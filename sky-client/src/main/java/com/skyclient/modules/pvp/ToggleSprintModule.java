package com.skyclient.modules.pvp;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.KeybindSetting;
import net.minecraft.client.MinecraftClient;
import org.lwjgl.glfw.GLFW;

public class ToggleSprintModule extends Module {
    public final KeybindSetting sprintKey = addSetting(new KeybindSetting("sprintKey", "Sprint Toggle Key", "Optional dedicated key to toggle sprint active state", GLFW.GLFW_KEY_UNKNOWN));
    public final BooleanSetting defaultOn = addSetting(new BooleanSetting("defaultOn", "Start Active", "Enable sprint toggle automatically on join", true));

    private boolean sprintToggled = true;
    private boolean wasSprintKeyDown = false;

    public ToggleSprintModule() {
        super("toggle_sprint", "Toggle Sprint", "Automatically maintains sprint without holding the sprint key.", ModuleCategory.PVP, true);
    }

    public boolean isSprintToggled() {
        return sprintToggled;
    }

    public void toggleActiveState() {
        sprintToggled = !sprintToggled;
    }

    @Override
    protected void onEnable() {
        sprintToggled = defaultOn.getValue();
    }

    @Override
    public void onTick() {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc.player == null) return;

        boolean keyDown = mc.options.sprintKey.isPressed();
        if (keyDown && !wasSprintKeyDown) {
            sprintToggled = !sprintToggled;
        }
        wasSprintKeyDown = keyDown;

        if (sprintToggled && mc.currentScreen == null && !mc.player.isSneaking()
                && mc.player.input != null && mc.player.input.hasForwardMovement()) {
            mc.player.setSprinting(true);
        }
    }
}
