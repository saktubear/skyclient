package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.visuals.NametagsModule;
import net.minecraft.client.CameraType;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.state.EntityRenderState;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.Entity;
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

    @Inject(method = "shouldShowName", at = @At("HEAD"), cancellable = true, require = 0)
    private void skyclient$showSelfLabelInThirdPerson(T entity, double squaredDistanceToCamera, CallbackInfoReturnable<Boolean> cir) {
        if (!(entity instanceof AbstractClientPlayer player)) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.player != player || mc.options == null) return;
        if (mc.gui.hud.isHidden() || mc.options.getCameraType() == CameraType.FIRST_PERSON || player.isInvisible()) return;
        NametagsModule nametags = ModuleManager.getInstance().get(NametagsModule.class);
        if (nametags != null && nametags.isEnabled() && nametags.showLogo.getValue() && nametags.showSelf.getValue()) {
            cir.setReturnValue(true);
        }
    }

    @Inject(method = "extractRenderState", at = @At("TAIL"), require = 0)
    private void skyclient$decorateRenderStateNametag(T entity, S state, float partialTick, CallbackInfo ci) {
        if (!(entity instanceof AbstractClientPlayer player) || state == null) return;
        NametagsModule nametags = ModuleManager.getInstance().get(NametagsModule.class);
        if (nametags == null || !nametags.isEnabled() || !nametags.showLogo.getValue()) return;

        Component current = state.nameTag;
        if (current == null) {
            Minecraft mc = Minecraft.getInstance();
            if (mc != null && mc.player == player && mc.options != null
                    && !mc.gui.hud.isHidden()
                    && mc.options.getCameraType() != CameraType.FIRST_PERSON
                    && !player.isInvisible()
                    && nametags.showSelf.getValue()) {
                current = player.getDisplayName();
            }
        }
        if (current != null) {
            Component decorated = nametags.decorateNametag(player, current);
            if (decorated != current) {
                state.nameTag = decorated;
            }
        }
    }
}
