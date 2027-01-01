package com.skyclient.modules.general;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.EnumSetting;

public class TimeWeatherModule extends Module {
    public enum TimePreset {
        VANILLA("Vanilla", -1L),
        NOON("Noon", 6000L),
        SUNSET("Sunset", 12500L),
        MIDNIGHT("Midnight", 18000L);

        private final String label;
        private final long ticks;

        TimePreset(String label, long ticks) {
            this.label = label;
            this.ticks = ticks;
        }

        public String getLabel() { return label; }
        public long getTicks() { return ticks; }
    }

    public final EnumSetting<TimePreset> timePreset = addSetting(new EnumSetting<>("time", "Time Override", "Client-side visual time of day", TimePreset.NOON));
    public final BooleanSetting clearWeather = addSetting(new BooleanSetting("clearWeather", "Clear Weather", "Visually hide client-side rain and thunder", true));

    public TimeWeatherModule() {
        super("time_changer", "Time & Weather", "Client-side visual time and clear weather override.", ModuleCategory.GENERAL, false);
    }

    @Override
    protected boolean supportsToggleKey() {
        return true;
    }
}
