package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.visuals.HitboxModule;
import net.minecraft.client.render.Frustum;
import net.minecraft.client.render.debug.DebugRenderer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Renders Sky Client's custom entity hitboxes during DebugRenderer#render using
 * Minecraft 1.21.11's native GizmoDrawing API (full Sodium & Iris compatibility).
 */
@Mixin(DebugRenderer.class)
public class DebugRendererMixin {
    @Inject(method = "render", at = @At("TAIL"))
    private void skyclient$renderCustomHitboxes(Frustum frustum, double cameraX, double cameraY, double cameraZ, float tickProgress, CallbackInfo ci) {
        HitboxModule hitboxes = ModuleManager.getInstance().get(HitboxModule.class);
        if (hitboxes != null && hitboxes.isEnabled()) {
            hitboxes.renderCustomHitboxes(frustum, tickProgress);
        }
    }
}
