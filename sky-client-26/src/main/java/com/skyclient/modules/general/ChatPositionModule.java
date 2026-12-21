package com.skyclient.modules.general;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.NumberSetting;

public class ChatPositionModule extends Module {
    public final NumberSetting offsetX = addSetting(new NumberSetting("offsetX", "Offset X", "Horizontal chat box offset in scaled pixels", 0.0, -100.0, 300.0, 2.0, true, "px"));
    public final NumberSetting offsetY = addSetting(new NumberSetting("offsetY", "Offset Y", "Vertical chat box offset in scaled pixels", 0.0, -160.0, 100.0, 2.0, true, "px"));
    public final NumberSetting scale = addSetting(new NumberSetting("scale", "Scale", "Chat overlay scale multiplier", 1.0, 0.5, 1.5, 0.05, false, "x"));

    public ChatPositionModule() {
        super("chat_pos", "Chat Position", "Adjust chat overlay X/Y position and scale cleanly.", ModuleCategory.GENERAL, false);
    }
}
