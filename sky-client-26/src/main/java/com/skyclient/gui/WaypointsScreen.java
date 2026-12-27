package com.skyclient.gui;

import com.mojang.blaze3d.platform.InputConstants;
import com.skyclient.core.ConfigManager;
import com.skyclient.core.ModuleManager;
import com.skyclient.core.WaypointManager;
import com.skyclient.core.setting.ColorSetting;
import com.skyclient.modules.settings.ClientThemeModule;
import com.skyclient.modules.visuals.WaypointsModule;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Dedicated Waypoints Manager & Create/Edit Screen matching Sky Client's slate-charcoal UI.
 * Press B in-game to open directly in Create mode at your current coordinates, or U for the full list.
 */
public class WaypointsScreen extends Screen {
    private static final int[] COLOR_PRESETS = {
            0xFF38BDF8, // Sky Blue
            0xFF10B981, // Emerald
            0xFFFACC15, // Amber Gold
            0xFFEF4444, // Crimson
            0xFFA78BFA, // Violet
            0xFFF97316, // Orange
            0xFFEC4899, // Pink
            0xFFFFFFFF  // White
    };

    private enum FocusField { NONE, SEARCH, NAME, INITIAL, X, Y, Z, HEX }

    private final Screen returnScreen;
    private final boolean directModal;

    private boolean editorOpen = false;
    private int editIndex = -1;
    private boolean needsPlayerFill = false;

    private String searchQuery = "";
    private double scrollOffset = 0.0;
    private double maxScroll = 0.0;

    private String nameBuf = "";
    private String initialBuf = "";
    private String xBuf = "0";
    private String yBuf = "64";
    private String zBuf = "0";
    private String dimBuf = WaypointManager.DIM_OVERWORLD;
    private String hexBuf = "#38BDF8";
    private int colorVal = 0xFF38BDF8;
    private boolean wpEnabled = true;

    private FocusField focused = FocusField.NONE;
    private String statusFlash = "";
    private long statusFlashUntil = 0L;

    // Triple-path typing fallback (charTyped + keyPressed + physical tick polling for Linux X11/Wayland)
    private String lastFallbackChar = null;
    private long lastFallbackMs = 0L;
    private FocusField lastFallbackField = FocusField.NONE;
    private long suppressInitialCharUntilMs = 0L;
    private long lastCharEventMs = 0L;
    private final boolean[] pollPrevDown = new boolean[UiWidgets.POLL_PRINTABLE_KEYS.length];
    private final long[] lastEventForKeyMs = new long[UiWidgets.POLL_PRINTABLE_KEYS.length];
    private boolean pollInitialized = false;
    private FocusField lastPolledField = FocusField.NONE;
    private boolean prevBackspaceDown = false;
    private long nextBackspaceRepeatMs = 0L;
    private long lastBackspaceEventMs = 0L;

    // Native Minecraft EditBox backing all custom-rendered textboxes (IME/Wayland/X11 safe)
    private EditBox nativeInput = null;
    private boolean syncingNativeInput = false;
    private FocusField lastSyncedField = FocusField.NONE;

    private int winX, winY, winW, winH;
    private int modalX, modalY, modalW, modalH;

    public WaypointsScreen(Screen returnScreen) {
        super(Component.literal("Waypoints"));
        this.returnScreen = returnScreen;
        this.directModal = false;
    }

    public WaypointsScreen(Screen returnScreen, boolean openCreateAtPlayer) {
        super(Component.literal("Waypoints"));
        this.returnScreen = returnScreen;
        this.directModal = openCreateAtPlayer;
        if (openCreateAtPlayer) {
            beginCreateAtPlayer();
            suppressInitialCharUntilMs = System.currentTimeMillis() + 140L;
        }
    }

    public WaypointsScreen(Screen returnScreen, int editIndex) {
        super(Component.literal("Waypoints"));
        this.returnScreen = returnScreen;
        this.directModal = editIndex >= 0;
        if (editIndex >= 0) {
            beginEdit(editIndex);
        }
    }

    @Override
    protected void init() {
        super.init();
        if (needsPlayerFill) {
            fillFromPlayer();
            needsPlayerFill = false;
        }
        computeLayout();
        pollInitialized = false;
        ensureNativeInput();
        syncNativeFocusIfNeeded(true);
    }

