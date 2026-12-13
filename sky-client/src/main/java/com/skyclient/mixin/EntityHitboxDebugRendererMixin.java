package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.visuals.HitboxModule;
import net.minecraft.client.render.debug.EntityHitboxDebugRenderer;
import net.minecraft.entity.Entity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Suppresses duplicate vanilla F3+B entity hitbox outlines when Sky Client's
 * custom Hitbox module is active so colors do not overlap.
 */
@Mixin(EntityHitboxDebugRenderer.class)
public class EntityHitboxDebugRendererMixin {
    @Inject(method = "drawHitbox", at = @At("HEAD"), cancellable = true)
    private void skyclient$suppressDuplicateVanillaHitbox(Entity entity, float tickProgress, boolean isLocalServerEntity, CallbackInfo ci) {
        HitboxModule hitboxes = ModuleManager.getInstance().get(HitboxModule.class);
        if (hitboxes != null && hitboxes.isEnabled()) {
            ci.cancel();
        }
    }
}
