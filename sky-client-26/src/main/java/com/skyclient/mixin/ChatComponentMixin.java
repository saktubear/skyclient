package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.general.ChatPositionModule;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.ChatComponent;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ChatComponent.class)
public class ChatComponentMixin {
    @Unique
    private boolean skyclient$chatPushed = false;

    @Inject(
        method = "extractRenderState(Lnet/minecraft/client/gui/GuiGraphicsExtractor;Lnet/minecraft/client/gui/Font;IIILnet/minecraft/client/gui/components/ChatComponent$DisplayMode;Z)V",
        at = @At("HEAD")
    )
    private void skyclient$chatPre(GuiGraphicsExtractor ctx, Font font, int currentTick, int mouseX, int mouseY, ChatComponent.DisplayMode displayMode, boolean focused, CallbackInfo ci) {
        skyclient$chatPushed = false;
        ChatPositionModule chat = ModuleManager.getInstance().get(ChatPositionModule.class);
        if (chat != null && chat.isEnabled()) {
            ctx.pose().pushMatrix();
            float s = chat.scale.getFloatValue();
            int h = ctx.guiHeight();
            ctx.pose().translate(chat.offsetX.getFloatValue(), chat.offsetY.getFloatValue() + h * (1.0f - s));
            ctx.pose().scale(s, s);
            skyclient$chatPushed = true;
        }
    }

    @Inject(
        method = "extractRenderState(Lnet/minecraft/client/gui/GuiGraphicsExtractor;Lnet/minecraft/client/gui/Font;IIILnet/minecraft/client/gui/components/ChatComponent$DisplayMode;Z)V",
        at = @At("RETURN")
    )
    private void skyclient$chatPost(GuiGraphicsExtractor ctx, Font font, int currentTick, int mouseX, int mouseY, ChatComponent.DisplayMode displayMode, boolean focused, CallbackInfo ci) {
        if (skyclient$chatPushed) {
            ctx.pose().popMatrix();
            skyclient$chatPushed = false;
        }
    }
}
