package com.skyclient.modules.general;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.NumberSetting;

public class ScoreboardPositionModule extends Module {
    public final NumberSetting offsetX = addSetting(new NumberSetting("offsetX", "Offset X", "Horizontal scoreboard offset in scaled pixels", 0.0, -300.0, 300.0, 2.0, true, "px"));
    public final NumberSetting offsetY = addSetting(new NumberSetting("offsetY", "Offset Y", "Vertical scoreboard offset in scaled pixels", 0.0, -200.0, 200.0, 2.0, true, "px"));
    public final NumberSetting scale = addSetting(new NumberSetting("scale", "Scale", "Scoreboard scale multiplier", 1.0, 0.5, 1.5, 0.05, false, "x"));
    public final BooleanSetting hideScoreboard = addSetting(new BooleanSetting("hide", "Hide Scoreboard", "Completely hide the right sidebar scoreboard", false));

    public ScoreboardPositionModule() {
        super("scoreboard_pos", "Scoreboard Position", "Reposition, scale, or hide the vanilla sidebar scoreboard.", ModuleCategory.GENERAL, false);
    }
}
