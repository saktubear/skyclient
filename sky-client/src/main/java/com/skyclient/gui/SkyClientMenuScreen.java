package com.skyclient.gui;

import com.skyclient.core.*;
import com.skyclient.core.Module;
import com.skyclient.core.setting.*;
import com.skyclient.hud.HudAlignment;
import com.skyclient.hud.HudElement;
import com.skyclient.hud.HudFontStyle;
import com.skyclient.hud.HudManager;
import com.skyclient.modules.hud.HudFeatureModule;
import com.skyclient.modules.performance.PerformanceModeModule;
import com.skyclient.modules.settings.ClientThemeModule;
import net.minecraft.client.gui.Click;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.input.CharInput;
import net.minecraft.client.input.KeyInput;
import net.minecraft.text.Text;
import org.lwjgl.glfw.GLFW;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Sky Client Main Menu and Direct Element Settings screen.
 * Opened via the central "MODS" button OR directly via any HUD element's Gear (⚙) icon
 * to configure HUD Background, Border, Radius, Colors, and Module Settings.
 */
public class SkyClientMenuScreen extends Screen {
    private enum TopTab { MODS, SETTINGS }
    private enum FilterTab {
        ALL("ALL"), NEW("NEW"), HUD("HUD"), PVP("PVP"), VISUALS("VISUALS"), PERF("PERF"), GENERAL("GENERAL");
        final String label;
        FilterTab(String label) { this.label = label; }
    }

    private final Screen returnScreen;
    private final boolean openedDirectToElement;
    private TopTab activeTab = TopTab.MODS;
    private FilterTab activeFilter = FilterTab.ALL;

    private String searchQuery = "";
    private boolean searchFocused = false;

    private Module optionsModule = null;
    private HudElement optionsHudElement = null;

    // Slider drag state
    private Setting<?> draggingSlider = null;
    private int activeHudSlider = -1; // 0=bgOpacity, 1=opacity, 2=textSize, 3=cornerRadius
    private int sliderDragX = 0;
    private int sliderDragW = 1;

    private boolean creatingProfile = false;
    private String newProfileName = "";
    private KeybindSetting listeningKeybind = null;

    private double scrollOffset = 0.0;
    private double maxScroll = 0.0;
    private final long openTimeMs = System.currentTimeMillis();

    // Window layout geometry
    private int winX, winY, winW, winH;
    private final int sidebarW = 138;
    private final int headerH = 40;

    public SkyClientMenuScreen(Screen returnScreen) {
        super(Text.literal("Sky Client"));
        this.returnScreen = returnScreen;
        this.openedDirectToElement = false;
    }

    public SkyClientMenuScreen(Screen returnScreen, HudElement directHudElement) {
        super(Text.literal("Sky Client"));
        this.returnScreen = returnScreen;
        this.openedDirectToElement = directHudElement != null;
        if (directHudElement != null) {
            this.optionsHudElement = directHudElement;
            this.optionsModule = ModuleManager.getInstance().getById(directHudElement.getModuleId());
        }
    }

    @Override
    public boolean shouldPause() {
        return false;
    }

    private void computeLayout() {
        winW = Math.min(620, Math.max(460, this.width - 40));
        winH = Math.min(370, Math.max(275, this.height - 36));
        winX = (this.width - winW) / 2;
        winY = (this.height - winH) / 2;
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        computeLayout();
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        PerformanceModeModule perf = ModuleManager.getInstance().get(PerformanceModeModule.class);
        int accent = theme != null ? theme.getAccentColor() : UiWidgets.ACCENT_ICE;

        float animAlpha = 1.0f;
        if (perf == null || !perf.shouldDisableAnimations()) {
            float speed = theme != null ? theme.animationSpeed.getFloatValue() : 1.0f;
            float t = Math.max(0.0f, Math.min(1.0f, (System.currentTimeMillis() - openTimeMs) / 145.0f * speed));
            animAlpha = 0.25f + 0.75f * (1f - (1f - t) * (1f - t) * (1f - t));
        }

        // Subtle translucent backdrop so world remains visible behind menu
        ctx.fill(0, 0, this.width, this.height, RenderUtils.withAlpha(0x000000, 0.36f * animAlpha));

        // Translucent black & grey glass container
        int winBg = theme != null ? theme.getActiveTheme().getPanelBackground() : UiWidgets.BG_WINDOW;
        RenderUtils.drawSoftShadow(ctx, winX, winY, winW, winH, 7);
        RenderUtils.drawGlassPanel(ctx, winX, winY, winW, winH, 7,
                RenderUtils.multiplyAlpha(winBg, animAlpha), UiWidgets.BORDER_SUBTLE);

        renderHeader(ctx, mouseX, mouseY, accent);
        renderSidebar(ctx, mouseX, mouseY, accent);

        int contentX = winX + sidebarW + 1;
        int contentY = winY + headerH + 1;
        int contentW = winW - sidebarW - 1;
        int contentH = winH - headerH - 1;

        if (optionsModule != null || optionsHudElement != null) {
            renderCombinedOptions(ctx, mouseX, mouseY, contentX, contentY, contentW, contentH, accent);
        } else {
            switch (activeTab) {
                case MODS -> renderModsTab(ctx, mouseX, mouseY, contentX, contentY, contentW, contentH, accent);
                case SETTINGS -> renderSettingsTab(ctx, mouseX, mouseY, contentX, contentY, contentW, contentH, accent);
            }
        }
    }

