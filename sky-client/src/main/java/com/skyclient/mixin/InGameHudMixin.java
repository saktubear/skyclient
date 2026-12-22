package com.skyclient.mixin;

import com.skyclient.core.ModuleManager;
import com.skyclient.hud.HudElement;
import com.skyclient.hud.HudManager;
import com.skyclient.modules.general.ScoreboardPositionModule;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.hud.InGameHud;
import net.minecraft.client.render.RenderTickCounter;
import net.minecraft.scoreboard.ScoreboardObjective;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Applies custom Scoreboard positioning/scaling and prevents duplicate vanilla
 * status effect icons when Sky Client's Potion Effects HUD is active.
 */
@Mixin(InGameHud.class)
public class InGameHudMixin {
    @Unique
    private boolean skyclient$scoreboardPushed = false;

    @Inject(
        method = "renderScoreboardSidebar(Lnet/minecraft/client/gui/DrawContext;Lnet/minecraft/scoreboard/ScoreboardObjective;)V",
        at = @At("HEAD"),
        cancellable = true
    )
    private void skyclient$scoreboardPre(DrawContext context, ScoreboardObjective objective, CallbackInfo ci) {
        skyclient$scoreboardPushed = false;
        ScoreboardPositionModule sb = ModuleManager.getInstance().get(ScoreboardPositionModule.class);
        if (sb != null && sb.isEnabled()) {
            if (sb.hideScoreboard.getValue()) {
                ci.cancel();
                return;
            }
            context.getMatrices().pushMatrix();
            float s = sb.scale.getFloatValue();
            int w = context.getScaledWindowWidth();
            int h = context.getScaledWindowHeight();
            context.getMatrices().translate(sb.offsetX.getFloatValue() + w * (1.0f - s), sb.offsetY.getFloatValue() + h * 0.5f * (1.0f - s));
            context.getMatrices().scale(s, s);
            skyclient$scoreboardPushed = true;
        }
    }

    @Inject(
        method = "renderScoreboardSidebar(Lnet/minecraft/client/gui/DrawContext;Lnet/minecraft/scoreboard/ScoreboardObjective;)V",
        at = @At("RETURN")
    )
    private void skyclient$scoreboardPost(DrawContext context, ScoreboardObjective objective, CallbackInfo ci) {
        if (skyclient$scoreboardPushed) {
            context.getMatrices().popMatrix();
            skyclient$scoreboardPushed = false;
        }
    }

    @Inject(method = "renderStatusEffectOverlay", at = @At("HEAD"), cancellable = true)
    private void skyclient$hideVanillaPotions(DrawContext context, RenderTickCounter tickCounter, CallbackInfo ci) {
        HudElement potions = HudManager.getInstance().getById("potions");
        if (potions != null && potions.shouldRender()) {
            ci.cancel();
        }
    }
}
