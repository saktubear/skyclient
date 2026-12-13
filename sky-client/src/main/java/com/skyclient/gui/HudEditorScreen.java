package com.skyclient.gui;

import com.skyclient.core.ConfigManager;
import com.skyclient.core.ModuleManager;
import com.skyclient.hud.HudElement;
import com.skyclient.hud.HudManager;
import com.skyclient.modules.settings.ClientThemeModule;
import net.minecraft.client.gui.Click;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.input.KeyInput;
import net.minecraft.text.Text;
import org.lwjgl.glfw.GLFW;

import java.util.List;

/**
 * Full-screen live HUD Editor opened with Right Shift.
 * Clean uncluttered canvas with a central "MODS" button, direct drag-to-move,
 * corner/edge drag-to-resize handles, and inline Gear (⚙) + Visibility (👁) icons on every HUD element.
 */
public class HudEditorScreen extends Screen {
    private enum ResizeHandle {
        NONE, NW, NE, SE, SW, E, S
    }

    private HudElement selected = null;
    private HudElement dragging = null;
    private int dragOffsetX = 0;
    private int dragOffsetY = 0;

    private HudElement resizing = null;
    private ResizeHandle resizeHandle = ResizeHandle.NONE;
    private int resizeStartX, resizeStartY, resizeStartW, resizeStartH;
    private float resizeRawW, resizeRawH;

    private boolean snapGuideX = false;
    private boolean snapGuideY = false;
    private int snapXPos = 0;
    private int snapYPos = 0;

    private int modsBtnX, modsBtnY;
    private final int modsBtnW = 128;
    private final int modsBtnH = 34;

    public HudEditorScreen() {
        super(Text.literal("Sky Client HUD Editor"));
    }

    @Override
    protected void init() {
        if (selected == null && !HudManager.getInstance().getElements().isEmpty()) {
            selected = HudManager.getInstance().getElements().get(0);
        }
        recalcCenterControls();
    }

    private void recalcCenterControls() {
        modsBtnX = (this.width - modsBtnW) / 2;
        modsBtnY = (this.height - modsBtnH) / 2;
    }

