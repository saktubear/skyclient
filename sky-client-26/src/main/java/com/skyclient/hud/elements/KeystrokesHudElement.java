package com.skyclient.hud.elements;

import com.skyclient.core.ModuleManager;
import com.skyclient.gui.RenderUtils;
import com.skyclient.hud.HudAlignment;
import com.skyclient.hud.HudElement;
import com.skyclient.modules.pvp.ToggleSprintModule;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;

public class KeystrokesHudElement extends HudElement {
    private boolean showMouseButtons = true;
    private boolean showSpacebar = true;
    private boolean showShiftSprint = true;

    public KeystrokesHudElement() {
        super("keystrokes", "Keystrokes", "keystrokes", 0.89, 0.45, true);
        configureDefaults(1.0f, 1.0f, 0.55f, 4, HudAlignment.CENTER);
    }

    public void setShowMouseButtons(boolean v) { this.showMouseButtons = v; markDirty(); }
    public void setShowSpacebar(boolean v) { this.showSpacebar = v; markDirty(); }
    public void setShowShiftSprint(boolean v) { this.showShiftSprint = v; markDirty(); }

    @Override
    protected void refreshCache(Minecraft mc, boolean editorPreview) {
        cachedWidth = 76;
        int h = 50; // W + ASD (2 rows of 24 + 2 gap)
        if (showMouseButtons) h += 24;
        if (showSpacebar) h += 16;
        if (showShiftSprint) h += 18;
        cachedHeight = h;
    }

    @Override
    protected void drawCached(GuiGraphicsExtractor ctx, Minecraft mc, boolean editorPreview) {
        int keySize = 24;
        int gap = 2;
        int y = 0;

        boolean w = editorPreview || mc.options.keyUp.isDown();
        boolean a = mc.options.keyLeft.isDown();
        boolean s = mc.options.keyDown.isDown();
        boolean d = mc.options.keyRight.isDown();
        boolean lmb = editorPreview || mc.options.keyAttack.isDown();
        boolean rmb = mc.options.keyUse.isDown();
        boolean space = mc.options.keyJump.isDown();
        boolean shift = mc.options.keyShift.isDown();
        ToggleSprintModule ts = ModuleManager.getInstance().get(ToggleSprintModule.class);
        boolean sprint = (mc.player != null && mc.player.isSprinting()) || (ts != null && ts.isEnabled() && ts.isSprintToggled());

        Font tr = mc.font;
        // Row 1: W
        drawKey(ctx, tr, "W", keySize + gap, y, keySize, keySize, w);
        y += keySize + gap;
        // Row 2: A S D
        drawKey(ctx, tr, "A", 0, y, keySize, keySize, a);
        drawKey(ctx, tr, "S", keySize + gap, y, keySize, keySize, s);
        drawKey(ctx, tr, "D", (keySize + gap) * 2, y, keySize, keySize, d);
        y += keySize + gap;

        int fullW = keySize * 3 + gap * 2;
        if (showMouseButtons) {
            int mw = (fullW - gap) / 2;
            CpsHudElement cps = (CpsHudElement) com.skyclient.hud.HudManager.getInstance().getById("cps");
            String lSub = editorPreview ? "12 CPS" : ((cps != null ? cps.getLeftCps() : 0) + " CPS");
            String rSub = editorPreview ? "8 CPS" : ((cps != null ? cps.getRightCps() : 0) + " CPS");
            drawMouseKey(ctx, tr, "LMB", lSub, 0, y, mw, 22, lmb);
            drawMouseKey(ctx, tr, "RMB", rSub, mw + gap, y, fullW - mw - gap, 22, rmb);
            y += 22 + gap;
        }
        if (showSpacebar) {
            drawKey(ctx, tr, "-----", 0, y, fullW, 14, space);
            y += 14 + gap;
        }
        if (showShiftSprint) {
            int hw = (fullW - gap) / 2;
            drawKey(ctx, tr, "SHIFT", 0, y, hw, 16, shift);
            drawKey(ctx, tr, "SPRINT", hw + gap, y, fullW - hw - gap, 16, sprint);
        }
    }

    private void drawKey(GuiGraphicsExtractor ctx, Font tr, String label, int x, int y, int w, int h, boolean pressed) {
        int r = getCornerRadius();
        int bg = pressed ? resolveAccentColor() : resolveBackgroundColor();
        if ((bg >>> 24) > 0) {
            RenderUtils.drawRoundedRect(ctx, x, y, w, h, r, bg);
        }
        if (isShowBorder()) {
            RenderUtils.drawRoundedOutline(ctx, x, y, w, h, r, RenderUtils.withAlpha(getBorderColor(), getOpacity()));
        }
        int textCol = pressed ? RenderUtils.withAlpha(0x0B0F17, getOpacity()) : resolveTextColor();
        int tx = x + (w - tr.width(label)) / 2;
        int ty = y + (h - tr.lineHeight) / 2 + 1;
        ctx.text(tr, label, tx, ty, textCol, !pressed && useDropShadow());
    }

    private void drawMouseKey(GuiGraphicsExtractor ctx, Font tr, String label, String sub, int x, int y, int w, int h, boolean pressed) {
        int r = getCornerRadius();
        int bg = pressed ? resolveAccentColor() : resolveBackgroundColor();
        if ((bg >>> 24) > 0) {
            RenderUtils.drawRoundedRect(ctx, x, y, w, h, r, bg);
        }
        if (isShowBorder()) {
            RenderUtils.drawRoundedOutline(ctx, x, y, w, h, r, RenderUtils.withAlpha(getBorderColor(), getOpacity()));
        }
        int textCol = pressed ? RenderUtils.withAlpha(0x0B0F17, getOpacity()) : resolveTextColor();
        int tx = x + (w - tr.width(label)) / 2;
        ctx.text(tr, label, tx, y + 3, textCol, !pressed && useDropShadow());
        int subCol = pressed ? RenderUtils.withAlpha(0x0F172A, getOpacity()) : RenderUtils.withAlpha(0x94A3B8, getOpacity());
        ctx.pose().pushMatrix();
        try {
            ctx.pose().translate(x + w / 2f, y + 13);
            ctx.pose().scale(0.75f, 0.75f);
            int sw = tr.width(sub);
            ctx.text(tr, sub, -sw / 2, 0, subCol, !pressed && useDropShadow());
        } finally {
            ctx.pose().popMatrix();
        }
    }
}