    @Override
    public void tick() {
        super.tick();
        syncNativeFocusIfNeeded(false);
        pollTextInputFallback();
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    private void computeLayout() {
        winW = Math.min(540, Math.max(380, this.width - 48));
        winH = Math.min(340, Math.max(250, this.height - 40));
        winX = (this.width - winW) / 2;
        winY = (this.height - winH) / 2;

        modalW = Math.min(360, Math.max(300, this.width - 40));
        modalH = 250;
        modalX = (this.width - modalW) / 2;
        modalY = (this.height - modalH) / 2;
    }

    private void beginCreateAtPlayer() {
        editorOpen = true;
        editIndex = -1;
        int nextNum = WaypointManager.getInstance().getAll().size() + 1;
        nameBuf = "Waypoint " + nextNum;
        initialBuf = "";
        int[] preset = ColorSetting.PALETTE_PRESETS;
        colorVal = preset[nextNum % preset.length] | 0xFF000000;
        hexBuf = formatHex(colorVal);
        wpEnabled = true;
        if (this.minecraft != null && this.minecraft.player != null) {
            fillFromPlayer();
            needsPlayerFill = false;
        } else {
            needsPlayerFill = true;
        }
        focused = FocusField.NAME;
    }

    private void beginEdit(int index) {
        List<WaypointManager.Waypoint> all = WaypointManager.getInstance().getAll();
        if (index < 0 || index >= all.size()) {
            beginCreateAtPlayer();
            return;
        }
        WaypointManager.Waypoint wp = all.get(index);
        editorOpen = true;
        editIndex = index;
        nameBuf = wp.getName();
        initialBuf = wp.getRawInitial();
        xBuf = String.valueOf(wp.getX());
        yBuf = String.valueOf(wp.getY());
        zBuf = String.valueOf(wp.getZ());
        dimBuf = WaypointManager.normalizeDimension(wp.getDimension());
        colorVal = wp.getColor() | 0xFF000000;
        hexBuf = formatHex(colorVal);
        wpEnabled = wp.isEnabled();
        focused = FocusField.NAME;
    }

    private void fillFromPlayer() {
        if (this.minecraft != null && this.minecraft.player != null) {
            xBuf = String.valueOf((int) Math.floor(this.minecraft.player.getX()));
            yBuf = String.valueOf((int) Math.floor(this.minecraft.player.getY()));
            zBuf = String.valueOf((int) Math.floor(this.minecraft.player.getZ()));
            if (this.minecraft.level != null) {
                dimBuf = WaypointManager.normalizeDimension(this.minecraft.level.dimension().identifier().getPath());
            }
        }
    }

    private void showFlash(String msg) {
        statusFlash = msg;
        statusFlashUntil = System.currentTimeMillis() + 1800L;
    }

    private int getAccent() {
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        return theme != null ? theme.getAccentColor() : UiWidgets.ACCENT_ICE;
    }

    private List<Integer> getFilteredIndices() {
        List<WaypointManager.Waypoint> all = WaypointManager.getInstance().getAll();
        List<Integer> out = new ArrayList<>(all.size());
        String q = searchQuery.trim().toLowerCase(Locale.ROOT);
        for (int i = 0; i < all.size(); i++) {
            WaypointManager.Waypoint wp = all.get(i);
            if (q.isEmpty()
                    || wp.getName().toLowerCase(Locale.ROOT).contains(q)
                    || WaypointManager.dimensionLabel(wp.getDimension()).toLowerCase(Locale.ROOT).contains(q)) {
                out.add(i);
            }
        }
        return out;
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor ctx, int mouseX, int mouseY, float delta) {
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        if (theme == null || theme.blurBackground.getValue()) {
            try {
                this.extractBlurredBackground(ctx);
            } catch (Throwable ignored) {
                // Guard against single-blur-per-frame restrictions
            }
        }
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor ctx, int mouseX, int mouseY, float delta) {
        computeLayout();
        int accent = getAccent();
        extractBackground(ctx, mouseX, mouseY, delta);
        ctx.fill(0, 0, this.width, this.height, 0x52040B10);

        if (!directModal) {
            renderListWindow(ctx, mouseX, mouseY, accent);
        }

        if (editorOpen) {
            if (!directModal) {
                ctx.fill(0, 0, this.width, this.height, 0x4803080C);
            }
            renderEditorModal(ctx, mouseX, mouseY, accent);
        }
    }

    private void renderListWindow(GuiGraphicsExtractor ctx, int mouseX, int mouseY, int accent) {
        RenderUtils.drawSoftShadow(ctx, winX, winY, winW, winH, 7);
        RenderUtils.drawGlassCard(ctx, winX, winY, winW, winH, 7, 0xCC0D1B24, 0xDA081118, 0x26E0FFFF, UiWidgets.BORDER_SUBTLE, false);

        ctx.fill(winX + 2, winY + 2, winX + winW - 2, winY + 35, UiWidgets.BG_HEADER);
        ctx.fill(winX + 1, winY + 35, winX + winW - 1, winY + 36, UiWidgets.BORDER_SUBTLE);
        UiWidgets.drawSmoothBold(ctx, this.font, "Waypoints", winX + 14, winY + 13, UiWidgets.TEXT_PRIMARY, false);

        int closeX = winX + winW - 28;
        boolean closeHover = UiWidgets.hit(mouseX, mouseY, closeX, winY + 8, 20, 20);
        UiWidgets.drawButton(ctx, this.font, closeX, winY + 8, 20, 20, "×",
                closeHover ? UiWidgets.BTN_DISABLED_HOVER : UiWidgets.BTN_DISABLED, 0xAAFB7185, 0xFFFFFFFF);

        int newBtnX = closeX - 108;
        boolean newHover = UiWidgets.hit(mouseX, mouseY, newBtnX, winY + 8, 102, 20);
        UiWidgets.drawButton(ctx, this.font, newBtnX, winY + 8, 102, 20, "+ NEW WAYPOINT",
                newHover ? UiWidgets.BTN_ENABLED_HOVER : UiWidgets.BTN_ENABLED, 0xCC34D399, 0xFFFFFFFF);

        int searchX = winX + 14;
        int searchY = winY + 44;
        int searchW = winW - 28;
        drawInputBox(ctx, searchX, searchY, searchW, 20, searchQuery, "Search waypoints...", focused == FocusField.SEARCH, accent);

        int listY = winY + 72;
        int listH = winH - 100;
        List<Integer> indices = getFilteredIndices();
        List<WaypointManager.Waypoint> all = WaypointManager.getInstance().getAll();
        maxScroll = Math.max(0, indices.size() * 34 - listH);
        scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset));

        String curDim = WaypointManager.DIM_OVERWORLD;
        double px = 0, py = 64, pz = 0;
        boolean hasPlayer = this.minecraft != null && this.minecraft.player != null;
        if (hasPlayer) {
            px = this.minecraft.player.getX();
            py = this.minecraft.player.getY();
            pz = this.minecraft.player.getZ();
            if (this.minecraft.level != null) {
                curDim = WaypointManager.normalizeDimension(this.minecraft.level.dimension().identifier().getPath());
            }
        }
        WaypointsModule wpMod = ModuleManager.getInstance().get(WaypointsModule.class);
        boolean allowCross = wpMod == null || wpMod.crossDimNetherOverworld.getValue();

