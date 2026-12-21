package com.skyclient.modules.performance;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.NumberSetting;

public class UnfocusedFpsModule extends Module {
    public final NumberSetting unfocusedCap = addSetting(new NumberSetting("fpsCap", "Unfocused FPS Cap", "Frame limit while Minecraft window is unfocused", 15.0, 5.0, 60.0, 5.0, true, " FPS"));

    public UnfocusedFpsModule() {
        super("unfocused_fps", "Unfocused FPS Limit", "Reduces GPU and CPU usage when Minecraft is minimized or unfocused.", ModuleCategory.PERFORMANCE, true);
    }
}
