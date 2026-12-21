package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.visuals.FullbrightModule;
import net.minecraft.client.renderer.LightmapRenderStateExtractor;
import net.minecraft.client.renderer.state.LightmapRenderState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(LightmapRenderStateExtractor.class)
public class LightmapMixin {
    @Inject(
        method = "extract(Lnet/minecraft/client/renderer/state/LightmapRenderState;F)V",
        at = @At("RETURN")
    )
    private void skyclient$applyFullbright(LightmapRenderState state, float partialTicks, CallbackInfo ci) {
        FullbrightModule fb = ModuleManager.getInstance().get(FullbrightModule.class);
        if (fb != null && fb.isEnabled()) {
            state.brightness = Math.max(state.brightness, fb.gammaBoost.getFloatValue());
            state.needsUpdate = true;
        }
    }
}
