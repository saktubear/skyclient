package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.pvp.FreelookModule;
import com.skyclient.modules.pvp.ZoomModule;
import com.skyclient.modules.visuals.WaypointsModule;
import net.minecraft.client.Camera;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyVariable;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(Camera.class)
public class CameraMixin {
    @ModifyVariable(method = "setRotation(FF)V", at = @At("HEAD"), argsOnly = true, ordinal = 0)
    private float skyclient$freelookYaw(float yRot) {
        FreelookModule freelook = ModuleManager.getInstance().get(FreelookModule.class);
        float finalYaw = (freelook != null && freelook.isFreelooking()) ? freelook.getCameraYaw() : yRot;
        WaypointsModule.updateCameraYaw(finalYaw);
        WaypointsModule.updateCameraPosition(this);
        return finalYaw;
    }

    @ModifyVariable(method = "setRotation(FF)V", at = @At("HEAD"), argsOnly = true, ordinal = 1)
    private float skyclient$freelookPitch(float xRot) {
        FreelookModule freelook = ModuleManager.getInstance().get(FreelookModule.class);
        float finalPitch = (freelook != null && freelook.isFreelooking()) ? freelook.getCameraPitch() : xRot;
        WaypointsModule.updateCameraPitch(finalPitch);
        return finalPitch;
    }

    @Inject(method = "calculateFov(F)F", at = @At("RETURN"), cancellable = true)
    private void skyclient$applyZoomFov(float partialTicks, CallbackInfoReturnable<Float> cir) {
        float fov = cir.getReturnValue();
        ZoomModule zoom = ModuleManager.getInstance().get(ZoomModule.class);
        if (zoom != null) {
            float adjusted = zoom.applyFov(fov);
            if (Math.abs(adjusted - fov) > 0.01f) {
                fov = adjusted;
                cir.setReturnValue(adjusted);
            }
        }
        WaypointsModule.updateCameraFov(fov);
        WaypointsModule.updateCameraPosition(this);
    }
}