    @Override
    public boolean shouldPause() {
        return false;
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        recalcCenterControls();
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        int accent = theme != null ? theme.getAccentColor() : UiWidgets.ACCENT_ICE;

        // Clean translucent backdrop
        ctx.fill(0, 0, this.width, this.height, 0x38000000);

        // Optional grid lines
        if (theme != null && theme.snapToGrid.getValue()) {
            int g = Math.max(8, theme.gridSize.getIntValue() * 2);
            for (int gx = g; gx < this.width; gx += g) {
                ctx.fill(gx, 0, gx + 1, this.height, 0x0CFFFFFF);
            }
            for (int gy = g; gy < this.height; gy += g) {
                ctx.fill(0, gy, this.width, gy + 1, 0x0CFFFFFF);
            }
        }

        // Center alignment hairlines
        ctx.fill(this.width / 2, 0, this.width / 2 + 1, this.height, 0x20FFFFFF);
        ctx.fill(0, this.height / 2, this.width, this.height / 2 + 1, 0x20FFFFFF);

        // Active alignment snap guide lines while dragging
        if (dragging != null) {
            if (snapGuideX) ctx.fill(snapXPos, 0, snapXPos + 1, this.height, 0xCCFFFFFF);
            if (snapGuideY) ctx.fill(0, snapYPos, this.width, snapYPos + 1, 0xCCFFFFFF);
        }

        // Render enabled HUD elements
        List<HudElement> elements = HudManager.getInstance().getElements();
        HudElement hoveredEl = findElementAt(mouseX, mouseY);

        for (HudElement el : elements) {
            if (!el.isModuleEnabled()) continue;

            el.render(ctx, this.client, true);

            int rx = el.getRenderX(this.width);
            int ry = el.getRenderY(this.height);
            int rw = el.getScaledWidth();
            int rh = el.getScaledHeight();

            boolean isSel = el == selected;
            boolean isHov = el == hoveredEl || isOverActionToolbar(mouseX, mouseY, rx, ry, rw, rh);

            if (!el.isVisible()) {
                RenderUtils.drawRoundedRect(ctx, rx, ry, rw, rh, 4, 0x55090D16);
                RenderUtils.drawRoundedOutline(ctx, rx, ry, rw, rh, 4, isSel ? 0xFFF43F5E : 0x77F43F5E);
            } else if (isSel) {
                RenderUtils.drawRoundedOutline(ctx, rx - 1, ry - 1, rw + 2, rh + 2, Math.min(8, el.getCornerRadius() + 1), accent);
            } else if (isHov) {
                RenderUtils.drawRoundedOutline(ctx, rx - 1, ry - 1, rw + 2, rh + 2, Math.min(8, el.getCornerRadius() + 1), 0x99E2E8F0);
            }
        }

        // Draw handles + inline settings/visibility action bar on active/hovered element
        HudElement activeOverlay = (resizing != null) ? resizing : (dragging != null ? dragging : (hoveredEl != null ? hoveredEl : selected));
        if (activeOverlay != null && activeOverlay.isModuleEnabled()) {
            drawElementOverlayControls(ctx, activeOverlay, mouseX, mouseY, accent);
        }

        // Central sleek MODS button only (translucent black & grey)
        RenderUtils.drawSoftShadow(ctx, modsBtnX, modsBtnY, modsBtnW, modsBtnH, 7);
        boolean modsHover = UiWidgets.hit(mouseX, mouseY, modsBtnX, modsBtnY, modsBtnW, modsBtnH);
        RenderUtils.drawGlassPanel(ctx, modsBtnX, modsBtnY, modsBtnW, modsBtnH, 7,
                modsHover ? 0xD01C1C20 : 0xA809090B, modsHover ? 0xFFFFFFFF : accent);
        UiWidgets.drawSkyCrest(ctx, modsBtnX + 12, modsBtnY + 7, 20, accent);
        UiWidgets.drawSmoothBold(ctx, this.textRenderer, "MODS", modsBtnX + 44, modsBtnY + 13, UiWidgets.TEXT_PRIMARY, false);

        // Subtle bottom hint
        String menuKeyLabel = (theme != null && !theme.menuKey.isUnbound()) ? theme.menuKey.getDisplayName() : "RSHIFT";
        String hint = "Drag to move  ·  Drag corners or edges to resize  ·  Click Gear for settings  ·  " + menuKeyLabel + " / ESC to close";
        int hw = UiWidgets.smoothWidth(this.textRenderer, hint);
        UiWidgets.drawSmooth(ctx, this.textRenderer, hint, (this.width - hw) / 2, this.height - 14, 0xB0A1A1AA, false);
    }

