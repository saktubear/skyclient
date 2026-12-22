package com.skyclient.modules.pvp;

import com.mojang.blaze3d.platform.InputConstants;
import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.KeybindSetting;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;

public class ToggleSneakModule extends Module {
    public final KeybindSetting sneakKey = addSetting(new KeybindSetting("sneakKey", "Sneak Toggle Key", "Optional dedicated key to toggle crouch active state", InputConstants.UNKNOWN.getValue()));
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
        releaseForcedKey(Minecraft.getInstance());
    }

    private void releaseForcedKey(Minecraft mc) {
        if (forcedSneakKey && mc != null && mc.options != null) {
            mc.options.keyShift.setDown(isPhysicalKeyDown(mc.options.keyShift));
        }
        forcedSneakKey = false;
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
        if (mc.player == null || !mc.player.isAlive()) {
            releaseForcedKey(mc);
            wasSneakKeyDown = false;
            return;
        }

        boolean screenOpen = mc.gui.screen() != null;
        boolean keyDown = !screenOpen && isPhysicalKeyDown(mc.options.keyShift);
        if (keyDown && !wasSneakKeyDown) {
            sneakToggled = !sneakToggled;
        }
        wasSneakKeyDown = keyDown;

        if ((disableInGui.getValue() && screenOpen)
                || (disableWhileFlying.getValue() && (mc.player.getAbilities().flying || mc.player.isFallFlying()))) {
            releaseForcedKey(mc);
            return;
        }

        if (sneakToggled) {
            mc.options.keyShift.setDown(true);
            forcedSneakKey = true;
        } else {
            releaseForcedKey(mc);
        }
    }
}
