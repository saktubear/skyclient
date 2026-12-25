package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.pvp.FreelookModule;
import com.skyclient.modules.visuals.NametagsModule;
import net.minecraft.client.CameraType;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.world.entity.LivingEntity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Forces the local player's own nametag to be eligible in F5 and Freelook mode
 * when "Show Own Nametag" is enabled (LivingEntityRenderer overrides EntityRenderer#shouldShowName).
 */
@Mixin(LivingEntityRenderer.class)
public class LivingEntityRendererMixin {
    @Inject(method = "shouldShowName(Lnet/minecraft/world/entity/LivingEntity;D)Z", at = @At("HEAD"), cancellable = true, require = 0)
    private void skyclient$allowSelfNametag(LivingEntity entity, double squaredDistanceToCamera, CallbackInfoReturnable<Boolean> cir) {
        if (!(entity instanceof AbstractClientPlayer player)) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.player != player || mc.options == null) return;
        if (mc.gui == null || mc.gui.hud == null || mc.gui.hud.isHidden() || player.isInvisible()) return;
        FreelookModule freelook = ModuleManager.getInstance().get(FreelookModule.class);
        boolean inFreelook = freelook != null && freelook.isFreelooking();
        boolean inThirdPerson = mc.options.getCameraType() != CameraType.FIRST_PERSON;
        if (!inThirdPerson && !inFreelook) return;
        NametagsModule nametags = ModuleManager.getInstance().get(NametagsModule.class);
        if (nametags != null && nametags.shouldShowOwnNametag()) {
            cir.setReturnValue(true);
        }
    }
}