    private void drawElementOverlayControls(DrawContext ctx, HudElement el, int mouseX, int mouseY, int accent) {
        int rx = el.getRenderX(this.width);
        int ry = el.getRenderY(this.height);
        int rw = el.getScaledWidth();
        int rh = el.getScaledHeight();

        // Corner resize handles
        drawHandleSquare(ctx, rx - 1, ry - 1, accent, UiWidgets.hit(mouseX, mouseY, rx - 5, ry - 5, 9, 9) || resizeHandle == ResizeHandle.NW);
        drawHandleSquare(ctx, rx + rw + 1, ry - 1, accent, UiWidgets.hit(mouseX, mouseY, rx + rw - 4, ry - 5, 9, 9) || resizeHandle == ResizeHandle.NE);
        drawHandleSquare(ctx, rx + rw + 1, ry + rh + 1, accent, UiWidgets.hit(mouseX, mouseY, rx + rw - 4, ry + rh - 4, 9, 9) || resizeHandle == ResizeHandle.SE);
        drawHandleSquare(ctx, rx - 1, ry + rh + 1, accent, UiWidgets.hit(mouseX, mouseY, rx - 5, ry + rh - 4, 9, 9) || resizeHandle == ResizeHandle.SW);

        // Edge resize handles
        int ex = rx + rw + 1;
        int ey = ry + rh / 2;
        boolean eHov = UiWidgets.hit(mouseX, mouseY, ex - 4, ey - 5, 9, 10) || resizeHandle == ResizeHandle.E;
        RenderUtils.drawRoundedRect(ctx, ex - 1, ey - 4, 3, 8, 1, eHov ? 0xFFFFFFFF : accent);

        int sx = rx + rw / 2;
        int sy = ry + rh + 1;
        boolean sHov = UiWidgets.hit(mouseX, mouseY, sx - 5, sy - 4, 10, 9) || resizeHandle == ResizeHandle.S;
        RenderUtils.drawRoundedRect(ctx, sx - 4, sy - 1, 8, 3, 1, sHov ? 0xFFFFFFFF : accent);

        // Per-element inline action bar: [Gear Settings] [Visibility Eye]
        if (dragging == null && resizing == null) {
            int barX = getActionBarX(rx, rw);
            int barY = getActionBarY(ry, rh);

            boolean gearHov = UiWidgets.hit(mouseX, mouseY, barX, barY, 15, 14);
            RenderUtils.drawRoundedRect(ctx, barX, barY, 15, 14, 3, gearHov ? accent : 0xCC09090B);
            RenderUtils.drawRoundedOutline(ctx, barX, barY, 15, 14, 3, gearHov ? 0xFFFFFFFF : accent);
            UiWidgets.drawGearIcon(ctx, barX + 7, barY + 7, gearHov ? 0xFF09090B : 0xFFF4F4F5);

            int eyeX = barX + 17;
            boolean eyeHov = UiWidgets.hit(mouseX, mouseY, eyeX, barY, 15, 14);
            RenderUtils.drawRoundedRect(ctx, eyeX, barY, 15, 14, 3, eyeHov ? 0xCC27272A : 0xCC09090B);
            RenderUtils.drawRoundedOutline(ctx, eyeX, barY, 15, 14, 3, eyeHov ? 0xFFFFFFFF : UiWidgets.BORDER_SUBTLE);
            UiWidgets.drawEyeIcon(ctx, eyeX + 7, barY + 7, el.isVisible(), el.isVisible() ? UiWidgets.TEXT_PRIMARY : 0xFFF43F5E);

            if (gearHov) {
                drawMicroTooltip(ctx, barX, barY - 14, "Settings & Background");
            } else if (eyeHov) {
                drawMicroTooltip(ctx, eyeX, barY - 14, el.isVisible() ? "Hide Element" : "Show Element");
            }
        }

        // Live scale badge while resizing
        if (resizing == el) {
            String badge = Math.abs(el.getScaleX() - el.getScaleY()) < 0.03f
                    ? String.format("%.2fx", el.getScaleX())
                    : String.format("%.2fx · %.2fx", el.getScaleX(), el.getScaleY());
            int bw = UiWidgets.smoothWidth(this.textRenderer, badge) + 8;
            int bx = Math.max(4, Math.min(this.width - bw - 4, rx));
            int by = (ry >= 18) ? (ry - 16) : (ry + rh + 5);
            RenderUtils.drawRoundedRect(ctx, bx, by, bw, 13, 4, 0xCC09090B);
            RenderUtils.drawRoundedOutline(ctx, bx, by, bw, 13, 4, accent);
            UiWidgets.drawSmooth(ctx, this.textRenderer, badge, bx + 4, by + 3, UiWidgets.ACCENT_ICE_SOFT, false);
        }
    }

    private void drawMicroTooltip(DrawContext ctx, int x, int y, String text) {
        int tw = UiWidgets.smoothWidth(this.textRenderer, text) + 8;
        int tx = Math.max(4, Math.min(this.width - tw - 4, x));
        int ty = Math.max(4, y);
        RenderUtils.drawRoundedRect(ctx, tx, ty, tw, 13, 3, 0xD809090B);
        RenderUtils.drawRoundedOutline(ctx, tx, ty, tw, 13, 3, UiWidgets.BORDER_SUBTLE);
        UiWidgets.drawSmooth(ctx, this.textRenderer, text, tx + 4, ty + 3, UiWidgets.TEXT_PRIMARY, false);
    }

    private void drawHandleSquare(DrawContext ctx, int cx, int cy, int accent, boolean hovered) {
        int fill = hovered ? 0xFFFFFFFF : accent;
        RenderUtils.drawRoundedRect(ctx, cx - 3, cy - 3, 6, 6, 2, 0xFF09090B);
        RenderUtils.drawRoundedRect(ctx, cx - 2, cy - 2, 4, 4, 2, fill);
    }

