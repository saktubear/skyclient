package com.skyclient.modules.visuals;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.NumberSetting;
import net.minecraft.client.MinecraftClient;

public class FullbrightModule extends Module {
    public final NumberSetting gammaBoost = addSetting(new NumberSetting("gamma", "Brightness", "Client gamma multiplier without touching options.txt", 12.0, 1.5, 16.0, 0.5, false, "x"));

    public FullbrightModule() {
        super("fullbright", "Fullbright", "Boosts lightmap brightness cleanly without altering vanilla options.", ModuleCategory.VISUALS, true);
    }

    @Override
    protected boolean supportsToggleKey() {
        return true;
    }

    @Override
    protected void onEnable() {
        markLightmapDirty();
    }

    @Override
    protected void onDisable() {
        markLightmapDirty();
    }

    private void markLightmapDirty() {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc.gameRenderer != null && mc.gameRenderer.getLightmapTextureManager() != null) {
            mc.gameRenderer.getLightmapTextureManager().tick();
        }
    }
}
