package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.general.ScreenshotModule;
import net.minecraft.client.util.ScreenshotRecorder;
import net.minecraft.text.Text;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

import java.util.function.Consumer;

@Mixin(ScreenshotRecorder.class)
public class ScreenshotRecorderMixin {
    @ModifyVariable(
            method = "saveScreenshot(Ljava/io/File;Ljava/lang/String;Lnet/minecraft/client/gl/Framebuffer;ILjava/util/function/Consumer;)V",
            at = @At("HEAD"),
            argsOnly = true,
            ordinal = 0
    )
    private static Consumer<Text> skyclient$wrapScreenshotMessage(Consumer<Text> original) {
        if (original == null) return null;
        ScreenshotModule mod = ModuleManager.getInstance().get(ScreenshotModule.class);
        if (mod == null || !mod.isEnabled()) return original;
        return text -> original.accept(mod.decorateScreenshotMessage(text));
    }
}
