package com.skyclient.mixin;

import com.skyclient.modules.general.ScreenshotModule;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.ClickEvent;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Screen.class)
public class ScreenMixin {
    @Inject(
        method = "defaultHandleGameClickEvent(Lnet/minecraft/network/chat/ClickEvent;Lnet/minecraft/client/Minecraft;Lnet/minecraft/client/gui/screens/Screen;)V",
        at = @At("HEAD"),
        cancellable = true,
        require = 0
    )
    private static void skyclient$handleScreenshotGameClick(ClickEvent clickEvent, Minecraft mc, Screen screen, CallbackInfo ci) {
        if (clickEvent instanceof ClickEvent.Custom custom && ScreenshotModule.COPY_ACTION_ID.equals(custom.id())) {
            ScreenshotModule.handleCopyClick(custom.payload(), mc);
            ci.cancel();
        }
    }

    @Inject(
        method = "defaultHandleClickEvent(Lnet/minecraft/network/chat/ClickEvent;Lnet/minecraft/client/Minecraft;Lnet/minecraft/client/gui/screens/Screen;)V",
        at = @At("HEAD"),
        cancellable = true,
        require = 0
    )
    private static void skyclient$handleScreenshotCopyClick(ClickEvent clickEvent, Minecraft mc, Screen screen, CallbackInfo ci) {
        if (clickEvent instanceof ClickEvent.Custom custom && ScreenshotModule.COPY_ACTION_ID.equals(custom.id())) {
            ScreenshotModule.handleCopyClick(custom.payload(), mc);
            ci.cancel();
        }
    }
}
