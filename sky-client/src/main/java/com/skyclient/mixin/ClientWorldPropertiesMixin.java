package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.general.TimeWeatherModule;
import net.minecraft.client.world.ClientWorld;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Provides client-side visual time-of-day and clear-weather overrides
 * without affecting server state.
 */
@Mixin(ClientWorld.Properties.class)
public class ClientWorldPropertiesMixin {
    @Inject(method = "getTimeOfDay", at = @At("RETURN"), cancellable = true)
    private void skyclient$overrideTime(CallbackInfoReturnable<Long> cir) {
        TimeWeatherModule tw = ModuleManager.getInstance().get(TimeWeatherModule.class);
        if (tw != null && tw.isEnabled()) {
            long t = tw.timePreset.getValue().getTicks();
            if (t >= 0L) {
                cir.setReturnValue(t);
            }
        }
    }

    @Inject(method = "isRaining", at = @At("RETURN"), cancellable = true)
    private void skyclient$clearRain(CallbackInfoReturnable<Boolean> cir) {
        TimeWeatherModule tw = ModuleManager.getInstance().get(TimeWeatherModule.class);
        if (tw != null && tw.isEnabled() && tw.clearWeather.getValue()) {
            cir.setReturnValue(false);
        }
    }

    @Inject(method = "isThundering", at = @At("RETURN"), cancellable = true)
    private void skyclient$clearThunder(CallbackInfoReturnable<Boolean> cir) {
        TimeWeatherModule tw = ModuleManager.getInstance().get(TimeWeatherModule.class);
        if (tw != null && tw.isEnabled() && tw.clearWeather.getValue()) {
            cir.setReturnValue(false);
        }
    }
}
