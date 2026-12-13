package com.skyclient.hud.elements;

import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.PlayerListEntry;

public class PingHudElement extends HudElement {
    private int lastPing = Integer.MIN_VALUE;

    public PingHudElement() {
        super("ping", "Ping Counter", "ping", 0.015, 0.064, true);
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 1000L;
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        int ping = 24;
        if (!editorPreview && mc.player != null && mc.getNetworkHandler() != null) {
            PlayerListEntry entry = mc.getNetworkHandler().getPlayerListEntry(mc.player.getUuid());
            ping = entry != null ? Math.max(0, entry.getLatency()) : 0;
        }
        if (ping != lastPing || cachedText.isEmpty()) {
            lastPing = ping;
            cachedText = ping + " ms";
            cachedWidth = Math.max(40, Math.round(mc.textRenderer.getWidth(cachedText) * getTextSize()) + 10);
            cachedHeight = Math.max(13, Math.round(mc.textRenderer.fontHeight * getTextSize()) + 6);
        }
    }
}
