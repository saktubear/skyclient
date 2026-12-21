package com.skyclient.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import com.skyclient.core.ModuleManager;
import com.skyclient.modules.visuals.DamageTintModule;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.client.renderer.state.level.CameraRenderState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(GameRenderer.class)
public class GameRendererMixin {
    @Inject(
        method = "bobHurt(Lnet/minecraft/client/renderer/state/level/CameraRenderState;Lcom/mojang/blaze3d/vertex/PoseStack;)V",
        at = @At("HEAD"),
        cancellable = true
    )
    private void skyclient$noHurtCam(CameraRenderState cameraState, PoseStack poseStack, CallbackInfo ci) {
        DamageTintModule dt = ModuleManager.getInstance().get(DamageTintModule.class);
        if (dt != null && dt.isEnabled() && dt.disableHurtCam.getValue()) {
            ci.cancel();
        }
    }
}
