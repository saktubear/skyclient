package com.skyclient.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.skyclient.core.ModuleManager;
import com.skyclient.modules.visuals.FullbrightModule;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.option.GameOptions;
import net.minecraft.client.option.SimpleOption;
import net.minecraft.client.render.LightmapTextureManager;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/**
 * Overrides gamma during LightmapTextureManager#update via @WrapOperation
 * so it chains cleanly alongside Sodium/Iris/ImmediatelyFast without mutating options.txt.
 */
@Mixin(LightmapTextureManager.class)
public class LightmapTextureManagerMixin {
    @WrapOperation(
        method = "update",
        at = @At(value = "INVOKE", target = "Lnet/minecraft/client/option/SimpleOption;getValue()Ljava/lang/Object;"),
        require = 0
    )
    private Object skyclient$fullbrightGamma(SimpleOption<?> option, Operation<Object> original) {
        Object val = original.call(option);
        if (val instanceof Double) {
            GameOptions opts = MinecraftClient.getInstance().options;
            if (opts != null && option == opts.getGamma()) {
                FullbrightModule fb = ModuleManager.getInstance().get(FullbrightModule.class);
                if (fb != null && fb.isEnabled()) {
                    return fb.gammaBoost.getValue();
                }
            }
        }
        return val;
    }
}
