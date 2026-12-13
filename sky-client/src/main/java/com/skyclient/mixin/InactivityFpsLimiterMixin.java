package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.performance.UnfocusedFpsModule;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.option.InactivityFpsLimiter;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Caps FPS when Minecraft window loses focus to reduce power and GPU load.
 */
@Mixin(InactivityFpsLimiter.class)
public class InactivityFpsLimiterMixin {
    @Shadow
    @Final
    private MinecraftClient client;

    @Inject(method = "update", at = @At("RETURN"), cancellable = true)
    private void skyclient$capUnfocusedFps(CallbackInfoReturnable<Integer> cir) {
        if (!client.isWindowFocused()) {
            UnfocusedFpsModule mod = ModuleManager.getInstance().get(UnfocusedFpsModule.class);
            if (mod != null && mod.isEnabled()) {
                cir.setReturnValue(Math.min(cir.getReturnValueI(), mod.unfocusedCap.getIntValue()));
            }
        }
    }
}
