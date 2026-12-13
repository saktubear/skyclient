package com.skyclient.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.skyclient.core.ModuleManager;
import com.skyclient.hud.HudManager;
import com.skyclient.hud.elements.CpsHudElement;
import com.skyclient.modules.pvp.ZoomModule;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.Mouse;
import net.minecraft.client.input.MouseInput;
import net.minecraft.client.network.ClientPlayerEntity;
import org.lwjgl.glfw.GLFW;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Hooks Mouse for event-driven CPS counting, scroll-wheel zoom adjustment,
 * and @WrapOperation sensitivity scaling compatible with Zoomify and Freelook.
 */
@Mixin(Mouse.class)
public class MouseMixin {
    @Shadow
    @Final
    private MinecraftClient client;

    @Inject(method = "onMouseButton", at = @At("HEAD"))
    private void skyclient$recordCps(long window, MouseInput input, int action, CallbackInfo ci) {
        if (action != GLFW.GLFW_PRESS || client.currentScreen != null) return;
        CpsHudElement cps = (CpsHudElement) HudManager.getInstance().getById("cps");
        if (cps == null) return;
        if (input.button() == GLFW.GLFW_MOUSE_BUTTON_LEFT) {
            cps.recordLeftClick();
        } else if (input.button() == GLFW.GLFW_MOUSE_BUTTON_RIGHT) {
            cps.recordRightClick();
        }
    }

    @Inject(method = "onMouseScroll", at = @At("HEAD"), cancellable = true)
    private void skyclient$scrollZoom(long window, double horizontal, double vertical, CallbackInfo ci) {
        if (client.currentScreen != null) return;
        ZoomModule zoom = ModuleManager.getInstance().get(ZoomModule.class);
        if (zoom != null && zoom.handleScroll(vertical)) {
            ci.cancel();
        }
    }

    @WrapOperation(
        method = "updateMouse",
        at = @At(value = "INVOKE", target = "Lnet/minecraft/client/network/ClientPlayerEntity;changeLookDirection(DD)V"),
        require = 0
    )
    private void skyclient$scaleZoomSensitivity(ClientPlayerEntity player, double deltaX, double deltaY, Operation<Void> original) {
        ZoomModule zoom = ModuleManager.getInstance().get(ZoomModule.class);
        if (zoom != null) {
            double mult = zoom.getSensitivityMultiplier();
            original.call(player, deltaX * mult, deltaY * mult);
        } else {
            original.call(player, deltaX, deltaY);
        }
    }
}