    private void renderHeader(DrawContext ctx, int mouseX, int mouseY, int accent) {
        ctx.fill(winX + 1, winY + headerH, winX + winW - 1, winY + headerH + 1, UiWidgets.BORDER_SUBTLE);

        UiWidgets.drawSkyCrest(ctx, winX + 12, winY + 10, 20, accent);
        UiWidgets.drawSmoothBold(ctx, this.textRenderer, "SKY", winX + 37, winY + 16, UiWidgets.TEXT_PRIMARY, false);
        UiWidgets.drawSmooth(ctx, this.textRenderer, "CLIENT", winX + 37 + UiWidgets.smoothWidth(this.textRenderer, "SKY") + 4, winY + 16, accent, false);

        int tabX = winX + sidebarW + 14;
        for (TopTab tab : TopTab.values()) {
            String lbl = tab.name();
            int tw = Math.max(68, UiWidgets.smoothWidth(this.textRenderer, lbl) + 24);
            boolean active = activeTab == tab && optionsModule == null && optionsHudElement == null;
            boolean hov = UiWidgets.hit(mouseX, mouseY, tabX, winY + 10, tw, 20);
            int bg = active ? 0xE614141A : (hov ? 0xE0111116 : 0xD809090C);
            int border = active ? accent : UiWidgets.BORDER_SUBTLE;
            UiWidgets.drawButton(ctx, this.textRenderer, tabX, winY + 10, tw, 20, lbl, bg, border,
                    active ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_MUTED);
            tabX += tw + 8;
        }

        int closeX = winX + winW - 28;
        int closeY = winY + 11;
        boolean closeHov = UiWidgets.hit(mouseX, mouseY, closeX, closeY, 18, 18);
        UiWidgets.drawButton(ctx, this.textRenderer, closeX, closeY, 18, 18, "X",
                closeHov ? 0xFFDC2626 : 0xD809090C, closeHov ? 0xFFEF4444 : UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
    }

    private void renderSidebar(DrawContext ctx, int mouseX, int mouseY, int accent) {
        int sx = winX + 1;
        int sy = winY + headerH + 1;
        int sh = winH - headerH - 2;
        ctx.fill(sx, sy, sx + sidebarW, sy + sh, UiWidgets.BG_SIDEBAR);
        ctx.fill(sx + sidebarW, sy, sx + sidebarW + 1, sy + sh, UiWidgets.BORDER_SUBTLE);

        List<String> profiles = ConfigManager.getInstance().listProfiles();
        String activeProfile = ConfigManager.getInstance().getActiveProfile();

        int py = sy + 10;
        UiWidgets.drawSmooth(ctx, this.textRenderer, "PROFILES", sx + 10, py, UiWidgets.TEXT_MUTED, false);
        py += 13;

        int maxListY = winY + winH - 64;
        for (String p : profiles) {
            if (py + 20 > maxListY) break;
            boolean isActive = p.equalsIgnoreCase(activeProfile);
            boolean isDefault = "Default".equalsIgnoreCase(p);
            boolean hov = UiWidgets.hit(mouseX, mouseY, sx + 8, py, sidebarW - 16, 20);
            int rowBg = isActive ? 0xE614141A : (hov ? 0xE0111116 : 0xD809090C);
            int rowBorder = isActive ? accent : UiWidgets.BORDER_SUBTLE;
            RenderUtils.drawRoundedRect(ctx, sx + 8, py, sidebarW - 16, 20, 5, rowBg);
            RenderUtils.drawRoundedOutline(ctx, sx + 8, py, sidebarW - 16, 20, 5, rowBorder);

            int maxLabelW = (!isDefault && hov) ? (sidebarW - 42) : (sidebarW - 30);
            String label = RenderUtils.trimSmoothToWidth(this.textRenderer, p, maxLabelW, UiWidgets.SMOOTH_STYLE);
            UiWidgets.drawSmooth(ctx, this.textRenderer, label, sx + 14, py + 6, isActive ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_MUTED, false);

            if (!isDefault && hov) {
                int delX = sx + sidebarW - 22;
                boolean delHov = UiWidgets.hit(mouseX, mouseY, delX, py + 3, 12, 14);
                UiWidgets.drawSmooth(ctx, this.textRenderer, "×", delX + 2, py + 6, delHov ? 0xFFEF4444 : UiWidgets.TEXT_MUTED, false);
            }
            py += 23;
        }

        int saveY = winY + winH - 54;
        if (creatingProfile) {
            RenderUtils.drawRoundedRect(ctx, sx + 8, saveY, sidebarW - 16, 20, 5, 0xE609090C);
            RenderUtils.drawRoundedOutline(ctx, sx + 8, saveY, sidebarW - 16, 20, 5, accent);
            String txt = newProfileName.isEmpty() ? "Type name + Enter" : newProfileName + "_";
            UiWidgets.drawSmooth(ctx, this.textRenderer,
                    RenderUtils.trimSmoothToWidth(this.textRenderer, txt, sidebarW - 24, UiWidgets.SMOOTH_STYLE),
                    sx + 12, saveY + 6, newProfileName.isEmpty() ? UiWidgets.TEXT_MUTED : UiWidgets.TEXT_PRIMARY, false);
        } else {
            boolean saveHov = UiWidgets.hit(mouseX, mouseY, sx + 8, saveY, sidebarW - 16, 20);
            UiWidgets.drawButton(ctx, this.textRenderer, sx + 8, saveY, sidebarW - 16, 20,
                    "SAVE PROFILE", saveHov ? 0xE614141A : 0xD809090C, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_MUTED);
        }

        int editHudY = winY + winH - 29;
        boolean editHov = UiWidgets.hit(mouseX, mouseY, sx + 8, editHudY, sidebarW - 16, 21);
        UiWidgets.drawButton(ctx, this.textRenderer, sx + 8, editHudY, sidebarW - 16, 21,
                "EDIT HUD LAYOUT", editHov ? 0xFFFDE047 : accent, accent, 0xFF000000);
    }

    private void renderModsTab(DrawContext ctx, int mouseX, int mouseY, int cx, int cy, int cw, int ch, int accent) {
        int fx = cx + 10;
        int fy = cy + 10;
        for (FilterTab f : FilterTab.values()) {
            int fw = UiWidgets.smoothWidth(this.textRenderer, f.label) + 12;
            boolean active = activeFilter == f;
            int bg = active ? accent : (f == FilterTab.NEW ? 0xE614141A : 0xD809090C);
            int tc = active ? 0xFF000000 : UiWidgets.TEXT_PRIMARY;
            UiWidgets.drawButton(ctx, this.textRenderer, fx, fy, fw, 17, f.label, bg, active ? accent : UiWidgets.BORDER_SUBTLE, tc);
            fx += fw + 4;
        }

        int searchX = fx + 4;
        int searchW = Math.max(70, cx + cw - 10 - searchX);
        RenderUtils.drawRoundedRect(ctx, searchX, fy, searchW, 17, 4, 0xE6000000);
        RenderUtils.drawRoundedOutline(ctx, searchX, fy, searchW, 17, 4, searchFocused ? accent : UiWidgets.BORDER_SUBTLE);
        String sLabel = searchQuery.isEmpty() ? (searchFocused ? "|" : "search mods...") : (searchQuery + (searchFocused ? "|" : ""));
        UiWidgets.drawSmooth(ctx, this.textRenderer,
                RenderUtils.trimSmoothToWidth(this.textRenderer, sLabel, searchW - 10, UiWidgets.SMOOTH_STYLE),
                searchX + 6, fy + 5, searchQuery.isEmpty() ? UiWidgets.TEXT_MUTED : UiWidgets.TEXT_PRIMARY, false);

        List<Module> list = getFilteredModules();
        int gridX = cx + 10;
        int gridY = fy + 25;
        int gridW = cw - 20;
        int gridH = ch - 41;

        int cols = 3;
        int gap = 7;
        int cardW = (gridW - gap * (cols - 1)) / cols;
        int cardH = 30;

        int rows = (int) Math.ceil((double) list.size() / cols);
        int totalContentH = Math.max(0, rows * (cardH + gap) - gap);
        maxScroll = Math.max(0, totalContentH - gridH);
        scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset));

        ctx.enableScissor(cx, gridY, cx + cw, gridY + gridH);

