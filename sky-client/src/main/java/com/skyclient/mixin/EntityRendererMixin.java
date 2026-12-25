package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.pvp.FreelookModule;
import com.skyclient.modules.visuals.NametagsModule;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.AbstractClientPlayerEntity;
import net.minecraft.client.option.Perspective;
import net.minecraft.client.render.entity.EntityRenderer;
import net.minecraft.client.render.entity.state.EntityRenderState;
import net.minecraft.entity.Entity;
import net.minecraft.text.Text;
import net.minecraft.util.math.Vec3d;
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
    private static boolean skyclient$shouldShowSelf(AbstractClientPlayerEntity player) {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc == null || mc.player != player || mc.options == null) return false;
        if (mc.options.hudHidden || player.isInvisible()) return false;
        FreelookModule freelook = ModuleManager.getInstance().get(FreelookModule.class);
        boolean inFreelook = freelook != null && freelook.isFreelooking();
        boolean inThirdPerson = mc.options.getPerspective() != Perspective.FIRST_PERSON;
        if (!inThirdPerson && !inFreelook) return false;
        NametagsModule nametags = ModuleManager.getInstance().get(NametagsModule.class);
        return nametags != null && nametags.shouldShowOwnNametag();
    }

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
    private void skyclient$showSelfLabelInThirdPersonOrFreelook(T entity, double squaredDistanceToCamera, CallbackInfoReturnable<Boolean> cir) {
        if (entity instanceof AbstractClientPlayerEntity player && skyclient$shouldShowSelf(player)) {
            cir.setReturnValue(true);
        }
    }

    @Inject(method = "updateRenderState", at = @At("TAIL"), require = 0)
    private void skyclient$decorateRenderStateNametag(T entity, S state, float tickProgress, CallbackInfo ci) {
        if (!(entity instanceof AbstractClientPlayerEntity player) || state == null) return;
        NametagsModule nametags = ModuleManager.getInstance().get(NametagsModule.class);
        if (nametags == null || !nametags.isEnabled()) return;

        boolean showSelfNow = skyclient$shouldShowSelf(player);
        Text current = state.displayName;
        if (current == null && showSelfNow) {
            current = player.getDisplayName();
            if (current != null) {
                state.displayName = current;
            }
        }
        if (current != null && state.nameLabelPos == null && showSelfNow) {
            state.nameLabelPos = new Vec3d(0.0, player.getHeight() + 0.5, 0.0);
        }
        if (current != null && nametags.showLogo.getValue()) {
            Text decorated = nametags.decorateNametag(player, current);
            if (decorated != current) {
                state.displayName = decorated;
            }
        }
    }
}