        ctx.enableScissor(winX + 8, listY, winX + winW - 8, listY + listH);
        int y = listY - (int) Math.round(scrollOffset);
        int rowW = winW - 30;
        for (int idx : indices) {
            WaypointManager.Waypoint wp = all.get(idx);
            if (y + 30 >= listY && y <= listY + listH) {
                int rx = winX + 14;
                RenderUtils.drawCardBox(ctx, rx, y, rowW, 28, 4, UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, false);

                int badgeCol = wp.getColor() | 0xFF000000;
                RenderUtils.drawRoundedRect(ctx, rx + 7, y + 6, 16, 16, 3, badgeCol);
                String init = wp.getInitial();
                int iw = this.font.width(init);
                ctx.text(this.font, init, rx + 7 + (16 - iw) / 2, y + 10, UiWidgets.contrastInk(badgeCol), false);

                UiWidgets.drawSmoothBold(ctx, this.font, wp.getName(), rx + 29, y + 5,
                        wp.isEnabled() ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_MUTED, false);

                String dimTag = WaypointManager.dimensionShort(wp.getDimension());
                String distStr = "";
                if (hasPlayer) {
                    double[] target = WaypointManager.projectCoordsForDimension(wp, curDim, allowCross);
                    if (target != null) {
                        double d = Math.sqrt(Math.pow(target[0] - px, 2) + Math.pow(target[1] - py, 2) + Math.pow(target[2] - pz, 2));
                        distStr = "  ·  " + WaypointManager.formatDistance(d);
                    }
                }
                String meta = wp.getX() + ", " + wp.getY() + ", " + wp.getZ() + "  ·  " + dimTag + distStr;
                UiWidgets.drawSmooth(ctx, this.font, meta, rx + 29, y + 16, UiWidgets.TEXT_MUTED, false);

                int delX = rx + rowW - 25;
                UiWidgets.drawButton(ctx, this.font, delX, y + 5, 19, 18, "×", 0xD8291B20, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);

                int editX = delX - 42;
                boolean editHover = UiWidgets.hit(mouseX, mouseY, editX, y + 5, 38, 18);
                UiWidgets.drawButton(ctx, this.font, editX, y + 5, 38, 18, "EDIT",
                        editHover ? UiWidgets.BG_CARD_HOVER : 0xE61B2230, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);

                int togX = editX - 44;
                UiWidgets.drawButton(ctx, this.font, togX, y + 5, 40, 18,
                        wp.isEnabled() ? "ON" : "OFF",
                        wp.isEnabled() ? UiWidgets.BTN_ENABLED : UiWidgets.BTN_DISABLED, 0,
                        UiWidgets.contrastInk(wp.isEnabled() ? UiWidgets.BTN_ENABLED : UiWidgets.BTN_DISABLED));
            }
            y += 34;
        }
        ctx.disableScissor();

        if (indices.isEmpty()) {
            String empty = all.isEmpty() ? "No waypoints saved yet. Click '+ NEW WAYPOINT' to create one." : "No waypoints match your filter.";
            UiWidgets.drawSmooth(ctx, this.font, empty, winX + 16, listY + 18, UiWidgets.TEXT_MUTED, false);
        }

        if (maxScroll > 0) {
            int barX = winX + winW - 9;
            RenderUtils.drawRoundedRect(ctx, barX, listY, 3, listH, 2, 0x33FFFFFF);
            int thumbH = Math.max(20, (int) Math.round(listH * (listH / (listH + maxScroll))));
            int thumbY = listY + (int) Math.round((listH - thumbH) * (scrollOffset / maxScroll));
            RenderUtils.drawRoundedRect(ctx, barX, thumbY, 3, thumbH, 2, accent);
        }

