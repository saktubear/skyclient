package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.modules.general.ScoreboardPositionModule;
import com.skyclient.modules.hud.HudFeatureModule;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.Hud;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Hud.class)
public class HudMixin {
    @Unique
    private boolean skyclient$scoreboardPushed = false;

    @Inject(
        method = "extractScoreboardSidebar(Lnet/minecraft/client/gui/GuiGraphicsExtractor;Lnet/minecraft/client/DeltaTracker;)V",
        at = @At("HEAD"),
        cancellable = true
    )
    private void skyclient$scoreboardPre(GuiGraphicsExtractor ctx, DeltaTracker deltaTracker, CallbackInfo ci) {
        skyclient$scoreboardPushed = false;
        ScoreboardPositionModule sb = ModuleManager.getInstance().get(ScoreboardPositionModule.class);
        if (sb != null && sb.isEnabled()) {
            if (sb.hideScoreboard.getValue()) {
                ci.cancel();
                return;
            }
            ctx.pose().pushMatrix();
            float s = sb.scale.getFloatValue();
            int w = ctx.guiWidth();
            int h = ctx.guiHeight();
            ctx.pose().translate(sb.offsetX.getFloatValue() + w * (1.0f - s), sb.offsetY.getFloatValue() + h * 0.5f * (1.0f - s));
            ctx.pose().scale(s, s);
            skyclient$scoreboardPushed = true;
        }
    }

    @Inject(
        method = "extractScoreboardSidebar(Lnet/minecraft/client/gui/GuiGraphicsExtractor;Lnet/minecraft/client/DeltaTracker;)V",
        at = @At("RETURN")
    )
    private void skyclient$scoreboardPost(GuiGraphicsExtractor ctx, DeltaTracker deltaTracker, CallbackInfo ci) {
        if (skyclient$scoreboardPushed) {
            ctx.pose().popMatrix();
            skyclient$scoreboardPushed = false;
        }
    }

    @Inject(
        method = "extractEffects(Lnet/minecraft/client/gui/GuiGraphicsExtractor;Lnet/minecraft/client/DeltaTracker;)V",
        at = @At("HEAD"),
        cancellable = true
    )
    private void skyclient$hideVanillaEffects(GuiGraphicsExtractor ctx, DeltaTracker deltaTracker, CallbackInfo ci) {
        HudFeatureModule potions = ModuleManager.getInstance().getById("potions") instanceof HudFeatureModule h ? h : null;
        if (potions != null && potions.isEnabled()) {
            ci.cancel();
        }
    }
}
