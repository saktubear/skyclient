package com.skyclient.mixin;

import com.skyclient.modules.general.ScreenshotModule;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.text.ClickEvent;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Screen.class)
public class ScreenMixin {
    @Inject(
            method = "handleClickEvent(Lnet/minecraft/text/ClickEvent;Lnet/minecraft/client/MinecraftClient;Lnet/minecraft/client/gui/screen/Screen;)V",
            at = @At("HEAD"),
            cancellable = true,
            require = 0
    )
    private static void skyclient$handleCustomClick(ClickEvent clickEvent, MinecraftClient client, Screen screen, CallbackInfo ci) {
        if (clickEvent instanceof ClickEvent.Custom custom
                && ScreenshotModule.COPY_ACTION_ID.equals(custom.id())) {
            ScreenshotModule.handleCopyClick(custom.payload(), client);
            ci.cancel();
        }
    }

    @Inject(
            method = "handleBasicClickEvent(Lnet/minecraft/text/ClickEvent;Lnet/minecraft/client/MinecraftClient;Lnet/minecraft/client/gui/screen/Screen;)V",
            at = @At("HEAD"),
            cancellable = true,
            require = 0
    )
    private static void skyclient$handleBasicCustomClick(ClickEvent clickEvent, MinecraftClient client, Screen screen, CallbackInfo ci) {
        if (clickEvent instanceof ClickEvent.Custom custom
                && ScreenshotModule.COPY_ACTION_ID.equals(custom.id())) {
            ScreenshotModule.handleCopyClick(custom.payload(), client);
            ci.cancel();
        }
    }
}
