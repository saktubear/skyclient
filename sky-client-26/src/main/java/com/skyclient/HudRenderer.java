package com.skyclient;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.multiplayer.PlayerInfo;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Locale;

public class HudRenderer {
    private static final Deque<Long> LEFT_CLICKS = new ArrayDeque<>();
    private static final Deque<Long> RIGHT_CLICKS = new ArrayDeque<>();

    private static double lastReach = 0.0;
    private static long lastReachTime = 0L;
    private static int comboCount = 0;

    private static final int BG_COLOR = 0x990A0A0C;
    private static final int BORDER_COLOR = 0x44FFFFFF;
    private static final int TEXT_WHITE = 0xFFFFFFFF;
    private static final int TEXT_MUTED = 0xFFD4D4D8;
    private static final int KEY_IDLE = 0x990D0D10;
    private static final int KEY_ACTIVE = 0xDDFFFFFF;

    public static void recordLeftClick() {
        LEFT_CLICKS.addLast(System.currentTimeMillis());
    }

    public static void recordRightClick() {
        RIGHT_CLICKS.addLast(System.currentTimeMillis());
    }

    public static void recordHit(double distance) {
        lastReach = distance;
        lastReachTime = System.currentTimeMillis();
        comboCount++;
    }

    public static void resetCombo() {
        comboCount = 0;
    }

    private static int countRecent(Deque<Long> clicks, long now) {
        while (!clicks.isEmpty() && now - clicks.peekFirst() > 1000L) {
            clicks.pollFirst();
        }
        return clicks.size();
    }

    public static void renderHud(GuiGraphicsExtractor graphics) {
        Minecraft mc = Minecraft.getInstance();
        if (mc.player == null || mc.gui.hud.isHidden()) {
            return;
        }
        // Hide HUD clutter while the menu screen itself is open
        if (mc.gui.screen() instanceof SkyMenuScreen) {
            return;
        }

        SkyConfig cfg = SkyConfig.get();
        Font font = mc.font;
        long now = System.currentTimeMillis();

        int x = cfg.hudMarginX;
        int y = cfg.hudMarginY;
        int lineH = 14;
        int gap = 3;

        List<String> lines = new ArrayList<>();
        if (cfg.showFps) {
            lines.add(mc.getFps() + " FPS");
        }
        if (cfg.showCps) {
            int lmb = countRecent(LEFT_CLICKS, now);
            int rmb = countRecent(RIGHT_CLICKS, now);
            lines.add(lmb + " | " + rmb + " CPS");
        }
        if (cfg.showPing) {
            int ping = getPlayerPing(mc);
            lines.add(ping >= 0 ? ping + " ms" : "-- ms");
        }
        if (cfg.showCoords) {
            int px = (int) Math.floor(mc.player.getX());
            int py = (int) Math.floor(mc.player.getY());
            int pz = (int) Math.floor(mc.player.getZ());
            lines.add("XYZ " + px + " " + py + " " + pz);
        }
        if (cfg.showMemory) {
            Runtime rt = Runtime.getRuntime();
            long used = (rt.totalMemory() - rt.freeMemory()) / (1024L * 1024L);
            long max = rt.maxMemory() / (1024L * 1024L);
            lines.add("RAM " + used + "/" + max + " MB");
        }
        if (cfg.showReach) {
            String reachStr = (now - lastReachTime < 4000L && lastReach > 0.0)
                    ? String.format(Locale.ROOT, "%.2f blocks", lastReach)
                    : "0.00 blocks";
            lines.add("Reach " + reachStr);
        }
        if (cfg.showCombo) {
            lines.add("Combo " + comboCount);
        }
        if (cfg.showSprintStatus && (cfg.toggleSprint || mc.player.isSprinting())) {
            lines.add(cfg.toggleSprint ? "[Sprinting (Toggled)]" : "[Sprinting]");
        }

        for (String line : lines) {
            drawPill(graphics, font, line, x, y, lineH, cfg);
            y += lineH + gap;
        }

        if (cfg.showKeystrokes) {
            renderKeystrokes(graphics, mc, font, x, y + 3, cfg);
        }
    }

    private static void drawPill(
            GuiGraphicsExtractor graphics,
            Font font,
            String text,
            int x,
            int y,
            int h,
            SkyConfig cfg
    ) {
        int padX = 5;
        int w = font.width(text) + padX * 2;
        if (cfg.hudBackground) {
            graphics.fill(x, y, x + w, y + h, BG_COLOR);
            graphics.fill(x, y, x + 2, y + h, cfg.accentColor);
        }
        graphics.text(font, text, x + padX, y + 3, TEXT_WHITE, cfg.hudShadow);
    }

