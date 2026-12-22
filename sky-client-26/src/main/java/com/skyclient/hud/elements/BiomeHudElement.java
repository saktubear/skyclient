package com.skyclient.hud.elements;

import com.skyclient.hud.HudElement;
import net.minecraft.client.Minecraft;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.biome.Biome;

import java.util.Optional;

public class BiomeHudElement extends HudElement {
    private String lastBiomeId = "";
    private boolean lastPreview = false;

    public BiomeHudElement() {
        super("biome", "Biome Display", "biome", 0.01, 0.24, false);
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 500L;
    }

    @Override
    protected void refreshCache(Minecraft mc, boolean editorPreview) {
        boolean preview = editorPreview || mc.player == null || mc.level == null;
        if (preview != lastPreview) {
            lastPreview = preview;
            lastBiomeId = "";
            dirty = true;
        }
        String formatted = "Plains";
        if (!preview) {
            Optional<ResourceKey<Biome>> keyOpt = mc.level.getBiome(mc.player.blockPosition()).unwrapKey();
            String path = keyOpt.isPresent() ? keyOpt.get().identifier().getPath() : "unknown";
            if (!dirty && path.equals(lastBiomeId) && !cachedText.isEmpty()) {
                return;
            }
            lastBiomeId = path;
            formatted = formatBiomeName(path);
        }
        cachedText = "Biome: " + formatted;
        cachedWidth = Math.max(64, Math.round(mc.font.width(cachedText) * getTextSize()) + getPaddingX() * 2);
        cachedHeight = Math.max(13, Math.round(mc.font.lineHeight * getTextSize()) + getPaddingY() * 2);
    }

    private static String formatBiomeName(String path) {
        String[] parts = path.split("_");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (parts[i].isEmpty()) continue;
            if (sb.length() > 0) sb.append(' ');
            sb.append(Character.toUpperCase(parts[i].charAt(0))).append(parts[i].substring(1));
        }
        return sb.toString();
    }
}
