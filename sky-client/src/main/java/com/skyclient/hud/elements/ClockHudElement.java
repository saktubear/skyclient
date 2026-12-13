package com.skyclient.hud.elements;

import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;

import java.time.LocalTime;
import java.time.format.DateTimeFormatter;

public class ClockHudElement extends HudElement {
    private static final DateTimeFormatter FMT_24 = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter FMT_12 = DateTimeFormatter.ofPattern("hh:mm a");
    private boolean use24Hour = false;
    private boolean showGameTime = false;

    public ClockHudElement() {
        super("clock", "Clock", "clock", 0.01, 0.28, false);
    }

    public void setUse24Hour(boolean use24Hour) {
        this.use24Hour = use24Hour;
        markDirty();
    }

    public void setShowGameTime(boolean showGameTime) {
        this.showGameTime = showGameTime;
        markDirty();
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 1000L;
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        String realTime = LocalTime.now().format(use24Hour ? FMT_24 : FMT_12);
        if (showGameTime && !editorPreview && mc.world != null) {
            long ticks = (mc.world.getTimeOfDay() + 6000L) % 24000L;
            int hours = (int) (ticks / 1000L);
            int minutes = (int) ((ticks % 1000L) * 60L / 1000L);
            cachedText = String.format("%s | MC %02d:%02d", realTime, hours, minutes);
        } else {
            cachedText = realTime;
        }
        cachedWidth = Math.max(46, Math.round(mc.textRenderer.getWidth(cachedText) * getTextSize()) + 10);
        cachedHeight = Math.max(13, Math.round(mc.textRenderer.fontHeight * getTextSize()) + 6);
    }
}