    private static void renderKeystrokes(
            GuiGraphicsExtractor graphics,
            Minecraft mc,
            Font font,
            int x,
            int y,
            SkyConfig cfg
    ) {
        int size = 18;
        int gap = 2;
        int rowW = size * 3 + gap * 2;

        drawKey(graphics, font, "W", x + size + gap, y, size, size, mc.options.keyUp.isDown(), cfg);
        int r2 = y + size + gap;
        drawKey(graphics, font, "A", x, r2, size, size, mc.options.keyLeft.isDown(), cfg);
        drawKey(graphics, font, "S", x + size + gap, r2, size, size, mc.options.keyDown.isDown(), cfg);
        drawKey(graphics, font, "D", x + (size + gap) * 2, r2, size, size, mc.options.keyRight.isDown(), cfg);

        int r3 = r2 + size + gap;
        int halfW = (rowW - gap) / 2;
        drawKey(graphics, font, "LMB", x, r3, halfW, 15, mc.options.keyAttack.isDown(), cfg);
        drawKey(graphics, font, "RMB", x + halfW + gap, r3, rowW - halfW - gap, 15, mc.options.keyUse.isDown(), cfg);

        int r4 = r3 + 15 + gap;
        drawKey(graphics, font, "───", x, r4, rowW, 11, mc.options.keyJump.isDown(), cfg);
    }

    private static void drawKey(
            GuiGraphicsExtractor graphics,
            Font font,
            String label,
            int x,
            int y,
            int w,
            int h,
            boolean down,
            SkyConfig cfg
    ) {
        int bg = down ? KEY_ACTIVE : KEY_IDLE;
        int fg = down ? 0xFF0A0A0C : TEXT_MUTED;
        if (cfg.hudBackground || down) {
            graphics.fill(x, y, x + w, y + h, bg);
            if (!down) {
                graphics.fill(x, y, x + w, y + 1, BORDER_COLOR);
                graphics.fill(x, y + h - 1, x + w, y + h, BORDER_COLOR);
                graphics.fill(x, y, x + 1, y + h, BORDER_COLOR);
                graphics.fill(x + w - 1, y, x + w, y + h, BORDER_COLOR);
            }
        }
        int tw = font.width(label);
        int tx = x + (w - tw) / 2;
        int ty = y + (h - 7) / 2;
        graphics.text(font, label, tx, ty, fg, !down && cfg.hudShadow);
    }

    public static void renderCustomCrosshair(GuiGraphicsExtractor graphics) {
        Minecraft mc = Minecraft.getInstance();
        if (mc.gui.hud.isHidden()) {
            return;
        }
        SkyConfig cfg = SkyConfig.get();
        int cx = mc.getWindow().getGuiScaledWidth() / 2;
        int cy = mc.getWindow().getGuiScaledHeight() / 2;
        int col = cfg.crosshairColor | 0xFF000000;
        int size = Math.max(2, Math.min(12, cfg.crosshairSize));
        int gap = Math.max(0, Math.min(8, cfg.crosshairGap));

        // Center dot for styles 1 (Dot) and 2 (Cross + Dot)
        if (cfg.crosshairStyle == 1 || cfg.crosshairStyle == 2) {
            graphics.fill(cx - 1, cy - 1, cx + 1, cy + 1, col);
        }

        // Arms for styles 0 (Cross) and 2 (Cross + Dot)
        if (cfg.crosshairStyle == 0 || cfg.crosshairStyle == 2) {
            graphics.fill(cx - gap - size, cy, cx - gap, cy + 1, col);
            graphics.fill(cx + gap + 1, cy, cx + gap + 1 + size, cy + 1, col);
            graphics.fill(cx, cy - gap - size, cx + 1, cy - gap, col);
            graphics.fill(cx, cy + gap + 1, cx + 1, cy + gap + 1 + size, col);
        }
    }

    private static int getPlayerPing(Minecraft mc) {
        if (mc.getConnection() == null || mc.player == null) {
            return -1;
        }
        PlayerInfo info = mc.getConnection().getPlayerInfo(mc.player.getUUID());
        return info != null ? info.getLatency() : -1;
    }
}
