package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.general.ChatPositionModule;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.hud.ChatHud;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Applies custom X/Y translation and scale to ChatHud rendering.
 */
@Mixin(ChatHud.class)
public class ChatHudMixin {
    @Unique
    private boolean skyclient$chatPushed = false;

    @Inject(
        method = "render(Lnet/minecraft/client/gui/DrawContext;Lnet/minecraft/client/font/TextRenderer;IIIZZ)V",
        at = @At("HEAD")
    )
    private void skyclient$chatPre(DrawContext context, TextRenderer textRenderer, int currentTick, int mouseX, int mouseY, boolean focused, boolean bl, CallbackInfo ci) {
        skyclient$chatPushed = false;
        ChatPositionModule chat = ModuleManager.getInstance().get(ChatPositionModule.class);
        if (chat != null && chat.isEnabled()) {
            context.getMatrices().pushMatrix();
            float s = chat.scale.getFloatValue();
            int h = context.getScaledWindowHeight();
            context.getMatrices().translate(chat.offsetX.getFloatValue(), chat.offsetY.getFloatValue() + h * (1.0f - s));
            context.getMatrices().scale(s, s);
            skyclient$chatPushed = true;
        }
    }

    @Inject(
        method = "render(Lnet/minecraft/client/gui/DrawContext;Lnet/minecraft/client/font/TextRenderer;IIIZZ)V",
        at = @At("RETURN")
    )
    private void skyclient$chatPost(DrawContext context, TextRenderer textRenderer, int currentTick, int mouseX, int mouseY, boolean focused, boolean bl, CallbackInfo ci) {
        if (skyclient$chatPushed) {
            context.getMatrices().popMatrix();
            skyclient$chatPushed = false;
        }
    }
}
