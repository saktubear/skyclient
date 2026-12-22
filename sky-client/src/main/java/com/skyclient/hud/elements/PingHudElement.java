package com.skyclient.hud.elements;

import com.skyclient.gui.RenderUtils;
import com.skyclient.hud.HudElement;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.PlayerListEntry;

public class PingHudElement extends HudElement {
    private int lastPing = Integer.MIN_VALUE;
    private boolean brackets = false;
    private boolean showSuffix = true;
    private boolean colorCode = false;

    public PingHudElement() {
        super("ping", "Ping Counter", "ping", 0.015, 0.064, true);
    }

    public void setBrackets(boolean brackets) { this.brackets = brackets; markDirty(); }
    public void setShowSuffix(boolean showSuffix) { this.showSuffix = showSuffix; markDirty(); }
    public void setColorCode(boolean colorCode) { this.colorCode = colorCode; markDirty(); }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 1000L;
    }

    @Override
    protected int resolveTextColor() {
        if (colorCode && lastPing >= 0) {
            int col = lastPing < 60 ? 0xFF00B86B : (lastPing < 130 ? 0xFFFACC15 : 0xFFEF4444);
            return RenderUtils.withAlpha(col, getOpacity());
        }
        return super.resolveTextColor();
    }

    @Override
    protected void refreshCache(MinecraftClient mc, boolean editorPreview) {
        int ping = 24;
        if (!editorPreview && mc.player != null && mc.getNetworkHandler() != null) {
            PlayerListEntry entry = mc.getNetworkHandler().getPlayerListEntry(mc.player.getUuid());
            ping = entry != null ? Math.max(0, entry.getLatency()) : 0;
        }
        if (dirty || ping != lastPing || cachedText.isEmpty()) {
            lastPing = ping;
            String core = showSuffix ? (ping + " ms") : String.valueOf(ping);
            cachedText = brackets ? ("[" + core + "]") : core;
            cachedWidth = Math.max(36, Math.round(mc.textRenderer.getWidth(cachedText) * getTextSize()) + getPaddingX() * 2);
            cachedHeight = Math.max(13, Math.round(mc.textRenderer.fontHeight * getTextSize()) + getPaddingY() * 2);
        }
    }
}
