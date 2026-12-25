package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.pvp.FreelookModule;
import com.skyclient.modules.visuals.NametagsModule;
import net.minecraft.client.CameraType;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.state.EntityRenderState;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Adds the Sky Client crest icon directly onto vanilla player nametags (Dawn / Lunar style)
 * and optionally displays the local player's own nametag in F5 and Freelook mode.
 */
@Mixin(EntityRenderer.class)
public class EntityRendererMixin<T extends Entity, S extends EntityRenderState> {
    private static boolean skyclient$shouldShowSelf(AbstractClientPlayer player) {
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.player != player || mc.options == null) return false;
        if (mc.gui.hud.isHidden() || player.isInvisible()) return false;
        FreelookModule freelook = ModuleManager.getInstance().get(FreelookModule.class);
        boolean inFreelook = freelook != null && freelook.isFreelooking();
        boolean inThirdPerson = mc.options.getCameraType() != CameraType.FIRST_PERSON;
        if (!inThirdPerson && !inFreelook) return false;
        NametagsModule nametags = ModuleManager.getInstance().get(NametagsModule.class);
        return nametags != null && nametags.shouldShowOwnNametag();
    }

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
    private void skyclient$showSelfLabelInThirdPersonOrFreelook(T entity, double squaredDistanceToCamera, CallbackInfoReturnable<Boolean> cir) {
        if (entity instanceof AbstractClientPlayer player && skyclient$shouldShowSelf(player)) {
            cir.setReturnValue(true);
        }
    }

    @Inject(method = "extractRenderState", at = @At("TAIL"), require = 0)
    private void skyclient$decorateRenderStateNametag(T entity, S state, float partialTick, CallbackInfo ci) {
        if (!(entity instanceof AbstractClientPlayer player) || state == null) return;
        NametagsModule nametags = ModuleManager.getInstance().get(NametagsModule.class);
        if (nametags == null || !nametags.isEnabled()) return;

        boolean showSelfNow = skyclient$shouldShowSelf(player);
        Component current = state.nameTag;
        if (current == null && showSelfNow) {
            current = player.getDisplayName();
            if (current != null) {
                state.nameTag = current;
            }
        }
        if (current != null && state.nameTagAttachment == null && showSelfNow) {
            state.nameTagAttachment = new Vec3(0.0, player.getBbHeight() + 0.5, 0.0);
        }
        if (current != null && nametags.showLogo.getValue()) {
            Component decorated = nametags.decorateNametag(player, current);
            if (decorated != current) {
                state.nameTag = decorated;
            }
        }
    }
}
