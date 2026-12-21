package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.general.TimeWeatherModule;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.WeatherEffectRenderer;
import net.minecraft.client.renderer.state.level.WeatherRenderState;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(WeatherEffectRenderer.class)
public class WeatherEffectRendererMixin {
    @Inject(
        method = "extractRenderState(Lnet/minecraft/client/multiplayer/ClientLevel;FLnet/minecraft/world/phys/Vec3;Lnet/minecraft/client/renderer/state/level/WeatherRenderState;)V",
        at = @At("HEAD"),
        cancellable = true
    )
    private void skyclient$clearWeather(ClientLevel level, float partialTicks, Vec3 camPos, WeatherRenderState state, CallbackInfo ci) {
        TimeWeatherModule mod = ModuleManager.getInstance().get(TimeWeatherModule.class);
        if (mod != null && mod.isEnabled() && mod.clearWeather.getValue()) {
            state.intensity = 0.0f;
            state.rainColumns.clear();
            state.snowColumns.clear();
            ci.cancel();
        }
    }
}
