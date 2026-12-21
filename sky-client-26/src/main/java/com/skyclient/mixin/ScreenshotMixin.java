package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.general.ScreenshotModule;
import net.minecraft.client.Screenshot;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

import java.util.function.Consumer;

@Mixin(Screenshot.class)
public class ScreenshotMixin {
    @ModifyVariable(
        method = "grab(Ljava/io/File;Ljava/lang/String;Lcom/mojang/blaze3d/pipeline/RenderTarget;ILjava/util/function/Consumer;)V",
        at = @At("HEAD"),
        argsOnly = true,
        ordinal = 0
    )
    private static Consumer<Component> skyclient$wrapScreenshotMessageConsumer(Consumer<Component> original) {
        if (original == null) return null;
        return message -> {
            ScreenshotModule mod = ModuleManager.getInstance().get(ScreenshotModule.class);
            Component decorated = (mod != null && mod.isEnabled()) ? mod.decorateScreenshotMessage(message) : message;
            original.accept(decorated);
        };
    }
}
