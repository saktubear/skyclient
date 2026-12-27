package com.skyclient.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.skyclient.core.ModuleManager;
import com.skyclient.modules.pvp.FreelookModule;
import com.skyclient.modules.visuals.WaypointsModule;
import net.minecraft.client.render.Camera;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/**
 * Chains with other camera/freelook mods using MixinExtras @WrapOperation on Camera#setRotation
 * inside Camera#update so third-person collision clipping uses the free-orbit angle.
 */
@Mixin(Camera.class)
public abstract class CameraMixin {
    @WrapOperation(
        method = "update",
        at = @At(value = "INVOKE", target = "Lnet/minecraft/client/render/Camera;setRotation(FF)V"),
        require = 0
    )
    private void skyclient$freelookRotation(Camera instance, float yaw, float pitch, Operation<Void> original) {
        FreelookModule freelook = ModuleManager.getInstance().get(FreelookModule.class);
        float finalYaw = yaw;
        float finalPitch = pitch;
        if (freelook != null && freelook.isFreelooking()) {
            finalYaw = freelook.getCameraYaw();
            finalPitch = freelook.getCameraPitch();
        }
        WaypointsModule.updateCameraRotation(finalYaw, finalPitch);
        WaypointsModule.updateCameraPosition(instance);
        original.call(instance, finalYaw, finalPitch);
    }
}
