package com.skyclient.modules.pvp;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.ModuleManager;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.KeybindSetting;
import com.skyclient.core.setting.NumberSetting;
import com.skyclient.modules.performance.PerformanceModeModule;
import net.minecraft.client.Minecraft;
import com.mojang.blaze3d.platform.InputConstants;

public class ZoomModule extends Module {
    public final KeybindSetting zoomKey = addSetting(new KeybindSetting("zoomKey", "Zoom Key", "Key or mouse button held to activate optical zoom", InputConstants.KEY_C));
    public final NumberSetting magnification = addSetting(new NumberSetting("magnification", "Magnification", "Target zoom level multiplier", 3.5, 1.5, 12.0, 0.5, false, "x"));
    public final NumberSetting zoomSpeed = addSetting(new NumberSetting("zoomSpeed", "Transition Speed", "Speed of smooth zoom FOV interpolation", 14.0, 4.0, 30.0, 1.0, true, ""));
    public final BooleanSetting smoothZoom = addSetting(new BooleanSetting("smooth", "Smooth Transition", "Interpolate FOV smoothly", true));
    public final BooleanSetting scrollAdjust = addSetting(new BooleanSetting("scrollAdjust", "Scroll Wheel Zoom", "Adjust zoom magnification with mouse scroll while zoomed", true));
    public final BooleanSetting lowerSensitivity = addSetting(new BooleanSetting("lowerSens", "Scale Sensitivity", "Automatically lower mouse sensitivity while zoomed", true));
    public final BooleanSetting rememberScrollZoom = addSetting(new BooleanSetting("rememberScroll", "Remember Scroll Level", "Keep adjusted scroll magnification between zooms", false));

    private boolean zooming = false;
    private double dynamicZoomOffset = 0.0;
    private double smoothedZoomOffset = 0.0;
    private float currentFactor = 1.0f;
    private long lastFrameNs = System.nanoTime();

    public ZoomModule() {
        super("zoom", "Zoom", "Optical zoom with adjustable magnification and scroll wheel control.", ModuleCategory.PVP, true);
    }

    public boolean isZooming() {
        return isEnabled() && zooming;
    }

    public float getCurrentFactor() {
        return currentFactor;
    }

    public void handleKeyInput(Minecraft mc) {
        if (!isEnabled() || mc.gui.screen() != null) {
            zooming = false;
            dynamicZoomOffset = 0.0;
            zoomKey.syncWhileInScreen();
            return;
        }
        boolean down = zoomKey.isDown();
        if (!down && zooming && !rememberScrollZoom.getValue()) {
            dynamicZoomOffset = 0.0;
        }
        zooming = down;
    }

    public boolean handleScroll(double verticalAmount) {
        if (!isZooming() || !scrollAdjust.getValue()) return false;
        dynamicZoomOffset = Math.max(-magnification.getValue() + 1.2, Math.min(10.0, dynamicZoomOffset + verticalAmount * 0.5));
        return true;
    }

    public float applyFov(float vanillaFov) {
        long now = System.nanoTime();
        long rawDtNs = now - lastFrameNs;
        lastFrameNs = now;
        // Treat idle gaps (>250ms, e.g. alt-tab/pause) as zero elapsed time so zoom never snaps
        float dt = (rawDtNs <= 0L || rawDtNs > 250_000_000L)
                ? 0.0f
                : Math.min(0.05f, rawDtNs / 1_000_000_000.0f);

        boolean allowSmooth = smoothZoom.getValue();
        if (!allowSmooth) {
            smoothedZoomOffset = dynamicZoomOffset;
            double targetMag = Math.max(1.2, magnification.getValue() + smoothedZoomOffset);
            currentFactor = isZooming() ? (float) (1.0 / targetMag) : 1.0f;
        } else {
            if (dt > 0.0f) {
                float speed = zoomSpeed.getFloatValue();
                float offsetAlpha = 1.0f - (float) Math.exp(-Math.max(10.0f, speed * 1.15f) * dt);
                smoothedZoomOffset += (dynamicZoomOffset - smoothedZoomOffset) * offsetAlpha;
                if (Math.abs(dynamicZoomOffset - smoothedZoomOffset) < 0.002) {
                    smoothedZoomOffset = dynamicZoomOffset;
                }

                double targetMag = Math.max(1.2, magnification.getValue() + smoothedZoomOffset);
                float targetFactor = isZooming() ? (float) (1.0 / targetMag) : 1.0f;
                float alpha = 1.0f - (float) Math.exp(-speed * dt);
                currentFactor += (targetFactor - currentFactor) * alpha;
                if (Math.abs(targetFactor - currentFactor) < 0.0005f) {
                    currentFactor = targetFactor;
                }
            }
        }
        return vanillaFov * currentFactor;
    }

    public double getSensitivityMultiplier() {
        if (!isZooming() || !lowerSensitivity.getValue()) return 1.0;
        return Math.max(0.15, currentFactor);
    }

    @Override
    protected void onDisable() {
        zooming = false;
        currentFactor = 1.0f;
        dynamicZoomOffset = 0.0;
        smoothedZoomOffset = 0.0;
        lastFrameNs = System.nanoTime();
    }
}