        for (int i = 0; i < list.size(); i++) {
            Module m = list.get(i);
            int col = i % cols;
            int row = i / cols;
            int mx = gridX + col * (cardW + gap);
            int my = gridY + row * (cardH + gap) - (int) Math.round(scrollOffset);

            if (my + cardH < gridY || my > gridY + gridH) continue;

            boolean cardHov = UiWidgets.hit(mouseX, mouseY, mx, my, cardW, cardH);
            int gearZoneW = 24;
            int divX = mx + cardW - gearZoneW;
            boolean gearHov = UiWidgets.hit(mouseX, mouseY, divX, my, gearZoneW, cardH);

            int cardBorder = m.isEnabled() ? UiWidgets.BTN_ENABLED : UiWidgets.BTN_DISABLED;
            int cardBg = cardHov ? UiWidgets.BG_CARD_HOVER : UiWidgets.BG_CARD;
            RenderUtils.drawRoundedRect(ctx, mx, my, cardW, cardH, 6, cardBg);
            RenderUtils.drawRoundedOutline(ctx, mx, my, cardW, cardH, 6, cardBorder);

            // Left monochrome icon + Title + optional NEW badge
            int textCol = m.isEnabled() ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_MUTED;
            UiWidgets.drawModuleGlyph(ctx, m.getId(), mx + 13, my + cardH / 2, m.isEnabled() ? 0xFFFFFFFF : 0xFF71717A);

            int textMaxW = cardW - 26 - gearZoneW - 6;
            String name = RenderUtils.trimSmoothToWidth(this.textRenderer, m.getName(), textMaxW, UiWidgets.SMOOTH_STYLE);
            UiWidgets.drawSmooth(ctx, this.textRenderer, name, mx + 25, my + 11, textCol, false);

            if (m.isNew()) {
                int nw = UiWidgets.smoothWidth(this.textRenderer, name);
                if (25 + nw + 18 < cardW - gearZoneW) {
                    ctx.getMatrices().pushMatrix();
                    ctx.getMatrices().translate(mx + 25 + nw + 3, my + 6);
                    ctx.getMatrices().scale(0.65f, 0.65f);
                    UiWidgets.drawSmoothBold(ctx, this.textRenderer, "NEW", 0, 0, 0xFFEF4444, false);
                    ctx.getMatrices().popMatrix();
                }
            }

            // Vertical divider + Gear Settings button
            ctx.fill(divX, my + 6, divX + 1, my + cardH - 6, 0x38FFFFFF);
            if (gearHov) {
                RenderUtils.drawRoundedRect(ctx, divX + 2, my + 3, gearZoneW - 5, cardH - 6, 4, 0xE614141A);
            }
            UiWidgets.drawGearIcon(ctx, divX + gearZoneW / 2, my + cardH / 2, gearHov ? 0xFFFACC15 : 0xFFD4D4D8);
        }

        ctx.disableScissor();

        if (list.isEmpty()) {
            String empty = "No modules match \"" + searchQuery + "\"";
            int ew = UiWidgets.smoothWidth(this.textRenderer, empty);
            UiWidgets.drawSmooth(ctx, this.textRenderer, empty, cx + (cw - ew) / 2, gridY + 50, UiWidgets.TEXT_MUTED, false);
        }