    private int getActionBarX(int rx, int rw) {
        return Math.max(2, Math.min(this.width - 34, rx + rw - 32));
    }

    private int getActionBarY(int ry, int rh) {
        return (ry >= 20) ? (ry - 17) : Math.min(this.height - 16, ry + rh + 4);
    }

    private boolean isOverActionToolbar(double mx, double my, int rx, int ry, int rw, int rh) {
        int bx = getActionBarX(rx, rw);
        int by = getActionBarY(ry, rh);
        return UiWidgets.hit(mx, my, bx - 2, by - 2, 36, 18);
    }

    private HudElement findElementAt(double mx, double my) {
        List<HudElement> elements = HudManager.getInstance().getElements();
        for (int i = elements.size() - 1; i >= 0; i--) {
            HudElement el = elements.get(i);
            if (!el.isModuleEnabled()) continue;
            int rx = el.getRenderX(this.width);
            int ry = el.getRenderY(this.height);
            int rw = el.getScaledWidth();
            int rh = el.getScaledHeight();
            if (UiWidgets.hit(mx, my, rx - 4, ry - 4, rw + 8, rh + 8) || isOverActionToolbar(mx, my, rx, ry, rw, rh)) {
                return el;
            }
        }
        return null;
    }

    private ResizeHandle hitHandle(double mx, double my, HudElement el) {
        int rx = el.getRenderX(this.width);
        int ry = el.getRenderY(this.height);
        int rw = el.getScaledWidth();
        int rh = el.getScaledHeight();

        if (UiWidgets.hit(mx, my, rx - 5, ry - 5, 9, 9)) return ResizeHandle.NW;
        if (UiWidgets.hit(mx, my, rx + rw - 4, ry - 5, 9, 9)) return ResizeHandle.NE;
        if (UiWidgets.hit(mx, my, rx + rw - 4, ry + rh - 4, 9, 9)) return ResizeHandle.SE;
        if (UiWidgets.hit(mx, my, rx - 5, ry + rh - 4, 9, 9)) return ResizeHandle.SW;
        if (UiWidgets.hit(mx, my, rx + rw - 3, ry + rh / 2 - 5, 9, 10)) return ResizeHandle.E;
        if (UiWidgets.hit(mx, my, rx + rw / 2 - 5, ry + rh - 3, 10, 9)) return ResizeHandle.S;
        return ResizeHandle.NONE;
    }

    @Override
    public boolean mouseClicked(Click click, boolean doubled) {
        double mx = click.x();
        double my = click.y();
        if (click.button() != 0) {
            ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
            if (theme != null && theme.menuKey.getValue() <= -100 && (-theme.menuKey.getValue() - 100) == click.button()) {
                theme.menuKey.suppressBriefly();
                close();
                return true;
            }
            return super.mouseClicked(click, doubled);
        }

        // 1. Center MODS button -> Opens SkyClientMenuScreen
        if (UiWidgets.hit(mx, my, modsBtnX, modsBtnY, modsBtnW, modsBtnH)) {
            if (this.client != null) {
                this.client.setScreen(new SkyClientMenuScreen(this));
            }
            return true;
        }

        // 2. Check inline Gear (⚙) & Visibility (👁) buttons on hovered/selected element
        HudElement hoveredEl = findElementAt(mx, my);
        HudElement actionTarget = (hoveredEl != null) ? hoveredEl : selected;
        if (actionTarget != null && actionTarget.isModuleEnabled()) {
            int rx = actionTarget.getRenderX(this.width);
            int ry = actionTarget.getRenderY(this.height);
            int rw = actionTarget.getScaledWidth();
            int rh = actionTarget.getScaledHeight();
            int barX = getActionBarX(rx, rw);
            int barY = getActionBarY(ry, rh);

            if (UiWidgets.hit(mx, my, barX, barY, 15, 14)) {
                selected = actionTarget;
                if (this.client != null) {
                    this.client.setScreen(new SkyClientMenuScreen(this, actionTarget));
                }
                return true;
            }
            if (UiWidgets.hit(mx, my, barX + 17, barY, 15, 14)) {
                selected = actionTarget;
                actionTarget.setVisible(!actionTarget.isVisible());
                ConfigManager.getInstance().save();
                return true;
            }
        }

        // 3. Check resize handle hit on selected / hovered element
        if (actionTarget != null && actionTarget.isModuleEnabled()) {
            ResizeHandle handle = hitHandle(mx, my, actionTarget);
            if (handle != ResizeHandle.NONE) {
                selected = actionTarget;
                resizing = actionTarget;
                resizeHandle = handle;
                resizeStartX = actionTarget.getRenderX(this.width);
                resizeStartY = actionTarget.getRenderY(this.height);
                resizeStartW = actionTarget.getScaledWidth();
                resizeStartH = actionTarget.getScaledHeight();
                resizeRawW = Math.max(12f, resizeStartW / Math.max(0.5f, actionTarget.getScaleX()));
                resizeRawH = Math.max(10f, resizeStartH / Math.max(0.5f, actionTarget.getScaleY()));
                return true;
            }
        }

        // 4. Select & drag HUD element body
        List<HudElement> elements = HudManager.getInstance().getElements();
        for (int i = elements.size() - 1; i >= 0; i--) {
            HudElement el = elements.get(i);
            if (!el.isModuleEnabled()) continue;
            int rx = el.getRenderX(this.width);
            int ry = el.getRenderY(this.height);
            if (UiWidgets.hit(mx, my, rx - 3, ry - 3, el.getScaledWidth() + 6, el.getScaledHeight() + 6)) {
                selected = el;
                dragging = el;
                dragOffsetX = (int) mx - rx;
                dragOffsetY = (int) my - ry;
                return true;
            }
        }

        selected = null;
        return super.mouseClicked(click, doubled);
    }

