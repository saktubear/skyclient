package com.skyclient.modules.performance;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.NumberSetting;

public class PerformanceModeModule extends Module {
    public final NumberSetting hudRefreshMs = addSetting(new NumberSetting("hudRefreshMs", "HUD Cache Interval", "Minimum milliseconds between HUD text refreshes", 300.0, 100.0, 1000.0, 50.0, true, "ms"));
    public final BooleanSetting disableTextShadows = addSetting(new BooleanSetting("disableShadows", "Disable HUD Shadows", "Skip second text pass for HUD elements to reduce draw calls", false));
    public final BooleanSetting disableGuiAnimations = addSetting(new BooleanSetting("disableAnim", "Disable Menu Animations", "Render Sky Client menus instantaneously without fade transitions", true));
    public final BooleanSetting skipSoftShadows = addSetting(new BooleanSetting("skipSoftShadows", "Skip Panel Drop Shadows", "Avoid extra textured quad batches behind panels and buttons", true));
    public final BooleanSetting lowDetailCards = addSetting(new BooleanSetting("lowDetailCards", "Fast Flat Card Borders", "Use zero-texture hairline borders inside menus for minimal GPU load", false));

    public PerformanceModeModule() {
        super("performance_mode", "Performance Mode", "Reduces HUD refresh frequency, disables nonessential animations, and trims draw overhead.", ModuleCategory.PERFORMANCE, true, true);
    }

    public long getHudRefreshIntervalMs() {
        return hudRefreshMs.getIntValue();
    }

    public boolean shouldDisableTextShadows() {
        return isEnabled() && disableTextShadows.getValue();
    }

    public boolean shouldDisableAnimations() {
        return isEnabled() && disableGuiAnimations.getValue();
    }

    public boolean shouldSkipSoftShadows() {
        return isEnabled() && skipSoftShadows.getValue();
    }

    public boolean shouldUseLowDetailCards() {
        return isEnabled() && lowDetailCards.getValue();
    }
}
