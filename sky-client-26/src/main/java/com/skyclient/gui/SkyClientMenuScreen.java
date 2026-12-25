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
import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/**
 * Sky Client Main Menu styled with a clean translucent slate-charcoal layout,
 * large icon mod cards with split OPTIONS/gear bars and emerald/crimson status toggles,
 * cached filtering/sorting for minimal CPU/GPU overhead, Waypoints tab, and deep per-mod customization.
 */
public class SkyClientMenuScreen extends Screen {
    private enum TopTab { MODS, SETTINGS, WAYPOINTS }
    private enum FilterTab {
        ALL("ALL"), NEW("NEW"), HUD("HUD"), PVP("PVP"), VISUALS("VISUALS"), PERF("PERF"), GENERAL("GENERAL");
        final String label;
        FilterTab(String label) { this.label = label; }
    }
    private enum SortMode { DEFAULT, AZ, ENABLED }
    private enum OptionsTab { OPTIONS, APPEARANCE }

    private final Screen returnScreen;
    private final boolean openedDirectToElement;
    private TopTab activeTab = TopTab.MODS;
    private FilterTab activeFilter = FilterTab.ALL;
    private SortMode sortMode = SortMode.AZ;
    private boolean compactView = false;

    private String searchQuery = "";
    private boolean searchFocused = false;
    private String lastKeyTypedChar = "";
    private long lastKeyTypedAtMs = 0L;

    private Module optionsModule = null;
    private HudElement optionsHudElement = null;
    private OptionsTab optionsTab = OptionsTab.OPTIONS;

    // Cached filtered module list (zero per-frame allocations)
    private List<Module> cachedFiltered = new ArrayList<>();
    private boolean filterDirty = true;

    // Slider drag state
    private Setting<?> draggingSlider = null;
    private int activeHudSlider = -1; // 0=bgOpacity, 1=opacity, 2=textSize, 3=cornerRadius, 4=borderOpacity, 5=padX, 6=padY, 7=scaleX, 8=scaleY
    private int sliderDragX = 0;
    private int sliderDragW = 1;

    private boolean creatingProfile = false;
    private String newProfileName = "";
    private String renamingProfile = null;
    private String renameBuffer = "";
    private KeybindSetting listeningKeybind = null;
    private String shareCodeInput = "";
    private boolean shareCodeFocused = false;

    private double scrollOffset = 0.0;
    private double maxScroll = 0.0;
    private boolean draggingScrollbar = false;
    private double scrollbarDragOffsetY = 0.0;
    private int lastBarX = 0, lastBarY = 0, lastBarH = 0, lastThumbY = 0, lastThumbH = 0;
    private final long openTimeMs = System.currentTimeMillis();
    private String statusFlash = "";
    private long statusFlashUntil = 0L;

    // Window layout geometry (recomputed only when dimensions change)
    private int lastW = -1, lastH = -1;
    private int winX, winY, winW, winH;
    private final int sidebarW = 136;
    private final int headerH = 38;

    private static final TopTab[] TOP_TABS = TopTab.values();
    private static final FilterTab[] FILTER_TABS = FilterTab.values();
    private static final String[] QUICK_STYLE_KEYS = {"GLASS", "SOLID", "MINIMAL", "OUTLINE"};

    public SkyClientMenuScreen(Screen returnScreen) {
        super(Component.literal("Sky Client"));
        this.returnScreen = returnScreen;
        this.openedDirectToElement = false;
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        if (theme != null) {
            this.compactView = theme.compactGrid.getValue();
        }
    }

