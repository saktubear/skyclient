package com.skyclient;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

import java.util.function.BooleanSupplier;
import java.util.function.Consumer;

public class SkyMenuScreen extends Screen {
    private static final int PANEL_BG = 0xE6050507;
    private static final int PANEL_BORDER = 0x33FFFFFF;
    private static final int WHITE = 0xFFFFFFFF;
    private static final int YELLOW = 0xFFFFD400;
    private static final int RED = 0xFFEF4444;
    private static final int MUTED = 0xFFA1A1AA;

    public SkyMenuScreen() {
        super(Component.literal("Sky Client"));
    }

    @Override
    protected void init() {
        super.init();
        SkyConfig cfg = SkyConfig.get();

        int colW = 148;
        int rowH = 22;
        int gapX = 8;
        int gapY = 6;
        int totalW = colW * 2 + gapX;
        int startX = (this.width - totalW) / 2;
        int startY = Math.max(46, (this.height - 230) / 2);

        addToggle(startX, startY, colW, rowH, "FPS", () -> cfg.showFps, v -> cfg.showFps = v);
        addToggle(startX + colW + gapX, startY, colW, rowH, "CPS", () -> cfg.showCps, v -> cfg.showCps = v);

        int r1 = startY + rowH + gapY;
        addToggle(startX, r1, colW, rowH, "Coordinates", () -> cfg.showCoords, v -> cfg.showCoords = v);
        addToggle(startX + colW + gapX, r1, colW, rowH, "Keystrokes", () -> cfg.showKeystrokes, v -> cfg.showKeystrokes = v);

        int r2 = r1 + rowH + gapY;
        addToggle(startX, r2, colW, rowH, "Ping", () -> cfg.showPing, v -> cfg.showPing = v);
        addToggle(startX + colW + gapX, r2, colW, rowH, "Memory", () -> cfg.showMemory, v -> cfg.showMemory = v);

        int r3 = r2 + rowH + gapY;
        addToggle(startX, r3, colW, rowH, "Reach", () -> cfg.showReach, v -> cfg.showReach = v);
        addToggle(startX + colW + gapX, r3, colW, rowH, "Combo", () -> cfg.showCombo, v -> cfg.showCombo = v);

        int r4 = r3 + rowH + gapY;
        addToggle(startX, r4, colW, rowH, "Toggle Sprint", () -> cfg.toggleSprint, v -> cfg.toggleSprint = v);
        addToggle(startX + colW + gapX, r4, colW, rowH, "Sprint HUD", () -> cfg.showSprintStatus, v -> cfg.showSprintStatus = v);

        int r5 = r4 + rowH + gapY;
        addToggle(startX, r5, colW, rowH, "Custom Crosshair", () -> cfg.customCrosshair, v -> cfg.customCrosshair = v);
        this.addRenderableWidget(
                Button.builder(
                        Component.literal("Style: " + crosshairStyleLabel(cfg.crosshairStyle)),
                        btn -> {
                            cfg.crosshairStyle = (cfg.crosshairStyle + 1) % 3;
                            cfg.markDirty();
                            btn.setMessage(Component.literal("Style: " + crosshairStyleLabel(cfg.crosshairStyle)));
                        }
                ).bounds(startX + colW + gapX, r5, colW, rowH).build()
        );

        int r6 = r5 + rowH + gapY;
        addToggle(startX, r6, colW, rowH, "HUD Background", () -> cfg.hudBackground, v -> cfg.hudBackground = v);
        addToggle(startX + colW + gapX, r6, colW, rowH, "Text Shadow", () -> cfg.hudShadow, v -> cfg.hudShadow = v);

        int doneY = r6 + rowH + 14;
        this.addRenderableWidget(
                Button.builder(Component.literal("Done"), btn -> this.onClose())
                        .bounds((this.width - 120) / 2, doneY, 120, 22)
                        .build()
        );
    }

    private void addToggle(
            int x,
            int y,
            int w,
            int h,
            String name,
            BooleanSupplier getter,
            Consumer<Boolean> setter
    ) {
        this.addRenderableWidget(
                Button.builder(
                        toggleLabel(name, getter.getAsBoolean()),
                        btn -> {
                            boolean next = !getter.getAsBoolean();
                            setter.accept(next);
                            SkyConfig.get().markDirty();
                            btn.setMessage(toggleLabel(name, next));
                        }
                ).bounds(x, y, w, h).build()
        );
    }

    private static Component toggleLabel(String name, boolean enabled) {
        String state = enabled ? "Enabled" : "Disabled";
        int color = enabled ? 0x22C55E : 0xEF4444;
        return Component.literal(name + ": ").append(
                Component.literal(state).withColor(color)
        );
    }

    private static String crosshairStyleLabel(int style) {
        return switch (style) {
            case 1 -> "Dot";
            case 2 -> "Cross + Dot";
            default -> "Cross";
        };
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        int colW = 148;
        int gapX = 8;
        int panelW = colW * 2 + gapX + 28;
        int panelX = (this.width - panelW) / 2;
        int startY = Math.max(46, (this.height - 230) / 2);
        int panelY = startY - 34;
        int panelH = 266;

        graphics.fill(panelX, panelY, panelX + panelW, panelY + panelH, PANEL_BG);
        graphics.fill(panelX, panelY, panelX + panelW, panelY + 1, PANEL_BORDER);
        graphics.fill(panelX, panelY + panelH - 1, panelX + panelW, panelY + panelH, PANEL_BORDER);
        graphics.fill(panelX, panelY, panelX + 1, panelY + panelH, PANEL_BORDER);
        graphics.fill(panelX + panelW - 1, panelY, panelX + panelW, panelY + panelH, PANEL_BORDER);
        graphics.fill(panelX, panelY, panelX + 3, panelY + panelH, YELLOW);

        String title = "SKY CLIENT";
        String badge = " 26.x";
        int tx = panelX + 14;
        int ty = panelY + 11;
        graphics.text(this.font, title, tx, ty, WHITE, true);
        graphics.text(this.font, badge, tx + this.font.width(title), ty, YELLOW, true);

        String sub = "Native Fabric Edition";
        graphics.text(this.font, sub, panelX + panelW - this.font.width(sub) - 12, ty, MUTED, false);
        graphics.fill(panelX + 12, panelY + 25, panelX + panelW - 12, panelY + 26, RED);

        super.extractRenderState(graphics, mouseX, mouseY, delta);
    }

    @Override
    public void removed() {
        SkyConfig.get().save();
        super.removed();
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }
}