        if (maxScroll > 0) {
            int barX = cx + cw - 5;
            int barH = Math.max(20, (int) ((double) gridH * gridH / (gridH + maxScroll)));
            int barY = gridY + (int) ((scrollOffset / maxScroll) * (gridH - barH));
            RenderUtils.drawRoundedRect(ctx, barX, barY, 3, barH, 2, RenderUtils.withAlpha(accent, 0.7f));
        }
    }

    /**
     * Unified Settings view combining:
     * 1) Module-specific Settings (if any)
     * 2) HUD Appearance & Background Settings (Show Background, Bg Color, Bg Opacity, Border, Border Color, Corner Radius, Text Color, Font, Alignment, Opacity)
     */
    private void renderCombinedOptions(DrawContext ctx, int mouseX, int mouseY, int cx, int cy, int cw, int ch, int accent) {
        String title = optionsHudElement != null ? optionsHudElement.getDisplayName() : optionsModule.getName();
        String desc = optionsModule != null ? optionsModule.getDescription() : "Customize background, border, colors, and layout.";
        boolean modEnabled = optionsModule == null || optionsModule.isEnabled();

        // Top action bar
        UiWidgets.drawButton(ctx, this.textRenderer, cx + 10, cy + 10, openedDirectToElement ? 84 : 58, 19,
                openedDirectToElement ? "< HUD EDITOR" : "< BACK", 0xE6111116, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
        int titleX = cx + (openedDirectToElement ? 102 : 76);
        UiWidgets.drawSmoothBold(ctx, this.textRenderer, RenderUtils.trimSmoothToWidth(this.textRenderer, title, cw - 235, UiWidgets.SMOOTH_BOLD_STYLE),
                titleX, cy + 16, UiWidgets.TEXT_PRIMARY, false);

        if (optionsModule != null) {
            UiWidgets.drawButton(ctx, this.textRenderer, cx + cw - 128, cy + 10, 56, 19,
                    modEnabled ? "ENABLED" : "DISABLED",
                    modEnabled ? UiWidgets.BTN_ENABLED : UiWidgets.BTN_DISABLED, 0, modEnabled ? 0xFF041C0F : 0xFFFFFFFF);
        }
        UiWidgets.drawButton(ctx, this.textRenderer, cx + cw - 66, cy + 10, 56, 19,
                "RESET", 0xE6111116, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_MUTED);

        UiWidgets.drawSmooth(ctx, this.textRenderer, RenderUtils.trimSmoothToWidth(this.textRenderer, desc, cw - 20, UiWidgets.SMOOTH_STYLE),
                cx + 10, cy + 35, UiWidgets.TEXT_MUTED, false);
        ctx.fill(cx + 10, cy + 48, cx + cw - 10, cy + 49, UiWidgets.BORDER_SUBTLE);

        int listY = cy + 54;
        int listH = ch - 62;
        int totalH = computeCombinedOptionsHeight();
        maxScroll = Math.max(0, totalH - listH);
        scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset));

        ctx.enableScissor(cx, listY, cx + cw, listY + listH);
        int y = listY - (int) Math.round(scrollOffset);
        int rowW = cw - 24;
        int rowX = cx + 10;

        // Section A: Module-specific settings
        if (optionsModule != null && !optionsModule.getSettings().isEmpty()) {
            UiWidgets.drawSmoothBold(ctx, this.textRenderer, "MODULE OPTIONS", rowX, y + 2, accent, false);
            y += 16;

            for (Setting<?> s : optionsModule.getSettings()) {
                if (y + 30 >= listY && y <= listY + listH) {
                    if (s instanceof BooleanSetting bs) {
                        UiWidgets.drawToggleRow(ctx, this.textRenderer, rowX, y, rowW, 24,
                                bs.getName(), bs.getValue(), UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24), accent);
                    } else if (s instanceof NumberSetting ns) {
                        double norm = (ns.getValue() - ns.getMin()) / Math.max(0.0001, ns.getMax() - ns.getMin());
                        UiWidgets.drawSlider(ctx, this.textRenderer, rowX, y + 2, rowW, 22,
                                ns.getName(), ns.formatValue(), norm, draggingSlider == ns, accent);
                    } else if (s instanceof EnumSetting<?> es) {
                        RenderUtils.drawRoundedRect(ctx, rowX, y, rowW, 24, 5, UiWidgets.BG_CARD);
                        RenderUtils.drawRoundedOutline(ctx, rowX, y, rowW, 24, 5, UiWidgets.BORDER_SUBTLE);
                        UiWidgets.drawSmooth(ctx, this.textRenderer, es.getName(), rowX + 9, y + 8, UiWidgets.TEXT_PRIMARY, false);
                        String val = es.getValue().name();
                        int bw = Math.max(76, UiWidgets.smoothWidth(this.textRenderer, val) + 18);
                        UiWidgets.drawButton(ctx, this.textRenderer, rowX + rowW - bw - 4, y + 3, bw, 18, val,
                                0xE614141A, accent, UiWidgets.TEXT_PRIMARY);
                    } else if (s instanceof ColorSetting cs) {
                        drawSwatchRow(ctx, rowX, y, rowW, cs.getName(), cs.getValue(), ColorSetting.PALETTE_PRESETS, false, false, accent);
                    } else if (s instanceof KeybindSetting ks) {
                        drawKeybindRow(ctx, rowX, y, rowW, ks, mouseX, mouseY, accent);
                    }
                }
                y += 30;
            }
            y += 6;
        }

        // Section B: HUD Appearance, Background & Style settings
        if (optionsHudElement != null) {
            UiWidgets.drawSmoothBold(ctx, this.textRenderer, "HUD APPEARANCE & BACKGROUND", rowX, y + 2, accent, false);
            y += 16;

            // Visible on HUD
            UiWidgets.drawToggleRow(ctx, this.textRenderer, rowX, y, rowW, 24,
                    "Visible on HUD", optionsHudElement.isVisible(),
                    UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24), accent);
            y += 28;

            // Show Background
            UiWidgets.drawToggleRow(ctx, this.textRenderer, rowX, y, rowW, 24,
                    "Show Background", optionsHudElement.isShowBackground(),
                    UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24), accent);
            y += 28;

            // Background Color Swatches + Theme toggle
            drawSwatchRow(ctx, rowX, y, rowW, "Background Color", optionsHudElement.getBackgroundColor(),
                    ColorSetting.BG_PALETTE_PRESETS, true, optionsHudElement.isUseThemeBackground(), accent);
            y += 28;

            // Background Opacity Slider
            UiWidgets.drawSlider(ctx, this.textRenderer, rowX, y + 2, rowW, 22,
                    "Background Opacity", Math.round(optionsHudElement.getBackgroundOpacity() * 100) + "%",
                    optionsHudElement.getBackgroundOpacity(), activeHudSlider == 0, accent);
            y += 28;

            // Show Border
            UiWidgets.drawToggleRow(ctx, this.textRenderer, rowX, y, rowW, 24,
                    "Show Border", optionsHudElement.isShowBorder(),
                    UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24), accent);
            y += 28;

            // Border Color Swatches
            drawSwatchRow(ctx, rowX, y, rowW, "Border Color", optionsHudElement.getBorderColor(),
                    ColorSetting.PALETTE_PRESETS, false, false, accent);
            y += 28;

            // Corner Radius Slider
            UiWidgets.drawSlider(ctx, this.textRenderer, rowX, y + 2, rowW, 22,
                    "Corner Radius", optionsHudElement.getCornerRadius() + " px",
                    optionsHudElement.getCornerRadius() / 8.0, activeHudSlider == 3, accent);
            y += 28;

            // Overall Opacity Slider
            UiWidgets.drawSlider(ctx, this.textRenderer, rowX, y + 2, rowW, 22,
                    "Element Opacity", Math.round(optionsHudElement.getOpacity() * 100) + "%",
                    (optionsHudElement.getOpacity() - 0.1) / 0.9, activeHudSlider == 1, accent);
            y += 28;

            // Text Size Slider
            UiWidgets.drawSlider(ctx, this.textRenderer, rowX, y + 2, rowW, 22,
                    "Text Size", String.format("%.2fx", optionsHudElement.getTextSize()),
                    (optionsHudElement.getTextSize() - 0.6) / 1.4, activeHudSlider == 2, accent);
            y += 28;

            // Text Color Swatches + Theme toggle
            drawSwatchRow(ctx, rowX, y, rowW, "Text Color", optionsHudElement.getTextColor(),
                    ColorSetting.PALETTE_PRESETS, true, optionsHudElement.isUseThemeColor(), accent);
            y += 28;

            // Alignment + Font Style row
            int halfW = (rowW - 8) / 2;
            UiWidgets.drawButton(ctx, this.textRenderer, rowX, y, halfW, 22,
                    "Align: " + optionsHudElement.getAlignment().getLabel(), UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
            UiWidgets.drawButton(ctx, this.textRenderer, rowX + halfW + 8, y, halfW, 22,
                    "Font: " + optionsHudElement.getFontStyle().getLabel(), UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
        }

        ctx.disableScissor();

        if (maxScroll > 0) {
            int barX = cx + cw - 5;
            int barH = Math.max(20, (int) ((double) listH * listH / (listH + maxScroll)));
            int barY = listY + (int) ((scrollOffset / maxScroll) * (listH - barH));
            RenderUtils.drawRoundedRect(ctx, barX, barY, 3, barH, 1, RenderUtils.withAlpha(accent, 0.7f));
        }
    }

    private void drawSwatchRow(DrawContext ctx, int x, int y, int w, String label, int activeColor,
                               int[] presets, boolean showThemeToggle, boolean themeActive, int accent) {
        RenderUtils.drawRoundedRect(ctx, x, y, w, 24, 5, UiWidgets.BG_CARD);
        RenderUtils.drawRoundedOutline(ctx, x, y, w, 24, 5, UiWidgets.BORDER_SUBTLE);
        UiWidgets.drawSmooth(ctx, this.textRenderer, label, x + 9, y + 8, UiWidgets.TEXT_PRIMARY, false);

        int rightEdge = x + w - 6;
        if (showThemeToggle) {
            int tw = 44;
            UiWidgets.drawButton(ctx, this.textRenderer, rightEdge - tw, y + 4, tw, 16,
                    "Theme", themeActive ? accent : 0xE614141A,
                    themeActive ? accent : UiWidgets.BORDER_SUBTLE,
                    themeActive ? 0xFF000000 : UiWidgets.TEXT_MUTED);
            rightEdge -= tw + 6;
        }

        for (int i = 0; i < presets.length; i++) {
            int swX = rightEdge - (presets.length - i) * 19;
            int col = presets[i];
            RenderUtils.drawRoundedRect(ctx, swX, y + 5, 15, 14, 3, col);
            RenderUtils.drawRoundedOutline(ctx, swX, y + 5, 15, 14, 3, 0x55FFFFFF);
            if (!themeActive && (activeColor & 0xFFFFFF) == (col & 0xFFFFFF)) {
                RenderUtils.drawRoundedOutline(ctx, swX - 1, y + 4, 17, 16, 4, 0xFFFFFFFF);
            }
        }
    }

    private void drawKeybindRow(DrawContext ctx, int x, int y, int w, KeybindSetting ks,
                                int mouseX, int mouseY, int accent) {
        boolean listening = listeningKeybind == ks;
        boolean hovered = UiWidgets.hit(mouseX, mouseY, x, y, w, 24);
        RenderUtils.drawRoundedRect(ctx, x, y, w, 24, 5, listening ? 0xE614141A : (hovered ? UiWidgets.BG_CARD_HOVER : UiWidgets.BG_CARD));
        RenderUtils.drawRoundedOutline(ctx, x, y, w, 24, 5, listening ? 0xFFFFFFFF : UiWidgets.BORDER_SUBTLE);
        UiWidgets.drawSmooth(ctx, this.textRenderer, ks.getName(), x + 9, y + 8, UiWidgets.TEXT_PRIMARY, false);

        String btnLabel = listening ? "Press key..." : ks.getDisplayName();
        int bw = Math.max(76, UiWidgets.smoothWidth(this.textRenderer, btnLabel) + 18);
        int bx = x + w - bw - 4;
        boolean btnHov = UiWidgets.hit(mouseX, mouseY, bx, y + 3, bw, 18);
        int btnBg = listening ? 0xE614141A : (ks.isUnbound() ? 0xD809090C : (btnHov ? 0xF01C1C24 : 0xE6111116));
        int btnBorder = listening ? 0xFFFFFFFF : (ks.isUnbound() ? UiWidgets.BORDER_SUBTLE : accent);
        int btnText = listening ? 0xFFFFFFFF : (ks.isUnbound() ? UiWidgets.TEXT_MUTED : UiWidgets.TEXT_PRIMARY);
        UiWidgets.drawButton(ctx, this.textRenderer, bx, y + 3, bw, 18, btnLabel, btnBg, btnBorder, btnText);

        if (hovered && !listening) {
            String hint = ks.isUnbound() ? "Click to bind" : "R-Click to clear";
            int hw = UiWidgets.smoothWidth(this.textRenderer, hint);
            int labelEnd = x + 9 + UiWidgets.smoothWidth(this.textRenderer, ks.getName()) + 10;
            if (bx - hw - 10 > labelEnd) {
                UiWidgets.drawSmooth(ctx, this.textRenderer, hint, bx - hw - 8, y + 8, 0xFF71717A, false);
            }
        }
    }

    private int computeCombinedOptionsHeight() {
        int h = 0;
        if (optionsModule != null && !optionsModule.getSettings().isEmpty()) {
            h += 16 + optionsModule.getSettings().size() * 30 + 6;
        }
        if (optionsHudElement != null) {
            h += 16 + 11 * 28;
        }
        return h + 10;
    }

    private void renderSettingsTab(DrawContext ctx, int mouseX, int mouseY, int cx, int cy, int cw, int ch, int accent) {
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        PerformanceModeModule perf = ModuleManager.getInstance().get(PerformanceModeModule.class);
        if (theme == null) return;

        UiWidgets.drawSmoothBold(ctx, this.textRenderer, "Client Theme, Keybind & Performance Settings", cx + 12, cy + 10, UiWidgets.TEXT_PRIMARY, false);
        int y = cy + 28;
        int w = cw - 24;

        RenderUtils.drawRoundedRect(ctx, cx + 12, y, w, 24, 5, UiWidgets.BG_CARD);
        RenderUtils.drawRoundedOutline(ctx, cx + 12, y, w, 24, 5, UiWidgets.BORDER_SUBTLE);
        UiWidgets.drawSmooth(ctx, this.textRenderer, "Active Theme", cx + 20, y + 8, UiWidgets.TEXT_PRIMARY, false);
        UiWidgets.drawButton(ctx, this.textRenderer, cx + 12 + w - 116, y + 3, 110, 18,
                theme.getActiveTheme().getDisplayName(), 0xE614141A, accent, UiWidgets.TEXT_PRIMARY);
        y += 28;

        drawSwatchRow(ctx, cx + 12, y, w, "Accent Color", theme.accentOverride.getValue(), ColorSetting.PALETTE_PRESETS, false, false, accent);
        y += 28;

        drawKeybindRow(ctx, cx + 12, y, w, theme.menuKey, mouseX, mouseY, accent);
        y += 28;

        if (perf != null) {
            UiWidgets.drawToggleRow(ctx, this.textRenderer, cx + 12, y, w, 24,
                    "Performance Mode (Disable Animations & Boost Caching)", perf.isEnabled(),
                    UiWidgets.hit(mouseX, mouseY, cx + 12, y, w, 24), accent);
            y += 28;
        }

        UiWidgets.drawToggleRow(ctx, this.textRenderer, cx + 12, y, w, 24,
                "HUD Editor Grid Snap", theme.snapToGrid.getValue(),
                UiWidgets.hit(mouseX, mouseY, cx + 12, y, w, 24), accent);
        y += 28;

        UiWidgets.drawToggleRow(ctx, this.textRenderer, cx + 12, y, w, 24,
                "HUD Editor Edge & Element Alignment Guides", theme.snapToEdges.getValue(),
                UiWidgets.hit(mouseX, mouseY, cx + 12, y, w, 24), accent);
        y += 31;

        UiWidgets.drawButton(ctx, this.textRenderer, cx + 12, y, 128, 22,
                "Theme Options", 0xE6111116, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
        UiWidgets.drawButton(ctx, this.textRenderer, cx + 148, y, 124, 22,
                "Reset HUD Layout", 0xE61F0909, 0x99EF4444, UiWidgets.TEXT_PRIMARY);
        UiWidgets.drawButton(ctx, this.textRenderer, cx + 280, y, 118, 22,
                "Save Config Now", accent, accent, 0xFF000000);
    }

    private List<Module> getFilteredModules() {
        List<Module> out = new ArrayList<>();
        String q = searchQuery.trim().toLowerCase(Locale.ROOT);
        for (Module m : ModuleManager.getInstance().getAll()) {
            boolean catOk = switch (activeFilter) {
                case ALL -> true;
                case NEW -> m.isNew();
                case HUD -> m.getCategory() == ModuleCategory.HUD;
                case PVP -> m.getCategory() == ModuleCategory.PVP;
                case VISUALS -> m.getCategory() == ModuleCategory.VISUALS;
                case PERF -> m.getCategory() == ModuleCategory.PERFORMANCE;
                case GENERAL -> m.getCategory() == ModuleCategory.GENERAL || m.getCategory() == ModuleCategory.SETTINGS;
            };
            if (!catOk) continue;
            if (!q.isEmpty()) {
                boolean match = m.getName().toLowerCase(Locale.ROOT).contains(q)
                        || m.getDescription().toLowerCase(Locale.ROOT).contains(q);
                if (!match) continue;
            }
            out.add(m);
        }
        return out;
    }

    private void openModuleOptions(Module m) {
        listeningKeybind = null;
        optionsModule = m;
        if (m instanceof HudFeatureModule hm) {
            optionsHudElement = hm.getHudElement();
        } else {
            optionsHudElement = HudManager.getInstance().findByModuleId(m.getId());
        }
        scrollOffset = 0;
    }

    private void commitKeybind(KeybindSetting ks, int code) {
        ks.setValue(code);
        ks.suppressBriefly();
        listeningKeybind = null;
        KeybindManager.getInstance().syncToVanillaBindings();
        ConfigManager.getInstance().save();
    }

    @Override
    public boolean mouseClicked(Click click, boolean doubled) {
        computeLayout();
        double mx = click.x();
        double my = click.y();
        int button = click.button();

        if (listeningKeybind != null) {
            if (button == 0) {
                listeningKeybind = null;
            } else {
                commitKeybind(listeningKeybind, -100 - button);
            }
            return true;
        }

        if (button != 0 && button != 1) {
            ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
            if (theme != null && theme.menuKey.getValue() <= -100 && (-theme.menuKey.getValue() - 100) == button) {
                theme.menuKey.suppressBriefly();
                close();
                return true;
            }
            return super.mouseClicked(click, doubled);
        }

        if (button == 0) {
            if (UiWidgets.hit(mx, my, winX + winW - 28, winY + 11, 18, 18)) {
                close();
                return true;
            }

            int tabX = winX + sidebarW + 14;
            for (TopTab tab : TopTab.values()) {
                int tw = Math.max(68, UiWidgets.smoothWidth(this.textRenderer, tab.name()) + 24);
                if (UiWidgets.hit(mx, my, tabX, winY + 10, tw, 20)) {
                    activeTab = tab;
                    optionsModule = null;
                    optionsHudElement = null;
                    listeningKeybind = null;
                    scrollOffset = 0;
                    searchFocused = false;
                    return true;
                }
                tabX += tw + 8;
            }

            int sx = winX + 1;
            int sy = winY + headerH + 1;
            if (UiWidgets.hit(mx, my, sx, sy, sidebarW, winH - headerH)) {
                searchFocused = false;
                int editHudY = winY + winH - 29;
                if (UiWidgets.hit(mx, my, sx + 8, editHudY, sidebarW - 16, 21)) {
                    if (this.client != null) {
                        this.client.setScreen(new HudEditorScreen());
                    }
                    return true;
                }

                int saveY = winY + winH - 54;
                if (UiWidgets.hit(mx, my, sx + 8, saveY, sidebarW - 16, 20)) {
                    creatingProfile = !creatingProfile;
                    newProfileName = "";
                    return true;
                }

                List<String> profiles = ConfigManager.getInstance().listProfiles();
                int py = sy + 23;
                int maxListY = winY + winH - 64;
                for (String p : profiles) {
                    if (py + 20 > maxListY) break;
                    boolean isDefault = "Default".equalsIgnoreCase(p);
                    if (!isDefault && UiWidgets.hit(mx, my, sx + sidebarW - 22, py + 3, 12, 14)) {
                        ConfigManager.getInstance().deleteProfile(p);
                        return true;
                    }
                    if (UiWidgets.hit(mx, my, sx + 8, py, sidebarW - 16, 20)) {
                        ConfigManager.getInstance().loadProfile(p);
                        return true;
                    }
                    py += 23;
                }
                return true;
            }
        }

        int contentX = winX + sidebarW + 1;
        int contentY = winY + headerH + 1;
        int contentW = winW - sidebarW - 1;
        int contentH = winH - headerH - 1;

        if (optionsModule != null || optionsHudElement != null) {
            return handleCombinedOptionsClick(mx, my, button, contentX, contentY, contentW, contentH);
        }

        return switch (activeTab) {
            case MODS -> button == 0 && handleModsClick(mx, my, contentX, contentY, contentW, contentH);
            case SETTINGS -> handleSettingsClick(mx, my, button, contentX, contentY, contentW);
        };
    }

    private boolean handleModsClick(double mx, double my, int cx, int cy, int cw, int ch) {
        int fx = cx + 10;
        int fy = cy + 10;
        for (FilterTab f : FilterTab.values()) {
            int fw = UiWidgets.smoothWidth(this.textRenderer, f.label) + 12;
            if (UiWidgets.hit(mx, my, fx, fy, fw, 17)) {
                activeFilter = f;
                scrollOffset = 0;
                searchFocused = false;
                return true;
            }
            fx += fw + 4;
        }

        int searchX = fx + 4;
        int searchW = Math.max(70, cx + cw - 10 - searchX);
        if (UiWidgets.hit(mx, my, searchX, fy, searchW, 17)) {
            searchFocused = true;
            return true;
        }
        searchFocused = false;

        List<Module> list = getFilteredModules();
        int gridX = cx + 10;
        int gridY = fy + 25;
        int gridW = cw - 20;
        int gridH = ch - 41;
        if (!UiWidgets.hit(mx, my, cx, gridY, cw, gridH)) return false;

        int cols = 3;
        int gap = 7;
        int cardW = (gridW - gap * (cols - 1)) / cols;
        int cardH = 30;

        for (int i = 0; i < list.size(); i++) {
            Module m = list.get(i);
            int col = i % cols;
            int row = i / cols;
            int cardX = gridX + col * (cardW + gap);
            int cardY = gridY + row * (cardH + gap) - (int) Math.round(scrollOffset);
            if (!UiWidgets.hit(mx, my, cardX, cardY, cardW, cardH)) continue;

            int gearZoneW = 24;
            int divX = cardX + cardW - gearZoneW;
            if (mx >= divX) {
                openModuleOptions(m);
            } else {
                m.toggle();
            }
            return true;
        }
        return false;
    }

    private boolean handleCombinedOptionsClick(double mx, double my, int button, int cx, int cy, int cw, int ch) {
        if (button == 0) {
            int backW = openedDirectToElement ? 84 : 58;
            if (UiWidgets.hit(mx, my, cx + 10, cy + 10, backW, 19)) {
                listeningKeybind = null;
                if (openedDirectToElement) {
                    close();
                } else {
                    optionsModule = null;
                    optionsHudElement = null;
                    scrollOffset = 0;
                }
                return true;
            }
            if (optionsModule != null && UiWidgets.hit(mx, my, cx + cw - 128, cy + 10, 56, 19)) {
                optionsModule.toggle();
                return true;
            }
            if (UiWidgets.hit(mx, my, cx + cw - 66, cy + 10, 56, 19)) {
                listeningKeybind = null;
                if (optionsModule != null) optionsModule.resetToDefaults();
                if (optionsHudElement != null) optionsHudElement.resetLayout();
                KeybindManager.getInstance().syncToVanillaBindings();
                ConfigManager.getInstance().save();
                return true;
            }
        }

        int listY = cy + 54;
        int listH = ch - 62;
        if (!UiWidgets.hit(mx, my, cx, listY, cw, listH)) return false;

        int y = listY - (int) Math.round(scrollOffset);
        int rowW = cw - 24;
        int rowX = cx + 10;

        if (optionsModule != null && !optionsModule.getSettings().isEmpty()) {
            y += 16;
            for (Setting<?> s : optionsModule.getSettings()) {
                if (UiWidgets.hit(mx, my, rowX, y, rowW, 26)) {
                    if (s instanceof KeybindSetting ks) {
                        if (button == 1) {
                            commitKeybind(ks, GLFW.GLFW_KEY_UNKNOWN);
                        } else if (button == 0) {
                            listeningKeybind = ks;
                        }
                        return true;
                    }
                    if (button != 0) return false;
                    if (s instanceof BooleanSetting bs) {
                        bs.toggle();
                        ConfigManager.getInstance().markDirty();
                        return true;
                    } else if (s instanceof NumberSetting ns) {
                        draggingSlider = ns;
                        sliderDragX = rowX;
                        sliderDragW = rowW;
                        applyNumberSlider(ns, mx);
                        return true;
                    } else if (s instanceof EnumSetting<?> es) {
                        es.cycle();
                        ConfigManager.getInstance().markDirty();
                        return true;
                    } else if (s instanceof ColorSetting cs) {
                        int clicked = hitSwatch(mx, my, rowX, y, rowW, ColorSetting.PALETTE_PRESETS, false);
                        if (clicked >= 0) {
                            cs.setValue(ColorSetting.PALETTE_PRESETS[clicked]);
                            ConfigManager.getInstance().markDirty();
                            return true;
                        }
                    }
                }
                y += 30;
            }
            y += 6;
        }
        if (button != 0) return false;

        if (optionsHudElement != null) {
            y += 16;

            // 1. Visible
            if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                optionsHudElement.setVisible(!optionsHudElement.isVisible());
                return true;
            }
            y += 28;

            // 2. Show Background
            if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                optionsHudElement.setShowBackground(!optionsHudElement.isShowBackground());
                return true;
            }
            y += 28;

            // 3. Background Color + Theme toggle
            if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                if (hitThemeToggle(mx, my, rowX, y, rowW)) {
                    optionsHudElement.setUseThemeBackground(!optionsHudElement.isUseThemeBackground());
                    return true;
                }
                int idx = hitSwatch(mx, my, rowX, y, rowW, ColorSetting.BG_PALETTE_PRESETS, true);
                if (idx >= 0) {
                    optionsHudElement.setBackgroundColor(ColorSetting.BG_PALETTE_PRESETS[idx]);
                    optionsHudElement.setShowBackground(true);
                    return true;
                }
            }
            y += 28;

            // 4. Background Opacity slider
            if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                activeHudSlider = 0;
                sliderDragX = rowX;
                sliderDragW = rowW;
                applyHudSlider(0, mx);
                return true;
            }
            y += 28;

            // 5. Show Border
            if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                optionsHudElement.setShowBorder(!optionsHudElement.isShowBorder());
                return true;
            }
            y += 28;

            // 6. Border Color
            if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                int idx = hitSwatch(mx, my, rowX, y, rowW, ColorSetting.PALETTE_PRESETS, false);
                if (idx >= 0) {
                    optionsHudElement.setBorderColor(ColorSetting.PALETTE_PRESETS[idx]);
                    optionsHudElement.setShowBorder(true);
                    return true;
                }
            }
            y += 28;

            // 7. Corner Radius slider
            if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                activeHudSlider = 3;
                sliderDragX = rowX;
                sliderDragW = rowW;
                applyHudSlider(3, mx);
                return true;
            }
            y += 28;

            // 8. Element Opacity slider
            if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                activeHudSlider = 1;
                sliderDragX = rowX;
                sliderDragW = rowW;
                applyHudSlider(1, mx);
                return true;
            }
            y += 28;

            // 9. Text Size slider
            if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                activeHudSlider = 2;
                sliderDragX = rowX;
                sliderDragW = rowW;
                applyHudSlider(2, mx);
                return true;
            }
            y += 28;

            // 10. Text Color + Theme toggle
            if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                if (hitThemeToggle(mx, my, rowX, y, rowW)) {
                    optionsHudElement.setUseThemeColor(!optionsHudElement.isUseThemeColor());
                    return true;
                }
                int idx = hitSwatch(mx, my, rowX, y, rowW, ColorSetting.PALETTE_PRESETS, true);
                if (idx >= 0) {
                    optionsHudElement.setTextColor(ColorSetting.PALETTE_PRESETS[idx]);
                    return true;
                }
            }
            y += 28;

            // 11. Alignment + Font Style
            int halfW = (rowW - 8) / 2;
            if (UiWidgets.hit(mx, my, rowX, y, halfW, 22)) {
                HudAlignment[] vals = HudAlignment.values();
                optionsHudElement.setAlignment(vals[(optionsHudElement.getAlignment().ordinal() + 1) % vals.length]);
                return true;
            }
            if (UiWidgets.hit(mx, my, rowX + halfW + 8, y, halfW, 22)) {
                HudFontStyle[] vals = HudFontStyle.values();
                optionsHudElement.setFontStyle(vals[(optionsHudElement.getFontStyle().ordinal() + 1) % vals.length]);
                return true;
            }
        }
        return false;
    }

    private boolean hitThemeToggle(double mx, double my, int rowX, int rowY, int rowW) {
        int rightEdge = rowX + rowW - 6;
        return UiWidgets.hit(mx, my, rightEdge - 44, rowY + 4, 44, 16);
    }

    private int hitSwatch(double mx, double my, int rowX, int rowY, int rowW, int[] presets, boolean hasThemeToggle) {
        int rightEdge = rowX + rowW - 6;
        if (hasThemeToggle) rightEdge -= 50;
        for (int i = 0; i < presets.length; i++) {
            int swX = rightEdge - (presets.length - i) * 19;
            if (UiWidgets.hit(mx, my, swX, rowY + 5, 15, 14)) {
                return i;
            }
        }
        return -1;
    }

    private boolean handleSettingsClick(double mx, double my, int button, int cx, int cy, int cw) {
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        PerformanceModeModule perf = ModuleManager.getInstance().get(PerformanceModeModule.class);
        if (theme == null) return false;

        int y = cy + 28;
        int w = cw - 24;
        if (button == 0 && UiWidgets.hit(mx, my, cx + 12 + w - 116, y + 3, 110, 18)) {
            theme.theme.cycle();
            HudManager.getInstance().markAllDirty();
            ConfigManager.getInstance().markDirty();
            return true;
        }
        y += 28;
        if (button == 0) {
            int accentHit = hitSwatch(mx, my, cx + 12, y, w, ColorSetting.PALETTE_PRESETS, false);
            if (accentHit >= 0) {
                theme.accentOverride.setValue(ColorSetting.PALETTE_PRESETS[accentHit]);
                HudManager.getInstance().markAllDirty();
                ConfigManager.getInstance().markDirty();
                return true;
            }
        }
        y += 28;
        if (UiWidgets.hit(mx, my, cx + 12, y, w, 24)) {
            if (button == 1) {
                commitKeybind(theme.menuKey, GLFW.GLFW_KEY_UNKNOWN);
            } else if (button == 0) {
                listeningKeybind = theme.menuKey;
            }
            return true;
        }
        y += 28;
        if (button != 0) return false;

        if (perf != null) {
            if (UiWidgets.hit(mx, my, cx + 12, y, w, 24)) {
                perf.toggle();
                return true;
            }
            y += 28;
        }
        if (UiWidgets.hit(mx, my, cx + 12, y, w, 24)) {
            theme.snapToGrid.toggle();
            ConfigManager.getInstance().markDirty();
            return true;
        }
        y += 28;
        if (UiWidgets.hit(mx, my, cx + 12, y, w, 24)) {
            theme.snapToEdges.toggle();
            ConfigManager.getInstance().markDirty();
            return true;
        }
        y += 31;
        if (UiWidgets.hit(mx, my, cx + 12, y, 128, 22)) {
            openModuleOptions(theme);
            return true;
        }
        if (UiWidgets.hit(mx, my, cx + 148, y, 124, 22)) {
            HudManager.getInstance().resetAllLayouts();
            ConfigManager.getInstance().save();
            return true;
        }
        if (UiWidgets.hit(mx, my, cx + 280, y, 118, 22)) {
            ConfigManager.getInstance().save();
            return true;
        }
        return false;
    }

    @Override
    public boolean mouseDragged(Click click, double offsetX, double offsetY) {
        if (draggingSlider instanceof NumberSetting ns) {
            applyNumberSlider(ns, click.x());
            return true;
        }
        if (activeHudSlider >= 0 && optionsHudElement != null) {
            applyHudSlider(activeHudSlider, click.x());
            return true;
        }
        return super.mouseDragged(click, offsetX, offsetY);
    }

    @Override
    public boolean mouseReleased(Click click) {
        if (draggingSlider != null || activeHudSlider >= 0) {
            draggingSlider = null;
            activeHudSlider = -1;
            ConfigManager.getInstance().save();
        }
        return super.mouseReleased(click);
    }

    @Override
    public boolean mouseScrolled(double mouseX, double mouseY, double horizontalAmount, double verticalAmount) {
        if (maxScroll > 0) {
            scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset - verticalAmount * 22.0));
            return true;
        }
        return super.mouseScrolled(mouseX, mouseY, horizontalAmount, verticalAmount);
    }

    @Override
    public boolean keyPressed(KeyInput input) {
        int key = input.key();
        if (listeningKeybind != null) {
            if (key == GLFW.GLFW_KEY_ESCAPE) {
                listeningKeybind = null;
                return true;
            }
            if (key == GLFW.GLFW_KEY_BACKSPACE || key == GLFW.GLFW_KEY_DELETE) {
                commitKeybind(listeningKeybind, GLFW.GLFW_KEY_UNKNOWN);
                return true;
            }
            if (key != GLFW.GLFW_KEY_UNKNOWN) {
                commitKeybind(listeningKeybind, key);
                return true;
            }
            return true;
        }

        if (creatingProfile) {
            if (key == GLFW.GLFW_KEY_ENTER || key == GLFW.GLFW_KEY_KP_ENTER) {
                if (!newProfileName.isBlank()) {
                    ConfigManager.getInstance().saveProfile(newProfileName.trim());
                }
                creatingProfile = false;
                newProfileName = "";
                return true;
            }
            if (key == GLFW.GLFW_KEY_BACKSPACE && !newProfileName.isEmpty()) {
                newProfileName = newProfileName.substring(0, newProfileName.length() - 1);
                return true;
            }
            if (key == GLFW.GLFW_KEY_ESCAPE) {
                creatingProfile = false;
                newProfileName = "";
                return true;
            }
            return true;
        }

        if (searchFocused) {
            if (key == GLFW.GLFW_KEY_BACKSPACE && !searchQuery.isEmpty()) {
                searchQuery = searchQuery.substring(0, searchQuery.length() - 1);
                scrollOffset = 0;
                return true;
            }
            if (key == GLFW.GLFW_KEY_ESCAPE) {
                searchFocused = false;
                return true;
            }
        }

        if (key == GLFW.GLFW_KEY_ESCAPE) {
            if ((optionsModule != null || optionsHudElement != null) && !openedDirectToElement) {
                optionsModule = null;
                optionsHudElement = null;
                listeningKeybind = null;
                return true;
            }
            close();
            return true;
        }
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        int menuKeyCode = theme != null ? theme.menuKey.getValue() : GLFW.GLFW_KEY_RIGHT_SHIFT;
        if (menuKeyCode > 0 && key == menuKeyCode) {
            if (theme != null) theme.menuKey.suppressBriefly();
            close();
            return true;
        }
        return super.keyPressed(input);
    }

    @Override
    public boolean charTyped(CharInput input) {
        if (input.isValidChar()) {
            if (creatingProfile && newProfileName.length() < 20) {
                newProfileName += input.asString();
                return true;
            }
            if (searchFocused && searchQuery.length() < 24) {
                searchQuery += input.asString();
                scrollOffset = 0;
                return true;
            }
        }
        return super.charTyped(input);
    }

    @Override
    public void close() {
        ConfigManager.getInstance().save();
        if (this.client != null && returnScreen != null) {
            this.client.setScreen(returnScreen);
        } else {
            super.close();
        }
    }

    private void applyNumberSlider(NumberSetting ns, double mouseX) {
        double t = Math.max(0.0, Math.min(1.0, (mouseX - sliderDragX) / Math.max(1.0, sliderDragW)));
        ns.setValue(ns.getMin() + t * (ns.getMax() - ns.getMin()));
        ConfigManager.getInstance().markDirty();
    }

    private void applyHudSlider(int sliderId, double mouseX) {
        double t = Math.max(0.0, Math.min(1.0, (mouseX - sliderDragX) / Math.max(1.0, sliderDragW)));
        switch (sliderId) {
            case 0 -> optionsHudElement.setBackgroundOpacity((float) t);
            case 1 -> optionsHudElement.setOpacity((float) (0.1 + t * 0.9));
            case 2 -> optionsHudElement.setTextSize((float) (0.6 + t * 1.4));
            case 3 -> optionsHudElement.setCornerRadius((int) Math.round(t * 8.0));
        }
    }
}
