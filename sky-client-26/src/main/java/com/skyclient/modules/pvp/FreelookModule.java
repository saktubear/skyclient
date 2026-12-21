package com.skyclient.modules.pvp;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.EnumSetting;
import com.skyclient.core.setting.KeybindSetting;
import com.skyclient.core.setting.NumberSetting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.CameraType;
import com.mojang.blaze3d.platform.InputConstants;

public class FreelookModule extends Module {
    public enum ActivationMode { HOLD, TOGGLE }

    public final KeybindSetting freelookKey = addSetting(new KeybindSetting("freelookKey", "Freelook Key", "Key or mouse button to activate 360 freelook camera", InputConstants.KEY_V));
    public final EnumSetting<ActivationMode> mode = addSetting(new EnumSetting<>("mode", "Mode", "Hold or toggle freelook", ActivationMode.HOLD));
    public final NumberSetting sensitivity = addSetting(new NumberSetting("sensitivity", "Camera Sensitivity", "Orbit sensitivity multiplier while freelooking", 1.0, 0.3, 2.5, 0.1, false, "x"));
    public final BooleanSetting invertX = addSetting(new BooleanSetting("invertX", "Invert Yaw", "Invert horizontal camera orbit", false));
    public final BooleanSetting invertY = addSetting(new BooleanSetting("invertY", "Invert Pitch", "Invert vertical camera orbit", false));
    public final BooleanSetting thirdPersonSwitch = addSetting(new BooleanSetting("thirdPerson", "Auto Third Person", "Switch to third-person back view while freelooking", true));

    private boolean active = false;
    private float cameraYaw = 0f;
    private float cameraPitch = 0f;
    private CameraType previousCameraType = CameraType.FIRST_PERSON;

    public FreelookModule() {
        super("freelook", "Freelook", "Look around 360 degrees without rotating your character.", ModuleCategory.PVP, true);
    }

    public boolean isFreelooking() {
        return isEnabled() && active;
    }

    public float getCameraYaw() {
        return cameraYaw;
    }

    public float getCameraPitch() {
        return cameraPitch;
    }

    public void addLookDelta(double deltaX, double deltaY) {
        float sens = 0.15f * sensitivity.getFloatValue();
        cameraYaw += (float) deltaX * sens * (invertX.getValue() ? -1f : 1f);
        float pitchDelta = (float) deltaY * sens * (invertY.getValue() ? -1f : 1f);
        cameraPitch = Math.max(-90f, Math.min(90f, cameraPitch + pitchDelta));
    }

    public void handleKeyInput(Minecraft mc) {
        if (!isEnabled() || mc.player == null) {
            if (active) stop(mc);
            freelookKey.syncWhileInScreen();
            return;
        }
        if (mc.gui.screen() != null) {
            if (active && mode.getValue() == ActivationMode.HOLD) stop(mc);
            freelookKey.syncWhileInScreen();
            return;
        }

        if (mode.getValue() == ActivationMode.HOLD) {
            boolean pressed = freelookKey.isDown();
            if (pressed && !active) {
                start(mc);
            } else if (!pressed && active) {
                stop(mc);
            }
        } else {
            if (freelookKey.pollPressed()) {
                if (active) stop(mc);
                else start(mc);
            }
        }
    }

    private void start(Minecraft mc) {
        if (mc.player == null) return;
        active = true;
        cameraYaw = mc.player.getYRot();
        cameraPitch = mc.player.getXRot();
        previousCameraType = mc.options.getCameraType();
        if (thirdPersonSwitch.getValue() && previousCameraType == CameraType.FIRST_PERSON) {
            mc.options.setCameraType(CameraType.THIRD_PERSON_BACK);
        }
    }

    private void stop(Minecraft mc) {
        active = false;
        if (thirdPersonSwitch.getValue() && previousCameraType != null) {
            mc.options.setCameraType(previousCameraType);
        }
    }

    @Override
    protected void onDisable() {
        Minecraft mc = Minecraft.getInstance();
        if (active) stop(mc);
    }
}
