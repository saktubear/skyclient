package com.skyclient.modules.pvp;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.KeybindSetting;
import net.minecraft.client.Minecraft;
import com.mojang.blaze3d.platform.InputConstants;

public class ToggleSprintModule extends Module {
    public final KeybindSetting sprintKey = addSetting(new KeybindSetting("sprintKey", "Sprint Toggle Key", "Optional dedicated key to toggle sprint active state", InputConstants.UNKNOWN.getValue()));
    public final BooleanSetting defaultOn = addSetting(new BooleanSetting("defaultOn", "Start Active", "Enable sprint toggle automatically on join", true));
    public final BooleanSetting disableInWater = addSetting(new BooleanSetting("disableInWater", "Pause in Water", "Do not force-sprint while swimming in water", false));
    public final BooleanSetting keepSprintInGui = addSetting(new BooleanSetting("keepInGui", "Allow in Menus", "Keep sprint toggle active when GUI closes", true));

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
        Minecraft mc = Minecraft.getInstance();
        if (mc.player == null) return;

        boolean keyDown = mc.options.keySprint.isDown();
        if (keyDown && !wasSprintKeyDown) {
            sprintToggled = !sprintToggled;
        }
        wasSprintKeyDown = keyDown;

        if (disableInWater.getValue() && mc.player.isInWater()) return;
        if (sprintToggled && (keepSprintInGui.getValue() || mc.gui.screen() == null) && !mc.player.isShiftKeyDown()
                && mc.player.input != null && mc.player.input.hasForwardImpulse()) {
            mc.player.setSprinting(true);
        }
    }
}
