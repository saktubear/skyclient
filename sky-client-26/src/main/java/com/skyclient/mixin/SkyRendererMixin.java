package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.general.TimeWeatherModule;
import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.SkyRenderer;
import net.minecraft.client.renderer.state.level.SkyRenderState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(SkyRenderer.class)
public class SkyRendererMixin {
    @Inject(
        method = "extractRenderState(Lnet/minecraft/client/multiplayer/ClientLevel;FLnet/minecraft/client/Camera;Lnet/minecraft/client/renderer/state/level/SkyRenderState;)V",
        at = @At("RETURN")
    )
    private void skyclient$overrideTimeAndWeather(ClientLevel level, float partialTicks, Camera camera, SkyRenderState state, CallbackInfo ci) {
        TimeWeatherModule mod = ModuleManager.getInstance().get(TimeWeatherModule.class);
        if (mod == null || !mod.isEnabled()) return;
        if (mod.clearWeather.getValue()) {
            state.rainBrightness = 0.0f;
        }
        long ticks = mod.timePreset.getValue().getTicks();
        if (ticks >= 0L) {
            float cycle = ((ticks % 24000L) / 24000.0f);
            float rad = (float) ((cycle - 0.25f) * Math.PI * 2.0);
            state.sunAngle = rad;
            state.moonAngle = rad + (float) Math.PI;
            state.starAngle = rad;
            boolean night = ticks >= 13000L && ticks <= 23000L;
            state.starBrightness = night ? 0.5f : 0.0f;
        }
    }
}