    public SkyClientMenuScreen(Screen returnScreen, HudElement directHudElement) {
        super(Component.literal("Sky Client"));
        this.returnScreen = returnScreen;
        this.openedDirectToElement = directHudElement != null;
        if (directHudElement != null) {
            this.optionsHudElement = directHudElement;
            this.optionsModule = ModuleManager.getInstance().getById(directHudElement.getModuleId());
            this.optionsTab = OptionsTab.APPEARANCE;
        }
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    private void computeLayout() {
        if (this.width == lastW && this.height == lastH) return;
        lastW = this.width;
        lastH = this.height;
        winW = Math.min(640, Math.max(480, this.width - 36));
        winH = Math.min(380, Math.max(280, this.height - 32));
        winX = (this.width - winW) / 2;
        winY = (this.height - winH) / 2;
    }

    private void markFilterDirty() {
        filterDirty = true;
    }

    private void showFlash(String msg) {
        statusFlash = msg;
        statusFlashUntil = System.currentTimeMillis() + 1800L;
    }

    private List<Module> getFilteredModules() {
        if (!filterDirty) return cachedFiltered;
        filterDirty = false;
        List<Module> out = new ArrayList<>();
        String q = searchQuery.trim().toLowerCase(Locale.ROOT);
        for (Module m : ModuleManager.getInstance().getAll()) {
            if (q.isEmpty()) {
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
            } else {
                boolean match = m.getName().toLowerCase(Locale.ROOT).contains(q)
                        || m.getDescription().toLowerCase(Locale.ROOT).contains(q)
                        || m.getId().toLowerCase(Locale.ROOT).contains(q)
                        || m.getCategory().name().toLowerCase(Locale.ROOT).contains(q);
                if (!match) continue;
            }
            out.add(m);
        }
        if (sortMode == SortMode.AZ) {
            out.sort(Comparator.comparing(Module::getName, String.CASE_INSENSITIVE_ORDER));
        } else if (sortMode == SortMode.ENABLED) {
            out.sort((a, b) -> {
                int cmp = Boolean.compare(b.isEnabled(), a.isEnabled());
                return cmp != 0 ? cmp : a.getName().compareToIgnoreCase(b.getName());
            });
        }
        cachedFiltered = out;
        return cachedFiltered;
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor ctx, int mouseX, int mouseY, float delta) {}

    @Override
    public void extractRenderState(GuiGraphicsExtractor ctx, int mouseX, int mouseY, float delta) {
        computeLayout();
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        PerformanceModeModule perf = ModuleManager.getInstance().get(PerformanceModeModule.class);
        int accent = theme != null ? theme.getAccentColor() : UiWidgets.ACCENT_ICE;
        boolean lowDetail = perf != null && perf.shouldUseLowDetailCards();

        float animAlpha = 1.0f;
        if (perf == null || !perf.shouldDisableAnimations()) {
            float speed = theme != null ? theme.animationSpeed.getFloatValue() : 1.0f;
            float t = Math.max(0.0f, Math.min(1.0f, (System.currentTimeMillis() - openTimeMs) / 130.0f * speed));
            animAlpha = 0.35f + 0.65f * (1f - (1f - t) * (1f - t));
        }

        // Clean lightweight translucent backdrop (zero expensive blur shaders)
        ctx.fill(0, 0, this.width, this.height, RenderUtils.withAlpha(0x000000, 0.38f * animAlpha));

        int rawBg = theme != null ? theme.getActiveTheme().getPanelBackground() : UiWidgets.BG_WINDOW;
        float userOpacity = theme != null ? theme.panelOpacity.getFloatValue() : 0.88f;
        int winBg = RenderUtils.withAlpha(rawBg, userOpacity * animAlpha);

        RenderUtils.drawSoftShadow(ctx, winX, winY, winW, winH, 6);
        RenderUtils.drawCardBox(ctx, winX, winY, winW, winH, 6, winBg, UiWidgets.BORDER_SUBTLE, lowDetail);

        renderHeader(ctx, mouseX, mouseY, accent, lowDetail);
        renderSidebar(ctx, mouseX, mouseY, accent, lowDetail);

        int contentX = winX + sidebarW + 1;
        int contentY = winY + headerH + 1;
        int contentW = winW - sidebarW - 1;
        int contentH = winH - headerH - 1;

        if (optionsModule != null || optionsHudElement != null) {
            renderCombinedOptions(ctx, mouseX, mouseY, contentX, contentY, contentW, contentH, accent, lowDetail);
        } else {
            switch (activeTab) {
                case MODS -> renderModsTab(ctx, mouseX, mouseY, contentX, contentY, contentW, contentH, accent, lowDetail);
                case SETTINGS -> renderSettingsTab(ctx, mouseX, mouseY, contentX, contentY, contentW, contentH, accent, lowDetail);
                case WAYPOINTS -> renderWaypointsTab(ctx, mouseX, mouseY, contentX, contentY, contentW, contentH, accent, lowDetail);
            }
        }

        if (!statusFlash.isEmpty() && System.currentTimeMillis() < statusFlashUntil) {
            int fw = UiWidgets.smoothWidth(this.font, statusFlash) + 16;
            int fx = winX + (winW - fw) / 2;
            int fy = winY + winH - 28;
            RenderUtils.drawCardBox(ctx, fx, fy, fw, 18, 4, 0xEE111317, UiWidgets.BTN_ENABLED, lowDetail);
            UiWidgets.drawSmooth(ctx, this.font, statusFlash, fx + 8, fy + 5, UiWidgets.TEXT_PRIMARY, false);
        }
    }

    private void renderHeader(GuiGraphicsExtractor ctx, int mouseX, int mouseY, int accent, boolean lowDetail) {
        ctx.fill(winX + 1, winY + 1, winX + winW - 1, winY + headerH, UiWidgets.BG_HEADER);
        ctx.fill(winX + 1, winY + headerH, winX + winW - 1, winY + headerH + 1, UiWidgets.BORDER_SUBTLE);

        // Brand mark + SKY CLIENT
        UiWidgets.drawSkyCrest(ctx, winX + 11, winY + 9, 20, accent);
        UiWidgets.drawSmooth(ctx, this.font, "SKY", winX + 37, winY + 15, UiWidgets.TEXT_PRIMARY, false);
        int skyW = UiWidgets.smoothWidth(this.font, "SKY");
        UiWidgets.drawSmooth(ctx, this.font, "CLIENT", winX + 37 + skyW + 3, winY + 15, UiWidgets.TEXT_MUTED, false);

        // Centered nav tabs: MODS | SETTINGS | WAYPOINTS
        int totalTabsW = 0;
        int[] tabWidths = new int[TOP_TABS.length];
        for (int i = 0; i < TOP_TABS.length; i++) {
            int tw = Math.max(66, UiWidgets.smoothWidth(this.font, TOP_TABS[i].name()) + 22);
            tabWidths[i] = tw;
            totalTabsW += tw + (i > 0 ? 7 : 0);
        }
        int tabX = winX + (winW - totalTabsW) / 2;
        for (int i = 0; i < TOP_TABS.length; i++) {
            TopTab tab = TOP_TABS[i];
            int tw = tabWidths[i];
            boolean active = activeTab == tab && optionsModule == null && optionsHudElement == null;
            boolean hov = UiWidgets.hit(mouseX, mouseY, tabX, winY + 9, tw, 20);
            int bg = active ? 0xFF1F242E : (hov ? 0xE61A1E27 : 0x00000000);
            int border = active ? 0x2CFFFFFF : (hov ? 0x1AFFFFFF : 0x00000000);
            RenderUtils.drawCardBox(ctx, tabX, winY + 9, tw, 20, 4, bg, border, lowDetail);
            if (active) {
                ctx.fill(tabX + 10, winY + 27, tabX + tw - 10, winY + 29, accent);
            }
            String lbl = tab.name();
            int lw = UiWidgets.smoothWidth(this.font, lbl);
            UiWidgets.drawSmooth(ctx, this.font, lbl, tabX + (tw - lw) / 2, winY + 15,
                    active ? UiWidgets.TEXT_PRIMARY : (hov ? UiWidgets.TEXT_SECONDARY : UiWidgets.TEXT_MUTED), false);
            tabX += tw + 7;
        }

        // Square close button on the right
        int closeX = winX + winW - 28;
        int closeY = winY + 10;
        boolean closeHov = UiWidgets.hit(mouseX, mouseY, closeX, closeY, 18, 18);
        RenderUtils.drawCardBox(ctx, closeX, closeY, 18, 18, 3,
                closeHov ? UiWidgets.BTN_DISABLED : 0xE0262A31,
                closeHov ? UiWidgets.BTN_DISABLED : UiWidgets.BORDER_SUBTLE, lowDetail);
        UiWidgets.drawCloseIcon(ctx, closeX + 9, closeY + 9, UiWidgets.TEXT_SECONDARY);
    }

    private void renderSidebar(GuiGraphicsExtractor ctx, int mouseX, int mouseY, int accent, boolean lowDetail) {
        int sx = winX + 1;
        int sy = winY + headerH + 1;
        int sh = winH - headerH - 2;
        ctx.fill(sx, sy, sx + sidebarW, sy + sh, UiWidgets.BG_SIDEBAR);
        ctx.fill(sx + sidebarW, sy, sx + sidebarW + 1, sy + sh, UiWidgets.BORDER_SUBTLE);

        List<String> profiles = ConfigManager.getInstance().listProfiles();
        String activeProfile = ConfigManager.getInstance().getActiveProfile();

        int py = sy + 9;
        int maxListY = winY + winH - 60;
        for (String p : profiles) {
            if (py + 21 > maxListY) break;
            boolean isActive = p.equalsIgnoreCase(activeProfile);
            boolean isDefault = "Default".equalsIgnoreCase(p);
            boolean isRenaming = renamingProfile != null && renamingProfile.equalsIgnoreCase(p);
            boolean hov = UiWidgets.hit(mouseX, mouseY, sx + 7, py, sidebarW - 14, 21);

            int rowBg = isActive ? 0xE82A2E36 : (hov ? 0xD8202329 : 0xC4191B20);
            int rowBorder = isRenaming ? accent : (isActive ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE);
            RenderUtils.drawCardBox(ctx, sx + 7, py, sidebarW - 14, 21, 3, rowBg, rowBorder, lowDetail);

            // Left mini dot indicator
            ctx.fill(sx + 13, py + 8, sx + 17, py + 12, isActive ? UiWidgets.BTN_ENABLED : 0xFF6B7280);

            if (isRenaming) {
                String txt = renameBuffer + "_";
                UiWidgets.drawSmooth(ctx, this.font, UiWidgets.cachedTrimSmooth(this.font, txt, sidebarW - 36),
                        sx + 22, py + 7, UiWidgets.TEXT_PRIMARY, false);
            } else {
                int maxLabelW = (!isDefault) ? (sidebarW - 56) : (sidebarW - 34);
                String label = UiWidgets.cachedTrimSmooth(this.font, p, maxLabelW);
                UiWidgets.drawSmooth(ctx, this.font, label, sx + 22, py + 7,
                        isActive ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_SECONDARY, false);

                if (!isDefault) {
                    int penX = sx + sidebarW - 24;
                    boolean penHov = UiWidgets.hit(mouseX, mouseY, penX, py + 3, 14, 15);
                    UiWidgets.drawPencilIcon(ctx, penX + 6, py + 10, penHov ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_MUTED);
                    if (hov) {
                        int delX = sx + sidebarW - 38;
                        boolean delHov = UiWidgets.hit(mouseX, mouseY, delX, py + 3, 12, 15);
                        UiWidgets.drawSmooth(ctx, this.font, "×", delX + 2, py + 7,
                                delHov ? UiWidgets.BTN_DISABLED : UiWidgets.TEXT_MUTED, false);
                    }
                }
            }
            py += 24;
        }

        // Bottom profile action buttons
        int saveY = winY + winH - 52;
        boolean blinkCaret = ((System.currentTimeMillis() / 500L) & 1L) == 0L;
        if (creatingProfile) {
            RenderUtils.drawCardBox(ctx, sx + 7, saveY, sidebarW - 14, 20, 4, UiWidgets.BG_INPUT, accent, lowDetail);
            if (newProfileName.isEmpty()) {
                UiWidgets.drawSmooth(ctx, this.font, blinkCaret ? "|" : "", sx + 11, saveY + 6, accent, false);
                UiWidgets.drawSmooth(ctx, this.font, "Profile name...", sx + 16, saveY + 6, UiWidgets.TEXT_MUTED, false);
            } else {
                String txt = UiWidgets.cachedTrimSmooth(this.font, newProfileName, sidebarW - 28);
                UiWidgets.drawSmooth(ctx, this.font, txt + (blinkCaret ? "|" : ""),
                        sx + 12, saveY + 6, UiWidgets.TEXT_PRIMARY, false);
            }
        } else {
            boolean saveHov = UiWidgets.hit(mouseX, mouseY, sx + 7, saveY, sidebarW - 14, 20);
            RenderUtils.drawCardBox(ctx, sx + 7, saveY, sidebarW - 14, 20, 4,
                    saveHov ? 0xE6222938 : 0xCC151A24, saveHov ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE, lowDetail);
            String sLbl = "+ NEW PROFILE";
            int sw = UiWidgets.smoothWidth(this.font, sLbl);
            UiWidgets.drawSmooth(ctx, this.font, sLbl,
                    sx + 7 + (sidebarW - 14 - sw) / 2, saveY + 6,
                    saveHov ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_SECONDARY, false);
        }

        int editHudY = winY + winH - 27;
        boolean editHov = UiWidgets.hit(mouseX, mouseY, sx + 7, editHudY, sidebarW - 14, 21);
        int hudBtnBg = editHov ? RenderUtils.lerpColor(accent, 0xFFFFFFFF, 0.14f) : accent;
        UiWidgets.drawButton(ctx, this.font, sx + 7, editHudY, sidebarW - 14, 21,
                "EDIT HUD LAYOUT", hudBtnBg, hudBtnBg, UiWidgets.contrastInk(hudBtnBg));
    }

    private int[] computeModsToolbar(int cx, int cw) {
        // Reserve search bar + sort + grid buttons on the right so filter tabs NEVER overlap them
        int searchW = Math.max(82, Math.min(124, cw / 4));
        int searchX = cx + cw - 10 - searchW;
        int sortX = searchX - 18;
        int gridBtnX = sortX - 18;
        int maxTabsW = Math.max(120, gridBtnX - 8 - (cx + 10));

        int rawSum = 0;
        for (int i = 0; i < FILTER_TABS.length; i++) {
            rawSum += UiWidgets.smoothWidth(this.font, FILTER_TABS[i].label) + (i > 0 ? 4 : 0);
        }
        int availPadTotal = Math.max(0, maxTabsW - rawSum);
        int tabPad = Math.max(4, Math.min(12, availPadTotal / FILTER_TABS.length));
        int gap = availPadTotal >= FILTER_TABS.length * 6 ? 4 : 2;
        return new int[]{searchX, searchW, sortX, gridBtnX, gridBtnX - 6, tabPad, gap};
    }

    private void renderModsTab(GuiGraphicsExtractor ctx, int mouseX, int mouseY, int cx, int cy, int cw, int ch, int accent, boolean lowDetail) {
        int fy = cy + 9;
        int[] tb = computeModsToolbar(cx, cw);
        int searchX = tb[0], searchW = tb[1], sortX = tb[2], gridBtnX = tb[3], maxTabRight = tb[4], tabPad = tb[5], tabGap = tb[6];

        int fx = cx + 10;
        for (FilterTab f : FILTER_TABS) {
            int fw = UiWidgets.smoothWidth(this.font, f.label) + tabPad;
            if (fx + fw > maxTabRight) break;
            boolean active = activeFilter == f;
            int bg = active ? accent : (f == FilterTab.NEW ? 0x1E00AF5C : 0x0CFFFFFF);
            int border = active ? accent : (f == FilterTab.NEW ? 0x5500AF5C : 0x14FFFFFF);
            int textCol = active ? UiWidgets.contrastInk(accent) : (f == FilterTab.NEW ? 0xFF4ADE80 : UiWidgets.TEXT_SECONDARY);
            UiWidgets.drawButton(ctx, this.font, fx, fy, fw, 16, f.label, bg, border, textCol);
            fx += fw + tabGap;
        }

        boolean gridHov = UiWidgets.hit(mouseX, mouseY, gridBtnX, fy, 15, 16);
        UiWidgets.drawGridIcon(ctx, gridBtnX + 7, fy + 8,
                (compactView || gridHov) ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_MUTED);

        boolean sortHov = UiWidgets.hit(mouseX, mouseY, sortX, fy, 15, 16);
        UiWidgets.drawSortIcon(ctx, sortX + 7, fy + 8,
                (sortMode != SortMode.DEFAULT || sortHov) ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_MUTED);

        RenderUtils.drawCardBox(ctx, searchX, fy, searchW, 16, 4, UiWidgets.BG_INPUT,
                searchFocused ? accent : UiWidgets.BORDER_SUBTLE, lowDetail);
        UiWidgets.drawSearchIcon(ctx, searchX + 8, fy + 8, searchFocused ? accent : UiWidgets.TEXT_MUTED);
        boolean hasQuery = !searchQuery.isEmpty();
        int textMaxW = hasQuery ? Math.max(18, searchW - 32) : Math.max(18, searchW - 22);
        boolean blinkOn = searchFocused && ((System.currentTimeMillis() / 500L) & 1L) == 0L;
        if (hasQuery) {
            String sLabel = searchQuery;
            if (UiWidgets.smoothWidth(this.font, sLabel) > textMaxW) {
                int start = 0;
                while (start < sLabel.length() - 1 && UiWidgets.smoothWidth(this.font, sLabel.substring(start)) > textMaxW - 4) {
                    start++;
                }
                sLabel = sLabel.substring(start);
            }
            UiWidgets.drawSmooth(ctx, this.font, sLabel + (blinkOn ? "|" : ""),
                    searchX + 16, fy + 4, UiWidgets.TEXT_PRIMARY, false);
            boolean clearHov = UiWidgets.hit(mouseX, mouseY, searchX + searchW - 14, fy, 14, 16);
            UiWidgets.drawSmooth(ctx, this.font, "x", searchX + searchW - 10, fy + 4,
                    clearHov ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_MUTED, false);
        } else {
            if (blinkOn) {
                ctx.fill(searchX + 16, fy + 3, searchX + 17, fy + 13, accent);
            }
            UiWidgets.drawSmooth(ctx, this.font, "Search...",
                    searchX + (searchFocused ? 19 : 16), fy + 4, UiWidgets.TEXT_MUTED, false);
        }

        List<Module> list = getFilteredModules();
        int gridX = cx + 10;
        int gridY = fy + 24;
        int gridW = cw - 22;
        int gridH = ch - 38;

        int cols = 3;
        int gap = 7;
        int cardW = (gridW - gap * (cols - 1)) / cols;
        int cardH = compactView ? 32 : 58;

        int rows = (int) Math.ceil((double) list.size() / cols);
        int totalContentH = Math.max(0, rows * (cardH + gap) - gap);
        maxScroll = Math.max(0, totalContentH - gridH);
        scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset));

        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        boolean cardBorders = theme == null || theme.showCardBorders.getValue();