    @Override
    public boolean mouseDragged(Click click, double offsetX, double offsetY) {
        double mx = click.x();
        double my = click.y();

        if (resizing != null && resizeHandle != ResizeHandle.NONE) {
            applyDirectResize(mx, my);
            return true;
        }

        if (dragging != null) {
            int rawX = (int) mx - dragOffsetX;
            int rawY = (int) my - dragOffsetY;
            int w = dragging.getScaledWidth();
            int h = dragging.getScaledHeight();

            ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
            boolean grid = theme != null && theme.snapToGrid.getValue();
            boolean edges = theme == null || theme.snapToEdges.getValue();
            int gSize = theme != null ? Math.max(4, theme.gridSize.getIntValue()) : 8;

            if (grid) {
                rawX = Math.round((float) rawX / gSize) * gSize;
                rawY = Math.round((float) rawY / gSize) * gSize;
            }

            snapGuideX = false;
            snapGuideY = false;
            if (edges) {
                int centerX = this.width / 2 - w / 2;
                int centerY = this.height / 2 - h / 2;
                if (Math.abs(rawX - centerX) <= 5) {
                    rawX = centerX;
                    snapGuideX = true;
                    snapXPos = this.width / 2;
                } else if (rawX <= 6) {
                    rawX = 4;
                    snapGuideX = true;
                    snapXPos = 4;
                } else if (Math.abs((rawX + w) - (this.width - 4)) <= 6) {
                    rawX = this.width - w - 4;
                    snapGuideX = true;
                    snapXPos = this.width - 4;
                }

                if (Math.abs(rawY - centerY) <= 5) {
                    rawY = centerY;
                    snapGuideY = true;
                    snapYPos = this.height / 2;
                } else if (rawY <= 6) {
                    rawY = 4;
                    snapGuideY = true;
                    snapYPos = 4;
                } else if (Math.abs((rawY + h) - (this.height - 4)) <= 6) {
                    rawY = this.height - h - 4;
                    snapGuideY = true;
                    snapYPos = this.height - 4;
                }

                for (HudElement other : HudManager.getInstance().getElements()) {
                    if (other == dragging || !other.shouldRender()) continue;
                    int ox = other.getRenderX(this.width);
                    int oy = other.getRenderY(this.height);
                    if (!snapGuideX && Math.abs(rawX - ox) <= 4) {
                        rawX = ox;
                        snapGuideX = true;
                        snapXPos = ox;
                    }
                    if (!snapGuideY && Math.abs(rawY - oy) <= 4) {
                        rawY = oy;
                        snapGuideY = true;
                        snapYPos = oy;
                    }
                }
            }

            dragging.setScreenPosition(rawX, rawY, this.width, this.height);
            return true;
        }
        return super.mouseDragged(click, offsetX, offsetY);
    }

