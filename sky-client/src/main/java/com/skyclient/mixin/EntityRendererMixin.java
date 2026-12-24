package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.visuals.NametagsModule;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.AbstractClientPlayerEntity;
import net.minecraft.client.option.Perspective;
import net.minecraft.client.render.entity.EntityRenderer;
import net.minecraft.client.render.entity.state.EntityRenderState;
import net.minecraft.entity.Entity;
import net.minecraft.text.Text;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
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

    @Inject(method = "hasLabel", at = @At("HEAD"), cancellable = true, require = 0)
    private void skyclient$showSelfLabelInThirdPerson(T entity, double squaredDistanceToCamera, CallbackInfoReturnable<Boolean> cir) {
        if (!(entity instanceof AbstractClientPlayerEntity player)) return;
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc == null || mc.player != player || mc.options == null) return;
        if (mc.options.hudHidden || mc.options.getPerspective() == Perspective.FIRST_PERSON || player.isInvisible()) return;
        NametagsModule nametags = ModuleManager.getInstance().get(NametagsModule.class);
        if (nametags != null && nametags.isEnabled() && nametags.showLogo.getValue() && nametags.showSelf.getValue()) {
            cir.setReturnValue(true);
        }
    }

    @Inject(method = "updateRenderState", at = @At("TAIL"), require = 0)
    private void skyclient$decorateRenderStateNametag(T entity, S state, float tickProgress, CallbackInfo ci) {
        if (!(entity instanceof AbstractClientPlayerEntity player) || state == null) return;
        NametagsModule nametags = ModuleManager.getInstance().get(NametagsModule.class);
        if (nametags == null || !nametags.isEnabled() || !nametags.showLogo.getValue()) return;

        Text current = state.displayName;
        if (current == null) {
            MinecraftClient mc = MinecraftClient.getInstance();
            if (mc != null && mc.player == player && mc.options != null
                    && !mc.options.hudHidden
                    && mc.options.getPerspective() != Perspective.FIRST_PERSON
                    && !player.isInvisible()
                    && nametags.showSelf.getValue()) {
                current = player.getDisplayName();
            }
        }
        if (current != null) {
            Text decorated = nametags.decorateNametag(player, current);
            if (decorated != current) {
                state.displayName = decorated;
            }
        }
    }
}
