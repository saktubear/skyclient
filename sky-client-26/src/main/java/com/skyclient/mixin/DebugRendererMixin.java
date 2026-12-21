package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.visuals.HitboxModule;
import net.minecraft.client.renderer.culling.Frustum;
import net.minecraft.client.renderer.debug.DebugRenderer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(DebugRenderer.class)
public class DebugRendererMixin {
    @Inject(
        method = "emitGizmos(Lnet/minecraft/client/renderer/culling/Frustum;DDDF)V",
        at = @At("TAIL")
    )
    private void skyclient$emitCustomHitboxes(Frustum frustum, double cameraX, double cameraY, double cameraZ, float partialTicks, CallbackInfo ci) {
        HitboxModule hitboxes = ModuleManager.getInstance().get(HitboxModule.class);
        if (hitboxes != null && hitboxes.isEnabled()) {
            hitboxes.renderCustomHitboxes(frustum, partialTicks);
        }
    }
}