    private void applyDirectResize(double mx, double my) {
        if (resizeHandle == ResizeHandle.E) {
            float targetW = Math.max(12f, (float) (mx - resizeStartX));
            resizing.setScaleX(clampScale(targetW / resizeRawW));
            resizing.setScreenPosition(resizeStartX, resizeStartY, this.width, this.height);
            return;
        }
        if (resizeHandle == ResizeHandle.S) {
            float targetH = Math.max(10f, (float) (my - resizeStartY));
            resizing.setScaleY(clampScale(targetH / resizeRawH));
            resizing.setScreenPosition(resizeStartX, resizeStartY, this.width, this.height);
            return;
        }

        int anchorRight = resizeStartX + resizeStartW;
        int anchorBottom = resizeStartY + resizeStartH;

        float targetW = switch (resizeHandle) {
            case SE, NE -> Math.max(12f, (float) (mx - resizeStartX));
            case SW, NW -> Math.max(12f, (float) (anchorRight - mx));
            default -> resizeStartW;
        };
        float targetH = switch (resizeHandle) {
            case SE, SW -> Math.max(10f, (float) (my - resizeStartY));
            case NE, NW -> Math.max(10f, (float) (anchorBottom - my));
            default -> resizeStartH;
        };

        float uniform = clampScale(Math.max(targetW / resizeRawW, targetH / resizeRawH));
        resizing.setScaleX(uniform);
        resizing.setScaleY(uniform);

        int newW = resizing.getScaledWidth();
        int newH = resizing.getScaledHeight();
        int newX = switch (resizeHandle) {
            case NW, SW -> anchorRight - newW;
            default -> resizeStartX;
        };
        int newY = switch (resizeHandle) {
            case NW, NE -> anchorBottom - newH;
            default -> resizeStartY;
        };
        resizing.setScreenPosition(newX, newY, this.width, this.height);
    }

    private static float clampScale(float v) {
        return Math.max(0.5f, Math.min(2.5f, v));
    }

    @Override
    public boolean mouseReleased(Click click) {
        dragging = null;
        resizing = null;
        resizeHandle = ResizeHandle.NONE;
        snapGuideX = false;
        snapGuideY = false;
        ConfigManager.getInstance().save();
        return super.mouseReleased(click);
    }

    @Override
    public boolean mouseScrolled(double mouseX, double mouseY, double horizontalAmount, double verticalAmount) {
        HudElement target = findElementAt(mouseX, mouseY);
        if (target != null) {
            selected = target;
            float delta = (float) verticalAmount * 0.08f;
            target.setScaleX(target.getScaleX() + delta);
            target.setScaleY(target.getScaleY() + delta);
            return true;
        }
        return super.mouseScrolled(mouseX, mouseY, horizontalAmount, verticalAmount);
    }

    @Override
    public boolean keyPressed(KeyInput input) {
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        int menuKeyCode = theme != null ? theme.menuKey.getValue() : GLFW.GLFW_KEY_RIGHT_SHIFT;
        if (input.key() == GLFW.GLFW_KEY_ESCAPE || (menuKeyCode > 0 && input.key() == menuKeyCode)) {
            if (theme != null) theme.menuKey.suppressBriefly();
            close();
            return true;
        }
        if (selected != null) {
            int dx = 0, dy = 0;
            if (input.key() == GLFW.GLFW_KEY_LEFT) dx = -1;
            else if (input.key() == GLFW.GLFW_KEY_RIGHT) dx = 1;
            else if (input.key() == GLFW.GLFW_KEY_UP) dy = -1;
            else if (input.key() == GLFW.GLFW_KEY_DOWN) dy = 1;
            if (dx != 0 || dy != 0) {
                selected.setScreenPosition(selected.getRenderX(this.width) + dx, selected.getRenderY(this.height) + dy, this.width, this.height);
                return true;
            }
        }
        return super.keyPressed(input);
    }

    @Override
    public void close() {
        ConfigManager.getInstance().save();
        super.close();
    }
}
