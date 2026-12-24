package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.general.ShulkerTooltipModule;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.screen.slot.Slot;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Renders the visual 9x3 Shulker Box preview grid directly in HandledScreen
 * while hovering a shulker box and holding Right Shift (replacing the vanilla text tooltip).
 */
@Mixin(HandledScreen.class)
public abstract class HandledScreenMixin {
    @Shadow
    protected Slot focusedSlot;

    @Inject(method = "drawMouseoverTooltip", at = @At("HEAD"), cancellable = true, require = 0)
    private void skyclient$renderShulkerPreview(DrawContext context, int x, int y, CallbackInfo ci) {
        ShulkerTooltipModule shulker = ModuleManager.getInstance().get(ShulkerTooltipModule.class);
        if (shulker != null && shulker.renderForSlot(this.focusedSlot, context, x, y)) {
            ci.cancel();
        }
    }
}
