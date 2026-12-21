package com.skyclient.hud.elements;

import com.skyclient.hud.HudElement;
import net.minecraft.client.Minecraft;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.biome.Biome;

import java.util.Optional;

public class BiomeHudElement extends HudElement {
    private String lastBiomeId = "";

    public BiomeHudElement() {
        super("biome", "Biome Display", "biome", 0.01, 0.24, false);
    }

    @Override
    protected long getMinRefreshIntervalMs() {
        return 500L;
    }

    @Override
    protected void refreshCache(Minecraft mc, boolean editorPreview) {
        String formatted = "Plains";
        if (!editorPreview && mc.player != null && mc.level != null) {
            Optional<ResourceKey<Biome>> keyOpt = mc.level.getBiome(mc.player.blockPosition()).unwrapKey();
            if (keyOpt.isPresent()) {
                String path = keyOpt.get().identifier().getPath();
                if (!path.equals(lastBiomeId)) {
                    lastBiomeId = path;
                    formatted = formatBiomeName(path);
                } else {
                    return;
                }
            }
        }
        cachedText = "Biome: " + formatted;
        cachedWidth = Math.max(64, Math.round(mc.font.width(cachedText) * getTextSize()) + 10);
        cachedHeight = Math.max(13, Math.round(mc.font.lineHeight * getTextSize()) + 6);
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
