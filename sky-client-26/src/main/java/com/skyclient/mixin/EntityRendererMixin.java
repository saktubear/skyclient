package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.visuals.NametagsModule;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.state.EntityRenderState;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.Entity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Adds the Sky Client crest icon directly onto vanilla player nametags (Dawn / Lunar style)
 * without altering chat messages, server ranks, colors, or vanilla nametag rendering.
 */
@Mixin(EntityRenderer.class)
public class EntityRendererMixin<T extends Entity, S extends EntityRenderState> {
    @Inject(method = "getNameTag", at = @At("RETURN"), cancellable = true, require = 0)
    private void skyclient$prefixPlayerNametag(T entity, CallbackInfoReturnable<Component> cir) {
        if (entity instanceof AbstractClientPlayer player) {
            Component current = cir.getReturnValue();
            if (current == null) return;
            NametagsModule nametags = ModuleManager.getInstance().get(NametagsModule.class);
            if (nametags != null) {
                Component decorated = nametags.decorateNametag(player, current);
                if (decorated != current) {
                    cir.setReturnValue(decorated);
                }
            }
        }
    }
}
