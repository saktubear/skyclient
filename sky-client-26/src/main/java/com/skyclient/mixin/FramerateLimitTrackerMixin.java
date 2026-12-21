package com.skyclient.mixin;

import com.mojang.blaze3d.platform.FramerateLimitTracker;
import com.skyclient.core.ModuleManager;
import com.skyclient.modules.performance.UnfocusedFpsModule;
import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(FramerateLimitTracker.class)
public class FramerateLimitTrackerMixin {
    @Inject(method = "getFramerateLimit()I", at = @At("RETURN"), cancellable = true)
    private void skyclient$limitUnfocusedFps(CallbackInfoReturnable<Integer> cir) {
        UnfocusedFpsModule mod = ModuleManager.getInstance().get(UnfocusedFpsModule.class);
        if (mod != null && mod.isEnabled()) {
            Minecraft mc = Minecraft.getInstance();
            if (mc != null && !mc.isWindowActive()) {
                cir.setReturnValue(Math.min(cir.getReturnValue(), mod.unfocusedLimit.getIntValue()));
            }
        }
    }
}
