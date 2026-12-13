package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.pvp.FreelookModule;
import net.minecraft.client.MinecraftClient;
import net.minecraft.entity.Entity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Captures mouse look deltas on the local player when Freelook is active
 * so the player body stays stationary while the camera orbits.
 */
@Mixin(Entity.class)
public class EntityMixin {
    @Inject(method = "changeLookDirection", at = @At("HEAD"), cancellable = true)
    private void skyclient$interceptFreelookInput(double cursorDeltaX, double cursorDeltaY, CallbackInfo ci) {
        MinecraftClient mc = MinecraftClient.getInstance();
        if ((Object) this == mc.player) {
            FreelookModule freelook = ModuleManager.getInstance().get(FreelookModule.class);
            if (freelook != null && freelook.isFreelooking()) {
                freelook.addLookDelta(cursorDeltaX, cursorDeltaY);
                ci.cancel();
            }
        }
    }
}
