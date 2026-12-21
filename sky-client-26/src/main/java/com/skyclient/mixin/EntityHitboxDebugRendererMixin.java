package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.visuals.HitboxModule;
import net.minecraft.client.renderer.debug.EntityHitboxDebugRenderer;
import net.minecraft.world.entity.Entity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(EntityHitboxDebugRenderer.class)
public class EntityHitboxDebugRendererMixin {
    @Inject(
        method = "showHitboxes(Lnet/minecraft/world/entity/Entity;FZ)V",
        at = @At("HEAD"),
        cancellable = true
    )
    private void skyclient$suppressVanillaHitboxes(Entity entity, float partialTicks, boolean showRed, CallbackInfo ci) {
        HitboxModule hitboxes = ModuleManager.getInstance().get(HitboxModule.class);
        if (hitboxes != null && hitboxes.isEnabled()) {
            ci.cancel();
        }
    }
}
