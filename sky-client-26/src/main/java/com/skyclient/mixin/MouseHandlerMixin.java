package com.skyclient.mixin;

import com.mojang.blaze3d.platform.InputConstants;
import com.skyclient.core.ModuleManager;
import com.skyclient.core.setting.KeybindSetting;
import com.skyclient.hud.HudManager;
import com.skyclient.hud.elements.CpsHudElement;
import com.skyclient.modules.pvp.ZoomModule;
import net.minecraft.client.Minecraft;
import net.minecraft.client.MouseHandler;
import net.minecraft.client.input.MouseButtonInfo;
import net.minecraft.client.player.LocalPlayer;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(MouseHandler.class)
public class MouseHandlerMixin {
    @Shadow
    @Final
    private Minecraft minecraft;

    @Inject(method = "onButton(JLnet/minecraft/client/input/MouseButtonInfo;I)V", at = @At("HEAD"))
    private void skyclient$onMouseButton(long window, MouseButtonInfo info, int action, CallbackInfo ci) {
        int btn = info.button();
        KeybindSetting.updateMouseButtonState(btn, action);
        if (action != InputConstants.PRESS || minecraft.gui.screen() != null) return;
        CpsHudElement cps = (CpsHudElement) HudManager.getInstance().getById("cps");
        if (cps == null) return;
        if (btn == InputConstants.MOUSE_BUTTON_LEFT) {
            cps.recordLeftClick();
        } else if (btn == InputConstants.MOUSE_BUTTON_RIGHT) {
            cps.recordRightClick();
        }
    }

    @Inject(method = "onScroll(JDD)V", at = @At("HEAD"), cancellable = true)
    private void skyclient$scrollZoom(long window, double horizontal, double vertical, CallbackInfo ci) {
        if (minecraft.gui.screen() != null) return;
        ZoomModule zoom = ModuleManager.getInstance().get(ZoomModule.class);
        if (zoom != null && zoom.handleScroll(vertical)) {
            ci.cancel();
        }
    }

    @Redirect(
        method = "turnPlayer(D)V",
        at = @At(value = "INVOKE", target = "Lnet/minecraft/client/player/LocalPlayer;turn(DD)V"),
        require = 0
    )
    private void skyclient$scaleZoomSensitivity(LocalPlayer player, double deltaX, double deltaY) {
        ZoomModule zoom = ModuleManager.getInstance().get(ZoomModule.class);
        if (zoom != null) {
            double mult = zoom.getSensitivityMultiplier();
            player.turn(deltaX * mult, deltaY * mult);
        } else {
            player.turn(deltaX, deltaY);
        }
    }
}
