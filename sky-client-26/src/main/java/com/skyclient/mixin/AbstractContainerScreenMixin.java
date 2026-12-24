package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.general.ShulkerTooltipModule;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.world.inventory.Slot;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Renders the visual 9x3 Shulker Box preview grid directly in AbstractContainerScreen
 * while hovering a shulker box and holding Right Shift (replacing the vanilla text tooltip).
 */
@Mixin(AbstractContainerScreen.class)
public abstract class AbstractContainerScreenMixin {
    @Shadow
    protected Slot hoveredSlot;

    @Inject(method = "extractTooltip", at = @At("HEAD"), cancellable = true, require = 0)
    private void skyclient$renderShulkerPreview(GuiGraphicsExtractor context, int x, int y, CallbackInfo ci) {
        ShulkerTooltipModule shulker = ModuleManager.getInstance().get(ShulkerTooltipModule.class);
        if (shulker != null && shulker.renderForSlot(this.hoveredSlot, context, x, y)) {
            ci.cancel();
        }
    }
}
