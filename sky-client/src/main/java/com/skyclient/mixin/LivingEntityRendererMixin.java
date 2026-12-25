package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.pvp.FreelookModule;
import com.skyclient.modules.visuals.NametagsModule;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.AbstractClientPlayerEntity;
import net.minecraft.client.option.Perspective;
import net.minecraft.client.render.entity.LivingEntityRenderer;
import net.minecraft.entity.LivingEntity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Forces the local player's own nametag to be eligible in F5 and Freelook mode
 * when "Show Own Nametag" is enabled (LivingEntityRenderer overrides EntityRenderer#hasLabel).
 */
@Mixin(LivingEntityRenderer.class)
public class LivingEntityRendererMixin {
    @Inject(method = "hasLabel(Lnet/minecraft/entity/LivingEntity;D)Z", at = @At("HEAD"), cancellable = true, require = 0)
    private void skyclient$allowSelfNametag(LivingEntity entity, double squaredDistanceToCamera, CallbackInfoReturnable<Boolean> cir) {
        if (!(entity instanceof AbstractClientPlayerEntity player)) return;
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc == null || mc.player != player || mc.options == null) return;
        if (mc.options.hudHidden || player.isInvisible()) return;
        FreelookModule freelook = ModuleManager.getInstance().get(FreelookModule.class);
        boolean inFreelook = freelook != null && freelook.isFreelooking();
        boolean inThirdPerson = mc.options.getPerspective() != Perspective.FIRST_PERSON;
        if (!inThirdPerson && !inFreelook) return;
        NametagsModule nametags = ModuleManager.getInstance().get(NametagsModule.class);
        if (nametags != null && nametags.shouldShowOwnNametag()) {
            cir.setReturnValue(true);
        }
    }
}