        ctx.enableScissor(cx, gridY, cx + cw, gridY + gridH);

        for (int i = 0; i < list.size(); i++) {
            Module m = list.get(i);
            int col = i % cols;
            int row = i / cols;
            int mx = gridX + col * (cardW + gap);
            int my = gridY + row * (cardH + gap) - (int) Math.round(scrollOffset);
            if (my + cardH < gridY || my > gridY + gridH) continue;

            if (compactView) {
                renderCompactCard(ctx, m, mx, my, cardW, cardH, mouseX, mouseY, accent, lowDetail);
            } else {
                renderTallCard(ctx, m, mx, my, cardW, cardH, mouseX, mouseY, cardBorders, lowDetail);
            }
        }

        ctx.disableScissor();

        if (list.isEmpty()) {
            String empty = "No modules match \"" + searchQuery + "\"";
            int ew = UiWidgets.smoothWidth(this.font, empty);
            UiWidgets.drawSmooth(ctx, this.font, empty, cx + (cw - ew) / 2, gridY + 50, UiWidgets.TEXT_MUTED, false);
        }

        drawScrollbar(ctx, cx + cw - 6, gridY, gridH);
    }

    private void renderTallCard(GuiGraphicsExtractor ctx, Module m, int mx, int my, int cardW, int cardH,
                                int mouseX, int mouseY, boolean showBorders, boolean lowDetail) {
        boolean cardHov = UiWidgets.hit(mouseX, mouseY, mx, my, cardW, cardH);
        int cardBg = cardHov ? UiWidgets.BG_CARD_HOVER : UiWidgets.BG_CARD;
        int cardBorder = showBorders ? (m.isEnabled() ? 0x3A10B981 : (cardHov ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE)) : 0;
        RenderUtils.drawCardBox(ctx, mx, my, cardW, cardH, 6, cardBg, cardBorder, lowDetail);
        if (cardHov && !lowDetail) {
            ctx.fill(mx + 6, my + 1, mx + cardW - 6, my + 2, 0x1AFFFFFF);
        }

        // Crisp monochrome icon badge well + centered readable module name (no category subtitle)
        int iconBoxX = mx + 9;
        int iconBoxY = my + 9;
        RenderUtils.drawRoundedRect(ctx, iconBoxX, iconBoxY, 18, 18, 4,
                m.isEnabled() ? 0x2410B981 : 0x14FFFFFF);
        UiWidgets.drawModuleGlyph(ctx, m.getId(), iconBoxX + 9, iconBoxY + 9,
                m.isEnabled() ? 0xFF34D399 : UiWidgets.TEXT_MUTED);

        int nameX = mx + 33;
        int nameMaxW = m.isNew() ? (cardW - 68) : (cardW - 41);
        String name = UiWidgets.cachedTrimSmooth(this.font, m.getName(), nameMaxW);
        int nameY = iconBoxY + (18 - this.font.lineHeight) / 2 + 1;
        UiWidgets.drawSmooth(ctx, this.font, name, nameX, nameY,
                m.isEnabled() ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_SECONDARY, false);

        if (m.isNew()) {
            int nw = UiWidgets.smoothWidth(this.font, "NEW");
            int tagW = nw + 8;
            int tagX = mx + cardW - tagW - 8;
            RenderUtils.drawRoundedRect(ctx, tagX, my + 12, tagW, 12, 3, 0x2410B981);
            RenderUtils.drawRoundedOutline(ctx, tagX, my + 12, tagW, 12, 3, 0x5510B981);
            UiWidgets.drawSmooth(ctx, this.font, "NEW", tagX + 4, my + 14, 0xFF34D399, false);
        }

        // Clean inset controls: [status button] + [gear button]
        int btnH = 19;
        int btnY = my + cardH - btnH - 7;
        int gearW = 21;
        int btnGap = 5;
        int toggleX = mx + 8;
        int toggleW = cardW - 16 - gearW - btnGap;
        int gearX = toggleX + toggleW + btnGap;

        boolean togHov = UiWidgets.hit(mouseX, mouseY, toggleX, btnY, toggleW, btnH);
        boolean gearHov = UiWidgets.hit(mouseX, mouseY, gearX, btnY, gearW, btnH);

        int togBg = m.isEnabled()
                ? (togHov ? 0x3800AF5C : 0x2400AF5C)
                : (togHov ? 0x2E2E3440 : 0x1A252A34);
        int togBorder = m.isEnabled() ? 0x5E00AF5C : (togHov ? 0x38FFFFFF : 0x1EFFFFFF);
        int togText = m.isEnabled() ? 0xFF4ADE80 : UiWidgets.TEXT_MUTED;
        int dotCol = m.isEnabled() ? UiWidgets.BTN_ENABLED : 0xFF64748B;

        RenderUtils.drawRoundedRect(ctx, toggleX, btnY, toggleW, btnH, 4, togBg);
        RenderUtils.drawRoundedOutline(ctx, toggleX, btnY, toggleW, btnH, 4, togBorder);

        String stLbl = m.isEnabled() ? "ON" : "OFF";
        int sw = UiWidgets.smoothWidth(this.font, stLbl);
        int contentW = 5 + 5 + sw;
        int startX = toggleX + (toggleW - contentW) / 2;
        RenderUtils.drawRoundedRect(ctx, startX, btnY + 7, 5, 5, 2, dotCol);
        UiWidgets.drawSmoothBold(ctx, this.font, stLbl, startX + 10, btnY + 6, togText, false);

        RenderUtils.drawRoundedRect(ctx, gearX, btnY, gearW, btnH, 4, gearHov ? 0x22FFFFFF : 0x10FFFFFF);
        RenderUtils.drawRoundedOutline(ctx, gearX, btnY, gearW, btnH, 4, gearHov ? 0x42FFFFFF : 0x1AFFFFFF);
        UiWidgets.drawGearIcon(ctx, gearX + gearW / 2, btnY + btnH / 2,
                gearHov ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_SECONDARY);
    }

    private void renderCompactCard(GuiGraphicsExtractor ctx, Module m, int mx, int my, int cardW, int cardH,
                                   int mouseX, int mouseY, int accent, boolean lowDetail) {
        boolean cardHov = UiWidgets.hit(mouseX, mouseY, mx, my, cardW, cardH);
        int gearW = 24;
        int divX = mx + cardW - gearW;
        boolean gearHov = UiWidgets.hit(mouseX, mouseY, divX, my, gearW, cardH);

        int border = cardHov ? 0x34FFFFFF : 0x18FFFFFF;
        RenderUtils.drawCardBox(ctx, mx, my, cardW, cardH, 5,
                cardHov ? 0xF0171B24 : 0xEA11141B, border, lowDetail);

        RenderUtils.drawRoundedRect(ctx, mx + 8, my + cardH / 2 - 2, 5, 5, 2,
                m.isEnabled() ? UiWidgets.BTN_ENABLED : 0xFF64748B);
        String name = UiWidgets.cachedTrimSmooth(this.font, m.getName(), cardW - 46);
        UiWidgets.drawSmoothBold(ctx, this.font, name, mx + 18, my + (cardH - this.font.lineHeight) / 2 + 1,
                m.isEnabled() ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_SECONDARY, false);

        ctx.fill(divX, my + 6, divX + 1, my + cardH - 6, 0x16FFFFFF);
        UiWidgets.drawGearIcon(ctx, divX + gearW / 2, my + cardH / 2,
                gearHov ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_SECONDARY);
    }

    private void renderCombinedOptions(GuiGraphicsExtractor ctx, int mouseX, int mouseY, int cx, int cy, int cw, int ch, int accent, boolean lowDetail) {
        String title = optionsHudElement != null ? optionsHudElement.getDisplayName() : optionsModule.getName();
        String desc = optionsModule != null ? optionsModule.getDescription() : "Customize background, border, colors, and layout.";
        boolean modEnabled = optionsModule == null || optionsModule.isEnabled();

        // Top action bar
        int backW = openedDirectToElement ? 84 : 58;
        UiWidgets.drawButton(ctx, this.font, cx + 10, cy + 9, backW, 19,
                openedDirectToElement ? "< HUD EDITOR" : "< BACK", 0xE6252930, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);

        UiWidgets.drawSmoothBold(ctx, this.font, UiWidgets.cachedTrimSmooth(this.font, title, cw - 235),
                cx + 10 + backW + 8, cy + 15, UiWidgets.TEXT_PRIMARY, false);

        if (optionsModule != null) {
            UiWidgets.drawButton(ctx, this.font, cx + cw - 134, cy + 9, 64, 19,
                    modEnabled ? "ENABLED" : "DISABLED",
                    modEnabled ? 0x2800AF5C : 0x28E11D48,
                    modEnabled ? 0x6600AF5C : 0x6EE11D48,
                    modEnabled ? 0xFF4ADE80 : 0xFFFB7185);
        }
        UiWidgets.drawButton(ctx, this.font, cx + cw - 65, cy + 9, 55, 19,
                "RESET", 0x0FFFFFFF, 0x1DFFFFFF, UiWidgets.TEXT_MUTED);

        UiWidgets.drawSmooth(ctx, this.font, UiWidgets.cachedTrimSmooth(this.font, desc, cw - 22),
                cx + 10, cy + 33, UiWidgets.TEXT_MUTED, false);

        // Sub-tabs if module has HUD appearance controls
        int listY = cy + 48;
        if (optionsHudElement != null) {
            int tx = cx + 10;
            for (OptionsTab ot : OptionsTab.values()) {
                int tw = 88;
                boolean act = optionsTab == ot;
                UiWidgets.drawButton(ctx, this.font, tx, cy + 46, tw, 18,
                        ot.name(), act ? accent : 0xD8202328, act ? accent : UiWidgets.BORDER_SUBTLE,
                        act ? UiWidgets.contrastInk(accent) : UiWidgets.TEXT_MUTED);
                tx += tw + 6;
            }
            UiWidgets.drawButton(ctx, this.font, cx + cw - 128, cy + 46, 118, 18,
                    "COPY STYLE TO ALL", 0xD8202328, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_SECONDARY);
            listY = cy + 70;
        } else {
            ctx.fill(cx + 10, cy + 46, cx + cw - 10, cy + 47, UiWidgets.BORDER_SUBTLE);
            listY = cy + 52;
        }

        int listH = cy + ch - listY - 8;
        int totalH = computeOptionsHeight();
        maxScroll = Math.max(0, totalH - listH);
        scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset));

        ctx.enableScissor(cx, listY, cx + cw, listY + listH);
        int y = listY - (int) Math.round(scrollOffset);
        int rowW = cw - 24;
        int rowX = cx + 10;

        boolean showModuleOpts = optionsHudElement == null || optionsTab == OptionsTab.OPTIONS;

        if (showModuleOpts) {
            if (optionsModule != null && !optionsModule.getSettings().isEmpty()) {
                UiWidgets.drawSmoothBold(ctx, this.font, "MODULE SETTINGS", rowX, y + 2, accent, false);
                y += 16;

                for (Setting<?> s : optionsModule.getSettings()) {
                    if (y + 30 >= listY && y <= listY + listH) {
                        renderSingleSetting(ctx, s, rowX, y, rowW, mouseX, mouseY, accent, lowDetail);
                    }
                    y += 30;
                }
            } else {
                UiWidgets.drawSmooth(ctx, this.font, "Switch to APPEARANCE to customize background, border, padding, and colors.",
                        rowX, y + 8, UiWidgets.TEXT_MUTED, false);
            }
        } else {
            renderAppearanceSettings(ctx, rowX, y, rowW, listY, listH, mouseX, mouseY, accent, lowDetail);
        }

        ctx.disableScissor();
        drawScrollbar(ctx, cx + cw - 6, listY, listH);
    }

    private void renderSingleSetting(GuiGraphicsExtractor ctx, Setting<?> s, int rowX, int y, int rowW,
                                     int mouseX, int mouseY, int accent, boolean lowDetail) {
        if (s instanceof BooleanSetting bs) {
            UiWidgets.drawToggleRow(ctx, this.font, rowX, y, rowW, 24,
                    bs.getName(), bs.getValue(), UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24), accent);
        } else if (s instanceof NumberSetting ns) {
            double norm = (ns.getValue() - ns.getMin()) / Math.max(0.0001, ns.getMax() - ns.getMin());
            UiWidgets.drawSlider(ctx, this.font, rowX, y + 2, rowW, 22,
                    ns.getName(), ns.formatValue(), norm, draggingSlider == ns, accent);
        } else if (s instanceof EnumSetting<?> es) {
            RenderUtils.drawCardBox(ctx, rowX, y, rowW, 24, 4, UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, lowDetail);
            UiWidgets.drawSmooth(ctx, this.font, es.getName(), rowX + 9, y + 8, UiWidgets.TEXT_PRIMARY, false);
            String val = es.getValue().name();
            int bw = Math.max(76, UiWidgets.smoothWidth(this.font, val) + 18);
            UiWidgets.drawButton(ctx, this.font, rowX + rowW - bw - 4, y + 3, bw, 18, val,
                    0xE6252930, UiWidgets.BORDER_STRONG, UiWidgets.TEXT_PRIMARY);
        } else if (s instanceof ColorSetting cs) {
            drawSwatchRow(ctx, rowX, y, rowW, cs.getName(), cs.getValue(), ColorSetting.PALETTE_PRESETS, false, false, accent, lowDetail);
        } else if (s instanceof KeybindSetting ks) {
            drawKeybindRow(ctx, rowX, y, rowW, ks, mouseX, mouseY, accent, lowDetail);
        }
    }

    private void renderAppearanceSettings(GuiGraphicsExtractor ctx, int rowX, int y, int rowW, int listY, int listH,
                                          int mouseX, int mouseY, int accent, boolean lowDetail) {
        // Quick Style Preset bar
        UiWidgets.drawSmoothBold(ctx, this.font, "QUICK STYLE PRESETS", rowX, y + 2, accent, false);
        y += 15;
        int pw = (rowW - 18) / 4;
        for (int i = 0; i < QUICK_STYLE_KEYS.length; i++) {
            int px = rowX + i * (pw + 6);
            boolean hov = UiWidgets.hit(mouseX, mouseY, px, y, pw, 20);
            UiWidgets.drawButton(ctx, this.font, px, y, pw, 20, QUICK_STYLE_KEYS[i],
                    hov ? 0xE8323640 : UiWidgets.BG_CARD, hov ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
        }
        y += 28;

        // Visible on HUD
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawToggleRow(ctx, this.font, rowX, y, rowW, 24,
                    "Visible on HUD", optionsHudElement.isVisible(),
                    UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24), accent);
        }
        y += 28;

        // Show Background
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawToggleRow(ctx, this.font, rowX, y, rowW, 24,
                    "Show Background", optionsHudElement.isShowBackground(),
                    UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24), accent);
        }
        y += 28;

        // Background Color
        if (rowVisible(y, listY, listH)) {
            drawSwatchRow(ctx, rowX, y, rowW, "Background Color", optionsHudElement.getBackgroundColor(),
                    ColorSetting.BG_PALETTE_PRESETS, true, optionsHudElement.isUseThemeBackground(), accent, lowDetail);
        }
        y += 28;

        // Background Opacity
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawSlider(ctx, this.font, rowX, y + 2, rowW, 22,
                    "Background Opacity", Math.round(optionsHudElement.getBackgroundOpacity() * 100) + "%",
                    optionsHudElement.getBackgroundOpacity(), activeHudSlider == 0, accent);
        }
        y += 28;

        // Show Border
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawToggleRow(ctx, this.font, rowX, y, rowW, 24,
                    "Show Border", optionsHudElement.isShowBorder(),
                    UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24), accent);
        }
        y += 28;

        // Border Color
        if (rowVisible(y, listY, listH)) {
            drawSwatchRow(ctx, rowX, y, rowW, "Border Color", optionsHudElement.getBorderColor(),
                    ColorSetting.PALETTE_PRESETS, false, false, accent, lowDetail);
        }
        y += 28;

        // Border Opacity
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawSlider(ctx, this.font, rowX, y + 2, rowW, 22,
                    "Border Opacity", Math.round(optionsHudElement.getBorderOpacity() * 100) + "%",
                    (optionsHudElement.getBorderOpacity() - 0.1) / 0.9, activeHudSlider == 4, accent);
        }
        y += 28;

        // Corner Radius
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawSlider(ctx, this.font, rowX, y + 2, rowW, 22,
                    "Corner Radius", optionsHudElement.getCornerRadius() + " px",
                    optionsHudElement.getCornerRadius() / 8.0, activeHudSlider == 3, accent);
        }
        y += 28;

        // Padding X
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawSlider(ctx, this.font, rowX, y + 2, rowW, 22,
                    "Horizontal Padding", optionsHudElement.getPaddingX() + " px",
                    (optionsHudElement.getPaddingX() - 2) / 12.0, activeHudSlider == 5, accent);
        }
        y += 28;

        // Padding Y
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawSlider(ctx, this.font, rowX, y + 2, rowW, 22,
                    "Vertical Padding", optionsHudElement.getPaddingY() + " px",
                    (optionsHudElement.getPaddingY() - 1) / 9.0, activeHudSlider == 6, accent);
        }
        y += 28;

        // Scale X
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawSlider(ctx, this.font, rowX, y + 2, rowW, 22,
                    "Scale X", String.format(Locale.ROOT, "%.2fx", optionsHudElement.getScaleX()),
                    (optionsHudElement.getScaleX() - 0.5) / 2.0, activeHudSlider == 7, accent);
        }
        y += 28;

        // Scale Y
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawSlider(ctx, this.font, rowX, y + 2, rowW, 22,
                    "Scale Y", String.format(Locale.ROOT, "%.2fx", optionsHudElement.getScaleY()),
                    (optionsHudElement.getScaleY() - 0.5) / 2.0, activeHudSlider == 8, accent);
        }
        y += 28;

        // Overall Opacity
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawSlider(ctx, this.font, rowX, y + 2, rowW, 22,
                    "Element Opacity", Math.round(optionsHudElement.getOpacity() * 100) + "%",
                    (optionsHudElement.getOpacity() - 0.1) / 0.9, activeHudSlider == 1, accent);
        }
        y += 28;

        // Text Size
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawSlider(ctx, this.font, rowX, y + 2, rowW, 22,
                    "Text Size", String.format(Locale.ROOT, "%.2fx", optionsHudElement.getTextSize()),
                    (optionsHudElement.getTextSize() - 0.6) / 1.4, activeHudSlider == 2, accent);
        }
        y += 28;

        // Text Shadow toggle
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawToggleRow(ctx, this.font, rowX, y, rowW, 24,
                    "Text Drop Shadow", optionsHudElement.isTextShadow(),
                    UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24), accent);
        }
        y += 28;

        // Text Color
        if (rowVisible(y, listY, listH)) {
            drawSwatchRow(ctx, rowX, y, rowW, "Text Color", optionsHudElement.getTextColor(),
                    ColorSetting.PALETTE_PRESETS, true, optionsHudElement.isUseThemeColor(), accent, lowDetail);
        }
        y += 28;

        // Alignment + Font Style
        if (rowVisible(y, listY, listH)) {
            int halfW = (rowW - 8) / 2;
            UiWidgets.drawButton(ctx, this.font, rowX, y, halfW, 22,
                    "Align: " + optionsHudElement.getAlignment().getLabel(), UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
            UiWidgets.drawButton(ctx, this.font, rowX + halfW + 8, y, halfW, 22,
                    "Font: " + optionsHudElement.getFontStyle().getLabel(), UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
        }
    }

    private boolean rowVisible(int y, int listY, int listH) {
        return y + 28 >= listY && y <= listY + listH;
    }

    private int computeOptionsHeight() {
        if (optionsHudElement == null || optionsTab == OptionsTab.OPTIONS) {
            int count = (optionsModule != null) ? optionsModule.getSettings().size() : 0;
            return Math.max(40, 20 + count * 30 + 10);
        }
        return 15 + 28 + 17 * 28 + 12;
    }

    private void renderWaypointsTab(GuiGraphicsExtractor ctx, int mouseX, int mouseY, int cx, int cy, int cw, int ch, int accent, boolean lowDetail) {
        UiWidgets.drawSmoothBold(ctx, this.font, "Waypoints", cx + 12, cy + 12, UiWidgets.TEXT_PRIMARY, false);
        UiWidgets.drawButton(ctx, this.font, cx + cw - 122, cy + 8, 110, 20,
                "+ ADD AT PLAYER", UiWidgets.BTN_ENABLED, UiWidgets.BTN_ENABLED, UiWidgets.TEXT_PRIMARY);

        List<WaypointManager.Waypoint> wps = WaypointManager.getInstance().getAll();
        int listY = cy + 34;
        int listH = ch - 44;
        maxScroll = Math.max(0, wps.size() * 34 - listH);
        scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset));

        ctx.enableScissor(cx, listY, cx + cw, listY + listH);
        int y = listY - (int) Math.round(scrollOffset);
        int rowW = cw - 24;
        for (int i = 0; i < wps.size(); i++) {
            WaypointManager.Waypoint wp = wps.get(i);
            if (y + 30 >= listY && y <= listY + listH) {
                RenderUtils.drawCardBox(ctx, cx + 12, y, rowW, 28, 4, UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, lowDetail);
                RenderUtils.drawRoundedRect(ctx, cx + 19, y + 8, 10, 12, 2, wp.getColor());
                UiWidgets.drawSmoothBold(ctx, this.font, wp.getName(), cx + 35, y + 6, UiWidgets.TEXT_PRIMARY, false);
                String meta = wp.getX() + ", " + wp.getY() + ", " + wp.getZ() + "  ·  " + wp.getDimension();
                UiWidgets.drawSmooth(ctx, this.font, meta, cx + 35, y + 16, UiWidgets.TEXT_MUTED, false);

                int delX = cx + 12 + rowW - 26;
                UiWidgets.drawButton(ctx, this.font, delX, y + 5, 20, 18, "×", 0xD8291B20, UiWidgets.BTN_DISABLED, UiWidgets.TEXT_PRIMARY);
                int togX = delX - 58;
                UiWidgets.drawButton(ctx, this.font, togX, y + 5, 52, 18,
                        wp.isEnabled() ? "ON" : "OFF",
                        wp.isEnabled() ? UiWidgets.BTN_ENABLED : UiWidgets.BTN_DISABLED, 0, UiWidgets.TEXT_PRIMARY);
            }
            y += 34;
        }
        ctx.disableScissor();

        if (wps.isEmpty()) {
            UiWidgets.drawSmooth(ctx, this.font, "No waypoints yet. Click '+ ADD AT PLAYER' to save your location.",
                    cx + 12, listY + 18, UiWidgets.TEXT_MUTED, false);
        }
        drawScrollbar(ctx, cx + cw - 6, listY, listH);
    }

    private void renderSettingsTab(GuiGraphicsExtractor ctx, int mouseX, int mouseY, int cx, int cy, int cw, int ch, int accent, boolean lowDetail) {
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        PerformanceModeModule perf = ModuleManager.getInstance().get(PerformanceModeModule.class);
        if (theme == null) return;

        int listY = cy + 10;
        int listH = ch - 18;
        int totalH = 382;
        maxScroll = Math.max(0, totalH - listH);
        scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset));

        ctx.enableScissor(cx, listY, cx + cw, listY + listH);
        int y = listY - (int) Math.round(scrollOffset);
        int w = cw - 24;
        int x = cx + 12;

        UiWidgets.drawSmoothBold(ctx, this.font, "Client Theme, Performance & Editor Settings", x, y + 2, UiWidgets.TEXT_PRIMARY, false);
        y += 18;

        RenderUtils.drawCardBox(ctx, x, y, w, 24, 5, UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, lowDetail);
        UiWidgets.drawSmooth(ctx, this.font, "Active Theme", x + 10, y + 8, UiWidgets.TEXT_SECONDARY, false);
        UiWidgets.drawButton(ctx, this.font, x + w - 114, y + 3, 108, 18,
                theme.getActiveTheme().getDisplayName(), 0xE6252A34, UiWidgets.BORDER_STRONG, UiWidgets.TEXT_PRIMARY);
        y += 28;

        drawSwatchRow(ctx, x, y, w, "Accent Color", theme.accentOverride.getValue(), ColorSetting.PALETTE_PRESETS, false, false, accent, lowDetail);
        y += 28;

        drawKeybindRow(ctx, x, y, w, theme.menuKey, mouseX, mouseY, accent, lowDetail);
        y += 28;

        UiWidgets.drawToggleRow(ctx, this.font, x, y, w, 24,
                "Compact Single-Row Mod Tiles", compactView,
                UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
        y += 28;

        if (perf != null) {
            UiWidgets.drawToggleRow(ctx, this.font, x, y, w, 24,
                    "Performance Mode (Low CPU / GPU)", perf.isEnabled(),
                    UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
            y += 28;
            UiWidgets.drawToggleRow(ctx, this.font, x, y, w, 24,
                    "Fast Flat Borders (Zero Corner Textures)", perf.lowDetailCards.getValue(),
                    UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
            y += 28;
        }

        UiWidgets.drawToggleRow(ctx, this.font, x, y, w, 24,
                "HUD Editor Grid Snap", theme.snapToGrid.getValue(),
                UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
        y += 28;

        UiWidgets.drawToggleRow(ctx, this.font, x, y, w, 24,
                "HUD Editor Edge & Element Guides", theme.snapToEdges.getValue(),
                UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
        y += 32;

        UiWidgets.drawButton(ctx, this.font, x, y, 126, 22,
                "All Theme Options", 0xE6222732, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
        UiWidgets.drawButton(ctx, this.font, x + 134, y, 122, 22,
                "Reset HUD Layout", 0xE62B161C, UiWidgets.BTN_DISABLED, UiWidgets.TEXT_PRIMARY);
        UiWidgets.drawButton(ctx, this.font, x + 264, y, 114, 22,
                "Save Config Now", UiWidgets.BTN_ENABLED, UiWidgets.BTN_ENABLED, UiWidgets.TEXT_PRIMARY);
        y += 34;

        // Share Mods & HUD Layout section
        UiWidgets.drawSmoothBold(ctx, this.font, "Share Mods & HUD Layout", x, y + 1, UiWidgets.TEXT_PRIMARY, false);
        y += 14;
        RenderUtils.drawCardBox(ctx, x, y, w, 62, 6, UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, lowDetail);

        int inputX = x + 8;
        int inputY = y + 8;
        int clearW = shareCodeInput.isEmpty() ? 0 : 42;
        int inputW = w - 16 - (clearW > 0 ? clearW + 4 : 0);
        RenderUtils.drawCardBox(ctx, inputX, inputY, inputW, 20, 4, UiWidgets.BG_INPUT,
                shareCodeFocused ? accent : UiWidgets.BORDER_SUBTLE, lowDetail);
        String preview = shareCodeInput.isEmpty()
                ? (shareCodeFocused ? "|" : "Paste SKY1: share code here...")
                : (shareCodeInput + (shareCodeFocused ? "|" : ""));
        UiWidgets.drawSmooth(ctx, this.font,
                UiWidgets.cachedTrimSmooth(this.font, preview, inputW - 12),
                inputX + 6, inputY + 6,
                shareCodeInput.isEmpty() ? UiWidgets.TEXT_MUTED : UiWidgets.TEXT_PRIMARY, false);
        if (clearW > 0) {
            UiWidgets.drawButton(ctx, this.font, inputX + inputW + 4, inputY, clearW, 20,
                    "CLEAR", 0xE6222732, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_SECONDARY);
        }

        int btnY = y + 34;
        UiWidgets.drawButton(ctx, this.font, x + 8, btnY, 108, 20,
                "COPY CODE", UiWidgets.BTN_ENABLED, UiWidgets.BTN_ENABLED, UiWidgets.TEXT_PRIMARY);
        UiWidgets.drawButton(ctx, this.font, x + 122, btnY, 114, 20,
                "IMPORT CODE", 0xE6222732, UiWidgets.BORDER_STRONG, UiWidgets.TEXT_PRIMARY);
        UiWidgets.drawButton(ctx, this.font, x + 242, btnY, 96, 20,
                "PASTE CLIPBOARD", 0xE61A1F28, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_SECONDARY);

        ctx.disableScissor();
        drawScrollbar(ctx, cx + cw - 6, listY, listH);
    }

    private void drawScrollbar(GuiGraphicsExtractor ctx, int barX, int listY, int listH) {
        if (maxScroll <= 0 || listH <= 0) {
            lastBarH = 0;
            draggingScrollbar = false;
            return;
        }
        int trackW = 4;
        int trackX = barX - 1;
        int barH = Math.max(22, (int) ((double) listH * listH / (listH + maxScroll)));
        int barY = listY + (int) ((scrollOffset / maxScroll) * Math.max(1, listH - barH));
        lastBarX = trackX;
        lastBarY = listY;
        lastBarH = listH;
        lastThumbY = barY;
        lastThumbH = barH;
        RenderUtils.drawRoundedRect(ctx, trackX, listY, trackW, listH, 2, 0x1AFFFFFF);
        RenderUtils.drawRoundedRect(ctx, trackX, barY, trackW, barH, 2, draggingScrollbar ? 0xDDFFFFFF : 0x88FFFFFF);
    }

    private boolean hitScrollbar(double mx, double my) {
        if (maxScroll <= 0 || lastBarH <= 0) return false;
        if (mx < lastBarX - 4 || mx > lastBarX + 8 || my < lastBarY || my > lastBarY + lastBarH) {
            return false;
        }
        draggingScrollbar = true;
        if (my >= lastThumbY && my <= lastThumbY + lastThumbH) {
            scrollbarDragOffsetY = my - lastThumbY;
        } else {
            scrollbarDragOffsetY = lastThumbH / 2.0;
            updateScrollbarDrag(my);
        }
        return true;
    }

    private void updateScrollbarDrag(double my) {
        int travel = Math.max(1, lastBarH - lastThumbH);
        double t = Math.max(0.0, Math.min(1.0, (my - scrollbarDragOffsetY - lastBarY) / travel));
        scrollOffset = t * maxScroll;
    }

    private void drawSwatchRow(GuiGraphicsExtractor ctx, int x, int y, int w, String label, int activeColor,
                               int[] presets, boolean showThemeToggle, boolean themeActive, int accent, boolean lowDetail) {
        RenderUtils.drawCardBox(ctx, x, y, w, 24, 4, UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, lowDetail);
        UiWidgets.drawSmooth(ctx, this.font, label, x + 9, y + 8, UiWidgets.TEXT_PRIMARY, false);

        int rightEdge = x + w - 6;
        if (showThemeToggle) {
            int tw = 44;
            UiWidgets.drawButton(ctx, this.font, rightEdge - tw, y + 4, tw, 16,
                    "Theme", themeActive ? accent : 0xE6252930,
                    themeActive ? accent : UiWidgets.BORDER_SUBTLE,
                    themeActive ? UiWidgets.contrastInk(accent) : UiWidgets.TEXT_MUTED);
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

    private void drawKeybindRow(GuiGraphicsExtractor ctx, int x, int y, int w, KeybindSetting ks,
                                int mouseX, int mouseY, int accent, boolean lowDetail) {
        boolean listening = listeningKeybind == ks;
        boolean hovered = UiWidgets.hit(mouseX, mouseY, x, y, w, 24);
        RenderUtils.drawCardBox(ctx, x, y, w, 24, 4, hovered ? UiWidgets.BG_CARD_HOVER : UiWidgets.BG_CARD,
                listening ? 0xAAFFFFFF : UiWidgets.BORDER_SUBTLE, lowDetail);
        UiWidgets.drawSmooth(ctx, this.font, ks.getName(), x + 9, y + 8, UiWidgets.TEXT_PRIMARY, false);

        String btnLabel = listening ? "Press key..." : ks.getDisplayName();
        int bw = Math.max(76, UiWidgets.smoothWidth(this.font, btnLabel) + 18);
        int bx = x + w - bw - 4;
        int btnBg = listening ? 0xE6303540 : (ks.isUnbound() ? 0xD81B1E24 : 0xE6252930);
        int btnBorder = listening ? 0xAAFFFFFF : (ks.isUnbound() ? UiWidgets.BORDER_SUBTLE : UiWidgets.BORDER_STRONG);
        int btnText = listening ? UiWidgets.TEXT_PRIMARY : (ks.isUnbound() ? UiWidgets.TEXT_MUTED : UiWidgets.TEXT_PRIMARY);
        UiWidgets.drawButton(ctx, this.font, bx, y + 3, bw, 18, btnLabel, btnBg, btnBorder, btnText);
    }

    private void openModuleOptions(Module m, OptionsTab initialTab) {
        listeningKeybind = null;
        optionsModule = m;
        if (m instanceof HudFeatureModule hm) {
            optionsHudElement = hm.getHudElement();
        } else {
            optionsHudElement = HudManager.getInstance().findByModuleId(m.getId());
        }
        optionsTab = (optionsHudElement != null) ? initialTab : OptionsTab.OPTIONS;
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
    public boolean mouseClicked(MouseButtonEvent click, boolean doubled) {
        computeLayout();
        double mx = click.x();
        double my = click.y();
        int button = click.button();

        if (listeningKeybind != null) {
            if (button == InputConstants.MOUSE_BUTTON_LEFT) {
                listeningKeybind = null;
            } else {
                commitKeybind(listeningKeybind, -100 - button);
            }
            return true;
        }

        if (button != InputConstants.MOUSE_BUTTON_LEFT && button != InputConstants.MOUSE_BUTTON_RIGHT) {
            ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
            if (theme != null && theme.menuKey.getValue() <= -100 && (-theme.menuKey.getValue() - 100) == button) {
                theme.menuKey.suppressBriefly();
                onClose();
                return true;
            }
            return super.mouseClicked(click, doubled);
        }

        if (button == InputConstants.MOUSE_BUTTON_LEFT) {
            // Close button
            if (UiWidgets.hit(mx, my, winX + winW - 28, winY + 10, 18, 18)) {
                onClose();
                return true;
            }

            // Centered Top Tabs
            int totalTabsW = 0;
            int[] tabWidths = new int[TopTab.values().length];
            for (int i = 0; i < TopTab.values().length; i++) {
                int tw = Math.max(66, UiWidgets.smoothWidth(this.font, TopTab.values()[i].name()) + 22);
                tabWidths[i] = tw;
                totalTabsW += tw + (i > 0 ? 7 : 0);
            }
            int tabX = winX + (winW - totalTabsW) / 2;
            for (int i = 0; i < TopTab.values().length; i++) {
                TopTab tab = TopTab.values()[i];
                int tw = tabWidths[i];
                if (UiWidgets.hit(mx, my, tabX, winY + 9, tw, 20)) {
                    activeTab = tab;
                    optionsModule = null;
                    optionsHudElement = null;
                    listeningKeybind = null;
                    scrollOffset = 0;
                    searchFocused = false;
                    return true;
                }
                tabX += tw + 7;
            }

            // Sidebar interactions
            int sx = winX + 1;
            int sy = winY + headerH + 1;
            if (UiWidgets.hit(mx, my, sx, sy, sidebarW, winH - headerH)) {
                searchFocused = false;
                int editHudY = winY + winH - 27;
                if (UiWidgets.hit(mx, my, sx + 7, editHudY, sidebarW - 14, 21)) {
                    if (this.minecraft != null) {
                        this.minecraft.gui.setScreen(new HudEditorScreen());
                    }
                    return true;
                }

                int saveY = winY + winH - 52;
                if (UiWidgets.hit(mx, my, sx + 7, saveY, sidebarW - 14, 20)) {
                    creatingProfile = !creatingProfile;
                    renamingProfile = null;
                    newProfileName = "";
                    return true;
                }

                List<String> profiles = ConfigManager.getInstance().listProfiles();
                int py = sy + 9;
                int maxListY = winY + winH - 60;
                for (String p : profiles) {
                    if (py + 21 > maxListY) break;
                    boolean isDefault = "Default".equalsIgnoreCase(p);
                    if (!isDefault) {
                        if (UiWidgets.hit(mx, my, sx + sidebarW - 24, py + 3, 14, 15)) {
                            renamingProfile = p;
                            renameBuffer = p;
                            creatingProfile = false;
                            return true;
                        }
                        if (UiWidgets.hit(mx, my, sx + sidebarW - 38, py + 3, 12, 15)) {
                            ConfigManager.getInstance().deleteProfile(p);
                            showFlash("Deleted " + p);
                            return true;
                        }
                    }
                    if (UiWidgets.hit(mx, my, sx + 7, py, sidebarW - 14, 21)) {
                        ConfigManager.getInstance().loadProfile(p);
                        markFilterDirty();
                        showFlash("Loaded profile: " + p);
                        return true;
                    }
                    py += 24;
                }
                return true;
            }
        }

        if (button == InputConstants.MOUSE_BUTTON_LEFT && hitScrollbar(mx, my)) {
            return true;
        }

        int contentX = winX + sidebarW + 1;
        int contentY = winY + headerH + 1;
        int contentW = winW - sidebarW - 1;
        int contentH = winH - headerH - 1;

        if (optionsModule != null || optionsHudElement != null) {
            return handleCombinedOptionsClick(mx, my, button, contentX, contentY, contentW, contentH);
        }

        return switch (activeTab) {
            case MODS -> button == InputConstants.MOUSE_BUTTON_LEFT && handleModsClick(mx, my, contentX, contentY, contentW, contentH);
            case SETTINGS -> handleSettingsClick(mx, my, button, contentX, contentY, contentW, contentH);
            case WAYPOINTS -> button == InputConstants.MOUSE_BUTTON_LEFT && handleWaypointsClick(mx, my, contentX, contentY, contentW, contentH);
        };
    }

    private boolean handleModsClick(double mx, double my, int cx, int cy, int cw, int ch) {
        int fy = cy + 9;
        int[] tb = computeModsToolbar(cx, cw);
        int searchX = tb[0], searchW = tb[1], sortX = tb[2], gridBtnX = tb[3], maxTabRight = tb[4], tabPad = tb[5], tabGap = tb[6];

        // Hit-test search bar, sort, and grid toggle BEFORE filter tabs so they can never be blocked
        if (UiWidgets.hit(mx, my, searchX, fy - 2, searchW, 20)) {
            if (!searchQuery.isEmpty() && mx >= searchX + searchW - 14) {
                searchQuery = "";
                scrollOffset = 0;
                markFilterDirty();
            }
            searchFocused = true;
            shareCodeFocused = false;
            creatingProfile = false;
            renamingProfile = null;
            return true;
        }
        if (UiWidgets.hit(mx, my, sortX, fy, 15, 16)) {
            SortMode[] modes = SortMode.values();
            sortMode = modes[(sortMode.ordinal() + 1) % modes.length];
            markFilterDirty();
            showFlash("Sort: " + sortMode.name());
            return true;
        }
        if (UiWidgets.hit(mx, my, gridBtnX, fy, 15, 16)) {
            compactView = !compactView;
            ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
            if (theme != null) {
                theme.compactGrid.setValue(compactView);
                ConfigManager.getInstance().markDirty();
            }
            scrollOffset = 0;
            return true;
        }

        int fx = cx + 10;
        for (FilterTab f : FILTER_TABS) {
            int fw = UiWidgets.smoothWidth(this.font, f.label) + tabPad;
            if (fx + fw > maxTabRight) break;
            if (UiWidgets.hit(mx, my, fx, fy, fw, 16)) {
                activeFilter = f;
                scrollOffset = 0;
                searchFocused = false;
                markFilterDirty();
                return true;
            }
            fx += fw + tabGap;
        }
        searchFocused = false;

        List<Module> list = getFilteredModules();
        int gridX = cx + 10;
        int gridY = fy + 24;
        int gridW = cw - 22;
        int gridH = ch - 38;
        if (!UiWidgets.hit(mx, my, cx, gridY, cw, gridH)) return false;

        int cols = 3;
        int gap = 7;
        int cardW = (gridW - gap * (cols - 1)) / cols;
        int cardH = compactView ? 32 : 58;

        for (int i = 0; i < list.size(); i++) {
            Module m = list.get(i);
            int col = i % cols;
            int row = i / cols;
            int cardX = gridX + col * (cardW + gap);
            int cardY = gridY + row * (cardH + gap) - (int) Math.round(scrollOffset);
            if (!UiWidgets.hit(mx, my, cardX, cardY, cardW, cardH)) continue;

            if (compactView) {
                if (mx >= cardX + cardW - 24) {
                    openModuleOptions(m, OptionsTab.OPTIONS);
                } else {
                    m.toggle();
                }
            } else {
                int btnH = 19;
                int btnY = cardY + cardH - btnH - 7;
                int gearW = 21;
                int gearX = cardX + cardW - 8 - gearW;
                if (UiWidgets.hit(mx, my, gearX, btnY, gearW, btnH)) {
                    openModuleOptions(m, OptionsTab.OPTIONS);
                } else {
                    m.toggle();
                }
            }
            return true;
        }
        return false;
    }

    private boolean handleCombinedOptionsClick(double mx, double my, int button, int cx, int cy, int cw, int ch) {
        if (button == InputConstants.MOUSE_BUTTON_LEFT) {
            int backW = openedDirectToElement ? 84 : 58;
            if (UiWidgets.hit(mx, my, cx + 10, cy + 9, backW, 19)) {
                listeningKeybind = null;
                if (openedDirectToElement) {
                    onClose();
                } else {
                    optionsModule = null;
                    optionsHudElement = null;
                    scrollOffset = 0;
                }
                return true;
            }
            if (optionsModule != null && UiWidgets.hit(mx, my, cx + cw - 134, cy + 9, 64, 19)) {
                optionsModule.toggle();
                return true;
            }
            if (UiWidgets.hit(mx, my, cx + cw - 65, cy + 9, 55, 19)) {
                listeningKeybind = null;
                if (optionsModule != null) optionsModule.resetToDefaults();
                if (optionsHudElement != null) optionsHudElement.resetLayout();
                KeybindManager.getInstance().syncToVanillaBindings();
                ConfigManager.getInstance().save();
                showFlash("Reset to defaults");
                return true;
            }

            if (optionsHudElement != null) {
                int tx = cx + 10;
                for (OptionsTab ot : OptionsTab.values()) {
                    if (UiWidgets.hit(mx, my, tx, cy + 46, 88, 18)) {
                        optionsTab = ot;
                        scrollOffset = 0;
                        return true;
                    }
                    tx += 94;
                }
                if (UiWidgets.hit(mx, my, cx + cw - 128, cy + 46, 118, 18)) {
                    for (HudElement el : HudManager.getInstance().getElements()) {
                        el.copyStyleFrom(optionsHudElement);
                    }
                    ConfigManager.getInstance().save();
                    showFlash("Style copied to all HUD elements");
                    return true;
                }
            }
        }

        int listY = (optionsHudElement != null) ? (cy + 70) : (cy + 52);
        int listH = cy + ch - listY - 8;
        if (!UiWidgets.hit(mx, my, cx, listY, cw, listH)) return false;

        int y = listY - (int) Math.round(scrollOffset);
        int rowW = cw - 24;
        int rowX = cx + 10;

        boolean showModuleOpts = optionsHudElement == null || optionsTab == OptionsTab.OPTIONS;
        if (showModuleOpts) {
            if (optionsModule != null && !optionsModule.getSettings().isEmpty()) {
                y += 16;
                for (Setting<?> s : optionsModule.getSettings()) {
                    if (UiWidgets.hit(mx, my, rowX, y, rowW, 26)) {
                        if (s instanceof KeybindSetting ks) {
                            if (button == InputConstants.MOUSE_BUTTON_RIGHT) {
                                commitKeybind(ks, InputConstants.UNKNOWN.getValue());
                            } else if (button == InputConstants.MOUSE_BUTTON_LEFT) {
                                listeningKeybind = ks;
                            }
                            return true;
                        }
                        if (button != InputConstants.MOUSE_BUTTON_LEFT) return false;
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
            }
            return false;
        }

        if (button != InputConstants.MOUSE_BUTTON_LEFT || optionsHudElement == null) return false;

        // Quick style presets
        y += 15;
        int pw = (rowW - 18) / 4;
        for (int i = 0; i < QUICK_STYLE_KEYS.length; i++) {
            int px = rowX + i * (pw + 6);
            if (UiWidgets.hit(mx, my, px, y, pw, 20)) {
                optionsHudElement.applyQuickStyle(QUICK_STYLE_KEYS[i]);
                showFlash("Applied " + QUICK_STYLE_KEYS[i] + " style");
                return true;
            }
        }
        y += 28;

        if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) { optionsHudElement.setVisible(!optionsHudElement.isVisible()); return true; } y += 28;
        if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) { optionsHudElement.setShowBackground(!optionsHudElement.isShowBackground()); return true; } y += 28;
        if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
            if (hitThemeToggle(mx, my, rowX, y, rowW)) { optionsHudElement.setUseThemeBackground(!optionsHudElement.isUseThemeBackground()); return true; }
            int idx = hitSwatch(mx, my, rowX, y, rowW, ColorSetting.BG_PALETTE_PRESETS, true);
            if (idx >= 0) { optionsHudElement.setBackgroundColor(ColorSetting.BG_PALETTE_PRESETS[idx]); optionsHudElement.setShowBackground(true); return true; }
        } y += 28;
        if (startHudSlider(mx, my, rowX, y, rowW, 0)) return true; y += 28;
        if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) { optionsHudElement.setShowBorder(!optionsHudElement.isShowBorder()); return true; } y += 28;
        if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
            int idx = hitSwatch(mx, my, rowX, y, rowW, ColorSetting.PALETTE_PRESETS, false);
            if (idx >= 0) { optionsHudElement.setBorderColor(ColorSetting.PALETTE_PRESETS[idx]); optionsHudElement.setShowBorder(true); return true; }
        } y += 28;
        if (startHudSlider(mx, my, rowX, y, rowW, 4)) return true; y += 28;
        if (startHudSlider(mx, my, rowX, y, rowW, 3)) return true; y += 28;
        if (startHudSlider(mx, my, rowX, y, rowW, 5)) return true; y += 28;
        if (startHudSlider(mx, my, rowX, y, rowW, 6)) return true; y += 28;
        if (startHudSlider(mx, my, rowX, y, rowW, 7)) return true; y += 28;
        if (startHudSlider(mx, my, rowX, y, rowW, 8)) return true; y += 28;
        if (startHudSlider(mx, my, rowX, y, rowW, 1)) return true; y += 28;
        if (startHudSlider(mx, my, rowX, y, rowW, 2)) return true; y += 28;
        if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) { optionsHudElement.setTextShadow(!optionsHudElement.isTextShadow()); return true; } y += 28;
        if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
            if (hitThemeToggle(mx, my, rowX, y, rowW)) { optionsHudElement.setUseThemeColor(!optionsHudElement.isUseThemeColor()); return true; }
            int idx = hitSwatch(mx, my, rowX, y, rowW, ColorSetting.PALETTE_PRESETS, true);
            if (idx >= 0) { optionsHudElement.setTextColor(ColorSetting.PALETTE_PRESETS[idx]); return true; }
        } y += 28;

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
        return false;
    }

    private boolean startHudSlider(double mx, double my, int rowX, int y, int rowW, int sliderId) {
        if (!UiWidgets.hit(mx, my, rowX, y, rowW, 24)) return false;
        activeHudSlider = sliderId;
        sliderDragX = rowX;
        sliderDragW = rowW;
        applyHudSlider(sliderId, mx);
        return true;
    }

    private boolean handleWaypointsClick(double mx, double my, int cx, int cy, int cw, int ch) {
        if (UiWidgets.hit(mx, my, cx + cw - 122, cy + 8, 110, 20)) {
            int px = 0, py = 64, pz = 0;
            String dim = "Overworld";
            if (this.minecraft != null && this.minecraft.player != null) {
                px = (int) Math.floor(this.minecraft.player.getX());
                py = (int) Math.floor(this.minecraft.player.getY());
                pz = (int) Math.floor(this.minecraft.player.getZ());
                dim = this.minecraft.level != null ? this.minecraft.level.dimension().identifier().getPath() : "overworld";
            }
            int idx = WaypointManager.getInstance().getAll().size() + 1;
            int col = ColorSetting.PALETTE_PRESETS[idx % ColorSetting.PALETTE_PRESETS.length];
            WaypointManager.getInstance().add(new WaypointManager.Waypoint("Waypoint " + idx, px, py, pz, dim, col, true));
            WaypointManager.getInstance().save();
            showFlash("Waypoint saved");
            return true;
        }

        int listY = cy + 34;
        int y = listY - (int) Math.round(scrollOffset);
        int rowW = cw - 24;
        List<WaypointManager.Waypoint> wps = WaypointManager.getInstance().getAll();
        for (int i = 0; i < wps.size(); i++) {
            int delX = cx + 12 + rowW - 26;
            int togX = delX - 58;
            if (UiWidgets.hit(mx, my, delX, y + 5, 20, 18)) {
                WaypointManager.getInstance().remove(i);
                WaypointManager.getInstance().save();
                return true;
            }
            if (UiWidgets.hit(mx, my, togX, y + 5, 52, 18)) {
                WaypointManager.Waypoint wp = wps.get(i);
                wp.setEnabled(!wp.isEnabled());
                WaypointManager.getInstance().markDirty();
                return true;
            }
            y += 34;
        }
        return false;
    }

    private boolean hitThemeToggle(double mx, double my, int rowX, int rowY, int rowW) {
        return UiWidgets.hit(mx, my, rowX + rowW - 50, rowY + 4, 44, 16);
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

    private boolean handleSettingsClick(double mx, double my, int button, int cx, int cy, int cw, int ch) {
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        PerformanceModeModule perf = ModuleManager.getInstance().get(PerformanceModeModule.class);
        if (theme == null) return false;

        int listY = cy + 10;
        int y = listY - (int) Math.round(scrollOffset) + 18;
        int w = cw - 24;
        int x = cx + 12;

        if (button == InputConstants.MOUSE_BUTTON_LEFT && UiWidgets.hit(mx, my, x + w - 114, y + 3, 108, 18)) {
            theme.theme.cycle();
            HudManager.getInstance().markAllDirty();
            ConfigManager.getInstance().markDirty();
            return true;
        }
        y += 28;
        if (button == InputConstants.MOUSE_BUTTON_LEFT) {
            int accentHit = hitSwatch(mx, my, x, y, w, ColorSetting.PALETTE_PRESETS, false);
            if (accentHit >= 0) {
                theme.accentOverride.setValue(ColorSetting.PALETTE_PRESETS[accentHit]);
                HudManager.getInstance().markAllDirty();
                ConfigManager.getInstance().markDirty();
                return true;
            }
        }
        y += 28;
        if (UiWidgets.hit(mx, my, x, y, w, 24)) {
            if (button == InputConstants.MOUSE_BUTTON_RIGHT) commitKeybind(theme.menuKey, InputConstants.UNKNOWN.getValue());
            else if (button == InputConstants.MOUSE_BUTTON_LEFT) listeningKeybind = theme.menuKey;
            return true;
        }
        y += 28;
        if (button != InputConstants.MOUSE_BUTTON_LEFT) return false;

        if (UiWidgets.hit(mx, my, x, y, w, 24)) {
            compactView = !compactView;
            theme.compactGrid.setValue(compactView);
            ConfigManager.getInstance().markDirty();
            return true;
        }
        y += 28;
        if (perf != null) {
            if (UiWidgets.hit(mx, my, x, y, w, 24)) { perf.toggle(); return true; }
            y += 28;
            if (UiWidgets.hit(mx, my, x, y, w, 24)) { perf.lowDetailCards.toggle(); ConfigManager.getInstance().markDirty(); return true; }
            y += 28;
        }
        if (UiWidgets.hit(mx, my, x, y, w, 24)) { theme.snapToGrid.toggle(); ConfigManager.getInstance().markDirty(); return true; }
        y += 28;
        if (UiWidgets.hit(mx, my, x, y, w, 24)) { theme.snapToEdges.toggle(); ConfigManager.getInstance().markDirty(); return true; }
        y += 32;

        if (UiWidgets.hit(mx, my, x, y, 126, 22)) { openModuleOptions(theme, OptionsTab.OPTIONS); return true; }
        if (UiWidgets.hit(mx, my, x + 134, y, 122, 22)) {
            HudManager.getInstance().resetAllLayouts();
            ConfigManager.getInstance().save();
            showFlash("HUD layout reset");
            return true;
        }
        if (UiWidgets.hit(mx, my, x + 264, y, 114, 22)) {
            ConfigManager.getInstance().save();
            showFlash("Config saved");
            return true;
        }
        y += 48; // +34 spacing + 14 header

        int inputX = x + 8;
        int inputY = y + 8;
        int clearW = shareCodeInput.isEmpty() ? 0 : 42;
        int inputW = w - 16 - (clearW > 0 ? clearW + 4 : 0);
        if (UiWidgets.hit(mx, my, inputX, inputY, inputW, 20)) {
            shareCodeFocused = true;
            searchFocused = false;
            return true;
        }
        if (clearW > 0 && UiWidgets.hit(mx, my, inputX + inputW + 4, inputY, clearW, 20)) {
            shareCodeInput = "";
            shareCodeFocused = false;
            showFlash("Cleared share code");
            return true;
        }

        int btnY = y + 34;
        if (UiWidgets.hit(mx, my, x + 8, btnY, 108, 20)) {
            String code = ConfigManager.getInstance().exportShareCode();
            if (!code.isEmpty()) {
                shareCodeInput = code;
                if (this.minecraft != null && this.minecraft.keyboardHandler != null) {
                    this.minecraft.keyboardHandler.setClipboard(code);
                }
                showFlash("Copied share code (" + code.length() + " chars)");
            } else {
                showFlash("Failed to export share code");
            }
            return true;
        }
        if (UiWidgets.hit(mx, my, x + 122, btnY, 114, 20)) {
            String raw = shareCodeInput;
            if (raw.isBlank() && this.minecraft != null && this.minecraft.keyboardHandler != null) {
                raw = this.minecraft.keyboardHandler.getClipboard();
                if (raw != null) shareCodeInput = raw.trim().replaceAll("\\s+", "");
            }
            try {
                String summary = ConfigManager.getInstance().importShareCode(raw);
                markFilterDirty();
                showFlash(summary);
            } catch (IllegalArgumentException ex) {
                showFlash(ex.getMessage());
            }
            return true;
        }
        if (UiWidgets.hit(mx, my, x + 242, btnY, 96, 20)) {
            if (this.minecraft != null && this.minecraft.keyboardHandler != null) {
                String clip = this.minecraft.keyboardHandler.getClipboard();
                if (clip != null && !clip.isBlank()) {
                    String cleaned = clip.trim().replaceAll("\\s+", "");
                    if (cleaned.length() > 32768) cleaned = cleaned.substring(0, 32768);
                    shareCodeInput = cleaned;
                    showFlash("Pasted " + cleaned.length() + " chars");
                } else {
                    showFlash("Clipboard is empty");
                }
            }
            return true;
        }
        shareCodeFocused = false;
        return false;
    }

    @Override
    public boolean mouseDragged(MouseButtonEvent click, double offsetX, double offsetY) {
        if (draggingScrollbar && maxScroll > 0) {
            updateScrollbarDrag(click.y());
            return true;
        }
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
    public boolean mouseReleased(MouseButtonEvent click) {
        draggingScrollbar = false;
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
            scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset - verticalAmount * 28.0));
            return true;
        }
        return super.mouseScrolled(mouseX, mouseY, horizontalAmount, verticalAmount);
    }

    @Override
    public boolean keyPressed(KeyEvent input) {
        int key = input.key();
        int mods = input.modifiers();
        boolean ctrl = (mods & 2) != 0 || input.hasControlDown();
        boolean shift = (mods & 1) != 0;

        if (listeningKeybind != null) {
            if (key == InputConstants.KEY_ESCAPE) { listeningKeybind = null; return true; }
            if (key == InputConstants.KEY_BACKSPACE || key == InputConstants.KEY_DELETE) { commitKeybind(listeningKeybind, InputConstants.UNKNOWN.getValue()); return true; }
            if (key != InputConstants.UNKNOWN.getValue()) { commitKeybind(listeningKeybind, key); return true; }
            return true;
        }

        if (renamingProfile != null) {
            if (key == InputConstants.KEY_RETURN || key == InputConstants.KEY_NUMPADENTER) {
                if (!renameBuffer.isBlank()) {
                    ConfigManager.getInstance().renameProfile(renamingProfile, renameBuffer.trim());
                    showFlash("Renamed profile");
                }
                renamingProfile = null;
                renameBuffer = "";
                return true;
            }
            if (key == InputConstants.KEY_ESCAPE) {
                renamingProfile = null;
                renameBuffer = "";
                return true;
            }
            if (key == InputConstants.KEY_BACKSPACE) {
                renameBuffer = ctrl ? "" : (renameBuffer.isEmpty() ? "" : renameBuffer.substring(0, renameBuffer.length() - 1));
                return true;
            }
            if (key == InputConstants.KEY_V && ctrl) {
                String pasted = readClipboardClean();
                if (!pasted.isEmpty()) renameBuffer = clampLen(renameBuffer + pasted, 20);
                return true;
            }
            return handleDirectTypingKey(key, shift, ctrl);
        }

        if (creatingProfile) {
            if (key == InputConstants.KEY_RETURN || key == InputConstants.KEY_NUMPADENTER) {
                if (!newProfileName.isBlank()) {
                    ConfigManager.getInstance().saveProfile(newProfileName.trim());
                    showFlash("Saved profile: " + newProfileName.trim());
                }
                creatingProfile = false;
                newProfileName = "";
                return true;
            }
            if (key == InputConstants.KEY_ESCAPE) {
                creatingProfile = false;
                newProfileName = "";
                return true;
            }
            if (key == InputConstants.KEY_BACKSPACE) {
                newProfileName = ctrl ? "" : (newProfileName.isEmpty() ? "" : newProfileName.substring(0, newProfileName.length() - 1));
                return true;
            }
            if (key == InputConstants.KEY_V && ctrl) {
                String pasted = readClipboardClean();
                if (!pasted.isEmpty()) newProfileName = clampLen(newProfileName + pasted, 20);
                return true;
            }
            return handleDirectTypingKey(key, shift, ctrl);
        }

        if (shareCodeFocused) {
            if (key == InputConstants.KEY_RETURN || key == InputConstants.KEY_NUMPADENTER) {
                try {
                    String summary = ConfigManager.getInstance().importShareCode(shareCodeInput);
                    markFilterDirty();
                    showFlash(summary);
                } catch (IllegalArgumentException ex) {
                    showFlash(ex.getMessage());
                }
                shareCodeFocused = false;
                return true;
            }
            if (key == InputConstants.KEY_ESCAPE) {
                shareCodeFocused = false;
                return true;
            }
            if (key == InputConstants.KEY_BACKSPACE) {
                shareCodeInput = ctrl ? "" : (shareCodeInput.isEmpty() ? "" : shareCodeInput.substring(0, shareCodeInput.length() - 1));
                return true;
            }
            if (key == InputConstants.KEY_V && ctrl) {
                String pasted = readClipboardClean().replace(" ", "");
                if (!pasted.isEmpty()) shareCodeInput = clampLen(shareCodeInput + pasted, 32768);
                return true;
            }
            return handleDirectTypingKey(key, shift, ctrl);
        }

        if (activeTab == TopTab.MODS && optionsModule == null && optionsHudElement == null
                && key == InputConstants.KEY_F && ctrl) {
            searchFocused = true;
            shareCodeFocused = false;
            creatingProfile = false;
            renamingProfile = null;
            return true;
        }

        if (searchFocused) {
            if (key == InputConstants.KEY_V && ctrl) {
                String pasted = readClipboardClean();
                if (!pasted.isEmpty()) {
                    searchQuery = clampLen(searchQuery + pasted, 24);
                    scrollOffset = 0;
                    markFilterDirty();
                }
                return true;
            }
            if (key == InputConstants.KEY_BACKSPACE) {
                searchQuery = ctrl ? "" : (searchQuery.isEmpty() ? "" : searchQuery.substring(0, searchQuery.length() - 1));
                scrollOffset = 0;
                markFilterDirty();
                return true;
            }
            if (key == InputConstants.KEY_RETURN || key == InputConstants.KEY_NUMPADENTER || key == InputConstants.KEY_ESCAPE) {
                searchFocused = false;
                return true;
            }
            return handleDirectTypingKey(key, shift, ctrl);
        }

        if (key == InputConstants.KEY_ESCAPE) {
            if ((optionsModule != null || optionsHudElement != null) && !openedDirectToElement) {
                optionsModule = null;
                optionsHudElement = null;
                listeningKeybind = null;
                return true;
            }
            onClose();
            return true;
        }
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        int menuKeyCode = theme != null ? theme.menuKey.getValue() : InputConstants.KEY_RSHIFT;
        if (menuKeyCode > 0 && key == menuKeyCode) {
            if (theme != null) theme.menuKey.suppressBriefly();
            onClose();
            return true;
        }
        return super.keyPressed(input);
    }

    @Override
    public boolean charTyped(CharacterEvent input) {
        if (input.isAllowedChatCharacter()) {
            String ch = input.codepointAsString();
            if (ch != null && !ch.isEmpty() && hasActiveTextInput()) {
                if (ch.equals(lastKeyTypedChar) && System.currentTimeMillis() - lastKeyTypedAtMs < 120L) {
                    lastKeyTypedChar = "";
                    return true;
                }
                appendToFocusedInput(ch);
                return true;
            }
        }
        return super.charTyped(input);
    }

    private boolean hasActiveTextInput() {
        return renamingProfile != null || creatingProfile || shareCodeFocused || searchFocused;
    }

    private boolean handleDirectTypingKey(int key, boolean shift, boolean ctrl) {
        if (ctrl) return false;
        String typed = mapTypedKey(key, shift);
        if (typed == null) return false;
        appendToFocusedInput(typed);
        lastKeyTypedChar = typed;
        lastKeyTypedAtMs = System.currentTimeMillis();
        return true;
    }

    private void appendToFocusedInput(String ch) {
        if (ch == null || ch.isEmpty()) return;
        if (renamingProfile != null) {
            if (renameBuffer.length() < 20) renameBuffer = clampLen(renameBuffer + ch, 20);
        } else if (creatingProfile) {
            if (newProfileName.length() < 20) newProfileName = clampLen(newProfileName + ch, 20);
        } else if (shareCodeFocused) {
            if (!ch.equals(" ") && shareCodeInput.length() < 32768) {
                shareCodeInput = clampLen(shareCodeInput + ch, 32768);
            }
        } else if (searchFocused) {
            if (searchQuery.length() < 24) {
                searchQuery = clampLen(searchQuery + ch, 24);
                scrollOffset = 0;
                markFilterDirty();
            }
        }
    }

    private String readClipboardClean() {
        if (this.minecraft == null || this.minecraft.keyboardHandler == null) return "";
        String clip = this.minecraft.keyboardHandler.getClipboard();
        if (clip == null || clip.isEmpty()) return "";
        return clip.replaceAll("[\\r\\n]+", " ").trim();
    }

    private static String clampLen(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }

    private static String mapTypedKey(int key, boolean shift) {
        if (key >= 'A' && key <= 'Z') {
            return String.valueOf((char) (shift ? key : key + 32));
        }
        if (key >= '0' && key <= '9') {
            if (shift) {
                return switch (key) {
                    case '1' -> "!";
                    case '2' -> "@";
                    case '3' -> "#";
                    case '4' -> "$";
                    case '5' -> "%";
                    case '6' -> "^";
                    case '7' -> "&";
                    case '8' -> "*";
                    case '9' -> "(";
                    case '0' -> ")";
                    default -> String.valueOf((char) key);
                };
            }
            return String.valueOf((char) key);
        }
        if (key >= InputConstants.KEY_NUMPAD0 && key <= InputConstants.KEY_NUMPAD9) {
            return String.valueOf((char) ('0' + (key - InputConstants.KEY_NUMPAD0)));
        }
        return switch (key) {
            case ' ' -> " ";
            case '-' -> shift ? "_" : "-";
            case '=' -> shift ? "+" : "=";
            case '.' -> shift ? ">" : ".";
            case ',' -> shift ? "<" : ",";
            case '/' -> shift ? "?" : "/";
            case ';' -> shift ? ":" : ";";
            case '\'' -> shift ? "\"" : "'";
            case '[' -> shift ? "{" : "[";
            case ']' -> shift ? "}" : "]";
            case '\\' -> shift ? "|" : "\\";
            default -> null;
        };
    }

    @Override
    public void onClose() {
        ConfigManager.getInstance().save();
        if (this.minecraft != null && returnScreen != null) {
            this.minecraft.gui.setScreen(returnScreen);
        } else {
            super.onClose();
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
            case 4 -> optionsHudElement.setBorderOpacity((float) (0.1 + t * 0.9));
            case 5 -> optionsHudElement.setPaddingX((int) Math.round(2.0 + t * 12.0));
            case 6 -> optionsHudElement.setPaddingY((int) Math.round(1.0 + t * 9.0));
            case 7 -> optionsHudElement.setScaleX((float) (0.5 + t * 2.0));
            case 8 -> optionsHudElement.setScaleY((float) (0.5 + t * 2.0));
        }
    }
}
