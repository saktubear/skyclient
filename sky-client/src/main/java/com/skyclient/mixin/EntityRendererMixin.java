package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.visuals.NametagsModule;
import net.minecraft.client.network.AbstractClientPlayerEntity;
import net.minecraft.client.render.entity.EntityRenderer;
import net.minecraft.client.render.entity.state.EntityRenderState;
import net.minecraft.entity.Entity;
import net.minecraft.text.Text;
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
    @Inject(method = "getDisplayName", at = @At("RETURN"), cancellable = true, require = 0)
    private void skyclient$prefixPlayerNametag(T entity, CallbackInfoReturnable<Text> cir) {
        if (entity instanceof AbstractClientPlayerEntity player) {
            Text current = cir.getReturnValue();
            if (current == null) return;
            NametagsModule nametags = ModuleManager.getInstance().get(NametagsModule.class);
            if (nametags != null) {
                Text decorated = nametags.decorateNametag(player, current);
                if (decorated != current) {
                    cir.setReturnValue(decorated);
                }
            }
        }
    }
}
