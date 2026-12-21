package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.pvp.FreelookModule;
import com.skyclient.modules.pvp.ZoomModule;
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
        if (freelook != null && freelook.isFreelooking()) {
            return freelook.getCameraYaw();
        }
        return yRot;
    }

    @ModifyVariable(method = "setRotation(FF)V", at = @At("HEAD"), argsOnly = true, ordinal = 1)
    private float skyclient$freelookPitch(float xRot) {
        FreelookModule freelook = ModuleManager.getInstance().get(FreelookModule.class);
        if (freelook != null && freelook.isFreelooking()) {
            return freelook.getCameraPitch();
        }
        return xRot;
    }

    @Inject(method = "calculateFov(F)F", at = @At("RETURN"), cancellable = true)
    private void skyclient$applyZoomFov(float partialTicks, CallbackInfoReturnable<Float> cir) {
        ZoomModule zoom = ModuleManager.getInstance().get(ZoomModule.class);
        if (zoom != null) {
            float adjusted = zoom.applyFov(cir.getReturnValue());
            if (Math.abs(adjusted - cir.getReturnValue()) > 0.01f) {
                cir.setReturnValue(adjusted);
            }
        }
    }
}
