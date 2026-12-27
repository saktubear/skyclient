package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.pvp.ZoomModule;
import com.skyclient.modules.visuals.DamageTintModule;
import com.skyclient.modules.visuals.WaypointsModule;
import net.minecraft.client.render.Camera;
import net.minecraft.client.render.GameRenderer;
import net.minecraft.client.util.math.MatrixStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Hooks GameRenderer#getFov for optical Zoom and GameRenderer#tiltViewWhenHurt
 * for optional damage-tilt reduction without modifying world rendering pipelines.
 */
@Mixin(GameRenderer.class)
public class GameRendererMixin {
    @Inject(method = "getFov", at = @At("RETURN"), cancellable = true)
    private void skyclient$applyZoomFov(Camera camera, float tickProgress, boolean changingFov, CallbackInfoReturnable<Float> cir) {
        float fov = cir.getReturnValueF();
        ZoomModule zoom = ModuleManager.getInstance().get(ZoomModule.class);
        if (zoom != null) {
            fov = zoom.applyFov(fov);
            cir.setReturnValue(fov);
        }
        WaypointsModule.updateCameraFov(fov);
        WaypointsModule.updateCameraPosition(camera);
    }

    @Inject(method = "tiltViewWhenHurt", at = @At("HEAD"), cancellable = true)
    private void skyclient$reduceHurtTilt(MatrixStack matrices, float tickProgress, CallbackInfo ci) {
        DamageTintModule dmg = ModuleManager.getInstance().get(DamageTintModule.class);
        if (dmg != null && dmg.isEnabled() && dmg.reduceHurtTilt.getValue()) {
            ci.cancel();
        }
    }
}
