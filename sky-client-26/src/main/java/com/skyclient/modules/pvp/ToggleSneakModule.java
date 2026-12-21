package com.skyclient.modules.pvp;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.KeybindSetting;
import net.minecraft.client.Minecraft;
import com.mojang.blaze3d.platform.InputConstants;

public class ToggleSneakModule extends Module {
    public final KeybindSetting sneakKey = addSetting(new KeybindSetting("sneakKey", "Sneak Toggle Key", "Optional dedicated key to toggle crouch active state", InputConstants.UNKNOWN.getValue()));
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
        Minecraft mc = Minecraft.getInstance();
        if (mc.options != null) {
            mc.options.keyShift.setDown(false);
        }
    }

    @Override
    public void onTick() {
        Minecraft mc = Minecraft.getInstance();
        if (mc.player == null) return;

        boolean keyDown = mc.options.keyShift.isDown();
        if (keyDown && !wasSneakKeyDown && mc.gui.screen() == null) {
            sneakToggled = !sneakToggled;
        }
        wasSneakKeyDown = keyDown;

        if (disableInGui.getValue() && mc.gui.screen() != null) {
            return;
        }
        if (disableWhileFlying.getValue() && (mc.player.getAbilities().flying || mc.player.isFallFlying())) {
            return;
        }
        if (sneakToggled) {
            mc.options.keyShift.setDown(true);
        }
    }
}