        String footer = (statusFlashUntil > System.currentTimeMillis() && !statusFlash.isEmpty())
                ? statusFlash
                : ("Add Key: " + (wpMod != null ? wpMod.addWaypointKey.getDisplayName() : "B")
                + "  ·  Manager Key: " + (wpMod != null ? wpMod.openMenuKey.getDisplayName() : "U")
                + "  ·  " + all.size() + " saved");
        UiWidgets.drawSmooth(ctx, this.font, footer, winX + 14, winY + winH - 18, UiWidgets.TEXT_MUTED, false);
    }

    private void renderEditorModal(GuiGraphicsExtractor ctx, int mouseX, int mouseY, int accent) {
        RenderUtils.drawSoftShadow(ctx, modalX, modalY, modalW, modalH, 7);
        RenderUtils.drawGlassCard(ctx, modalX, modalY, modalW, modalH, 7, 0xCC0D1D26, 0xDC08131A, 0x28E0FFFF, UiWidgets.BORDER_STRONG, false);

        String title = editIndex >= 0 ? "Edit Waypoint" : "New Waypoint";
        UiWidgets.drawSmoothBold(ctx, this.font, title, modalX + 14, modalY + 12, UiWidgets.TEXT_PRIMARY, false);

        String previewInit = initialBuf.isBlank()
                ? (nameBuf.isBlank() ? "W" : nameBuf.trim().substring(0, 1).toUpperCase(Locale.ROOT))
                : initialBuf.trim().toUpperCase(Locale.ROOT);
        RenderUtils.drawRoundedRect(ctx, modalX + modalW - 34, modalY + 8, 20, 20, 4, colorVal);
        RenderUtils.drawRoundedOutline(ctx, modalX + modalW - 34, modalY + 8, 20, 20, 4, 0x44FFFFFF);
        int piw = this.font.width(previewInit);
        ctx.text(this.font, previewInit, modalX + modalW - 34 + (20 - piw) / 2, modalY + 14, UiWidgets.contrastInk(colorVal), false);

        int lx = modalX + 14;
        int iw = modalW - 28;
        int y = modalY + 34;

        UiWidgets.drawSmooth(ctx, this.font, "Name", lx, y, UiWidgets.TEXT_SECONDARY, false);
        UiWidgets.drawSmooth(ctx, this.font, "Icon", lx + iw - 48, y, UiWidgets.TEXT_SECONDARY, false);
        y += 11;
        drawInputBox(ctx, lx, y, iw - 54, 19, nameBuf, "Waypoint name", focused == FocusField.NAME, accent);
        drawInputBox(ctx, lx + iw - 48, y, 48, 19, initialBuf, "A", focused == FocusField.INITIAL, accent);
        y += 26;

        int coordW = (iw - 12) / 3;
        UiWidgets.drawSmooth(ctx, this.font, "X", lx, y, UiWidgets.TEXT_SECONDARY, false);
        UiWidgets.drawSmooth(ctx, this.font, "Y", lx + coordW + 6, y, UiWidgets.TEXT_SECONDARY, false);
        UiWidgets.drawSmooth(ctx, this.font, "Z", lx + (coordW + 6) * 2, y, UiWidgets.TEXT_SECONDARY, false);
        y += 11;
        drawInputBox(ctx, lx, y, coordW, 19, xBuf, "0", focused == FocusField.X, accent);
        drawInputBox(ctx, lx + coordW + 6, y, coordW, 19, yBuf, "64", focused == FocusField.Y, accent);
        drawInputBox(ctx, lx + (coordW + 6) * 2, y, iw - (coordW + 6) * 2, 19, zBuf, "0", focused == FocusField.Z, accent);
        y += 26;

        int dimBtnW = (iw - 8) / 2;
        UiWidgets.drawButton(ctx, this.font, lx, y, dimBtnW, 20,
                "Dim: " + WaypointManager.dimensionLabel(dimBuf),
                UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
        UiWidgets.drawButton(ctx, this.font, lx + dimBtnW + 8, y, iw - dimBtnW - 8, 20,
                "Use Player Pos",
                UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_SECONDARY);
        y += 28;

        UiWidgets.drawSmooth(ctx, this.font, "Color", lx, y + 4, UiWidgets.TEXT_SECONDARY, false);
        int swX = lx + 34;
        for (int preset : COLOR_PRESETS) {
            boolean sel = (preset & 0x00FFFFFF) == (colorVal & 0x00FFFFFF);
            RenderUtils.drawRoundedRect(ctx, swX, y + 1, 16, 16, 3, preset);
            if (sel) {
                RenderUtils.drawRoundedOutline(ctx, swX - 1, y, 18, 18, 3, 0xFFFFFFFF);
            }
            swX += 20;
        }
        drawInputBox(ctx, lx + iw - 68, y - 1, 68, 19, hexBuf, "#38BDF8", focused == FocusField.HEX, accent);
        y += 28;

        UiWidgets.drawToggleRow(ctx, this.font, lx, y, iw, 22, "Visible In World", wpEnabled,
                UiWidgets.hit(mouseX, mouseY, lx, y, iw, 22), accent);
        y += 32;

        int btnW = (iw - 8) / 2;
        boolean cancelHover = UiWidgets.hit(mouseX, mouseY, lx, y, btnW, 22);
        boolean saveHover = UiWidgets.hit(mouseX, mouseY, lx + btnW + 8, y, iw - btnW - 8, 22);
        UiWidgets.drawButton(ctx, this.font, lx, y, btnW, 22, "Cancel",
                cancelHover ? UiWidgets.BTN_DISABLED_HOVER : UiWidgets.BTN_DISABLED, 0xCCFB7185, 0xFFFFFFFF);
        UiWidgets.drawButton(ctx, this.font, lx + btnW + 8, y, iw - btnW - 8, 22, "Save Waypoint",
                saveHover ? UiWidgets.BTN_ENABLED_HOVER : UiWidgets.BTN_ENABLED, 0xCC34D399, 0xFFFFFFFF);
    }

    private void drawInputBox(GuiGraphicsExtractor ctx, int x, int y, int w, int h, String value, String placeholder, boolean isFocused, int accent) {
        RenderUtils.drawGlassCard(ctx, x, y, w, h, 4, 0xA40A161E, 0xB4071118, 0x14E0FFFF,
                isFocused ? accent : UiWidgets.BORDER_SUBTLE, false);
        boolean empty = value == null || value.isEmpty();
        String shown = empty ? placeholder : value;
        if (isFocused && ((System.currentTimeMillis() / 500L) % 2L == 0L)) {
            shown = (empty ? "" : value) + "|";
        }
        int col = empty && !isFocused ? UiWidgets.TEXT_MUTED : UiWidgets.TEXT_PRIMARY;
        String trimmed = this.font.plainSubstrByWidth(shown, Math.max(8, w - 10));
        ctx.text(this.font, trimmed, x + 5, y + (h - this.font.lineHeight) / 2 + 1, col, false);
    }

    private void commitEditor() {
        String name = nameBuf.trim().isEmpty() ? "Waypoint" : nameBuf.trim();
        int x = parseIntSafe(xBuf, 0);
        int y = parseIntSafe(yBuf, 64);
        int z = parseIntSafe(zBuf, 0);
        WaypointManager.Waypoint wp = new WaypointManager.Waypoint(name, initialBuf, x, y, z, dimBuf, colorVal, wpEnabled);
        if (editIndex >= 0) {
            WaypointManager.getInstance().update(editIndex, wp);
            showFlash("Updated " + name);
        } else {
            WaypointManager.getInstance().add(wp);
            showFlash("Saved " + name);
        }
        WaypointManager.getInstance().save();
        ConfigManager.getInstance().markDirty();
        if (directModal) {
            onClose();
        } else {
            editorOpen = false;
            focused = FocusField.NONE;
        }
    }

    private static int parseIntSafe(String s, int fallback) {
        if (s == null || s.isBlank()) return fallback;
        try {
            return Integer.parseInt(s.trim());
        } catch (NumberFormatException ignored) {
            return fallback;
        }
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent click, boolean doubled) {
        computeLayout();
        double mx = click.x();
        double my = click.y();
        int button = click.button();
        if (button != InputConstants.MOUSE_BUTTON_LEFT) return super.mouseClicked(click, doubled);

        if (editorOpen) {
            return handleEditorClick(mx, my);
        }
        return handleListClick(mx, my);
    }

    private boolean handleListClick(double mx, double my) {
        int closeX = winX + winW - 28;
        if (UiWidgets.hit(mx, my, closeX, winY + 8, 20, 20)) {
            onClose();
            return true;
        }
        int newBtnX = closeX - 108;
        if (UiWidgets.hit(mx, my, newBtnX, winY + 8, 102, 20)) {
            beginCreateAtPlayer();
            return true;
        }
        if (UiWidgets.hit(mx, my, winX + 14, winY + 44, winW - 28, 20)) {
            focused = FocusField.SEARCH;
            syncNativeFocusIfNeeded(true);
            return true;
        }
        focused = FocusField.NONE;
        syncNativeFocusIfNeeded(true);

        int listY = winY + 72;
        int listH = winH - 100;
        if (!UiWidgets.hit(mx, my, winX + 8, listY, winW - 16, listH)) {
            return false;
        }

        List<Integer> indices = getFilteredIndices();
        List<WaypointManager.Waypoint> all = WaypointManager.getInstance().getAll();
        int y = listY - (int) Math.round(scrollOffset);
        int rowW = winW - 30;
        for (int idx : indices) {
            int rx = winX + 14;
            int delX = rx + rowW - 25;
            int editX = delX - 42;
            int togX = editX - 44;
            if (UiWidgets.hit(mx, my, delX, y + 5, 19, 18)) {
                WaypointManager.getInstance().remove(idx);
                WaypointManager.getInstance().save();
                showFlash("Deleted waypoint");
                return true;
            }
            if (UiWidgets.hit(mx, my, editX, y + 5, 38, 18)) {
                beginEdit(idx);
                return true;
            }
            if (UiWidgets.hit(mx, my, togX, y + 5, 40, 18)) {
                WaypointManager.Waypoint wp = all.get(idx);
                wp.setEnabled(!wp.isEnabled());
                WaypointManager.getInstance().markDirty();
                WaypointManager.getInstance().save();
                return true;
            }
            y += 34;
        }
        return false;
    }

    private boolean handleEditorClick(double mx, double my) {
        int lx = modalX + 14;
        int iw = modalW - 28;
        int y = modalY + 45;

        if (UiWidgets.hit(mx, my, lx, y, iw - 54, 19)) { focused = FocusField.NAME; syncNativeFocusIfNeeded(true); return true; }
        if (UiWidgets.hit(mx, my, lx + iw - 48, y, 48, 19)) { focused = FocusField.INITIAL; syncNativeFocusIfNeeded(true); return true; }
        y += 37;

        int coordW = (iw - 12) / 3;
        if (UiWidgets.hit(mx, my, lx, y, coordW, 19)) { focused = FocusField.X; syncNativeFocusIfNeeded(true); return true; }
        if (UiWidgets.hit(mx, my, lx + coordW + 6, y, coordW, 19)) { focused = FocusField.Y; syncNativeFocusIfNeeded(true); return true; }
        if (UiWidgets.hit(mx, my, lx + (coordW + 6) * 2, y, iw - (coordW + 6) * 2, 19)) { focused = FocusField.Z; syncNativeFocusIfNeeded(true); return true; }
        y += 26;

        int dimBtnW = (iw - 8) / 2;
        if (UiWidgets.hit(mx, my, lx, y, dimBtnW, 20)) {
            dimBuf = WaypointManager.nextDimension(dimBuf);
            return true;
        }
        if (UiWidgets.hit(mx, my, lx + dimBtnW + 8, y, iw - dimBtnW - 8, 20)) {
            fillFromPlayer();
            return true;
        }
        y += 28;

        int swX = lx + 34;
        for (int preset : COLOR_PRESETS) {
            if (UiWidgets.hit(mx, my, swX, y, 16, 18)) {
                colorVal = preset | 0xFF000000;
                hexBuf = formatHex(colorVal);
                return true;
            }
            swX += 20;
        }
        if (UiWidgets.hit(mx, my, lx + iw - 68, y - 1, 68, 19)) {
            focused = FocusField.HEX;
            syncNativeFocusIfNeeded(true);
            return true;
        }
        y += 28;

        if (UiWidgets.hit(mx, my, lx, y, iw, 22)) {
            wpEnabled = !wpEnabled;
            return true;
        }
        y += 32;

        int btnW = (iw - 8) / 2;
        if (UiWidgets.hit(mx, my, lx, y, btnW, 22)) {
            if (directModal) {
                onClose();
            } else {
                editorOpen = false;
                focused = FocusField.NONE;
                syncNativeFocusIfNeeded(true);
            }
            return true;
        }
        if (UiWidgets.hit(mx, my, lx + btnW + 8, y, iw - btnW - 8, 22)) {
            commitEditor();
            return true;
        }
        focused = FocusField.NONE;
        syncNativeFocusIfNeeded(true);
        return true;
    }

    @Override
    public boolean mouseScrolled(double mouseX, double mouseY, double horizontalAmount, double verticalAmount) {
        if (!editorOpen && maxScroll > 0) {
            scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset - verticalAmount * 28.0));
            return true;
        }
        return super.mouseScrolled(mouseX, mouseY, horizontalAmount, verticalAmount);
    }

    @Override
    public boolean keyPressed(KeyEvent input) {
        int key = input.key();
        int mods = input.modifiers();
        boolean shift = ((mods & 1) != 0) || isPhysicalShiftDown();
        boolean caps = (mods & 16) != 0;
        boolean alt = isPhysicalAltDown();
        boolean ctrl = isPhysicalCtrlDown() && !alt;

        if (key == InputConstants.KEY_ESCAPE) {
            lastFallbackChar = null;
            if (editorOpen && !directModal) {
                editorOpen = false;
                focused = FocusField.NONE;
                return true;
            }
            onClose();
            return true;
        }

        if (editorOpen) {
            if (key == InputConstants.KEY_RETURN || key == InputConstants.KEY_NUMPADENTER) {
                lastFallbackChar = null;
                commitEditor();
                return true;
            }
            if (key == InputConstants.KEY_TAB) {
                lastFallbackChar = null;
                focused = switch (focused) {
                    case NAME -> FocusField.INITIAL;
                    case INITIAL -> FocusField.X;
                    case X -> FocusField.Y;
                    case Y -> FocusField.Z;
                    case Z -> FocusField.HEX;
                    default -> FocusField.NAME;
                };
                syncNativeFocusIfNeeded(true);
                return true;
            }
            if (focused != FocusField.NONE) {
                handleNativeKeyOrFallback(input, key, shift, caps, ctrl, alt, System.currentTimeMillis() >= suppressInitialCharUntilMs);
            }
            return true;
        }

        if (focused == FocusField.SEARCH) {
            if (key == InputConstants.KEY_RETURN || key == InputConstants.KEY_NUMPADENTER) {
                lastFallbackChar = null;
                focused = FocusField.NONE;
                syncNativeFocusIfNeeded(true);
                return true;
            }
            handleNativeKeyOrFallback(input, key, shift, caps, ctrl, alt, true);
            return true;
        }

        WaypointsModule wpMod = ModuleManager.getInstance().get(WaypointsModule.class);
        if (wpMod != null && wpMod.openMenuKey.getValue() > 0 && key == wpMod.openMenuKey.getValue()) {
            wpMod.openMenuKey.suppressBriefly();
            onClose();
            return true;
        }
        return super.keyPressed(input);
    }

    private void handleNativeKeyOrFallback(KeyEvent input, int key,
                                           boolean shift, boolean caps, boolean ctrl, boolean alt, boolean allowChar) {
        ensureNativeInput();
        syncNativeFocusIfNeeded(false);
        if (key == InputConstants.KEY_BACKSPACE) {
            lastFallbackChar = null;
            lastBackspaceEventMs = System.currentTimeMillis();
            prevBackspaceDown = true;
            if (ctrl) {
                applyPolledBackspace(true);
                syncNativeValueFromField();
                return;
            }
        }
        if (key == InputConstants.KEY_V && ctrl) {
            lastFallbackChar = null;
            appendChars(readClipboardClean());
            syncNativeValueFromField();
            return;
        }
        if (!allowChar && key != InputConstants.KEY_BACKSPACE) {
            return;
        }
        boolean handled = false;
        if (nativeInput != null) {
            try {
                handled = nativeInput.keyPressed(input);
            } catch (Throwable ignored) {}
        }
        if (handled) {
            markKeyEventHandled(key);
            return;
        }
        if (key == InputConstants.KEY_BACKSPACE) {
            applyPolledBackspace(false);
            syncNativeValueFromField();
            return;
        }
        if (!ctrl && !alt && allowChar) {
            tryAppendFallbackChar(key, shift, caps);
        }
    }

    private void ensureNativeInput() {
        if (nativeInput != null) return;
        nativeInput = new EditBox(this.font, -1000, -1000, 200, 16, Component.literal("WaypointInput"));
        nativeInput.setBordered(false);
        nativeInput.setVisible(true);
        nativeInput.setEditable(true);
        nativeInput.setCanLoseFocus(true);
        nativeInput.setMaxLength(28);
        nativeInput.setResponder(this::onNativeInputChanged);
        this.addWidget(nativeInput);
    }

    private void onNativeInputChanged(String newVal) {
        if (syncingNativeInput || newVal == null || focused == FocusField.NONE) return;
        lastCharEventMs = System.currentTimeMillis();
        String corrected = newVal;
        switch (focused) {
            case SEARCH -> {
                corrected = clampLen(newVal, 24);
                searchQuery = corrected;
                scrollOffset = 0;
            }
            case NAME -> {
                corrected = clampLen(newVal, 28);
                nameBuf = corrected;
            }
            case INITIAL -> {
                corrected = clampLen(newVal.trim().toUpperCase(Locale.ROOT), 2);
                initialBuf = corrected;
            }
            case X -> {
                corrected = appendInt("", newVal);
                xBuf = corrected;
            }
            case Y -> {
                corrected = appendInt("", newVal);
                yBuf = corrected;
            }
            case Z -> {
                corrected = appendInt("", newVal);
                zBuf = corrected;
            }
            case HEX -> {
                corrected = "#" + sanitizeHex(newVal);
                hexBuf = corrected;
                tryApplyHex();
            }
            default -> {}
        }
        if (!corrected.equals(newVal) && nativeInput != null) {
            syncingNativeInput = true;
            nativeInput.setValue(corrected);
            nativeInput.moveCursorToEnd(false);
            syncingNativeInput = false;
        }
    }

    private String valueForField(FocusField field) {
        return switch (field) {
            case SEARCH -> searchQuery;
            case NAME -> nameBuf;
            case INITIAL -> initialBuf;
            case X -> xBuf;
            case Y -> yBuf;
            case Z -> zBuf;
            case HEX -> hexBuf;
            default -> "";
        };
    }

    private int maxLenForField(FocusField field) {
        return switch (field) {
            case SEARCH -> 24;
            case NAME -> 28;
            case INITIAL -> 2;
            case X, Y, Z -> 9;
            case HEX -> 7;
            default -> 28;
        };
    }

    private void syncNativeFocusIfNeeded(boolean forceReset) {
        ensureNativeInput();
        if (focused == FocusField.NONE) {
            if (forceReset || lastSyncedField != FocusField.NONE) {
                lastSyncedField = FocusField.NONE;
                nativeInput.setFocused(false);
                this.setFocused(null);
            }
            return;
        }
        if (forceReset || lastSyncedField != focused) {
            lastSyncedField = focused;
            syncingNativeInput = true;
            nativeInput.setMaxLength(maxLenForField(focused));
            nativeInput.setValue(valueForField(focused));
            nativeInput.moveCursorToEnd(false);
            syncingNativeInput = false;
        }
        if (!nativeInput.isFocused()) {
            nativeInput.setFocused(true);
        }
        if (this.getFocused() != nativeInput) {
            this.setFocused(nativeInput);
        }
    }

    private void syncNativeValueFromField() {
        if (nativeInput == null || focused == FocusField.NONE) return;
        syncingNativeInput = true;
        nativeInput.setMaxLength(maxLenForField(focused));
        nativeInput.setValue(valueForField(focused));
        nativeInput.moveCursorToEnd(false);
        syncingNativeInput = false;
    }

    @Override
    public boolean charTyped(CharacterEvent input) {
        if (focused != FocusField.NONE) {
            if (System.currentTimeMillis() < suppressInitialCharUntilMs) {
                return true;
            }
            String ch = input.codepointAsString();
            if (ch != null && !ch.isEmpty()) {
                int cp = ch.codePointAt(0);
                if (cp >= 32 && cp != 127) {
                    long now = System.currentTimeMillis();
                    lastCharEventMs = now;
                    if (lastFallbackChar != null && lastFallbackField == focused
                            && (now - lastFallbackMs) <= 85L) {
                        String prev = lastFallbackChar;
                        lastFallbackChar = null;
                        if (!ch.equals(prev)) {
                            replaceLastChar(ch);
                        }
                        return true;
                    }
                    lastFallbackChar = null;
                    ensureNativeInput();
                    syncNativeFocusIfNeeded(false);
                    String before = nativeInput.getValue();
                    boolean handled = false;
                    try {
                        handled = nativeInput.charTyped(input);
                    } catch (Throwable ignored) {}
                    if (!handled && nativeInput.getValue().equals(before)) {
                        appendChars(ch);
                    }
                    return true;
                }
            }
        }
        return super.charTyped(input);
    }

    private boolean isPhysicalKeyDown(int key) {
        if (this.minecraft == null || this.minecraft.getWindow() == null) return false;
        try {
            return key >= 0 && key < 512 && InputConstants.isKeyDown(key);
        } catch (Throwable ignored) {
            return false;
        }
    }

    private boolean isPhysicalShiftDown() {
        return isPhysicalKeyDown(InputConstants.KEY_LSHIFT) || isPhysicalKeyDown(InputConstants.KEY_RSHIFT);
    }

    private boolean isPhysicalCtrlDown() {
        return isPhysicalKeyDown(InputConstants.KEY_LCONTROL) || isPhysicalKeyDown(InputConstants.KEY_RCONTROL);
    }

    private boolean isPhysicalAltDown() {
        return isPhysicalKeyDown(InputConstants.KEY_LALT) || isPhysicalKeyDown(InputConstants.KEY_RALT);
    }

    private void markKeyEventHandled(int key) {
        long now = System.currentTimeMillis();
        int idx = UiWidgets.pollKeyIndex(key);
        if (idx >= 0) {
            pollPrevDown[idx] = true;
            lastEventForKeyMs[idx] = now;
        }
    }

    private void pollTextInputFallback() {
        if (focused == FocusField.NONE) {
            pollInitialized = false;
            lastPolledField = FocusField.NONE;
            prevBackspaceDown = false;
            return;
        }
        if (this.minecraft == null || this.minecraft.getWindow() == null) return;
        int[] keys = UiWidgets.POLL_PRINTABLE_KEYS;
        if (!pollInitialized || lastPolledField != focused) {
            for (int i = 0; i < keys.length; i++) {
                pollPrevDown[i] = isPhysicalKeyDown(keys[i]);
            }
            prevBackspaceDown = isPhysicalKeyDown(InputConstants.KEY_BACKSPACE);
            nextBackspaceRepeatMs = 0L;
            lastPolledField = focused;
            pollInitialized = true;
            return;
        }
        long now = System.currentTimeMillis();
        boolean ctrl = isPhysicalCtrlDown();
        boolean alt = isPhysicalAltDown();
        boolean shift = isPhysicalShiftDown();

        boolean bsDown = isPhysicalKeyDown(InputConstants.KEY_BACKSPACE);
        if (bsDown && (now - lastBackspaceEventMs) > 140L) {
            if (!prevBackspaceDown) {
                applyPolledBackspace(ctrl);
                nextBackspaceRepeatMs = now + 380L;
            } else if (now >= nextBackspaceRepeatMs) {
                applyPolledBackspace(ctrl);
                nextBackspaceRepeatMs = now + 60L;
            }
        }
        prevBackspaceDown = bsDown;

        if (now < suppressInitialCharUntilMs) return;

        for (int i = 0; i < keys.length; i++) {
            int k = keys[i];
            boolean down = isPhysicalKeyDown(k);
            if (down && !pollPrevDown[i]) {
                pollPrevDown[i] = true;
                if (!ctrl && !alt && (now - lastEventForKeyMs[i]) > 220L && (now - lastCharEventMs) > 120L) {
                    String mapped = UiWidgets.mapKeyToFallbackChar(k, shift, false);
                    if (mapped != null && !mapped.isEmpty()) {
                        if (focused == FocusField.X || focused == FocusField.Y || focused == FocusField.Z) {
                            char c = mapped.charAt(0);
                            String cur = focused == FocusField.X ? xBuf : (focused == FocusField.Y ? yBuf : zBuf);
                            if (!((c >= '0' && c <= '9') || (c == '-' && cur.isEmpty()))) continue;
                        } else if (focused == FocusField.HEX && sanitizeHex(mapped).isEmpty()) {
                            continue;
                        }
                        appendChars(mapped);
                        lastFallbackChar = mapped;
                        lastFallbackField = focused;
                        lastFallbackMs = now;
                    }
                }
            } else if (!down) {
                pollPrevDown[i] = false;
            }
        }
    }

    private void applyPolledBackspace(boolean ctrl) {
        if (focused == FocusField.SEARCH) {
            searchQuery = ctrl ? "" : (searchQuery.isEmpty() ? "" : searchQuery.substring(0, searchQuery.length() - 1));
            scrollOffset = 0;
        } else {
            applyBackspace(ctrl);
        }
    }

    private void tryAppendFallbackChar(int key, boolean shift, boolean caps) {
        markKeyEventHandled(key);
        String mapped = UiWidgets.mapKeyToFallbackChar(key, shift, caps);
        if (mapped == null || mapped.isEmpty()) return;
        if (focused == FocusField.X || focused == FocusField.Y || focused == FocusField.Z) {
            char c = mapped.charAt(0);
            String cur = focused == FocusField.X ? xBuf : (focused == FocusField.Y ? yBuf : zBuf);
            if (!((c >= '0' && c <= '9') || (c == '-' && cur.isEmpty()))) return;
        } else if (focused == FocusField.HEX) {
            if (sanitizeHex(mapped).isEmpty()) return;
        }
        appendChars(mapped);
        lastFallbackChar = mapped;
        lastFallbackField = focused;
        lastFallbackMs = System.currentTimeMillis();
    }

    private void replaceLastChar(String ch) {
        if (ch == null || ch.isEmpty()) return;
        switch (focused) {
            case SEARCH -> {
                if (!searchQuery.isEmpty()) {
                    searchQuery = clampLen(dropLast(searchQuery) + ch, 24);
                    scrollOffset = 0;
                }
            }
            case NAME -> {
                if (!nameBuf.isEmpty()) nameBuf = clampLen(dropLast(nameBuf) + ch, 28);
            }
            case INITIAL -> {
                if (!initialBuf.isEmpty()) {
                    String trimmed = ch.trim().toUpperCase(Locale.ROOT);
                    if (!trimmed.isEmpty()) initialBuf = clampLen(dropLast(initialBuf) + trimmed, 2);
                }
            }
            case X -> {
                if (!xBuf.isEmpty()) xBuf = appendInt(dropLast(xBuf), ch);
            }
            case Y -> {
                if (!yBuf.isEmpty()) yBuf = appendInt(dropLast(yBuf), ch);
            }
            case Z -> {
                if (!zBuf.isEmpty()) zBuf = appendInt(dropLast(zBuf), ch);
            }
            case HEX -> {
                String clean = sanitizeHex(ch);
                if (!clean.isEmpty() && hexBuf.length() > 1) {
                    hexBuf = "#" + clampLen(hexBuf.substring(1, hexBuf.length() - 1) + clean, 6);
                    tryApplyHex();
                }
            }
            default -> {}
        }
        syncNativeValueFromField();
    }

    private void applyBackspace(boolean clearAll) {
        switch (focused) {
            case NAME -> nameBuf = clearAll ? "" : dropLast(nameBuf);
            case INITIAL -> initialBuf = clearAll ? "" : dropLast(initialBuf);
            case X -> xBuf = clearAll ? "" : dropLast(xBuf);
            case Y -> yBuf = clearAll ? "" : dropLast(yBuf);
            case Z -> zBuf = clearAll ? "" : dropLast(zBuf);
            case HEX -> {
                hexBuf = clearAll ? "#" : (hexBuf.length() <= 1 ? "#" : dropLast(hexBuf));
                tryApplyHex();
            }
            default -> {}
        }
        syncNativeValueFromField();
    }

    private void appendChars(String raw) {
        if (raw == null || raw.isEmpty()) return;
        switch (focused) {
            case SEARCH -> {
                searchQuery = clampLen(searchQuery + raw, 24);
                scrollOffset = 0;
            }
            case NAME -> nameBuf = clampLen(nameBuf + raw, 28);
            case INITIAL -> initialBuf = clampLen(initialBuf + raw.trim().toUpperCase(Locale.ROOT), 2);
            case X -> xBuf = appendInt(xBuf, raw);
            case Y -> yBuf = appendInt(yBuf, raw);
            case Z -> zBuf = appendInt(zBuf, raw);
            case HEX -> {
                String clean = sanitizeHex(raw);
                if (!clean.isEmpty()) {
                    String base = hexBuf.startsWith("#") ? hexBuf.substring(1) : hexBuf;
                    if (base.length() < 6) {
                        hexBuf = "#" + clampLen(base + clean, 6);
                        tryApplyHex();
                    }
                }
            }
            default -> {}
        }
        syncNativeValueFromField();
    }

    private void tryApplyHex() {
        String h = hexBuf.startsWith("#") ? hexBuf.substring(1) : hexBuf;
        if (h.length() == 6) {
            try {
                colorVal = (int) (0xFF000000L | Long.parseLong(h, 16));
            } catch (NumberFormatException ignored) {}
        }
    }

    private String readClipboardClean() {
        if (this.minecraft == null || this.minecraft.keyboardHandler == null) return "";
        String clip = this.minecraft.keyboardHandler.getClipboard();
        return clip == null ? "" : clip.replaceAll("[\\r\\n]+", " ").trim();
    }

    private static String appendInt(String cur, String raw) {
        StringBuilder sb = new StringBuilder(cur);
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if ((c >= '0' && c <= '9') || (c == '-' && sb.length() == 0)) {
                sb.append(c);
                if (sb.length() >= 9) break;
            }
        }
        return sb.toString();
    }

    private static String sanitizeHex(String s) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if ((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')) {
                sb.append(Character.toUpperCase(c));
                if (sb.length() >= 6) break;
            }
        }
        return sb.toString();
    }

    private static String formatHex(int argb) {
        return String.format(Locale.ROOT, "#%06X", argb & 0x00FFFFFF);
    }

    private static String dropLast(String s) {
        return s.isEmpty() ? "" : s.substring(0, s.length() - 1);
    }

    private static String clampLen(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }

    @Override
    public void onClose() {
        WaypointsModule wpMod = ModuleManager.getInstance().get(WaypointsModule.class);
        if (wpMod != null) {
            wpMod.addWaypointKey.suppressBriefly();
            wpMod.openMenuKey.suppressBriefly();
        }
        if (this.minecraft != null && returnScreen != null) {
            this.minecraft.gui.setScreen(returnScreen);
        } else {
            super.onClose();
        }
    }
}
