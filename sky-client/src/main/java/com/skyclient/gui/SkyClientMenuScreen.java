package com.skyclient.gui;

import com.skyclient.core.*;
import com.skyclient.core.Module;
import com.skyclient.core.setting.*;
import com.skyclient.hud.HudElement;
import com.skyclient.hud.HudFontStyle;
import com.skyclient.hud.HudManager;
import com.skyclient.modules.hud.HudFeatureModule;
import com.skyclient.modules.performance.PerformanceModeModule;
import com.skyclient.modules.pvp.CrosshairModule;
import com.skyclient.modules.settings.ClientThemeModule;
import com.skyclient.modules.visuals.WaypointsModule;
import net.minecraft.client.gui.Click;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.TextFieldWidget;
import net.minecraft.client.input.CharInput;
import net.minecraft.client.input.KeyInput;
import net.minecraft.client.util.InputUtil;
import net.minecraft.text.Text;
import org.lwjgl.glfw.GLFW;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.function.IntConsumer;

/**
 * Sky Client Main Menu matching the frosted teal-slate glass design from the website screenshots:
 * left sidebar with profile dropdown, + NEW PROFILE, and EDIT HUD LAYOUT; centered MODS/SETTINGS/WAYPOINTS
 * header tabs; and large rounded module cards with top-right gear icons and inset green/red status buttons.
 */
public class SkyClientMenuScreen extends Screen {
    private enum TopTab { MODS, SETTINGS, WAYPOINTS }
    private enum FilterTab {
        ALL("ALL"), NEW("NEW"), HUD("HUD"), PVP("PVP"), VISUALS("VISUALS"), PERF("PERF"), GENERAL("GENERAL");
        final String label;
        FilterTab(String label) { this.label = label; }
    }
    private enum SortMode { DEFAULT, AZ, ENABLED }
    private enum OptionsTab {
        OPTIONS("SETTINGS"), APPEARANCE("STYLE");
        final String label;
        OptionsTab(String label) { this.label = label; }
    }

    private static final class PresetState {
        final String key;
        boolean showBg;
        int bgColor;
        float bgOpacity;
        int cornerRadius;
        boolean showBorder;
        int borderColor;
        float borderOpacity;
        boolean textShadow;

        PresetState(String key) {
            this.key = key;
            reset();
        }

        void reset() {
            switch (key) {
                case "GLASS" -> {
                    showBg = true; bgColor = 0xFF14161B; bgOpacity = 0.56f; cornerRadius = 5;
                    showBorder = true; borderColor = 0xFFFFFFFF; borderOpacity = 0.22f; textShadow = true;
                }
                case "SOLID" -> {
                    showBg = true; bgColor = 0xFF0B0D11; bgOpacity = 0.90f; cornerRadius = 4;
                    showBorder = true; borderColor = 0xFF5B8DEF; borderOpacity = 0.70f; textShadow = true;
                }
                case "MINIMAL" -> {
                    showBg = false; bgColor = 0xFF14161B; bgOpacity = 0.0f; cornerRadius = 0;
                    showBorder = false; borderColor = 0xFFFFFFFF; borderOpacity = 0.25f; textShadow = true;
                }
                case "OUTLINE" -> {
                    showBg = true; bgColor = 0xFF111318; bgOpacity = 0.30f; cornerRadius = 6;
                    showBorder = true; borderColor = 0xFF08B860; borderOpacity = 0.90f; textShadow = true;
                }
            }
        }

        void applyToAllHud() {
            for (HudElement el : HudManager.getInstance().getElements()) {
                el.setShowBackground(showBg);
                el.setBackgroundColor(bgColor);
                el.setUseThemeBackground(false);
                el.setBackgroundOpacity(bgOpacity);
                el.setCornerRadius(cornerRadius);
                el.setShowBorder(showBorder);
                el.setBorderColor(borderColor);
                el.setBorderOpacity(borderOpacity);
                el.setTextShadow(textShadow);
            }
            HudManager.getInstance().markAllDirty();
            ConfigManager.getInstance().save();
        }
    }

    private static final PresetState[] PRESET_STATES = {
            new PresetState("GLASS"),
            new PresetState("SOLID"),
            new PresetState("MINIMAL"),
            new PresetState("OUTLINE")
    };
    private static int selectedPresetIdx = 0;

    private final Screen returnScreen;
    private final boolean openedDirectToElement;
    private TopTab activeTab = TopTab.MODS;
    private FilterTab activeFilter = FilterTab.ALL;
    private SortMode sortMode = SortMode.AZ;
    private boolean compactView = false;

    private String searchQuery = "";
    private boolean searchFocused = false;

    private Module optionsModule = null;
    private HudElement optionsHudElement = null;
    private OptionsTab optionsTab = OptionsTab.OPTIONS;
    private String hoveredSettingDesc = null;

    // Cached filtered module list (zero per-frame allocations)
    private List<Module> cachedFiltered = new ArrayList<>();
    private boolean filterDirty = true;

    // Slider drag state
    private Setting<?> draggingSlider = null;
    private int activeHudSlider = -1; // 0=bgOpacity, 1=opacity, 2=textSize, 3=cornerRadius, 4=borderOpacity, 5=padX, 6=padY, 7=scaleX, 8=scaleY
    private int sliderDragX = 0;
    private int sliderDragW = 1;

    private boolean profileDropdownOpen = false;
    private boolean creatingProfile = false;
    private String newProfileName = "";
    private String renamingProfile = null;
    private String renameBuffer = "";
    private KeybindSetting listeningKeybind = null;

    // Custom HSV + Hex Color Picker modal state
    private boolean colorPickerOpen = false;
    private String colorPickerTitle = "Custom Color";
    private float colorPickerHue = 0f;
    private float colorPickerSat = 1f;
    private float colorPickerVal = 1f;
    private int colorPickerOriginal = 0xFFFFFFFF;
    private String colorPickerHexInput = "#FFFFFF";
    private boolean colorPickerHexFocused = false;
    private int colorPickerDragMode = 0; // 0=none, 1=sv box, 2=hue bar
    private IntConsumer colorPickerApply = null;

    private double scrollOffset = 0.0;
    private double maxScroll = 0.0;
    private boolean draggingScrollbar = false;
    private double scrollbarDragOffsetY = 0.0;
    private int lastBarX = 0, lastBarY = 0, lastBarH = 0;
    private int lastThumbY = 0, lastThumbH = 0;
    private final long openTimeMs = System.currentTimeMillis();
    private String statusFlash = "";
    private long statusFlashUntil = 0L;

    // Triple-path typing fallback (charTyped + keyPressed + physical tick polling for Linux X11/Wayland)
    private String lastFallbackChar = null;
    private long lastFallbackMs = 0L;
    private int lastFallbackTarget = 0;
    private long lastCharEventMs = 0L;
    private long lastKeyEventMs = 0L;
    private final boolean[] pollPrevDown = new boolean[UiWidgets.POLL_PRINTABLE_KEYS.length];
    private final long[] lastEventForKeyMs = new long[UiWidgets.POLL_PRINTABLE_KEYS.length];
    private boolean pollInitialized = false;
    private int lastPolledTarget = 0;
    private boolean prevBackspaceDown = false;
    private long nextBackspaceRepeatMs = 0L;
    private long lastBackspaceEventMs = 0L;

    // Native Minecraft TextFieldWidget backing all custom-rendered textboxes (IME/Wayland/X11 safe)
    private TextFieldWidget nativeInput = null;
    private boolean syncingNativeInput = false;
    private int lastSyncedTarget = 0;

    // Window layout geometry (recomputed only when dimensions change)
    private int lastW = -1, lastH = -1;
    private int winX, winY, winW, winH;
    private final int headerH = 40;
    private final int sidebarW = 128;

    private static final TopTab[] TOP_TABS = TopTab.values();
    private static final FilterTab[] FILTER_TABS = FilterTab.values();

    public SkyClientMenuScreen(Screen returnScreen) {
        super(Text.literal("Sky Client"));
        this.returnScreen = returnScreen;
        this.openedDirectToElement = false;
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        if (theme != null) {
            this.compactView = theme.compactGrid.getValue();
        }
    }

    public SkyClientMenuScreen(Screen returnScreen, HudElement directHudElement) {
        super(Text.literal("Sky Client"));
        this.returnScreen = returnScreen;
        this.openedDirectToElement = directHudElement != null;
        if (directHudElement != null) {
            this.optionsHudElement = directHudElement;
            this.optionsModule = ModuleManager.getInstance().getById(directHudElement.getModuleId());
            this.optionsTab = OptionsTab.APPEARANCE;
        }
    }

    @Override
    protected void init() {
        super.init();
        ensureNativeInput();
        syncNativeFocusIfNeeded(true);
    }

    @Override
    public boolean shouldPause() {
        return false;
    }

    private void computeLayout() {
        if (this.width == lastW && this.height == lastH) return;
        lastW = this.width;
        lastH = this.height;
        winW = Math.min(680, Math.max(Math.min(380, this.width - 12), this.width - 28));
        winH = Math.min(392, Math.max(Math.min(250, this.height - 12), this.height - 24));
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
            if ("client_theme".equals(m.getId())) continue;
            if (!q.isEmpty()) {
                boolean match = m.getName().toLowerCase(Locale.ROOT).contains(q)
                        || m.getDescription().toLowerCase(Locale.ROOT).contains(q)
                        || m.getId().toLowerCase(Locale.ROOT).contains(q)
                        || m.getCategory().name().toLowerCase(Locale.ROOT).contains(q);
                if (!match) continue;
            } else {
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
    public void renderBackground(DrawContext ctx, int mouseX, int mouseY, float delta) {
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        if (theme == null || theme.blurBackground.getValue()) {
            try {
                ctx.applyBlur();
            } catch (Throwable ignored) {
                // Guard against single-blur-per-frame restrictions or shader overrides
            }
        }
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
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

        // Real frosted-glass blur behind the entire menu (single-pass safe)
        renderBackground(ctx, mouseX, mouseY, delta);
        // Light neutral backdrop tint so the live Minecraft world stays clearly visible
        ctx.fill(0, 0, this.width, this.height, RenderUtils.withAlpha(0x000000, 0.16f * animAlpha));

        float userOpacity = theme != null ? theme.panelOpacity.getFloatValue() : 0.72f;
        int winFill = RenderUtils.withAlpha(0x0C181C, Math.min(0.92f, Math.max(0.62f, userOpacity)) * animAlpha);

        RenderUtils.drawGlassPanel(ctx, winX, winY, winW, winH, 7, winFill, UiWidgets.BORDER_SUBTLE);

        renderHeader(ctx, mouseX, mouseY, accent, lowDetail);
        renderSidebar(ctx, mouseX, mouseY, accent, lowDetail);

        int contentX = winX + sidebarW + 1;
        int contentY = winY + headerH + 1;
        int contentW = winW - sidebarW - 2;
        int contentH = winH - headerH - 2;

        if (optionsModule != null || optionsHudElement != null) {
            renderCombinedOptions(ctx, mouseX, mouseY, contentX, contentY, contentW, contentH, accent, lowDetail);
        } else {
            switch (activeTab) {
                case MODS -> renderModsTab(ctx, mouseX, mouseY, contentX, contentY, contentW, contentH, accent, lowDetail);
                case SETTINGS -> renderSettingsTab(ctx, mouseX, mouseY, contentX, contentY, contentW, contentH, accent, lowDetail);
                case WAYPOINTS -> renderWaypointsTab(ctx, mouseX, mouseY, contentX, contentY, contentW, contentH, accent, lowDetail);
            }
        }

        if (profileDropdownOpen) {
            renderProfileDropdown(ctx, mouseX, mouseY, accent, lowDetail);
        }

        if (!statusFlash.isEmpty() && System.currentTimeMillis() < statusFlashUntil) {
            int fw = UiWidgets.smoothWidth(this.textRenderer, statusFlash) + 16;
            int fx = winX + sidebarW + (contentW - fw) / 2;
            int fy = winY + winH - 28;
            RenderUtils.drawCardBox(ctx, fx, fy, fw, 18, 4, 0xE60B171B, UiWidgets.BORDER_STRONG, lowDetail);
            UiWidgets.drawSmooth(ctx, this.textRenderer, statusFlash, fx + 8, fy + 5, UiWidgets.TEXT_PRIMARY, false);
        }

        if (colorPickerOpen) {
            renderColorPickerModal(ctx, mouseX, mouseY, accent, lowDetail);
        }
    }

    private int[] computeHeaderGeometry() {
        int closeW = 20;
        int closeX = winX + winW - 30;
        int totalTabsW = 0;
        int[] tabWidths = new int[TOP_TABS.length];
        for (int i = 0; i < TOP_TABS.length; i++) {
            int tw = Math.max(66, UiWidgets.smoothWidth(this.textRenderer, TOP_TABS[i].name()) + 26);
            tabWidths[i] = tw;
            totalTabsW += tw + (i > 0 ? 8 : 0);
        }
        int tabStart = winX + (winW - totalTabsW) / 2;
        return new int[]{tabStart, closeX, closeW, tabWidths[0], tabWidths[1], tabWidths[2]};
    }

    private void renderHeader(DrawContext ctx, int mouseX, int mouseY, int accent, boolean lowDetail) {
        ctx.fill(winX + 1, winY + 1, winX + winW - 1, winY + headerH, UiWidgets.BG_HEADER);
        ctx.fill(winX + 1, winY + headerH, winX + winW - 1, winY + headerH + 1, UiWidgets.BORDER_SUBTLE);

        // Dark circular crest badge + SKY CLIENT (white + teal)
        RenderUtils.drawCardBox(ctx, winX + 12, winY + 10, 20, 20, 8, 0xEE060A0C, 0x2E7CA8B2, lowDetail);
        UiWidgets.drawSkyCrest(ctx, winX + 14, winY + 12, 16, accent);
        UiWidgets.drawSmoothBold(ctx, this.textRenderer, "SKY", winX + 39, winY + 16, UiWidgets.TEXT_PRIMARY, true);
        int skyW = UiWidgets.smoothWidth(this.textRenderer, "SKY");
        UiWidgets.drawSmooth(ctx, this.textRenderer, "CLIENT", winX + 39 + skyW + 4, winY + 16, UiWidgets.ACCENT_ICE, false);

        int[] hg = computeHeaderGeometry();
        int tabX = hg[0], closeX = hg[1];

        // Centered MODS / SETTINGS / WAYPOINTS tabs matching screenshot
        for (int i = 0; i < TOP_TABS.length; i++) {
            TopTab tab = TOP_TABS[i];
            int tw = hg[3 + i];
            boolean active = activeTab == tab && optionsModule == null && optionsHudElement == null;
            boolean hov = UiWidgets.hit(mouseX, mouseY, tabX, winY + 7, tw, 26);
            String lbl = tab.name();
            int lw = UiWidgets.smoothWidth(this.textRenderer, lbl);
            int ty = winY + 16;
            if (active) {
                RenderUtils.drawCardBox(ctx, tabX, winY + 9, tw, 22, 4, 0x55223B40, UiWidgets.BORDER_STRONG, lowDetail);
                ctx.fill(tabX + 4, winY + 30, tabX + tw - 4, winY + 31, 0xEE7CE0D8);
                UiWidgets.drawSmoothBold(ctx, this.textRenderer, lbl, tabX + (tw - lw) / 2, ty, UiWidgets.TEXT_PRIMARY, true);
            } else {
                if (hov) {
                    RenderUtils.drawRoundedRect(ctx, tabX, winY + 9, tw, 22, 4, 0x26FFFFFF);
                }
                UiWidgets.drawSmooth(ctx, this.textRenderer, lbl, tabX + (tw - lw) / 2, ty,
                        hov ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_SECONDARY, false);
            }
            tabX += tw + 8;
        }

        // Right-side rounded square Close button
        int closeY = winY + 10;
        boolean closeHov = UiWidgets.hit(mouseX, mouseY, closeX, closeY, 20, 20);
        RenderUtils.drawCardBox(ctx, closeX, closeY, 20, 20, 4,
                closeHov ? UiWidgets.BTN_DANGER : 0x5518282E,
                closeHov ? UiWidgets.BTN_DANGER_HOVER : UiWidgets.BORDER_SUBTLE, lowDetail);
        UiWidgets.drawCloseIcon(ctx, closeX + 10, closeY + 10, closeHov ? 0xFFFFFFFF : UiWidgets.TEXT_PRIMARY);
    }

    private void renderSidebar(DrawContext ctx, int mouseX, int mouseY, int accent, boolean lowDetail) {
        int sx = winX + 1;
        int sy = winY + headerH + 1;
        int sh = winH - headerH - 2;
        ctx.fill(sx, sy, sx + sidebarW, sy + sh, UiWidgets.BG_SIDEBAR);
        ctx.fill(sx + sidebarW, sy, sx + sidebarW + 1, sy + sh, UiWidgets.BORDER_SUBTLE);

        int pad = 8;
        int bx = sx + pad;
        int bw = sidebarW - pad * 2;
        int by = sy + 10;

        // Top Profile Dropdown selector
        String activeProfile = ConfigManager.getInstance().getActiveProfile();
        boolean dropHov = UiWidgets.hit(mouseX, mouseY, bx, by, bw, 22);
        RenderUtils.drawCardBox(ctx, bx, by, bw, 22, 4,
                dropHov || profileDropdownOpen ? 0xCC112429 : UiWidgets.BG_INPUT,
                dropHov || profileDropdownOpen ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE, lowDetail);
        RenderUtils.drawRoundedRect(ctx, bx + 7, by + 9, 4, 4, 2, UiWidgets.BTN_ENABLED);
        String profLbl = UiWidgets.cachedTrimSmooth(this.textRenderer, activeProfile, bw - 30);
        UiWidgets.drawSmoothBold(ctx, this.textRenderer, profLbl, bx + 15, by + 7, UiWidgets.TEXT_PRIMARY, false);
        UiWidgets.drawChevronDownIcon(ctx, bx + bw - 10, by + 11, UiWidgets.TEXT_SECONDARY);

        boolean blinkCaret = ((System.currentTimeMillis() / 500L) & 1L) == 0L;

        // Bottom controls: inline input (when creating) + + NEW PROFILE + EDIT HUD LAYOUT
        int hudY = sy + sh - 30;
        int newBtnY = hudY - 26;

        if (creatingProfile) {
            int inpY = newBtnY - 26;
            RenderUtils.drawCardBox(ctx, bx, inpY, bw, 20, 4, UiWidgets.BG_INPUT, 0xCC7ADAD6, lowDetail);
            if (newProfileName.isEmpty()) {
                if (blinkCaret) ctx.fill(bx + 6, inpY + 5, bx + 7, inpY + 15, 0xFFFFFFFF);
                UiWidgets.drawSmooth(ctx, this.textRenderer, "Profile name...",
                        bx + (blinkCaret ? 10 : 6), inpY + 6, UiWidgets.TEXT_MUTED, false);
            } else {
                String trimmed = UiWidgets.cachedTrimSmooth(this.textRenderer, newProfileName, bw - 14);
                UiWidgets.drawSmooth(ctx, this.textRenderer, trimmed + (blinkCaret ? "|" : ""),
                        bx + 6, inpY + 6, UiWidgets.TEXT_PRIMARY, false);
            }
        }

        boolean newHov = UiWidgets.hit(mouseX, mouseY, bx, newBtnY, bw, 21);
        UiWidgets.drawButton(ctx, this.textRenderer, bx, newBtnY, bw, 21,
                creatingProfile ? "CREATE" : "+ NEW PROFILE",
                newHov ? 0xCC1E353C : 0x99122126,
                newHov ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE,
                UiWidgets.TEXT_PRIMARY);

        boolean hudHov = UiWidgets.hit(mouseX, mouseY, bx, hudY, bw, 22);
        UiWidgets.drawButton(ctx, this.textRenderer, bx, hudY, bw, 22, "EDIT HUD LAYOUT",
                hudHov ? 0xCC3B7D85 : 0xB02A5C64,
                hudHov ? 0xFFA2EAE6 : 0xCC7ADAD6,
                0xFFFFFFFF);
    }

    private void renderProfileDropdown(DrawContext ctx, int mouseX, int mouseY, int accent, boolean lowDetail) {
        List<String> profiles = ConfigManager.getInstance().listProfiles();
        String activeProfile = ConfigManager.getInstance().getActiveProfile();
        boolean blinkCaret = ((System.currentTimeMillis() / 500L) & 1L) == 0L;

        int bx = winX + 9;
        int bw = sidebarW - 16;
        int by = winY + headerH + 1 + 10 + 25;
        int rowH = 22;
        int totalH = profiles.size() * rowH + 6;
        RenderUtils.drawCardBox(ctx, bx, by, bw, totalH, 4, 0xF00B161A, UiWidgets.BORDER_STRONG, lowDetail);

        int ry = by + 3;
        for (String p : profiles) {
            boolean isActive = p.equalsIgnoreCase(activeProfile);
            boolean isDefault = "Default".equalsIgnoreCase(p);
            boolean isRenaming = renamingProfile != null && renamingProfile.equalsIgnoreCase(p);
            boolean hov = UiWidgets.hit(mouseX, mouseY, bx + 2, ry, bw - 4, rowH);
            if (hov || isActive) {
                RenderUtils.drawRoundedRect(ctx, bx + 3, ry + 1, bw - 6, rowH - 2, 3,
                        isActive ? 0x66124A3E : 0x337CA8B2);
            }

            RenderUtils.drawRoundedRect(ctx, bx + 7, ry + 9, 4, 4, 2,
                    isActive ? UiWidgets.BTN_ENABLED : UiWidgets.TEXT_MUTED);

            int textMaxW = isDefault ? bw - 22 : bw - 48;
            if (isRenaming) {
                String txt = UiWidgets.cachedTrimSmooth(this.textRenderer, renameBuffer, textMaxW);
                UiWidgets.drawSmooth(ctx, this.textRenderer, txt + (blinkCaret ? "|" : ""),
                        bx + 15, ry + 7, UiWidgets.TEXT_PRIMARY, false);
            } else {
                String lbl = UiWidgets.cachedTrimSmooth(this.textRenderer, p, textMaxW);
                UiWidgets.drawSmooth(ctx, this.textRenderer, lbl, bx + 15, ry + 7,
                        isActive ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_SECONDARY, false);
            }

            if (!isDefault) {
                int delX = bx + bw - 16;
                int renX = delX - 15;
                boolean delHov = UiWidgets.hit(mouseX, mouseY, delX, ry + 3, 13, 16);
                boolean renHov = UiWidgets.hit(mouseX, mouseY, renX, ry + 3, 14, 16);
                UiWidgets.drawPencilIcon(ctx, renX + 7, ry + 11, renHov ? 0xFFFFFFFF : UiWidgets.TEXT_MUTED);
                UiWidgets.drawSmooth(ctx, this.textRenderer, "×", delX + 3, ry + 7,
                        delHov ? 0xFFFF6B81 : UiWidgets.TEXT_MUTED, false);
            }
            ry += rowH;
        }
    }

    private int[] computeModsToolbar(int cx, int cw) {
        // Reserve search bar + sort + grid buttons on the right so filter tabs NEVER overlap them
        int searchW = Math.max(82, Math.min(126, cw / 4));
        int searchX = cx + cw - 10 - searchW;
        int sortX = searchX - 18;
        int gridBtnX = sortX - 18;
        int maxTabsW = Math.max(120, gridBtnX - 8 - (cx + 10));

        int rawSum = 0;
        for (int i = 0; i < FILTER_TABS.length; i++) {
            rawSum += UiWidgets.smoothWidth(this.textRenderer, FILTER_TABS[i].label) + (i > 0 ? 4 : 0);
        }
        int availPadTotal = Math.max(0, maxTabsW - rawSum);
        int tabPad = Math.max(4, Math.min(12, availPadTotal / FILTER_TABS.length));
        int gap = availPadTotal >= FILTER_TABS.length * 6 ? 4 : 2;
        return new int[]{searchX, searchW, sortX, gridBtnX, gridBtnX - 6, tabPad, gap};
    }

    private void renderModsTab(DrawContext ctx, int mouseX, int mouseY, int cx, int cy, int cw, int ch, int accent, boolean lowDetail) {
        int fy = cy + 10;
        int[] tb = computeModsToolbar(cx, cw);
        int searchX = tb[0], searchW = tb[1], sortX = tb[2], gridBtnX = tb[3], maxTabRight = tb[4], tabPad = tb[5], tabGap = tb[6];

        int fx = cx + 10;
        for (FilterTab f : FILTER_TABS) {
            int fw = UiWidgets.smoothWidth(this.textRenderer, f.label) + tabPad;
            if (fx + fw > maxTabRight) break;
            boolean active = activeFilter == f;
            boolean chipHov = UiWidgets.hit(mouseX, mouseY, fx, fy, fw, 17);
            int bg, border, textCol;
            if (active) {
                bg = 0xAA263C42;
                border = 0xDDFFFFFF;
                textCol = 0xFFFFFFFF;
            } else if (f == FilterTab.NEW) {
                bg = chipHov ? 0x5512503D : 0x330B2E24;
                border = 0xAA10C982;
                textCol = 0xFF4ADE80;
            } else {
                bg = chipHov ? 0x881F3138 : 0x66121E24;
                border = chipHov ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE;
                textCol = chipHov ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_SECONDARY;
            }
            RenderUtils.drawCardBox(ctx, fx, fy, fw, 17, 4, bg, border, lowDetail);
            int tw = UiWidgets.smoothWidth(this.textRenderer, f.label);
            UiWidgets.drawSmooth(ctx, this.textRenderer, f.label, fx + (fw - tw) / 2, fy + 5, textCol, false);
            fx += fw + tabGap;
        }

        boolean gridHov = UiWidgets.hit(mouseX, mouseY, gridBtnX, fy, 15, 17);
        UiWidgets.drawGridIcon(ctx, gridBtnX + 7, fy + 8,
                (compactView || gridHov) ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_SECONDARY);

        boolean sortHov = UiWidgets.hit(mouseX, mouseY, sortX, fy, 15, 17);
        UiWidgets.drawSortIcon(ctx, sortX + 7, fy + 8,
                (sortMode != SortMode.DEFAULT || sortHov) ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_SECONDARY);

        RenderUtils.drawCardBox(ctx, searchX, fy, searchW, 17, 4,
                UiWidgets.BG_INPUT, searchFocused ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE, lowDetail);
        UiWidgets.drawSearchIcon(ctx, searchX + 8, fy + 8, searchFocused ? 0xFFFFFFFF : UiWidgets.TEXT_MUTED);
        boolean hasQuery = !searchQuery.isEmpty();
        int textMaxW = hasQuery ? Math.max(18, searchW - 32) : Math.max(18, searchW - 22);
        boolean blinkOn = searchFocused && ((System.currentTimeMillis() / 500L) & 1L) == 0L;
        if (hasQuery) {
            String sLabel = searchQuery;
            if (UiWidgets.smoothWidth(this.textRenderer, sLabel) > textMaxW) {
                int start = 0;
                while (start < sLabel.length() - 1 && UiWidgets.smoothWidth(this.textRenderer, sLabel.substring(start)) > textMaxW - 4) {
                    start++;
                }
                sLabel = sLabel.substring(start);
            }
            UiWidgets.drawSmooth(ctx, this.textRenderer, sLabel + (blinkOn ? "|" : ""),
                    searchX + 16, fy + 5, UiWidgets.TEXT_PRIMARY, false);
            boolean clearHov = UiWidgets.hit(mouseX, mouseY, searchX + searchW - 14, fy, 14, 17);
            UiWidgets.drawSmooth(ctx, this.textRenderer, "x", searchX + searchW - 10, fy + 5,
                    clearHov ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_MUTED, false);
        } else {
            if (blinkOn) {
                ctx.fill(searchX + 16, fy + 4, searchX + 17, fy + 13, 0xFFFFFFFF);
            }
            UiWidgets.drawSmooth(ctx, this.textRenderer, "Search...",
                    searchX + (searchFocused ? 19 : 16), fy + 5, UiWidgets.TEXT_MUTED, false);
        }

        List<Module> list = getFilteredModules();
        int gridX = cx + 10;
        int gridY = fy + 25;
        int gridW = cw - 22;
        int gridH = ch - 39;

        int cols = 3;
        int gap = 8;
        int cardW = (gridW - gap * (cols - 1)) / cols;
        int cardH = compactView ? 26 : 82;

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
            int ew = UiWidgets.smoothWidth(this.textRenderer, empty);
            UiWidgets.drawSmooth(ctx, this.textRenderer, empty, cx + (cw - ew) / 2, gridY + 46, UiWidgets.TEXT_MUTED, false);
        }

        drawScrollbar(ctx, cx + cw - 6, gridY, gridH);
    }

    private void renderTallCard(DrawContext ctx, Module m, int mx, int my, int cardW, int cardH,
                                int mouseX, int mouseY, boolean showBorders, boolean lowDetail) {
        boolean on = m.isEnabled();
        boolean cardHov = UiWidgets.hit(mouseX, mouseY, mx, my, cardW, cardH);

        // Classic screenshot frosted teal-slate card with emerald active border
        int cardBg = on
                ? (cardHov ? UiWidgets.BG_CARD_ON_HOVER : UiWidgets.BG_CARD_ON)
                : (cardHov ? UiWidgets.BG_CARD_HOVER : UiWidgets.BG_CARD);
        int cardBorder = showBorders
                ? (on ? UiWidgets.BORDER_ACCENT : (cardHov ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE))
                : 0;
        RenderUtils.drawCardBox(ctx, mx, my, cardW, cardH, 6, cardBg, cardBorder, lowDetail);

        // Outlined emerald NEW tag top-left
        if (m.isNew()) {
            int nw = UiWidgets.smoothWidth(this.textRenderer, "NEW") + 6;
            RenderUtils.drawCardBox(ctx, mx + 6, my + 5, nw, 11, 2, 0x440A2E24, 0xBB10C982, lowDetail);
            UiWidgets.drawSmooth(ctx, this.textRenderer, "NEW", mx + 9, my + 7, 0xFF4ADE80, false);
        }

        // Top-right floating settings gear icon
        boolean gearHov = UiWidgets.hit(mouseX, mouseY, mx + cardW - 22, my + 2, 20, 20);
        int gearCol = gearHov ? 0xFFFFFFFF : (on ? 0xFFE6F4F1 : 0xFF8C9AA0);
        UiWidgets.drawGearIcon(ctx, mx + cardW - 11, my + 11, gearCol, cardBg);

        // Centered icon + soft translucent pill plate matching screenshot
        int icx = mx + cardW / 2;
        int icy = my + 24;
        if (on) {
            RenderUtils.drawRoundedRect(ctx, icx - 16, icy - 14, 32, 28, 5, 0x26A8E6DC);
        }
        int glyphCol = on ? 0xFFFFFFFF : (cardHov ? 0xFFD4E0E4 : 0xFFAAB8BC);
        UiWidgets.drawModuleGlyphLarge(ctx, m.getId(), icx, icy, glyphCol);

        // Centered module name
        String name = UiWidgets.cachedTrimSmooth(this.textRenderer, m.getName(), cardW - 14);
        int nameW = UiWidgets.smoothWidth(this.textRenderer, name);
        UiWidgets.drawSmoothBold(ctx, this.textRenderer, name,
                mx + (cardW - nameW) / 2, my + 45,
                on ? 0xFFFFFFFF : (cardHov ? UiWidgets.TEXT_SECONDARY : 0xFFB0BEC2), on);

        // Inset rounded ENABLED (green) / DISABLED (crimson-red) button
        int bx = mx + 6;
        int bw = cardW - 12;
        int bh = 16;
        int by = my + cardH - bh - 6;
        boolean btnHov = UiWidgets.hit(mouseX, mouseY, bx, by, bw, bh);
        int btnBg = on
                ? (btnHov ? UiWidgets.BTN_ENABLED_HOVER : UiWidgets.BTN_ENABLED)
                : (btnHov ? UiWidgets.BTN_DISABLED_HOVER : UiWidgets.BTN_DISABLED);
        int btnBorder = on ? 0x666EE7B7 : 0x55FB7185;
        RenderUtils.drawCardBox(ctx, bx, by, bw, bh, 4, btnBg, btnBorder, lowDetail);

        String stLbl = on ? "ENABLED" : "DISABLED";
        int sw = UiWidgets.smoothWidth(this.textRenderer, stLbl);
        UiWidgets.drawSmoothBold(ctx, this.textRenderer, stLbl,
                bx + (bw - sw) / 2, by + (bh - this.textRenderer.fontHeight) / 2 + 1,
                0xFFFFFFFF, true);
    }

    private void renderCompactCard(DrawContext ctx, Module m, int mx, int my, int cardW, int cardH,
                                   int mouseX, int mouseY, int accent, boolean lowDetail) {
        boolean on = m.isEnabled();
        boolean cardHov = UiWidgets.hit(mouseX, mouseY, mx, my, cardW, cardH);
        int gearW = 22;
        int divX = mx + cardW - gearW;
        boolean gearHov = UiWidgets.hit(mouseX, mouseY, divX, my, gearW, cardH);

        int bg = on ? (cardHov ? UiWidgets.BG_CARD_ON_HOVER : UiWidgets.BG_CARD_ON)
                : (cardHov ? UiWidgets.BG_CARD_HOVER : UiWidgets.BG_CARD);
        int border = on ? UiWidgets.BORDER_ACCENT : (cardHov ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE);
        RenderUtils.drawCardBox(ctx, mx, my, cardW, cardH, 4, bg, border, lowDetail);

        RenderUtils.drawRoundedRect(ctx, mx + 6, my + cardH / 2 - 2, 4, 4, 2,
                on ? UiWidgets.BTN_ENABLED : UiWidgets.BTN_DISABLED);
        String name = UiWidgets.cachedTrimSmooth(this.textRenderer, m.getName(), cardW - 36);
        UiWidgets.drawSmoothBold(ctx, this.textRenderer, name, mx + 14, my + (cardH - this.textRenderer.fontHeight) / 2 + 1,
                on ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_SECONDARY, false);

        UiWidgets.drawGearIcon(ctx, divX + gearW / 2, my + cardH / 2,
                gearHov ? 0xFFFFFFFF : (on ? 0xFFE4F2EF : 0xFF8C9AA0), bg);
    }

    private void renderCombinedOptions(DrawContext ctx, int mouseX, int mouseY, int cx, int cy, int cw, int ch, int accent, boolean lowDetail) {
        String title = optionsHudElement != null ? optionsHudElement.getDisplayName() : optionsModule.getName();
        String desc = optionsModule != null ? optionsModule.getDescription() : "Customize background, border, colors, and layout.";
        boolean modEnabled = optionsModule == null || optionsModule.isEnabled();

        // Top action bar
        int backW = openedDirectToElement ? 84 : 58;
        UiWidgets.drawButton(ctx, this.textRenderer, cx + 10, cy + 9, backW, 19,
                openedDirectToElement ? "< HUD EDITOR" : "< BACK", 0x24FFFFFF, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);

        UiWidgets.drawSmoothBold(ctx, this.textRenderer, UiWidgets.cachedTrimSmooth(this.textRenderer, title, cw - 235),
                cx + 10 + backW + 8, cy + 15, UiWidgets.TEXT_PRIMARY, false);

        if (optionsModule != null) {
            UiWidgets.drawButton(ctx, this.textRenderer, cx + cw - 134, cy + 9, 64, 19,
                    modEnabled ? "ENABLED" : "DISABLED",
                    modEnabled ? UiWidgets.BTN_ENABLED : UiWidgets.BTN_DISABLED,
                    modEnabled ? UiWidgets.BTN_ENABLED : UiWidgets.BTN_DISABLED,
                    0xFFFFFFFF);
        }
        UiWidgets.drawButton(ctx, this.textRenderer, cx + cw - 65, cy + 9, 55, 19,
                "RESET", 0x18FFFFFF, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_MUTED);

        UiWidgets.drawSmooth(ctx, this.textRenderer, UiWidgets.cachedTrimSmooth(this.textRenderer, desc, cw - 22),
                cx + 10, cy + 33, UiWidgets.TEXT_MUTED, false);

        boolean hasModSettings = hasVisibleModuleSettings(optionsModule);

        // Sub-tabs if module has HUD appearance controls
        int listY = cy + 48;
        if (optionsHudElement != null) {
            int tx = cx + 10;
            for (OptionsTab ot : OptionsTab.values()) {
                if (ot == OptionsTab.OPTIONS && !hasModSettings) continue;
                int tw = 82;
                boolean act = optionsTab == ot;
                UiWidgets.drawButton(ctx, this.textRenderer, tx, cy + 46, tw, 18,
                        ot.label, act ? accent : 0x20FFFFFF, act ? accent : UiWidgets.BORDER_SUBTLE,
                        act ? UiWidgets.contrastInk(accent) : UiWidgets.TEXT_MUTED);
                tx += tw + 6;
            }
            if (optionsTab == OptionsTab.APPEARANCE) {
                UiWidgets.drawButton(ctx, this.textRenderer, cx + cw - 128, cy + 46, 118, 18,
                        "COPY STYLE TO ALL", 0x20FFFFFF, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_SECONDARY);
            }
            ctx.fill(cx + 10, cy + 67, cx + cw - 10, cy + 68, UiWidgets.BORDER_SUBTLE);
            listY = cy + 72;
        } else {
            ctx.fill(cx + 10, cy + 46, cx + cw - 10, cy + 47, UiWidgets.BORDER_SUBTLE);
            listY = cy + 52;
        }

        boolean showModuleOpts = optionsHudElement == null || (optionsTab == OptionsTab.OPTIONS && hasModSettings);
        int listH = cy + ch - listY - (showModuleOpts ? 22 : 8);
        int totalH = computeOptionsHeight();
        maxScroll = Math.max(0, totalH - listH);
        scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset));

        hoveredSettingDesc = null;

        ctx.enableScissor(cx, listY, cx + cw, listY + listH);
        int y = listY - (int) Math.round(scrollOffset);
        int rowW = cw - 24;
        int rowX = cx + 10;

        if (showModuleOpts) {
            List<KeybindSetting> keys = new ArrayList<>();
            List<BooleanSetting> bools = new ArrayList<>();
            List<EnumSetting<?>> enums = new ArrayList<>();
            List<NumberSetting> nums = new ArrayList<>();
            List<ColorSetting> cols = new ArrayList<>();
            collectGroupedSettings(optionsModule, keys, bools, enums, nums, cols);

            boolean anyVisible = !keys.isEmpty() || !bools.isEmpty() || !enums.isEmpty() || !nums.isEmpty() || !cols.isEmpty();
            if (!anyVisible) {
                String emptyMsg = optionsHudElement != null
                        ? "No extra behavior settings. Customize look in the STYLE tab."
                        : "No extra settings for this module.";
                UiWidgets.drawSmooth(ctx, this.textRenderer, emptyMsg, rowX, y + 10, UiWidgets.TEXT_MUTED, false);
            } else {
                boolean hasPrev = false;
                boolean keysFirst = hasPrimaryKeybindFirst(optionsModule);
                if (keysFirst && !keys.isEmpty()) {
                    if (rowVisible(y, listY, listH)) drawSectionHeader(ctx, "KEYBINDS", rowX, y, rowW, accent);
                    y += 16;
                    for (KeybindSetting ks : keys) {
                        if (rowVisible(y, listY, listH)) {
                            if (UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24)) hoveredSettingDesc = ks.getDescription();
                            renderSingleSetting(ctx, ks, rowX, y, rowW, mouseX, mouseY, accent, lowDetail);
                        }
                        y += 28;
                    }
                    hasPrev = true;
                }
                if (!bools.isEmpty() || !enums.isEmpty()) {
                    if (hasPrev) y += 6;
                    if (rowVisible(y, listY, listH)) drawSectionHeader(ctx, "OPTIONS", rowX, y, rowW, accent);
                    y += 16;
                    int halfW = (rowW - 8) / 2;
                    for (int i = 0; i < bools.size(); i += 2) {
                        BooleanSetting left = bools.get(i);
                        BooleanSetting right = (i + 1 < bools.size()) ? bools.get(i + 1) : null;
                        int lw = (right != null) ? halfW : rowW;
                        if (rowVisible(y, listY, listH)) {
                            boolean hovL = UiWidgets.hit(mouseX, mouseY, rowX, y, lw, 24);
                            if (hovL) hoveredSettingDesc = left.getDescription();
                            UiWidgets.drawToggleRow(ctx, this.textRenderer, rowX, y, lw, 24,
                                    left.getName(), left.getValue(), hovL, accent);
                            if (right != null) {
                                int rx = rowX + halfW + 8;
                                boolean hovR = UiWidgets.hit(mouseX, mouseY, rx, y, halfW, 24);
                                if (hovR) hoveredSettingDesc = right.getDescription();
                                UiWidgets.drawToggleRow(ctx, this.textRenderer, rx, y, halfW, 24,
                                        right.getName(), right.getValue(), hovR, accent);
                            }
                        }
                        y += 28;
                    }
                    for (EnumSetting<?> es : enums) {
                        if (rowVisible(y, listY, listH)) {
                            if (UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24)) hoveredSettingDesc = es.getDescription();
                            renderSingleSetting(ctx, es, rowX, y, rowW, mouseX, mouseY, accent, lowDetail);
                        }
                        y += 28;
                    }
                    hasPrev = true;
                }
                if (!nums.isEmpty()) {
                    if (hasPrev) y += 6;
                    if (rowVisible(y, listY, listH)) drawSectionHeader(ctx, "VALUES", rowX, y, rowW, accent);
                    y += 16;
                    for (NumberSetting ns : nums) {
                        if (rowVisible(y, listY, listH)) {
                            if (UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24)) hoveredSettingDesc = ns.getDescription();
                            renderSingleSetting(ctx, ns, rowX, y, rowW, mouseX, mouseY, accent, lowDetail);
                        }
                        y += 28;
                    }
                    hasPrev = true;
                }
                if (!cols.isEmpty()) {
                    if (hasPrev) y += 6;
                    if (rowVisible(y, listY, listH)) drawSectionHeader(ctx, "COLORS", rowX, y, rowW, accent);
                    y += 16;
                    for (ColorSetting cs : cols) {
                        if (rowVisible(y, listY, listH)) {
                            if (UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24)) hoveredSettingDesc = cs.getDescription();
                            renderSingleSetting(ctx, cs, rowX, y, rowW, mouseX, mouseY, accent, lowDetail);
                        }
                        y += 28;
                    }
                    hasPrev = true;
                }
                if (!keysFirst && !keys.isEmpty()) {
                    if (hasPrev) y += 6;
                    if (rowVisible(y, listY, listH)) drawSectionHeader(ctx, "KEYBINDS", rowX, y, rowW, accent);
                    y += 16;
                    for (KeybindSetting ks : keys) {
                        if (rowVisible(y, listY, listH)) {
                            if (UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24)) hoveredSettingDesc = ks.getDescription();
                            renderSingleSetting(ctx, ks, rowX, y, rowW, mouseX, mouseY, accent, lowDetail);
                        }
                        y += 28;
                    }
                }
            }
        } else {
            renderAppearanceSettings(ctx, rowX, y, rowW, listY, listH, mouseX, mouseY, accent, lowDetail);
        }

        ctx.disableScissor();
        drawScrollbar(ctx, cx + cw - 6, listY, listH);

        if (showModuleOpts) {
            int hintY = cy + ch - 18;
            ctx.fill(cx + 10, hintY - 2, cx + cw - 10, hintY - 1, UiWidgets.BORDER_SUBTLE);
            String hintText = (hoveredSettingDesc != null && !hoveredSettingDesc.isEmpty())
                    ? hoveredSettingDesc
                    : "Hover any setting for details.";
            int hintCol = (hoveredSettingDesc != null && !hoveredSettingDesc.isEmpty())
                    ? UiWidgets.TEXT_SECONDARY
                    : UiWidgets.TEXT_MUTED;
            UiWidgets.drawSmooth(ctx, this.textRenderer,
                    UiWidgets.cachedTrimSmooth(this.textRenderer, hintText, cw - 24),
                    cx + 10, hintY + 3, hintCol, false);
        }
    }

    private void drawSectionHeader(DrawContext ctx, String label, int x, int y, int w, int accent) {
        UiWidgets.drawSmoothBold(ctx, this.textRenderer, label, x, y + 2, accent, false);
        int lw = UiWidgets.smoothWidth(this.textRenderer, label);
        if (x + lw + 8 < x + w) {
            ctx.fill(x + lw + 8, y + 6, x + w, y + 7, UiWidgets.BORDER_SUBTLE);
        }
    }

    private void collectGroupedSettings(Module m,
                                        List<KeybindSetting> keys,
                                        List<BooleanSetting> bools,
                                        List<EnumSetting<?>> enums,
                                        List<NumberSetting> nums,
                                        List<ColorSetting> cols) {
        if (m == null) return;
        for (Setting<?> s : m.getSettings()) {
            if (!isSettingVisible(m, s)) continue;
            if (s instanceof KeybindSetting ks) keys.add(ks);
            else if (s instanceof BooleanSetting bs) bools.add(bs);
            else if (s instanceof EnumSetting<?> es) enums.add(es);
            else if (s instanceof NumberSetting ns) nums.add(ns);
            else if (s instanceof ColorSetting cs) cols.add(cs);
        }
    }

    private boolean getBoolSetting(Module m, String id, boolean fallback) {
        if (m == null) return fallback;
        for (Setting<?> s : m.getSettings()) {
            if (s instanceof BooleanSetting bs && s.getId().equals(id)) {
                return bs.getValue();
            }
        }
        return fallback;
    }

    private boolean hasPrimaryKeybindFirst(Module m) {
        if (m == null) return false;
        return switch (m.getId()) {
            case "freelook", "zoom", "toggle_sneak", "waypoints" -> true;
            default -> false;
        };
    }

    private boolean hasVisibleModuleSettings(Module m) {
        if (m == null) return false;
        for (Setting<?> s : m.getSettings()) {
            if (isSettingVisible(m, s)) return true;
        }
        return false;
    }

    private boolean isSettingVisible(Module m, Setting<?> s) {
        if (m == null || s == null) return true;
        String mid = m.getId();
        String sid = s.getId();
        switch (mid) {
            case "fps":
                if ("lowFpsThreshold".equals(sid)) return getBoolSetting(m, "dynamicColor", false);
                break;
            case "potions":
                if ("showName".equals(sid) || "compact".equals(sid)) {
                    return !getBoolSetting(m, "statusTimerStyle", false);
                }
                break;
            case "saturation":
                if ("outlineOnly".equals(sid) || "showNumeric".equals(sid)
                        || "exhaustionColor".equals(sid) || "overlayOpacity".equals(sid)) {
                    return false;
                }
                if ("saturationColor".equals(sid)) return getBoolSetting(m, "showOverlay", true);
                if ("previewColor".equals(sid)) return getBoolSetting(m, "showFoodPreview", true);
                break;
            case "freelook":
                if ("invertX".equals(sid)) return false;
                break;
            case "hitboxes":
                if ("maxDist".equals(sid) || "eyeColor".equals(sid) || "lookColor".equals(sid)) return false;
                if ("livingOnly".equals(sid)) return !getBoolSetting(m, "playersOnly", false);
                break;
            case "crosshair":
                if ("color".equals(sid)) return !getBoolSetting(m, "keepVanillaColor", true);
                break;
            case "zoom":
                if ("zoomSpeed".equals(sid) || "rememberScroll".equals(sid)) return false;
                break;
            case "toggle_sprint":
                if ("defaultOn".equals(sid) || "keepInGui".equals(sid)) return false;
                if ("sprintKey".equals(sid)) return !getBoolSetting(m, "alwaysAutoSprint", true);
                break;
            case "damage_tint":
                if ("edgeWidth".equals(sid)) return false;
                break;
            case "shulker_tooltips":
                if ("showTitle".equals(sid) || "showEmpty".equals(sid)) return false;
                if ("requireHoldKey".equals(sid) || "tintByColor".equals(sid)) {
                    return getBoolSetting(m, "visualGrid", true);
                }
                if ("previewKey".equals(sid)) {
                    return getBoolSetting(m, "visualGrid", true) && getBoolSetting(m, "requireHoldKey", true);
                }
                break;
            case "waypoints":
                if ("showName".equals(sid) || "maxDistance".equals(sid)
                        || "markerOpacity".equals(sid) || "menuKey".equals(sid)) {
                    return false;
                }
                if ("showDistance".equals(sid) || "showBeaconBeam".equals(sid)
                        || "edgeClamp".equals(sid) || "markerScale".equals(sid)) {
                    return getBoolSetting(m, "showInWorld", true);
                }
                break;
            case "media_player":
                if ("showStatus".equals(sid)) return false;
                if ("showProgressBar".equals(sid)) return !getBoolSetting(m, "compact", false);
                if ("accentProgress".equals(sid)) {
                    return !getBoolSetting(m, "compact", false) && getBoolSetting(m, "showProgressBar", true);
                }
                break;
            case "performance_mode":
                if ("skipSoftShadows".equals(sid)) return false;
                break;
            case "scoreboard_pos":
                if ("offsetX".equals(sid) || "offsetY".equals(sid) || "scale".equals(sid)) {
                    return !getBoolSetting(m, "hide", false);
                }
                break;
            case "client_theme":
                if ("gridSize".equals(sid)) return getBoolSetting(m, "snapGrid", true);
                break;
            default:
                break;
        }
        return true;
    }

    private void renderSingleSetting(DrawContext ctx, Setting<?> s, int rowX, int y, int rowW,
                                     int mouseX, int mouseY, int accent, boolean lowDetail) {
        if (s instanceof BooleanSetting bs) {
            UiWidgets.drawToggleRow(ctx, this.textRenderer, rowX, y, rowW, 24,
                    bs.getName(), bs.getValue(), UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24), accent);
        } else if (s instanceof NumberSetting ns) {
            double norm = (ns.getValue() - ns.getMin()) / Math.max(0.0001, ns.getMax() - ns.getMin());
            boolean hov = draggingSlider == ns || UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24);
            UiWidgets.drawSlider(ctx, this.textRenderer, rowX, y + 2, rowW, 22,
                    ns.getName(), ns.formatValue(), norm, hov, accent);
        } else if (s instanceof EnumSetting<?> es) {
            boolean hov = UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24);
            RenderUtils.drawCardBox(ctx, rowX, y, rowW, 24, 4,
                    hov ? UiWidgets.BG_CARD_HOVER : UiWidgets.BG_CARD,
                    hov ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE, lowDetail);
            String val = "< " + es.getValue().name() + " >";
            int bw = Math.max(84, UiWidgets.smoothWidth(this.textRenderer, val) + 16);
            int bx = rowX + rowW - bw - 4;
            UiWidgets.drawSmooth(ctx, this.textRenderer,
                    UiWidgets.cachedTrimSmooth(this.textRenderer, es.getName(), Math.max(40, bx - rowX - 16)),
                    rowX + 9, y + 8, UiWidgets.TEXT_PRIMARY, false);
            UiWidgets.drawButton(ctx, this.textRenderer, bx, y + 3, bw, 18, val,
                    0x26FFFFFF, UiWidgets.BORDER_STRONG, UiWidgets.TEXT_PRIMARY);
        } else if (s instanceof ColorSetting cs) {
            drawSwatchRow(ctx, rowX, y, rowW, cs.getName(), cs.getValue(), ColorSetting.PALETTE_PRESETS, false, false, accent, lowDetail);
        } else if (s instanceof KeybindSetting ks) {
            drawKeybindRow(ctx, rowX, y, rowW, ks, mouseX, mouseY, accent, lowDetail);
        }
    }

    private void renderAppearanceSettings(DrawContext ctx, int rowX, int y, int rowW, int listY, int listH,
                                          int mouseX, int mouseY, int accent, boolean lowDetail) {
        // TEXT (Presets moved to the dedicated PROFILES section)
        if (rowVisible(y, listY, listH)) drawSectionHeader(ctx, "TEXT", rowX, y, rowW, accent);
        y += 16;
        if (rowVisible(y, listY, listH)) {
            boolean hov = activeHudSlider == 2 || UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24);
            UiWidgets.drawSlider(ctx, this.textRenderer, rowX, y + 2, rowW, 22,
                    "Text Size", String.format(Locale.ROOT, "%.2fx", optionsHudElement.getTextSize()),
                    (optionsHudElement.getTextSize() - 0.6) / 1.4, hov, accent);
        }
        y += 28;
        if (rowVisible(y, listY, listH)) {
            drawSwatchRow(ctx, rowX, y, rowW, "Text Color", optionsHudElement.getTextColor(),
                    ColorSetting.PALETTE_PRESETS, true, optionsHudElement.isUseThemeColor(), accent, lowDetail);
        }
        y += 28;
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawToggleRow(ctx, this.textRenderer, rowX, y, rowW, 24,
                    "Text Drop Shadow", optionsHudElement.isTextShadow(),
                    UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24), accent);
        }
        y += 28;
        if (rowVisible(y, listY, listH)) {
            boolean hovFont = UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 22);
            UiWidgets.drawButton(ctx, this.textRenderer, rowX, y, rowW, 22,
                    "Font: " + optionsHudElement.getFontStyle().getLabel(),
                    hovFont ? UiWidgets.BG_CARD_HOVER : UiWidgets.BG_CARD,
                    hovFont ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
        }
        y += 30;

        // BACKGROUND
        y += 6;
        if (rowVisible(y, listY, listH)) drawSectionHeader(ctx, "BACKGROUND", rowX, y, rowW, accent);
        y += 16;
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawToggleRow(ctx, this.textRenderer, rowX, y, rowW, 24,
                    "Show Background", optionsHudElement.isShowBackground(),
                    UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24), accent);
        }
        y += 28;
        if (optionsHudElement.isShowBackground()) {
            if (rowVisible(y, listY, listH)) {
                drawSwatchRow(ctx, rowX, y, rowW, "Background Color", optionsHudElement.getBackgroundColor(),
                        ColorSetting.BG_PALETTE_PRESETS, true, optionsHudElement.isUseThemeBackground(), accent, lowDetail);
            }
            y += 28;
            if (rowVisible(y, listY, listH)) {
                boolean hov = activeHudSlider == 0 || UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24);
                UiWidgets.drawSlider(ctx, this.textRenderer, rowX, y + 2, rowW, 22,
                        "Background Opacity", Math.round(optionsHudElement.getBackgroundOpacity() * 100) + "%",
                        optionsHudElement.getBackgroundOpacity(), hov, accent);
            }
            y += 28;
            if (rowVisible(y, listY, listH)) {
                boolean hov = activeHudSlider == 3 || UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24);
                UiWidgets.drawSlider(ctx, this.textRenderer, rowX, y + 2, rowW, 22,
                        "Corner Radius", optionsHudElement.getCornerRadius() + " px",
                        optionsHudElement.getCornerRadius() / 8.0, hov, accent);
            }
            y += 28;
        }

        // BORDER
        y += 6;
        if (rowVisible(y, listY, listH)) drawSectionHeader(ctx, "BORDER", rowX, y, rowW, accent);
        y += 16;
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawToggleRow(ctx, this.textRenderer, rowX, y, rowW, 24,
                    "Show Border", optionsHudElement.isShowBorder(),
                    UiWidgets.hit(mouseX, mouseY, rowX, y, rowW, 24), accent);
        }
        y += 28;
        if (optionsHudElement.isShowBorder()) {
            if (rowVisible(y, listY, listH)) {
                drawSwatchRow(ctx, rowX, y, rowW, "Border Color", optionsHudElement.getBorderColor(),
                        ColorSetting.PALETTE_PRESETS, false, false, accent, lowDetail);
            }
        }
    }

    private boolean rowVisible(int y, int listY, int listH) {
        return y + 28 >= listY && y <= listY + listH;
    }

    private int computeOptionsHeight() {
        boolean hasModSettings = hasVisibleModuleSettings(optionsModule);
        if (optionsHudElement == null || (optionsTab == OptionsTab.OPTIONS && hasModSettings)) {
            List<KeybindSetting> keys = new ArrayList<>();
            List<BooleanSetting> bools = new ArrayList<>();
            List<EnumSetting<?>> enums = new ArrayList<>();
            List<NumberSetting> nums = new ArrayList<>();
            List<ColorSetting> cols = new ArrayList<>();
            collectGroupedSettings(optionsModule, keys, bools, enums, nums, cols);

            int h = 0;
            boolean hasPrev = false;
            boolean keysFirst = hasPrimaryKeybindFirst(optionsModule);
            if (keysFirst && !keys.isEmpty()) {
                h += 16 + keys.size() * 28;
                hasPrev = true;
            }
            if (!bools.isEmpty() || !enums.isEmpty()) {
                if (hasPrev) h += 6;
                int boolRows = (bools.size() + 1) / 2;
                h += 16 + boolRows * 28 + enums.size() * 28;
                hasPrev = true;
            }
            if (!nums.isEmpty()) {
                if (hasPrev) h += 6;
                h += 16 + nums.size() * 28;
                hasPrev = true;
            }
            if (!cols.isEmpty()) {
                if (hasPrev) h += 6;
                h += 16 + cols.size() * 28;
                hasPrev = true;
            }
            if (!keysFirst && !keys.isEmpty()) {
                if (hasPrev) h += 6;
                h += 16 + keys.size() * 28;
            }
            return Math.max(40, h + 10);
        }
        int h = 16 + 28 * 3 + 30; // TEXT
        h += 6 + 16 + 28 + (optionsHudElement.isShowBackground() ? 84 : 0); // BACKGROUND
        h += 6 + 16 + 28 + (optionsHudElement.isShowBorder() ? 28 : 0); // BORDER
        return h + 10;
    }

    private int computeProfilesHeight() {
        List<String> profiles = ConfigManager.getInstance().listProfiles();
        int cols = 3;
        int rows = Math.max(1, (int) Math.ceil((double) profiles.size() / cols));
        int h = 16 + 26; // SAVED PROFILES header + Create row
        h += rows * (72 + 7);
        h += 10 + 16 + 26; // HUD STYLE PRESETS header + 4 preset buttons
        PresetState ps = PRESET_STATES[selectedPresetIdx];
        h += 28; // Show Background
        if (ps.showBg) h += 84; // Bg Color + Opacity + Corner Radius
        h += 28; // Show Border
        if (ps.showBorder) h += 28; // Border Color
        h += 28; // Text Drop Shadow
        h += 28; // Action buttons row
        return h + 10;
    }

    private void renderProfilesTab(DrawContext ctx, int mouseX, int mouseY, int cx, int cy, int cw, int ch, int accent, boolean lowDetail) {
        int listY = cy + 8;
        int listH = ch - 14;
        int totalH = computeProfilesHeight();
        maxScroll = Math.max(0, totalH - listH);
        scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset));

        ctx.enableScissor(cx, listY, cx + cw, listY + listH);
        int y = listY - (int) Math.round(scrollOffset);
        int x = cx + 10;
        int w = cw - 22;
        boolean blinkCaret = ((System.currentTimeMillis() / 500L) & 1L) == 0L;

        // --- SAVED PROFILES (Launcher-style separate cards) ---
        if (rowVisible(y, listY, listH)) drawSectionHeader(ctx, "PROFILES", x, y, w, accent);
        y += 16;

        // Create New Profile input + button
        if (rowVisible(y, listY, listH)) {
            int btnW = 74;
            int inpW = w - btnW - 6;
            RenderUtils.drawCardBox(ctx, x, y, inpW, 20, 4, UiWidgets.BG_INPUT,
                    creatingProfile ? 0xAAFFFFFF : UiWidgets.BORDER_SUBTLE, lowDetail);
            if (newProfileName.isEmpty()) {
                if (creatingProfile && blinkCaret) {
                    ctx.fill(x + 8, y + 5, x + 9, y + 15, 0xFFFFFFFF);
                }
                UiWidgets.drawSmooth(ctx, this.textRenderer, "New profile name...",
                        x + (creatingProfile ? 12 : 9), y + 6, UiWidgets.TEXT_MUTED, false);
            } else {
                String trimmed = UiWidgets.cachedTrimSmooth(this.textRenderer, newProfileName, inpW - 18);
                UiWidgets.drawSmooth(ctx, this.textRenderer, trimmed + (creatingProfile && blinkCaret ? "|" : ""),
                        x + 9, y + 6, UiWidgets.TEXT_PRIMARY, false);
            }
            boolean createHov = UiWidgets.hit(mouseX, mouseY, x + inpW + 6, y, btnW, 20);
            UiWidgets.drawButton(ctx, this.textRenderer, x + inpW + 6, y, btnW, 20, "+ CREATE",
                    createHov ? UiWidgets.BTN_ENABLED_HOVER : UiWidgets.BTN_ENABLED,
                    createHov ? 0xFF6EE7B7 : UiWidgets.BTN_ENABLED, 0xFFFFFFFF);
        }
        y += 26;

        List<String> profiles = ConfigManager.getInstance().listProfiles();
        String activeProfile = ConfigManager.getInstance().getActiveProfile();
        int cols = 3;
        int gap = 7;
        int cardW = (w - gap * (cols - 1)) / cols;
        int cardH = 72;
        int[] bannerTints = {0xFF13221C, 0xFF151C2B, 0xFF211722, 0xFF1C2026};

        for (int i = 0; i < profiles.size(); i++) {
            String p = profiles.get(i);
            int col = i % cols;
            int row = i / cols;
            int px = x + col * (cardW + gap);
            int py = y + row * (cardH + gap);
            if (py + cardH < listY || py > listY + listH) continue;

            boolean isActive = p.equalsIgnoreCase(activeProfile);
            boolean isDefault = "Default".equalsIgnoreCase(p);
            boolean isRenaming = renamingProfile != null && renamingProfile.equalsIgnoreCase(p);
            boolean cardHov = UiWidgets.hit(mouseX, mouseY, px, py, cardW, cardH);

            int bg = cardHov ? UiWidgets.BG_CARD_HOVER : UiWidgets.BG_CARD;
            int border = isRenaming ? 0xAAFFFFFF : (isActive ? UiWidgets.BORDER_ACCENT : (cardHov ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE));
            RenderUtils.drawCardBox(ctx, px, py, cardW, cardH, 5, bg, border, lowDetail);

            // Launcher-style top banner strip inside each card
            int bannerH = 22;
            int bannerBg = isActive ? 0xFF102A1F : bannerTints[i % bannerTints.length];
            ctx.fill(px + 1, py + 1, px + cardW - 1, py + 1 + bannerH, bannerBg);
            ctx.fill(px + 1, py + 1 + bannerH, px + cardW - 1, py + 2 + bannerH, 0x26FFFFFF);
            UiWidgets.drawSkyCrest(ctx, px + cardW / 2 - 7, py + 5, 14, accent);

            // Profile name + unboxed status subtitle
            int maxNameW = cardW - 14;
            if (isRenaming) {
                String txt = UiWidgets.cachedTrimSmooth(this.textRenderer, renameBuffer, maxNameW);
                UiWidgets.drawSmooth(ctx, this.textRenderer, txt + (blinkCaret ? "|" : ""),
                        px + 7, py + 27, UiWidgets.TEXT_PRIMARY, false);
                UiWidgets.drawSmooth(ctx, this.textRenderer, "Editing name...",
                        px + 7, py + 38, UiWidgets.TEXT_MUTED, false);
            } else {
                String label = UiWidgets.cachedTrimSmooth(this.textRenderer, p, maxNameW);
                UiWidgets.drawSmoothBold(ctx, this.textRenderer, label, px + 7, py + 27,
                        isActive ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_SECONDARY, isActive);
                String meta = isActive ? (isDefault ? "Active · Built-in" : "Active") : (isDefault ? "Built-in" : "Saved");
                UiWidgets.drawSmooth(ctx, this.textRenderer, meta, px + 7, py + 38,
                        isActive ? 0xFF4ADE80 : UiWidgets.TEXT_MUTED, false);
            }

            // Bottom action area: ONLY Rename and Delete on custom profiles
            int barY = py + cardH - 18;
            if (!isDefault) {
                int halfW = (cardW - 14) / 2;
                int renX = px + 5;
                int delX = renX + halfW + 4;
                boolean renHov = UiWidgets.hit(mouseX, mouseY, renX, barY, halfW, 14);
                boolean delHov = UiWidgets.hit(mouseX, mouseY, delX, barY, halfW, 14);
                UiWidgets.drawButton(ctx, this.textRenderer, renX, barY, halfW, 14,
                        isRenaming ? "Save" : "Rename",
                        renHov ? UiWidgets.BG_CARD_ACTION_HOVER : UiWidgets.BG_CARD_ACTION,
                        UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
                UiWidgets.drawButton(ctx, this.textRenderer, delX, barY, halfW, 14, "Delete",
                        delHov ? UiWidgets.BTN_DANGER : 0x26FFFFFF,
                        delHov ? UiWidgets.BTN_DANGER_HOVER : UiWidgets.BORDER_SUBTLE,
                        delHov ? 0xFFFFFFFF : 0xFFFCA5A5);
            } else {
                ctx.fill(px + 1, barY - 2, px + cardW - 1, barY - 1, 0x18FFFFFF);
                String foot = isActive ? "In use" : "Click to switch";
                int fw = UiWidgets.smoothWidth(this.textRenderer, foot);
                UiWidgets.drawSmooth(ctx, this.textRenderer, foot,
                        px + (cardW - fw) / 2, barY + 2, isActive ? UiWidgets.TEXT_SECONDARY : UiWidgets.TEXT_MUTED, false);
            }
        }
        int rows = Math.max(1, (int) Math.ceil((double) profiles.size() / cols));
        y += rows * (cardH + gap);

        // --- HUD STYLE PRESETS ---
        y += 10;
        if (rowVisible(y, listY, listH)) drawSectionHeader(ctx, "HUD STYLE PRESETS", x, y, w, accent);
        y += 16;

        if (rowVisible(y, listY, listH)) {
            int pw = (w - 18) / 4;
            for (int i = 0; i < PRESET_STATES.length; i++) {
                int px = x + i * (pw + 6);
                boolean sel = i == selectedPresetIdx;
                boolean hov = UiWidgets.hit(mouseX, mouseY, px, y, pw, 20);
                UiWidgets.drawButton(ctx, this.textRenderer, px, y, pw, 20, PRESET_STATES[i].key,
                        sel ? UiWidgets.BTN_ENABLED : (hov ? UiWidgets.BG_CARD_HOVER : UiWidgets.BG_CARD),
                        sel ? 0xFF6EE7B7 : (hov ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE),
                        sel ? 0xFFFFFFFF : UiWidgets.TEXT_SECONDARY);
            }
        }
        y += 28;

        PresetState ps = PRESET_STATES[selectedPresetIdx];
        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawToggleRow(ctx, this.textRenderer, x, y, w, 24,
                    "Show Background", ps.showBg, UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
        }
        y += 28;

        if (ps.showBg) {
            if (rowVisible(y, listY, listH)) {
                drawSwatchRow(ctx, x, y, w, "Background Color", ps.bgColor,
                        ColorSetting.BG_PALETTE_PRESETS, false, false, accent, lowDetail);
            }
            y += 28;
            if (rowVisible(y, listY, listH)) {
                boolean hov = activeHudSlider == 10 || UiWidgets.hit(mouseX, mouseY, x, y, w, 24);
                UiWidgets.drawSlider(ctx, this.textRenderer, x, y + 2, w, 22,
                        "Background Opacity", Math.round(ps.bgOpacity * 100) + "%", ps.bgOpacity, hov, accent);
            }
            y += 28;
            if (rowVisible(y, listY, listH)) {
                boolean hov = activeHudSlider == 11 || UiWidgets.hit(mouseX, mouseY, x, y, w, 24);
                UiWidgets.drawSlider(ctx, this.textRenderer, x, y + 2, w, 22,
                        "Corner Radius", ps.cornerRadius + " px", ps.cornerRadius / 8.0, hov, accent);
            }
            y += 28;
        }

        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawToggleRow(ctx, this.textRenderer, x, y, w, 24,
                    "Show Border", ps.showBorder, UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
        }
        y += 28;

        if (ps.showBorder) {
            if (rowVisible(y, listY, listH)) {
                drawSwatchRow(ctx, x, y, w, "Border Color", ps.borderColor,
                        ColorSetting.PALETTE_PRESETS, false, false, accent, lowDetail);
            }
            y += 28;
        }

        if (rowVisible(y, listY, listH)) {
            UiWidgets.drawToggleRow(ctx, this.textRenderer, x, y, w, 24,
                    "Text Drop Shadow", ps.textShadow, UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
        }
        y += 28;

        if (rowVisible(y, listY, listH)) {
            int actW1 = 132;
            int actW2 = 96;
            int actW3 = 112;
            boolean h1 = UiWidgets.hit(mouseX, mouseY, x, y, actW1, 22);
            boolean h2 = UiWidgets.hit(mouseX, mouseY, x + actW1 + 6, y, actW2, 22);
            boolean h3 = UiWidgets.hit(mouseX, mouseY, x + actW1 + actW2 + 12, y, actW3, 22);
            UiWidgets.drawButton(ctx, this.textRenderer, x, y, actW1, 22, "APPLY TO ALL HUD",
                    h1 ? UiWidgets.BTN_ENABLED_HOVER : UiWidgets.BTN_ENABLED,
                    h1 ? 0xFF6EE7B7 : UiWidgets.BTN_ENABLED, 0xFFFFFFFF);
            UiWidgets.drawButton(ctx, this.textRenderer, x + actW1 + 6, y, actW2, 22, "RESET PRESET",
                    h2 ? UiWidgets.BG_CARD_ACTION_HOVER : UiWidgets.BG_CARD_ACTION,
                    UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_SECONDARY);
            UiWidgets.drawButton(ctx, this.textRenderer, x + actW1 + actW2 + 12, y, actW3, 22, "SAVE TO PROFILE",
                    h3 ? UiWidgets.BG_CARD_HOVER : UiWidgets.BG_CARD,
                    h3 ? UiWidgets.BORDER_STRONG : UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
        }

        ctx.disableScissor();
        drawScrollbar(ctx, cx + cw - 6, listY, listH);
    }

    private void renderWaypointsTab(DrawContext ctx, int mouseX, int mouseY, int cx, int cy, int cw, int ch, int accent, boolean lowDetail) {
        UiWidgets.drawSmoothBold(ctx, this.textRenderer, "Waypoints", cx + 12, cy + 12, UiWidgets.TEXT_PRIMARY, false);
        UiWidgets.drawButton(ctx, this.textRenderer, cx + cw - 122, cy + 8, 110, 20,
                "+ NEW WAYPOINT", UiWidgets.BTN_ENABLED, UiWidgets.BTN_ENABLED, UiWidgets.contrastInk(UiWidgets.BTN_ENABLED));

        List<WaypointManager.Waypoint> wps = WaypointManager.getInstance().getAll();
        int listY = cy + 34;
        int listH = ch - 44;
        maxScroll = Math.max(0, wps.size() * 34 - listH);
        scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset));

        String curDim = WaypointManager.DIM_OVERWORLD;
        double px = 0, py = 64, pz = 0;
        boolean hasPlayer = this.client != null && this.client.player != null;
        if (hasPlayer) {
            px = this.client.player.getX();
            py = this.client.player.getY();
            pz = this.client.player.getZ();
            if (this.client.world != null) {
                curDim = WaypointManager.normalizeDimension(this.client.world.getRegistryKey().getValue().getPath());
            }
        }
        WaypointsModule wpMod = ModuleManager.getInstance().get(WaypointsModule.class);
        boolean allowCross = wpMod == null || wpMod.crossDimNetherOverworld.getValue();

        ctx.enableScissor(cx, listY, cx + cw, listY + listH);
        int y = listY - (int) Math.round(scrollOffset);
        int rowW = cw - 24;
        for (int i = 0; i < wps.size(); i++) {
            WaypointManager.Waypoint wp = wps.get(i);
            if (y + 30 >= listY && y <= listY + listH) {
                RenderUtils.drawCardBox(ctx, cx + 12, y, rowW, 28, 4, UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, lowDetail);
                int badgeCol = wp.getColor() | 0xFF000000;
                RenderUtils.drawRoundedRect(ctx, cx + 19, y + 6, 16, 16, 3, badgeCol);
                String init = wp.getInitial();
                int iw = this.textRenderer.getWidth(init);
                ctx.drawText(this.textRenderer, init, cx + 19 + (16 - iw) / 2, y + 10, UiWidgets.contrastInk(badgeCol), false);

                UiWidgets.drawSmoothBold(ctx, this.textRenderer, wp.getName(), cx + 41, y + 5,
                        wp.isEnabled() ? UiWidgets.TEXT_PRIMARY : UiWidgets.TEXT_MUTED, false);

                String distStr = "";
                if (hasPlayer) {
                    double[] target = WaypointManager.projectCoordsForDimension(wp, curDim, allowCross);
                    if (target != null) {
                        double d = Math.sqrt(Math.pow(target[0] - px, 2) + Math.pow(target[1] - py, 2) + Math.pow(target[2] - pz, 2));
                        distStr = "  ·  " + WaypointManager.formatDistance(d);
                    }
                }
                String meta = wp.getX() + ", " + wp.getY() + ", " + wp.getZ() + "  ·  " + WaypointManager.dimensionShort(wp.getDimension()) + distStr;
                UiWidgets.drawSmooth(ctx, this.textRenderer, meta, cx + 41, y + 16, UiWidgets.TEXT_MUTED, false);

                int delX = cx + 12 + rowW - 26;
                UiWidgets.drawButton(ctx, this.textRenderer, delX, y + 5, 20, 18, "×", 0xD8291B20, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
                int editX = delX - 42;
                boolean editHover = UiWidgets.hit(mouseX, mouseY, editX, y + 5, 38, 18);
                UiWidgets.drawButton(ctx, this.textRenderer, editX, y + 5, 38, 18, "EDIT",
                        editHover ? UiWidgets.BG_CARD_HOVER : 0xE61B2230, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_PRIMARY);
                int togX = editX - 44;
                UiWidgets.drawButton(ctx, this.textRenderer, togX, y + 5, 40, 18,
                        wp.isEnabled() ? "ON" : "OFF",
                        wp.isEnabled() ? UiWidgets.BTN_ENABLED : UiWidgets.BTN_DISABLED, 0,
                        UiWidgets.contrastInk(wp.isEnabled() ? UiWidgets.BTN_ENABLED : UiWidgets.BTN_DISABLED));
            }
            y += 34;
        }
        ctx.disableScissor();

        if (wps.isEmpty()) {
            UiWidgets.drawSmooth(ctx, this.textRenderer, "No waypoints yet. Click '+ NEW WAYPOINT' or press B in-game.",
                    cx + 12, listY + 18, UiWidgets.TEXT_MUTED, false);
        }
        drawScrollbar(ctx, cx + cw - 6, listY, listH);
    }

    private void renderSettingsTab(DrawContext ctx, int mouseX, int mouseY, int cx, int cy, int cw, int ch, int accent, boolean lowDetail) {
        ClientThemeModule theme = ModuleManager.getInstance().get(ClientThemeModule.class);
        PerformanceModeModule perf = ModuleManager.getInstance().get(PerformanceModeModule.class);
        if (theme == null) return;

        int listY = cy + 10;
        int listH = ch - 18;
        int totalH = 314;
        maxScroll = Math.max(0, totalH - listH);
        scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset));

        ctx.enableScissor(cx, listY, cx + cw, listY + listH);
        int y = listY - (int) Math.round(scrollOffset);
        int w = cw - 24;
        int x = cx + 12;

        UiWidgets.drawSmoothBold(ctx, this.textRenderer, "Client, Performance & Editor Settings", x, y + 2, UiWidgets.TEXT_PRIMARY, false);
        y += 18;

        UiWidgets.drawToggleRow(ctx, this.textRenderer, x, y, w, 24,
                "Background Blur (Translucent World)", theme.blurBackground.getValue(),
                UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
        y += 28;

        double opNorm = (theme.panelOpacity.getValue() - theme.panelOpacity.getMin())
                / Math.max(0.0001, theme.panelOpacity.getMax() - theme.panelOpacity.getMin());
        boolean opHov = draggingSlider == theme.panelOpacity || UiWidgets.hit(mouseX, mouseY, x, y, w, 24);
        UiWidgets.drawSlider(ctx, this.textRenderer, x, y + 2, w, 22,
                "Menu Opacity", Math.round(theme.panelOpacity.getValue() * 100) + "%", opNorm, opHov, accent);
        y += 28;

        drawSwatchRow(ctx, x, y, w, "Accent Color", theme.accentOverride.getValue(), ColorSetting.PALETTE_PRESETS, false, false, accent, lowDetail);
        y += 28;

        drawKeybindRow(ctx, x, y, w, theme.menuKey, mouseX, mouseY, accent, lowDetail);
        y += 28;

        UiWidgets.drawToggleRow(ctx, this.textRenderer, x, y, w, 24,
                "Compact Single-Row Mod Tiles", compactView,
                UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
        y += 28;

        if (perf != null) {
            UiWidgets.drawToggleRow(ctx, this.textRenderer, x, y, w, 24,
                    "Performance Mode (Low CPU / GPU)", perf.isEnabled(),
                    UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
            y += 28;
            UiWidgets.drawToggleRow(ctx, this.textRenderer, x, y, w, 24,
                    "Fast Flat Borders (Zero Corner Textures)", perf.lowDetailCards.getValue(),
                    UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
            y += 28;
        }

        UiWidgets.drawToggleRow(ctx, this.textRenderer, x, y, w, 24,
                "HUD Editor Grid Snap", theme.snapToGrid.getValue(),
                UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
        y += 28;

        UiWidgets.drawToggleRow(ctx, this.textRenderer, x, y, w, 24,
                "HUD Editor Edge & Element Guides", theme.snapToEdges.getValue(),
                UiWidgets.hit(mouseX, mouseY, x, y, w, 24), accent);
        y += 32;

        UiWidgets.drawButton(ctx, this.textRenderer, x, y, 122, 22,
                "Reset HUD Layout", UiWidgets.BTN_DANGER, 0, 0xFFFFFFFF);
        UiWidgets.drawButton(ctx, this.textRenderer, x + 130, y, 114, 22,
                "Save Config Now", UiWidgets.BTN_ENABLED, 0, 0xFFFFFFFF);

        ctx.disableScissor();
        drawScrollbar(ctx, cx + cw - 6, listY, listH);
    }

    private void drawScrollbar(DrawContext ctx, int barX, int listY, int listH) {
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

    private void drawSwatchRow(DrawContext ctx, int x, int y, int w, String label, int activeColor,
                               int[] presets, boolean showThemeToggle, boolean themeActive, int accent, boolean lowDetail) {
        RenderUtils.drawCardBox(ctx, x, y, w, 24, 4, UiWidgets.BG_CARD, UiWidgets.BORDER_SUBTLE, lowDetail);

        int rightEdge = x + w - 6;
        if (showThemeToggle) {
            int tw = 44;
            UiWidgets.drawButton(ctx, this.textRenderer, rightEdge - tw, y + 4, tw, 16,
                    "Theme", themeActive ? accent : 0x22FFFFFF,
                    themeActive ? accent : UiWidgets.BORDER_SUBTLE,
                    themeActive ? UiWidgets.contrastInk(accent) : UiWidgets.TEXT_MUTED);
            rightEdge -= tw + 6;
        }

        // Custom color picker trigger button (mini spectrum box showing live custom color)
        int custX = rightEdge - 19;
        boolean matchesPreset = false;
        for (int col : presets) {
            if ((activeColor & 0xFFFFFF) == (col & 0xFFFFFF)) {
                matchesPreset = true;
                break;
            }
        }
        int[] miniSpectrum = {0xFFFF3B30, 0xFFFF9500, 0xFFFFCC00, 0xFF34C759, 0xFF38BDF8, 0xFFAF52DE};
        for (int s = 0; s < 5; s++) {
            int sx0 = custX + s * 3;
            ctx.fill(sx0, y + 5, sx0 + 3, y + 19, miniSpectrum[s]);
        }
        // Subtle dark center overlay + '+' sign for clarity
        ctx.fill(custX + 3, y + 8, custX + 12, y + 16, 0x88000000);
        ctx.fill(custX + 7, y + 9, custX + 8, y + 15, 0xFFFFFFFF);
        ctx.fill(custX + 4, y + 11, custX + 11, y + 13, 0xFFFFFFFF);
        RenderUtils.drawRoundedOutline(ctx, custX, y + 5, 15, 14, 3, 0x88FFFFFF);
        if (!themeActive && !matchesPreset) {
            RenderUtils.drawRoundedOutline(ctx, custX - 1, y + 4, 17, 16, 4, 0xFFFFFFFF);
        }
        rightEdge = custX;

        for (int i = 0; i < presets.length; i++) {
            int swX = rightEdge - (presets.length - i) * 19;
            int col = presets[i];
            RenderUtils.drawRoundedRect(ctx, swX, y + 5, 15, 14, 3, col);
            RenderUtils.drawRoundedOutline(ctx, swX, y + 5, 15, 14, 3, 0x55FFFFFF);
            if (!themeActive && (activeColor & 0xFFFFFF) == (col & 0xFFFFFF)) {
                RenderUtils.drawRoundedOutline(ctx, swX - 1, y + 4, 17, 16, 4, 0xFFFFFFFF);
            }
        }

        int labelMaxW = Math.max(40, rightEdge - presets.length * 19 - x - 14);
        UiWidgets.drawSmooth(ctx, this.textRenderer,
                UiWidgets.cachedTrimSmooth(this.textRenderer, label, labelMaxW),
                x + 9, y + 8, UiWidgets.TEXT_PRIMARY, false);
    }

    private void drawKeybindRow(DrawContext ctx, int x, int y, int w, KeybindSetting ks,
                                int mouseX, int mouseY, int accent, boolean lowDetail) {
        boolean listening = listeningKeybind == ks;
        boolean hovered = UiWidgets.hit(mouseX, mouseY, x, y, w, 24);
        RenderUtils.drawCardBox(ctx, x, y, w, 24, 4, hovered ? UiWidgets.BG_CARD_HOVER : UiWidgets.BG_CARD,
                listening ? 0xAAFFFFFF : UiWidgets.BORDER_SUBTLE, lowDetail);
        String btnLabel = listening ? "Press key..." : ks.getDisplayName();
        int bw = Math.max(76, UiWidgets.smoothWidth(this.textRenderer, btnLabel) + 18);
        int bx = x + w - bw - 4;
        UiWidgets.drawSmooth(ctx, this.textRenderer,
                UiWidgets.cachedTrimSmooth(this.textRenderer, ks.getName(), Math.max(40, bx - x - 16)),
                x + 9, y + 8, UiWidgets.TEXT_PRIMARY, false);
        int btnBg = listening ? 0x38FFFFFF : (ks.isUnbound() ? 0x18FFFFFF : 0x26FFFFFF);
        int btnBorder = listening ? 0xAAFFFFFF : (ks.isUnbound() ? UiWidgets.BORDER_SUBTLE : UiWidgets.BORDER_STRONG);
        int btnText = listening ? UiWidgets.TEXT_PRIMARY : (ks.isUnbound() ? UiWidgets.TEXT_MUTED : UiWidgets.TEXT_PRIMARY);
        UiWidgets.drawButton(ctx, this.textRenderer, bx, y + 3, bw, 18, btnLabel, btnBg, btnBorder, btnText);
    }

    private void openModuleOptions(Module m, OptionsTab initialTab) {
        listeningKeybind = null;
        optionsModule = m;
        if (m instanceof HudFeatureModule hm) {
            optionsHudElement = hm.getHudElement();
        } else {
            optionsHudElement = HudManager.getInstance().findByModuleId(m.getId());
        }
        if (optionsHudElement == null) {
            optionsTab = OptionsTab.OPTIONS;
        } else if (!hasVisibleModuleSettings(m)) {
            optionsTab = OptionsTab.APPEARANCE;
        } else {
            optionsTab = initialTab;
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

        if (colorPickerOpen) {
            return handleColorPickerClick(mx, my, button);
        }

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
            // Handle open profile dropdown clicks first so it overlays cleanly
            if (profileDropdownOpen) {
                List<String> profiles = ConfigManager.getInstance().listProfiles();
                String activeProfile = ConfigManager.getInstance().getActiveProfile();
                int bx = winX + 9;
                int bw = sidebarW - 16;
                int by = winY + headerH + 1 + 10 + 25;
                int rowH = 22;
                int totalH = profiles.size() * rowH + 6;
                if (UiWidgets.hit(mx, my, bx, by, bw, totalH)) {
                    int ry = by + 3;
                    for (String p : profiles) {
                        boolean isActive = p.equalsIgnoreCase(activeProfile);
                        boolean isDefault = "Default".equalsIgnoreCase(p);
                        if (UiWidgets.hit(mx, my, bx + 2, ry, bw - 4, rowH)) {
                            if (!isDefault) {
                                int delX = bx + bw - 16;
                                int renX = delX - 15;
                                if (UiWidgets.hit(mx, my, delX, ry + 3, 13, 16)) {
                                    ConfigManager.getInstance().deleteProfile(p);
                                    if (p.equalsIgnoreCase(renamingProfile)) {
                                        renamingProfile = null;
                                        renameBuffer = "";
                                        syncNativeFocusIfNeeded(true);
                                    }
                                    showFlash("Deleted profile: " + p);
                                    return true;
                                }
                                if (UiWidgets.hit(mx, my, renX, ry + 3, 14, 16)) {
                                    renamingProfile = p;
                                    renameBuffer = p;
                                    creatingProfile = false;
                                    searchFocused = false;
                                    syncNativeFocusIfNeeded(true);
                                    return true;
                                }
                            }
                            if (!isActive) {
                                ConfigManager.getInstance().saveProfile(activeProfile);
                                ConfigManager.getInstance().loadProfile(p);
                                markFilterDirty();
                                showFlash("Switched to " + p);
                            }
                            profileDropdownOpen = false;
                            renamingProfile = null;
                            syncNativeFocusIfNeeded(true);
                            return true;
                        }
                        ry += rowH;
                    }
                    return true;
                }
                profileDropdownOpen = false;
                renamingProfile = null;
                syncNativeFocusIfNeeded(true);
            }

            int[] hg = computeHeaderGeometry();
            int tabX = hg[0], closeX = hg[1];

            // Close button
            if (UiWidgets.hit(mx, my, closeX, winY + 10, 20, 20)) {
                close();
                return true;
            }

            // Centered MODS / SETTINGS / WAYPOINTS tabs
            for (int i = 0; i < TOP_TABS.length; i++) {
                TopTab tab = TOP_TABS[i];
                int tw = hg[3 + i];
                if (UiWidgets.hit(mx, my, tabX, winY + 7, tw, 26)) {
                    activeTab = tab;
                    optionsModule = null;
                    optionsHudElement = null;
                    listeningKeybind = null;
                    scrollOffset = 0;
                    searchFocused = false;
                    creatingProfile = false;
                    renamingProfile = null;
                    profileDropdownOpen = false;
                    syncNativeFocusIfNeeded(true);
                    return true;
                }
                tabX += tw + 8;
            }

            // Sidebar controls
            int sx = winX + 1;
            int sy = winY + headerH + 1;
            int sh = winH - headerH - 2;
            int bx = sx + 8;
            int bw = sidebarW - 16;
            int dropY = sy + 10;
            int hudY = sy + sh - 30;
            int newBtnY = hudY - 26;

            if (UiWidgets.hit(mx, my, bx, dropY, bw, 22)) {
                profileDropdownOpen = !profileDropdownOpen;
                creatingProfile = false;
                searchFocused = false;
                if (!profileDropdownOpen) renamingProfile = null;
                syncNativeFocusIfNeeded(true);
                return true;
            }

            if (creatingProfile && UiWidgets.hit(mx, my, bx, newBtnY - 26, bw, 20)) {
                syncNativeFocusIfNeeded(true);
                return true;
            }

            if (UiWidgets.hit(mx, my, bx, newBtnY, bw, 21)) {
                if (creatingProfile && !newProfileName.isBlank()) {
                    String nm = newProfileName.trim();
                    ConfigManager.getInstance().saveProfile(nm);
                    newProfileName = "";
                    creatingProfile = false;
                    showFlash("Created profile: " + nm);
                } else {
                    creatingProfile = !creatingProfile;
                    profileDropdownOpen = false;
                    renamingProfile = null;
                    searchFocused = false;
                }
                syncNativeFocusIfNeeded(true);
                return true;
            }

            if (UiWidgets.hit(mx, my, bx, hudY, bw, 22)) {
                if (this.client != null) {
                    this.client.setScreen(new HudEditorScreen());
                }
                return true;
            }
        }

        if (button == 0 && hitScrollbar(mx, my)) {
            return true;
        }

        int contentX = winX + sidebarW + 1;
        int contentY = winY + headerH + 1;
        int contentW = winW - sidebarW - 2;
        int contentH = winH - headerH - 2;

        if (optionsModule != null || optionsHudElement != null) {
            return handleCombinedOptionsClick(mx, my, button, contentX, contentY, contentW, contentH);
        }

        return switch (activeTab) {
            case MODS -> (button == 0 || button == 1) && handleModsClick(mx, my, button, contentX, contentY, contentW, contentH);
            case SETTINGS -> handleSettingsClick(mx, my, button, contentX, contentY, contentW, contentH);
            case WAYPOINTS -> button == 0 && handleWaypointsClick(mx, my, contentX, contentY, contentW, contentH);
        };
    }

    private boolean handleProfilesClick(double mx, double my, int cx, int cy, int cw, int ch) {
        int listY = cy + 8;
        int listH = ch - 14;
        if (!UiWidgets.hit(mx, my, cx, listY, cw, listH)) return false;

        int y = listY - (int) Math.round(scrollOffset);
        int x = cx + 10;
        int w = cw - 22;

        y += 16; // PROFILES header

        int btnW = 74;
        int inpW = w - btnW - 6;
        if (UiWidgets.hit(mx, my, x, y, inpW, 20)) {
            creatingProfile = true;
            renamingProfile = null;
            searchFocused = false;
            syncNativeFocusIfNeeded(true);
            return true;
        }
        if (UiWidgets.hit(mx, my, x + inpW + 6, y, btnW, 20)) {
            String targetName = newProfileName.trim();
            if (targetName.isEmpty()) {
                creatingProfile = true;
                renamingProfile = null;
                searchFocused = false;
                syncNativeFocusIfNeeded(true);
                showFlash("Type a profile name first");
            } else {
                ConfigManager.getInstance().saveProfile(targetName);
                newProfileName = "";
                creatingProfile = false;
                syncNativeFocusIfNeeded(true);
                showFlash("Created profile: " + targetName);
            }
            return true;
        }
        y += 26;

        List<String> profiles = ConfigManager.getInstance().listProfiles();
        String activeProfile = ConfigManager.getInstance().getActiveProfile();
        int cols = 3;
        int gap = 7;
        int cardW = (w - gap * (cols - 1)) / cols;
        int cardH = 72;

        for (int i = 0; i < profiles.size(); i++) {
            String p = profiles.get(i);
            int col = i % cols;
            int row = i / cols;
            int px = x + col * (cardW + gap);
            int py = y + row * (cardH + gap);

            if (UiWidgets.hit(mx, my, px, py, cardW, cardH)) {
                boolean isActive = p.equalsIgnoreCase(activeProfile);
                boolean isDefault = "Default".equalsIgnoreCase(p);
                boolean isRenaming = renamingProfile != null && renamingProfile.equalsIgnoreCase(p);
                int barY = py + cardH - 18;

                if (!isDefault) {
                    int halfW = (cardW - 14) / 2;
                    int renX = px + 5;
                    int delX = renX + halfW + 4;
                    if (UiWidgets.hit(mx, my, renX, barY, halfW, 14)) {
                        if (isRenaming) {
                            if (!renameBuffer.isBlank()) {
                                ConfigManager.getInstance().renameProfile(p, renameBuffer.trim());
                                showFlash("Renamed profile");
                            }
                            renamingProfile = null;
                            renameBuffer = "";
                            syncNativeFocusIfNeeded(true);
                        } else {
                            renamingProfile = p;
                            renameBuffer = p;
                            creatingProfile = false;
                            searchFocused = false;
                            syncNativeFocusIfNeeded(true);
                        }
                        return true;
                    }
                    if (UiWidgets.hit(mx, my, delX, barY, halfW, 14)) {
                        ConfigManager.getInstance().deleteProfile(p);
                        if (isRenaming) {
                            renamingProfile = null;
                            renameBuffer = "";
                            syncNativeFocusIfNeeded(true);
                        }
                        showFlash("Deleted profile: " + p);
                        return true;
                    }
                }

                if (!isActive && !isRenaming) {
                    ConfigManager.getInstance().saveProfile(activeProfile);
                    ConfigManager.getInstance().loadProfile(p);
                    markFilterDirty();
                    showFlash("Switched to " + p);
                }
                return true;
            }
        }
        int rows = Math.max(1, (int) Math.ceil((double) profiles.size() / cols));
        y += rows * (cardH + gap);

        // HUD STYLE PRESETS section
        y += 10 + 16;
        int pw = (w - 18) / 4;
        for (int i = 0; i < PRESET_STATES.length; i++) {
            int px = x + i * (pw + 6);
            if (UiWidgets.hit(mx, my, px, y, pw, 20)) {
                selectedPresetIdx = i;
                creatingProfile = false;
                renamingProfile = null;
                syncNativeFocusIfNeeded(true);
                return true;
            }
        }
        y += 28;

        PresetState ps = PRESET_STATES[selectedPresetIdx];
        if (UiWidgets.hit(mx, my, x, y, w, 24)) {
            ps.showBg = !ps.showBg;
            return true;
        }
        y += 28;

        if (ps.showBg) {
            if (UiWidgets.hit(mx, my, x, y, w, 24)) {
                if (hitCustomColorButton(mx, my, x, y, w, false)) {
                    openColorPicker(ps.key + " Background Color", ps.bgColor, col -> {
                        ps.bgColor = col;
                        ps.showBg = true;
                    });
                    return true;
                }
                int idx = hitSwatch(mx, my, x, y, w, ColorSetting.BG_PALETTE_PRESETS, false);
                if (idx >= 0) {
                    ps.bgColor = ColorSetting.BG_PALETTE_PRESETS[idx];
                    ps.showBg = true;
                    return true;
                }
            }
            y += 28;
            if (startHudSlider(mx, my, x, y, w, 10)) return true;
            y += 28;
            if (startHudSlider(mx, my, x, y, w, 11)) return true;
            y += 28;
        }

        if (UiWidgets.hit(mx, my, x, y, w, 24)) {
            ps.showBorder = !ps.showBorder;
            return true;
        }
        y += 28;

        if (ps.showBorder) {
            if (UiWidgets.hit(mx, my, x, y, w, 24)) {
                if (hitCustomColorButton(mx, my, x, y, w, false)) {
                    openColorPicker(ps.key + " Border Color", ps.borderColor, col -> {
                        ps.borderColor = col;
                        ps.showBorder = true;
                    });
                    return true;
                }
                int idx = hitSwatch(mx, my, x, y, w, ColorSetting.PALETTE_PRESETS, false);
                if (idx >= 0) {
                    ps.borderColor = ColorSetting.PALETTE_PRESETS[idx];
                    ps.showBorder = true;
                    return true;
                }
            }
            y += 28;
        }

        if (UiWidgets.hit(mx, my, x, y, w, 24)) {
            ps.textShadow = !ps.textShadow;
            return true;
        }
        y += 28;

        int actW1 = 132;
        int actW2 = 96;
        int actW3 = 112;
        if (UiWidgets.hit(mx, my, x, y, actW1, 22)) {
            ps.applyToAllHud();
            showFlash("Applied " + ps.key + " to all HUD elements");
            return true;
        }
        if (UiWidgets.hit(mx, my, x + actW1 + 6, y, actW2, 22)) {
            ps.reset();
            showFlash("Reset " + ps.key + " preset");
            return true;
        }
        if (UiWidgets.hit(mx, my, x + actW1 + actW2 + 12, y, actW3, 22)) {
            ConfigManager.getInstance().saveProfile(activeProfile);
            showFlash("Saved to " + activeProfile);
            return true;
        }

        return false;
    }

    private boolean handleModsClick(double mx, double my, int button, int cx, int cy, int cw, int ch) {
        int fy = cy + 9;
        int[] tb = computeModsToolbar(cx, cw);
        int searchX = tb[0], searchW = tb[1], sortX = tb[2], gridBtnX = tb[3], maxTabRight = tb[4], tabPad = tb[5], tabGap = tb[6];

        // Hit-test search bar, sort, and grid toggle BEFORE filter tabs so they can never be blocked
        if (button == 0) {
            if (UiWidgets.hit(mx, my, searchX, fy - 2, searchW, 20)) {
                if (!searchQuery.isEmpty() && mx >= searchX + searchW - 14) {
                    searchQuery = "";
                    scrollOffset = 0;
                    markFilterDirty();
                }
                searchFocused = true;
                creatingProfile = false;
                renamingProfile = null;
                syncNativeFocusIfNeeded(true);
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
                int fw = UiWidgets.smoothWidth(this.textRenderer, f.label) + tabPad;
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
        }

        List<Module> list = getFilteredModules();
        int gridX = cx + 10;
        int gridY = fy + 25;
        int gridW = cw - 22;
        int gridH = ch - 39;
        if (!UiWidgets.hit(mx, my, cx, gridY, cw, gridH)) return false;

        int cols = 3;
        int gap = 8;
        int cardW = (gridW - gap * (cols - 1)) / cols;
        int cardH = compactView ? 26 : 82;

        for (int i = 0; i < list.size(); i++) {
            Module m = list.get(i);
            int col = i % cols;
            int row = i / cols;
            int cardX = gridX + col * (cardW + gap);
            int cardY = gridY + row * (cardH + gap) - (int) Math.round(scrollOffset);
            if (!UiWidgets.hit(mx, my, cardX, cardY, cardW, cardH)) continue;

            if (button == 1) {
                openModuleOptions(m, OptionsTab.OPTIONS);
                return true;
            }
            if (compactView) {
                if (mx >= cardX + cardW - 22) {
                    openModuleOptions(m, OptionsTab.OPTIONS);
                } else {
                    m.toggle();
                }
            } else {
                // Top-right floating settings gear icon hitbox
                if (mx >= cardX + cardW - 22 && my <= cardY + 22) {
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
        boolean hasModSettings = hasVisibleModuleSettings(optionsModule);

        if (button == 0) {
            int backW = openedDirectToElement ? 84 : 58;
            if (UiWidgets.hit(mx, my, cx + 10, cy + 9, backW, 19)) {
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
                    if (ot == OptionsTab.OPTIONS && !hasModSettings) continue;
                    if (UiWidgets.hit(mx, my, tx, cy + 46, 82, 18)) {
                        optionsTab = ot;
                        scrollOffset = 0;
                        return true;
                    }
                    tx += 88;
                }
                if (optionsTab == OptionsTab.APPEARANCE && UiWidgets.hit(mx, my, cx + cw - 128, cy + 46, 118, 18)) {
                    for (HudElement el : HudManager.getInstance().getElements()) {
                        el.copyStyleFrom(optionsHudElement);
                    }
                    ConfigManager.getInstance().save();
                    showFlash("Style copied to all HUD elements");
                    return true;
                }
            }
        }

        boolean showModuleOpts = optionsHudElement == null || (optionsTab == OptionsTab.OPTIONS && hasModSettings);
        int listY = (optionsHudElement != null) ? (cy + 72) : (cy + 52);
        int listH = cy + ch - listY - (showModuleOpts ? 22 : 8);
        if (!UiWidgets.hit(mx, my, cx, listY, cw, listH)) return false;

        int y = listY - (int) Math.round(scrollOffset);
        int rowW = cw - 24;
        int rowX = cx + 10;
        int halfW = (rowW - 8) / 2;
        int rightX = rowX + halfW + 8;

        if (showModuleOpts) {
            List<KeybindSetting> keys = new ArrayList<>();
            List<BooleanSetting> bools = new ArrayList<>();
            List<EnumSetting<?>> enums = new ArrayList<>();
            List<NumberSetting> nums = new ArrayList<>();
            List<ColorSetting> cols = new ArrayList<>();
            collectGroupedSettings(optionsModule, keys, bools, enums, nums, cols);

            boolean hasPrev = false;
            boolean keysFirst = hasPrimaryKeybindFirst(optionsModule);
            if (keysFirst && !keys.isEmpty()) {
                y += 16;
                for (KeybindSetting ks : keys) {
                    if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                        if (button == 1) {
                            commitKeybind(ks, GLFW.GLFW_KEY_UNKNOWN);
                        } else if (button == 0) {
                            listeningKeybind = ks;
                        }
                        return true;
                    }
                    y += 28;
                }
                hasPrev = true;
            }
            if (!bools.isEmpty() || !enums.isEmpty()) {
                if (hasPrev) y += 6;
                y += 16;
                for (int i = 0; i < bools.size(); i += 2) {
                    BooleanSetting left = bools.get(i);
                    BooleanSetting right = (i + 1 < bools.size()) ? bools.get(i + 1) : null;
                    int lw = (right != null) ? halfW : rowW;
                    if (button == 0 && UiWidgets.hit(mx, my, rowX, y, lw, 24)) {
                        left.toggle();
                        ConfigManager.getInstance().markDirty();
                        return true;
                    }
                    if (right != null && button == 0 && UiWidgets.hit(mx, my, rightX, y, halfW, 24)) {
                        right.toggle();
                        ConfigManager.getInstance().markDirty();
                        return true;
                    }
                    y += 28;
                }
                for (EnumSetting<?> es : enums) {
                    if (button == 0 && UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                        es.cycle();
                        ConfigManager.getInstance().markDirty();
                        return true;
                    }
                    y += 28;
                }
                hasPrev = true;
            }
            if (!nums.isEmpty()) {
                if (hasPrev) y += 6;
                y += 16;
                for (NumberSetting ns : nums) {
                    if (button == 0 && UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                        draggingSlider = ns;
                        sliderDragX = rowX;
                        sliderDragW = rowW;
                        applyNumberSlider(ns, mx);
                        return true;
                    }
                    y += 28;
                }
                hasPrev = true;
            }
            if (!cols.isEmpty()) {
                if (hasPrev) y += 6;
                y += 16;
                for (ColorSetting cs : cols) {
                    if (button == 0 && UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                        if (hitCustomColorButton(mx, my, rowX, y, rowW, false)) {
                            openColorPicker(cs.getName(), cs.getValue(), col -> {
                                cs.setValue(col);
                                if (optionsModule instanceof CrosshairModule cm && cs == cm.color) {
                                    cm.keepVanillaColor.setValue(false);
                                }
                                HudManager.getInstance().markAllDirty();
                                ConfigManager.getInstance().markDirty();
                            });
                            return true;
                        }
                        int clicked = hitSwatch(mx, my, rowX, y, rowW, ColorSetting.PALETTE_PRESETS, false);
                        if (clicked >= 0) {
                            cs.setValue(ColorSetting.PALETTE_PRESETS[clicked]);
                            if (optionsModule instanceof CrosshairModule cm && cs == cm.color) {
                                cm.keepVanillaColor.setValue(false);
                            }
                            HudManager.getInstance().markAllDirty();
                            ConfigManager.getInstance().markDirty();
                            return true;
                        }
                    }
                    y += 28;
                }
                hasPrev = true;
            }
            if (!keysFirst && !keys.isEmpty()) {
                if (hasPrev) y += 6;
                y += 16;
                for (KeybindSetting ks : keys) {
                    if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                        if (button == 1) {
                            commitKeybind(ks, GLFW.GLFW_KEY_UNKNOWN);
                        } else if (button == 0) {
                            listeningKeybind = ks;
                        }
                        return true;
                    }
                    y += 28;
                }
            }
            return false;
        }

        if (button != 0 || optionsHudElement == null) return false;

        // TEXT (Presets moved to PROFILES tab)
        y += 16;
        if (startHudSlider(mx, my, rowX, y, rowW, 2)) return true;
        y += 28;
        if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
            if (hitThemeToggle(mx, my, rowX, y, rowW)) { optionsHudElement.setUseThemeColor(!optionsHudElement.isUseThemeColor()); return true; }
            if (hitCustomColorButton(mx, my, rowX, y, rowW, true)) {
                openColorPicker("Text Color", optionsHudElement.getTextColor(), col -> {
                    optionsHudElement.setTextColor(col);
                    optionsHudElement.setUseThemeColor(false);
                    ConfigManager.getInstance().markDirty();
                });
                return true;
            }
            int idx = hitSwatch(mx, my, rowX, y, rowW, ColorSetting.PALETTE_PRESETS, true);
            if (idx >= 0) { optionsHudElement.setTextColor(ColorSetting.PALETTE_PRESETS[idx]); return true; }
        }
        y += 28;
        if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) { optionsHudElement.setTextShadow(!optionsHudElement.isTextShadow()); ConfigManager.getInstance().markDirty(); return true; }
        y += 28;
        if (UiWidgets.hit(mx, my, rowX, y, rowW, 22)) {
            HudFontStyle[] vals = HudFontStyle.values();
            optionsHudElement.setFontStyle(vals[(optionsHudElement.getFontStyle().ordinal() + 1) % vals.length]);
            return true;
        }
        y += 30;

        // BACKGROUND
        y += 6 + 16;
        if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) { optionsHudElement.setShowBackground(!optionsHudElement.isShowBackground()); return true; }
        y += 28;
        if (optionsHudElement.isShowBackground()) {
            if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                if (hitThemeToggle(mx, my, rowX, y, rowW)) { optionsHudElement.setUseThemeBackground(!optionsHudElement.isUseThemeBackground()); return true; }
                if (hitCustomColorButton(mx, my, rowX, y, rowW, true)) {
                    openColorPicker("Background Color", optionsHudElement.getBackgroundColor(), col -> {
                        optionsHudElement.setBackgroundColor(col);
                        optionsHudElement.setShowBackground(true);
                        optionsHudElement.setUseThemeBackground(false);
                        ConfigManager.getInstance().markDirty();
                    });
                    return true;
                }
                int idx = hitSwatch(mx, my, rowX, y, rowW, ColorSetting.BG_PALETTE_PRESETS, true);
                if (idx >= 0) { optionsHudElement.setBackgroundColor(ColorSetting.BG_PALETTE_PRESETS[idx]); optionsHudElement.setShowBackground(true); return true; }
            }
            y += 28;
            if (startHudSlider(mx, my, rowX, y, rowW, 0)) return true;
            y += 28;
            if (startHudSlider(mx, my, rowX, y, rowW, 3)) return true;
            y += 28;
        }

        // BORDER
        y += 6 + 16;
        if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) { optionsHudElement.setShowBorder(!optionsHudElement.isShowBorder()); return true; }
        y += 28;
        if (optionsHudElement.isShowBorder()) {
            if (UiWidgets.hit(mx, my, rowX, y, rowW, 24)) {
                if (hitCustomColorButton(mx, my, rowX, y, rowW, false)) {
                    openColorPicker("Border Color", optionsHudElement.getBorderColor(), col -> {
                        optionsHudElement.setBorderColor(col);
                        optionsHudElement.setShowBorder(true);
                        ConfigManager.getInstance().markDirty();
                    });
                    return true;
                }
                int idx = hitSwatch(mx, my, rowX, y, rowW, ColorSetting.PALETTE_PRESETS, false);
                if (idx >= 0) { optionsHudElement.setBorderColor(ColorSetting.PALETTE_PRESETS[idx]); optionsHudElement.setShowBorder(true); return true; }
            }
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
            if (this.client != null) {
                this.client.setScreen(new WaypointsScreen(this, true));
            }
            return true;
        }

        int listY = cy + 34;
        int y = listY - (int) Math.round(scrollOffset);
        int rowW = cw - 24;
        List<WaypointManager.Waypoint> wps = WaypointManager.getInstance().getAll();
        for (int i = 0; i < wps.size(); i++) {
            int delX = cx + 12 + rowW - 26;
            int editX = delX - 42;
            int togX = editX - 44;
            if (UiWidgets.hit(mx, my, delX, y + 5, 20, 18)) {
                WaypointManager.getInstance().remove(i);
                WaypointManager.getInstance().save();
                return true;
            }
            if (UiWidgets.hit(mx, my, editX, y + 5, 38, 18)) {
                if (this.client != null) {
                    this.client.setScreen(new WaypointsScreen(this, i));
                }
                return true;
            }
            if (UiWidgets.hit(mx, my, togX, y + 5, 40, 18)) {
                WaypointManager.Waypoint wp = wps.get(i);
                wp.setEnabled(!wp.isEnabled());
                WaypointManager.getInstance().markDirty();
                WaypointManager.getInstance().save();
                return true;
            }
            y += 34;
        }
        return false;
    }

    private boolean hitThemeToggle(double mx, double my, int rowX, int rowY, int rowW) {
        return UiWidgets.hit(mx, my, rowX + rowW - 50, rowY + 4, 44, 16);
    }

    private boolean hitCustomColorButton(double mx, double my, int rowX, int rowY, int rowW, boolean hasThemeToggle) {
        int rightEdge = rowX + rowW - 6;
        if (hasThemeToggle) rightEdge -= 50;
        int custX = rightEdge - 19;
        return UiWidgets.hit(mx, my, custX, rowY + 5, 15, 14);
    }

    private int hitSwatch(double mx, double my, int rowX, int rowY, int rowW, int[] presets, boolean hasThemeToggle) {
        int rightEdge = rowX + rowW - 6;
        if (hasThemeToggle) rightEdge -= 50;
        rightEdge -= 19; // reserve custom color picker trigger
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

        if (button == 0 && UiWidgets.hit(mx, my, x, y, w, 24)) {
            theme.blurBackground.toggle();
            ConfigManager.getInstance().markDirty();
            return true;
        }
        y += 28;
        if (button == 0 && UiWidgets.hit(mx, my, x, y, w, 24)) {
            draggingSlider = theme.panelOpacity;
            sliderDragX = x;
            sliderDragW = w;
            applyNumberSlider(theme.panelOpacity, mx);
            return true;
        }
        y += 28;
        if (button == 0) {
            if (hitCustomColorButton(mx, my, x, y, w, false)) {
                openColorPicker("Accent Color", theme.accentOverride.getValue(), col -> {
                    theme.accentOverride.setValue(col);
                    HudManager.getInstance().markAllDirty();
                    ConfigManager.getInstance().markDirty();
                });
                return true;
            }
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
            if (button == 1) commitKeybind(theme.menuKey, GLFW.GLFW_KEY_UNKNOWN);
            else if (button == 0) listeningKeybind = theme.menuKey;
            return true;
        }
        y += 28;
        if (button != 0) return false;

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

        if (UiWidgets.hit(mx, my, x, y, 122, 22)) {
            HudManager.getInstance().resetAllLayouts();
            ConfigManager.getInstance().save();
            showFlash("HUD layout reset");
            return true;
        }
        if (UiWidgets.hit(mx, my, x + 130, y, 114, 22)) {
            ConfigManager.getInstance().save();
            showFlash("Config saved");
            return true;
        }
        return false;
    }

    @Override
    public boolean mouseDragged(Click click, double offsetX, double offsetY) {
        if (colorPickerOpen && colorPickerDragMode != 0) {
            updateColorPickerDrag(click.x(), click.y());
            return true;
        }
        if (draggingScrollbar && maxScroll > 0) {
            updateScrollbarDrag(click.y());
            return true;
        }
        if (draggingSlider instanceof NumberSetting ns) {
            applyNumberSlider(ns, click.x());
            return true;
        }
        if (activeHudSlider >= 10) {
            applyPresetSlider(activeHudSlider, click.x());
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
        if (colorPickerDragMode != 0) {
            colorPickerDragMode = 0;
            ConfigManager.getInstance().save();
            return true;
        }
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
        if (colorPickerOpen) return true;
        if (maxScroll > 0) {
            scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset - verticalAmount * 28.0));
            return true;
        }
        return super.mouseScrolled(mouseX, mouseY, horizontalAmount, verticalAmount);
    }

    @Override
    public boolean keyPressed(KeyInput input) {
        int key = input.key();
        int scancode = input.scancode();
        int mods = input.modifiers();
        boolean shift = ((mods & GLFW.GLFW_MOD_SHIFT) != 0) || isPhysicalShiftDown();
        boolean caps = (mods & GLFW.GLFW_MOD_CAPS_LOCK) != 0;
        boolean alt = isPhysicalAltDown();
        boolean ctrl = isPhysicalCtrlDown() && !alt;

        if (colorPickerOpen) {
            if (key == GLFW.GLFW_KEY_ESCAPE) {
                lastFallbackChar = null;
                closeColorPicker(true);
                return true;
            }
            if (key == GLFW.GLFW_KEY_ENTER || key == GLFW.GLFW_KEY_KP_ENTER) {
                lastFallbackChar = null;
                applyHexInputToPicker(colorPickerHexInput);
                closeColorPicker(false);
                return true;
            }
            if (colorPickerHexFocused) {
                handleNativeKeyOrFallback(input, key, scancode, shift, caps, ctrl, alt, 1);
            }
            return true;
        }

        if (listeningKeybind != null) {
            if (key == GLFW.GLFW_KEY_ESCAPE) { listeningKeybind = null; return true; }
            if (key == GLFW.GLFW_KEY_BACKSPACE || key == GLFW.GLFW_KEY_DELETE) { commitKeybind(listeningKeybind, GLFW.GLFW_KEY_UNKNOWN); return true; }
            if (key != GLFW.GLFW_KEY_UNKNOWN) { commitKeybind(listeningKeybind, key); return true; }
            return true;
        }

        if (renamingProfile != null) {
            if (key == GLFW.GLFW_KEY_ENTER || key == GLFW.GLFW_KEY_KP_ENTER) {
                lastFallbackChar = null;
                if (!renameBuffer.isBlank()) {
                    ConfigManager.getInstance().renameProfile(renamingProfile, renameBuffer.trim());
                    showFlash("Renamed profile");
                }
                renamingProfile = null;
                renameBuffer = "";
                syncNativeFocusIfNeeded(true);
                return true;
            }
            if (key == GLFW.GLFW_KEY_ESCAPE) {
                lastFallbackChar = null;
                renamingProfile = null;
                renameBuffer = "";
                syncNativeFocusIfNeeded(true);
                return true;
            }
            handleNativeKeyOrFallback(input, key, scancode, shift, caps, ctrl, alt, 2);
            return true;
        }

        if (creatingProfile) {
            if (key == GLFW.GLFW_KEY_ENTER || key == GLFW.GLFW_KEY_KP_ENTER) {
                lastFallbackChar = null;
                if (!newProfileName.isBlank()) {
                    ConfigManager.getInstance().saveProfile(newProfileName.trim());
                    showFlash("Saved profile: " + newProfileName.trim());
                }
                creatingProfile = false;
                newProfileName = "";
                syncNativeFocusIfNeeded(true);
                return true;
            }
            if (key == GLFW.GLFW_KEY_ESCAPE) {
                lastFallbackChar = null;
                creatingProfile = false;
                newProfileName = "";
                syncNativeFocusIfNeeded(true);
                return true;
            }
            handleNativeKeyOrFallback(input, key, scancode, shift, caps, ctrl, alt, 3);
            return true;
        }

        if (activeTab == TopTab.MODS && optionsModule == null && optionsHudElement == null
                && key == GLFW.GLFW_KEY_F && ctrl) {
            searchFocused = true;
            creatingProfile = false;
            renamingProfile = null;
            lastFallbackChar = null;
            syncNativeFocusIfNeeded(true);
            return true;
        }

        if (searchFocused) {
            if (key == GLFW.GLFW_KEY_ENTER || key == GLFW.GLFW_KEY_KP_ENTER || key == GLFW.GLFW_KEY_ESCAPE) {
                lastFallbackChar = null;
                searchFocused = false;
                syncNativeFocusIfNeeded(true);
                return true;
            }
            handleNativeKeyOrFallback(input, key, scancode, shift, caps, ctrl, alt, 5);
            return true;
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

    private void handleNativeKeyOrFallback(KeyInput input, int key, int scancode,
                                           boolean shift, boolean caps, boolean ctrl, boolean alt, int target) {
        ensureNativeInput();
        syncNativeFocusIfNeeded(false);
        if (key == GLFW.GLFW_KEY_BACKSPACE) {
            lastFallbackChar = null;
            lastBackspaceEventMs = System.currentTimeMillis();
            prevBackspaceDown = true;
            if (ctrl) {
                applyFocusedBackspace(true);
                syncNativeValueFromField(target);
                return;
            }
        }
        if (key == GLFW.GLFW_KEY_V && ctrl) {
            lastFallbackChar = null;
            lastKeyEventMs = System.currentTimeMillis();
            String pasted = readClipboardClean();
            if (target == 1) pasted = pasted.replace(" ", "");
            if (!pasted.isEmpty()) {
                if (target == 1) {
                    String filtered = sanitizeHex(pasted);
                    if (!filtered.isEmpty()) {
                        colorPickerHexInput = "#" + filtered;
                        applyHexInputToPicker(colorPickerHexInput);
                    }
                } else if (target == 2) {
                    renameBuffer = clampLen(renameBuffer + pasted, 20);
                } else if (target == 3) {
                    newProfileName = clampLen(newProfileName + pasted, 20);
                } else if (target == 5) {
                    searchQuery = clampLen(searchQuery + pasted, 24);
                    scrollOffset = 0;
                    markFilterDirty();
                }
                syncNativeValueFromField(target);
            }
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
        if (key == GLFW.GLFW_KEY_BACKSPACE) {
            applyFocusedBackspace(false);
            syncNativeValueFromField(target);
            return;
        }
        if (!ctrl && !alt) {
            tryAppendFallbackChar(key, scancode, shift, caps);
        }
    }

    private void ensureNativeInput() {
        if (nativeInput != null) return;
        nativeInput = new TextFieldWidget(this.textRenderer, -1000, -1000, 200, 16, Text.literal("Input"));
        nativeInput.setDrawsBackground(false);
        nativeInput.setVisible(true);
        nativeInput.setEditable(true);
        nativeInput.setFocusUnlocked(true);
        nativeInput.setMaxLength(24);
        nativeInput.setChangedListener(this::onNativeInputChanged);
        this.addSelectableChild(nativeInput);
    }

    private void onNativeInputChanged(String newVal) {
        if (syncingNativeInput || newVal == null) return;
        int target = currentInputTarget();
        if (target == 0) return;
        long now = System.currentTimeMillis();
        lastCharEventMs = now;
        lastKeyEventMs = now;
        String corrected = newVal;
        switch (target) {
            case 1 -> {
                String clean = sanitizeHex(newVal);
                corrected = "#" + clean;
                colorPickerHexInput = corrected;
                applyHexInputToPicker(colorPickerHexInput);
            }
            case 2 -> {
                corrected = clampLen(newVal, 20);
                renameBuffer = corrected;
            }
            case 3 -> {
                corrected = clampLen(newVal, 20);
                newProfileName = corrected;
            }
            case 5 -> {
                corrected = clampLen(newVal, 24);
                searchQuery = corrected;
                scrollOffset = 0;
                markFilterDirty();
            }
            default -> {}
        }
        if (!corrected.equals(newVal) && nativeInput != null) {
            syncingNativeInput = true;
            nativeInput.setText(corrected);
            nativeInput.setCursorToEnd(false);
            syncingNativeInput = false;
        }
    }

    private String valueForTarget(int target) {
        return switch (target) {
            case 1 -> colorPickerHexInput;
            case 2 -> renameBuffer;
            case 3 -> newProfileName;
            case 5 -> searchQuery;
            default -> "";
        };
    }

    private int maxLenForTarget(int target) {
        return switch (target) {
            case 1 -> 7;
            case 2, 3 -> 20;
            case 5 -> 24;
            default -> 24;
        };
    }

    private void syncNativeFocusIfNeeded(boolean forceReset) {
        ensureNativeInput();
        int target = currentInputTarget();
        if (target == 0) {
            if (forceReset || lastSyncedTarget != 0) {
                lastSyncedTarget = 0;
                nativeInput.setFocused(false);
                this.setFocused(null);
            }
            return;
        }
        if (forceReset || lastSyncedTarget != target) {
            lastSyncedTarget = target;
            syncingNativeInput = true;
            nativeInput.setMaxLength(maxLenForTarget(target));
            nativeInput.setText(valueForTarget(target));
            nativeInput.setCursorToEnd(false);
            syncingNativeInput = false;
        }
        if (!nativeInput.isFocused()) {
            nativeInput.setFocused(true);
        }
        if (this.getFocused() != nativeInput) {
            this.setFocused(nativeInput);
        }
    }

    private void syncNativeValueFromField(int target) {
        if (nativeInput == null || target == 0) return;
        syncingNativeInput = true;
        nativeInput.setMaxLength(maxLenForTarget(target));
        nativeInput.setText(valueForTarget(target));
        nativeInput.setCursorToEnd(false);
        syncingNativeInput = false;
    }

    @Override
    public void tick() {
        super.tick();
        syncNativeFocusIfNeeded(false);
        pollTextInputFallback();
    }

    @Override
    public boolean charTyped(CharInput input) {
        if (hasActiveTextInput()) {
            String ch = input.asString();
            if (ch != null && !ch.isEmpty()) {
                int cp = ch.codePointAt(0);
                if (cp >= 32 && cp != 127) {
                    long now = System.currentTimeMillis();
                    lastCharEventMs = now;
                    lastKeyEventMs = now;
                    int target = currentInputTarget();
                    if (lastFallbackChar != null && lastFallbackTarget == target
                            && (now - lastFallbackMs) <= 85L) {
                        String prev = lastFallbackChar;
                        lastFallbackChar = null;
                        if (!ch.equals(prev)) {
                            replaceLastInFocusedInput(ch);
                        }
                        return true;
                    }
                    lastFallbackChar = null;
                    ensureNativeInput();
                    syncNativeFocusIfNeeded(false);
                    String before = nativeInput.getText();
                    boolean handled = false;
                    try {
                        handled = nativeInput.charTyped(input);
                    } catch (Throwable ignored) {}
                    if (!handled && nativeInput.getText().equals(before)) {
                        appendToFocusedInput(ch);
                    }
                    return true;
                }
            }
        }
        return super.charTyped(input);
    }

    private boolean isPhysicalKeyDown(int key) {
        if (this.client == null || this.client.getWindow() == null) return false;
        try {
            return InputUtil.isKeyPressed(this.client.getWindow(), key);
        } catch (Throwable ignored) {
            return false;
        }
    }

    private boolean isPhysicalShiftDown() {
        return isPhysicalKeyDown(GLFW.GLFW_KEY_LEFT_SHIFT) || isPhysicalKeyDown(GLFW.GLFW_KEY_RIGHT_SHIFT);
    }

    private boolean isPhysicalCtrlDown() {
        return isPhysicalKeyDown(GLFW.GLFW_KEY_LEFT_CONTROL) || isPhysicalKeyDown(GLFW.GLFW_KEY_RIGHT_CONTROL);
    }

    private boolean isPhysicalAltDown() {
        return isPhysicalKeyDown(GLFW.GLFW_KEY_LEFT_ALT) || isPhysicalKeyDown(GLFW.GLFW_KEY_RIGHT_ALT);
    }

    private void markKeyEventHandled(int key) {
        long now = System.currentTimeMillis();
        lastKeyEventMs = now;
        int idx = UiWidgets.pollKeyIndex(key);
        if (idx >= 0) {
            pollPrevDown[idx] = true;
            lastEventForKeyMs[idx] = now;
        }
    }

    private void pollTextInputFallback() {
        int target = currentInputTarget();
        if (target == 0) {
            pollInitialized = false;
            lastPolledTarget = 0;
            prevBackspaceDown = false;
            return;
        }
        if (this.client == null || this.client.getWindow() == null) return;
        int[] keys = UiWidgets.POLL_PRINTABLE_KEYS;
        if (!pollInitialized || lastPolledTarget != target) {
            for (int i = 0; i < keys.length; i++) {
                pollPrevDown[i] = isPhysicalKeyDown(keys[i]);
            }
            prevBackspaceDown = isPhysicalKeyDown(GLFW.GLFW_KEY_BACKSPACE);
            nextBackspaceRepeatMs = 0L;
            lastPolledTarget = target;
            pollInitialized = true;
            return;
        }
        long now = System.currentTimeMillis();
        boolean ctrl = isPhysicalCtrlDown();
        boolean alt = isPhysicalAltDown();
        boolean shift = isPhysicalShiftDown();

        boolean bsDown = isPhysicalKeyDown(GLFW.GLFW_KEY_BACKSPACE);
        if (bsDown && (now - lastBackspaceEventMs) > 140L) {
            if (!prevBackspaceDown) {
                applyFocusedBackspace(ctrl);
                nextBackspaceRepeatMs = now + 380L;
            } else if (now >= nextBackspaceRepeatMs) {
                applyFocusedBackspace(ctrl);
                nextBackspaceRepeatMs = now + 60L;
            }
        }
        prevBackspaceDown = bsDown;

        for (int i = 0; i < keys.length; i++) {
            int k = keys[i];
            boolean down = isPhysicalKeyDown(k);
            if (down && !pollPrevDown[i]) {
                pollPrevDown[i] = true;
                if (!ctrl && !alt && (now - lastEventForKeyMs[i]) > 220L && (now - lastCharEventMs) > 120L) {
                    String mapped = UiWidgets.mapKeyToFallbackChar(k, shift, false);
                    if (mapped != null && !mapped.isEmpty()) {
                        if (target == 1 && sanitizeHex(mapped).isEmpty()) continue;
                        appendToFocusedInput(mapped);
                        lastFallbackChar = mapped;
                        lastFallbackTarget = target;
                        lastFallbackMs = now;
                    }
                }
            } else if (!down) {
                pollPrevDown[i] = false;
            }
        }
    }

    private void applyFocusedBackspace(boolean ctrl) {
        int target = currentInputTarget();
        if (colorPickerOpen && colorPickerHexFocused) {
            colorPickerHexInput = ctrl ? "#" : (colorPickerHexInput.length() <= 1 ? "#" : colorPickerHexInput.substring(0, colorPickerHexInput.length() - 1));
            applyHexInputToPicker(colorPickerHexInput);
        } else if (renamingProfile != null) {
            renameBuffer = ctrl ? "" : (renameBuffer.isEmpty() ? "" : renameBuffer.substring(0, renameBuffer.length() - 1));
        } else if (creatingProfile) {
            newProfileName = ctrl ? "" : (newProfileName.isEmpty() ? "" : newProfileName.substring(0, newProfileName.length() - 1));
        } else if (searchFocused) {
            searchQuery = ctrl ? "" : (searchQuery.isEmpty() ? "" : searchQuery.substring(0, searchQuery.length() - 1));
            scrollOffset = 0;
            markFilterDirty();
        }
        syncNativeValueFromField(target);
    }

    private int currentInputTarget() {
        if (colorPickerOpen && colorPickerHexFocused) return 1;
        if (renamingProfile != null) return 2;
        if (creatingProfile) return 3;
        if (searchFocused) return 5;
        return 0;
    }

    private void tryAppendFallbackChar(int key, int scancode, boolean shift, boolean caps) {
        markKeyEventHandled(key);
        String mapped = UiWidgets.mapKeyToFallbackChar(key, shift, caps);
        if ((mapped == null || mapped.isEmpty()) && (key != GLFW.GLFW_KEY_UNKNOWN || scancode > 0)) {
            try {
                String kn = GLFW.glfwGetKeyName(key, scancode);
                if (kn != null && !kn.isEmpty()) {
                    mapped = (shift ^ caps) ? kn.toUpperCase(Locale.ROOT) : kn;
                }
            } catch (Throwable ignored) {}
        }
        if (mapped == null || mapped.isEmpty()) return;
        int target = currentInputTarget();
        if (target == 0) return;
        if (target == 1 && sanitizeHex(mapped).isEmpty()) return;
        appendToFocusedInput(mapped);
        lastFallbackChar = mapped;
        lastFallbackTarget = target;
        lastFallbackMs = System.currentTimeMillis();
    }

    private void replaceLastInFocusedInput(String ch) {
        if (ch == null || ch.isEmpty()) return;
        int target = currentInputTarget();
        if (colorPickerOpen && colorPickerHexFocused) {
            String hexOnly = sanitizeHex(ch);
            if (!hexOnly.isEmpty() && colorPickerHexInput.length() > 1) {
                colorPickerHexInput = "#" + clampLen(colorPickerHexInput.substring(1, colorPickerHexInput.length() - 1) + hexOnly, 6);
                applyHexInputToPicker(colorPickerHexInput);
            }
            syncNativeValueFromField(target);
            return;
        }
        if (renamingProfile != null) {
            if (!renameBuffer.isEmpty()) {
                renameBuffer = clampLen(renameBuffer.substring(0, renameBuffer.length() - 1) + ch, 20);
            }
        } else if (creatingProfile) {
            if (!newProfileName.isEmpty()) {
                newProfileName = clampLen(newProfileName.substring(0, newProfileName.length() - 1) + ch, 20);
            }
        } else if (searchFocused) {
            if (!searchQuery.isEmpty()) {
                searchQuery = clampLen(searchQuery.substring(0, searchQuery.length() - 1) + ch, 24);
                scrollOffset = 0;
                markFilterDirty();
            }
        }
        syncNativeValueFromField(target);
    }

    private boolean hasActiveTextInput() {
        return currentInputTarget() != 0;
    }

    private void appendToFocusedInput(String ch) {
        if (ch == null || ch.isEmpty()) return;
        int target = currentInputTarget();
        if (colorPickerOpen && colorPickerHexFocused) {
            String hexOnly = sanitizeHex(ch);
            if (!hexOnly.isEmpty()) {
                String base = colorPickerHexInput.startsWith("#") ? colorPickerHexInput.substring(1) : colorPickerHexInput;
                if (base.length() < 6) {
                    colorPickerHexInput = "#" + clampLen(base + hexOnly, 6);
                    applyHexInputToPicker(colorPickerHexInput);
                }
            }
            syncNativeValueFromField(target);
            return;
        }
        if (renamingProfile != null) {
            if (renameBuffer.length() < 20) renameBuffer = clampLen(renameBuffer + ch, 20);
        } else if (creatingProfile) {
            if (newProfileName.length() < 20) newProfileName = clampLen(newProfileName + ch, 20);
        } else if (searchFocused) {
            if (searchQuery.length() < 24) {
                searchQuery = clampLen(searchQuery + ch, 24);
                scrollOffset = 0;
                markFilterDirty();
            }
        }
        syncNativeValueFromField(target);
    }

    private String readClipboardClean() {
        if (this.client == null || this.client.keyboard == null) return "";
        String clip = this.client.keyboard.getClipboard();
        if (clip == null || clip.isEmpty()) return "";
        return clip.replaceAll("[\\r\\n]+", " ").trim();
    }

    private static String clampLen(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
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
        if (sliderId >= 10) {
            applyPresetSlider(sliderId, mouseX);
            return;
        }
        if (optionsHudElement == null) return;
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

    private void applyPresetSlider(int sliderId, double mouseX) {
        double t = Math.max(0.0, Math.min(1.0, (mouseX - sliderDragX) / Math.max(1.0, sliderDragW)));
        PresetState ps = PRESET_STATES[selectedPresetIdx];
        switch (sliderId) {
            case 10 -> ps.bgOpacity = (float) t;
            case 11 -> ps.cornerRadius = (int) Math.round(t * 8.0);
        }
    }

    // --- Custom HSV + Hex Color Picker Modal ---

    private int[] getColorPickerBounds() {
        int pw = 236;
        int ph = 216;
        int px = (this.width - pw) / 2;
        int py = (this.height - ph) / 2;
        int svX = px + 12;
        int svY = py + 28;
        int svW = 184;
        int svH = 98;
        int hueX = svX + svW + 8;
        int hueY = svY;
        int hueW = 20;
        int hueH = svH;
        int hexX = px + 42;
        int hexY = svY + svH + 10;
        int hexW = 74;
        int hexH = 18;
        int presetY = hexY + 26;
        int btnY = py + ph - 26;
        int btnW = (pw - 32) / 2;
        int cancelX = px + 12;
        int doneX = cancelX + btnW + 8;
        return new int[]{px, py, pw, ph, svX, svY, svW, svH, hueX, hueY, hueW, hueH, hexX, hexY, hexW, hexH, presetY, btnY, cancelX, doneX, btnW};
    }

    private void openColorPicker(String title, int initialArgb, IntConsumer onApply) {
        this.colorPickerOpen = true;
        this.colorPickerTitle = (title == null || title.isEmpty()) ? "Custom Color" : title;
        this.colorPickerOriginal = initialArgb | 0xFF000000;
        this.colorPickerApply = onApply;
        this.colorPickerHexFocused = false;
        this.colorPickerDragMode = 0;
        this.searchFocused = false;
        this.creatingProfile = false;
        this.renamingProfile = null;
        this.listeningKeybind = null;
        float[] hsv = rgbToHsv(this.colorPickerOriginal);
        this.colorPickerHue = hsv[0];
        this.colorPickerSat = hsv[1];
        this.colorPickerVal = hsv[2];
        this.colorPickerHexInput = formatHex(this.colorPickerOriginal);
    }

    private void closeColorPicker(boolean revert) {
        if (revert && colorPickerApply != null) {
            colorPickerApply.accept(colorPickerOriginal);
        }
        colorPickerOpen = false;
        colorPickerHexFocused = false;
        colorPickerDragMode = 0;
        colorPickerApply = null;
        ConfigManager.getInstance().save();
    }

    private int currentPickerColor() {
        return hsvToRgb(colorPickerHue, colorPickerSat, colorPickerVal);
    }

    private void pushPickerColor() {
        int col = currentPickerColor();
        colorPickerHexInput = formatHex(col);
        if (colorPickerApply != null) {
            colorPickerApply.accept(col);
        }
    }

    private void renderColorPickerModal(DrawContext ctx, int mouseX, int mouseY, int accent, boolean lowDetail) {
        // Translucent dark backdrop so picker clearly floats above everything
        ctx.fill(0, 0, this.width, this.height, 0x8C000000);

        int[] b = getColorPickerBounds();
        int px = b[0], py = b[1], pw = b[2], ph = b[3];
        int svX = b[4], svY = b[5], svW = b[6], svH = b[7];
        int hueX = b[8], hueY = b[9], hueW = b[10], hueH = b[11];
        int hexX = b[12], hexY = b[13], hexW = b[14], hexH = b[15];
        int presetY = b[16], btnY = b[17], cancelX = b[18], doneX = b[19], btnW = b[20];

        RenderUtils.drawCardBox(ctx, px, py, pw, ph, 6, 0xEC0E0E12, UiWidgets.BORDER_STRONG, lowDetail);

        // Header + close button
        UiWidgets.drawSmoothBold(ctx, this.textRenderer,
                UiWidgets.cachedTrimSmooth(this.textRenderer, colorPickerTitle, pw - 42),
                px + 12, py + 10, UiWidgets.TEXT_PRIMARY, false);
        int closeX = px + pw - 24;
        int closeY = py + 7;
        boolean closeHov = UiWidgets.hit(mouseX, mouseY, closeX, closeY, 16, 16);
        RenderUtils.drawCardBox(ctx, closeX, closeY, 16, 16, 3,
                closeHov ? UiWidgets.BTN_DANGER : 0x22FFFFFF, UiWidgets.BORDER_SUBTLE, lowDetail);
        UiWidgets.drawCloseIcon(ctx, closeX + 8, closeY + 8, UiWidgets.TEXT_SECONDARY);

        // 2D Saturation / Value gradient box
        int cols = 23;
        int rows = 14;
        for (int r = 0; r < rows; r++) {
            int y0 = svY + (r * svH) / rows;
            int y1 = svY + ((r + 1) * svH) / rows;
            float val = 1f - (r + 0.5f) / rows;
            for (int c = 0; c < cols; c++) {
                int x0 = svX + (c * svW) / cols;
                int x1 = svX + ((c + 1) * svW) / cols;
                float sat = (c + 0.5f) / cols;
                ctx.fill(x0, y0, x1, y1, hsvToRgb(colorPickerHue, sat, val));
            }
        }
        RenderUtils.drawRoundedOutline(ctx, svX - 1, svY - 1, svW + 2, svH + 2, 2, 0x55FFFFFF);

        // SV selector indicator
        int selX = svX + Math.round(colorPickerSat * (svW - 1));
        int selY = svY + Math.round((1f - colorPickerVal) * (svH - 1));
        ctx.fill(selX - 4, selY - 4, selX + 5, selY + 5, 0xFF000000);
        ctx.fill(selX - 3, selY - 3, selX + 4, selY + 4, 0xFFFFFFFF);
        ctx.fill(selX - 2, selY - 2, selX + 3, selY + 3, currentPickerColor());

        // Vertical Hue rainbow bar
        int hBands = 28;
        for (int i = 0; i < hBands; i++) {
            int y0 = hueY + (i * hueH) / hBands;
            int y1 = hueY + ((i + 1) * hueH) / hBands;
            float h = (i + 0.5f) / hBands * 360f;
            ctx.fill(hueX, y0, hueX + hueW, y1, hsvToRgb(h, 1f, 1f));
        }
        RenderUtils.drawRoundedOutline(ctx, hueX - 1, hueY - 1, hueW + 2, hueH + 2, 2, 0x55FFFFFF);

        // Hue indicator line
        int hueIndY = hueY + Math.round((colorPickerHue / 360f) * (hueH - 1));
        ctx.fill(hueX - 2, hueIndY - 2, hueX + hueW + 2, hueIndY + 2, 0xFF000000);
        ctx.fill(hueX - 1, hueIndY - 1, hueX + hueW + 1, hueIndY + 1, 0xFFFFFFFF);

        // Live preview swatch + hex input + RGB values
        int active = currentPickerColor();
        RenderUtils.drawRoundedRect(ctx, px + 12, hexY, 24, hexH, 3, active);
        RenderUtils.drawRoundedOutline(ctx, px + 12, hexY, 24, hexH, 3, 0x88FFFFFF);

        boolean blink = colorPickerHexFocused && ((System.currentTimeMillis() / 500L) & 1L) == 0L;
        RenderUtils.drawCardBox(ctx, hexX, hexY, hexW, hexH, 3, UiWidgets.BG_INPUT,
                colorPickerHexFocused ? accent : UiWidgets.BORDER_STRONG, lowDetail);
        UiWidgets.drawSmooth(ctx, this.textRenderer,
                colorPickerHexInput + (blink ? "|" : ""),
                hexX + 6, hexY + 5, UiWidgets.TEXT_PRIMARY, false);

        int rVal = (active >>> 16) & 0xFF;
        int gVal = (active >>> 8) & 0xFF;
        int bVal = active & 0xFF;
        String rgbText = rVal + ", " + gVal + ", " + bVal;
        UiWidgets.drawSmooth(ctx, this.textRenderer, rgbText,
                hexX + hexW + 8, hexY + 5, UiWidgets.TEXT_SECONDARY, false);

        // Quick preset swatches inside modal
        int pCount = ColorSetting.PALETTE_PRESETS.length;
        int pGap = 6;
        int pSize = (pw - 24 - pGap * (pCount - 1)) / pCount;
        for (int i = 0; i < pCount; i++) {
            int sx = px + 12 + i * (pSize + pGap);
            int pCol = ColorSetting.PALETTE_PRESETS[i];
            RenderUtils.drawRoundedRect(ctx, sx, presetY, pSize, 14, 3, pCol);
            RenderUtils.drawRoundedOutline(ctx, sx, presetY, pSize, 14, 3,
                    (active & 0xFFFFFF) == (pCol & 0xFFFFFF) ? 0xFFFFFFFF : 0x55FFFFFF);
        }

        // Cancel & Done buttons
        boolean cancelHov = UiWidgets.hit(mouseX, mouseY, cancelX, btnY, btnW, 18);
        boolean doneHov = UiWidgets.hit(mouseX, mouseY, doneX, btnY, btnW, 18);
        UiWidgets.drawButton(ctx, this.textRenderer, cancelX, btnY, btnW, 18, "CANCEL",
                cancelHov ? 0xFF333B4A : 0xFF232833, UiWidgets.BORDER_SUBTLE, UiWidgets.TEXT_SECONDARY);
        UiWidgets.drawButton(ctx, this.textRenderer, doneX, btnY, btnW, 18, "DONE",
                doneHov ? UiWidgets.BTN_ENABLED_HOVER : UiWidgets.BTN_ENABLED,
                doneHov ? 0xFF6EE7B7 : 0xFF059669, 0xFFFFFFFF);
    }

    private boolean handleColorPickerClick(double mx, double my, int button) {
        if (button != 0) return true;
        int[] b = getColorPickerBounds();
        int px = b[0], py = b[1], pw = b[2], ph = b[3];
        int svX = b[4], svY = b[5], svW = b[6], svH = b[7];
        int hueX = b[8], hueY = b[9], hueW = b[10], hueH = b[11];
        int hexX = b[12], hexY = b[13], hexW = b[14], hexH = b[15];
        int presetY = b[16], btnY = b[17], cancelX = b[18], doneX = b[19], btnW = b[20];

        // Click outside modal closes & saves
        if (!UiWidgets.hit(mx, my, px, py, pw, ph)) {
            closeColorPicker(false);
            return true;
        }
        // Top-right close X reverts
        if (UiWidgets.hit(mx, my, px + pw - 24, py + 7, 16, 16)) {
            closeColorPicker(true);
            return true;
        }
        // Cancel button reverts
        if (UiWidgets.hit(mx, my, cancelX, btnY, btnW, 18)) {
            closeColorPicker(true);
            return true;
        }
        // Done button applies & saves
        if (UiWidgets.hit(mx, my, doneX, btnY, btnW, 18)) {
            applyHexInputToPicker(colorPickerHexInput);
            closeColorPicker(false);
            return true;
        }
        // SV Box
        if (UiWidgets.hit(mx, my, svX, svY, svW, svH)) {
            colorPickerHexFocused = false;
            colorPickerDragMode = 1;
            updateColorPickerDrag(mx, my);
            return true;
        }
        // Hue Bar
        if (UiWidgets.hit(mx, my, hueX, hueY, hueW, hueH)) {
            colorPickerHexFocused = false;
            colorPickerDragMode = 2;
            updateColorPickerDrag(mx, my);
            return true;
        }
        // Hex Input
        if (UiWidgets.hit(mx, my, hexX, hexY, hexW, hexH)) {
            colorPickerHexFocused = true;
            syncNativeFocusIfNeeded(true);
            return true;
        }
        colorPickerHexFocused = false;
        syncNativeFocusIfNeeded(true);

        // Preset row inside modal
        int pCount = ColorSetting.PALETTE_PRESETS.length;
        int pGap = 6;
        int pSize = (pw - 24 - pGap * (pCount - 1)) / pCount;
        for (int i = 0; i < pCount; i++) {
            int sx = px + 12 + i * (pSize + pGap);
            if (UiWidgets.hit(mx, my, sx, presetY, pSize, 14)) {
                int pCol = ColorSetting.PALETTE_PRESETS[i];
                float[] hsv = rgbToHsv(pCol);
                colorPickerHue = hsv[0];
                colorPickerSat = hsv[1];
                colorPickerVal = hsv[2];
                colorPickerHexInput = formatHex(pCol);
                if (colorPickerApply != null) colorPickerApply.accept(pCol);
                return true;
            }
        }
        return true;
    }

    private void updateColorPickerDrag(double mx, double my) {
        int[] b = getColorPickerBounds();
        int svX = b[4], svY = b[5], svW = b[6], svH = b[7];
        int hueY = b[9], hueH = b[11];
        if (colorPickerDragMode == 1) {
            colorPickerSat = (float) Math.max(0.0, Math.min(1.0, (mx - svX) / Math.max(1.0, svW - 1)));
            colorPickerVal = (float) Math.max(0.0, Math.min(1.0, 1.0 - (my - svY) / Math.max(1.0, svH - 1)));
            pushPickerColor();
        } else if (colorPickerDragMode == 2) {
            double t = Math.max(0.0, Math.min(0.999, (my - hueY) / Math.max(1.0, hueH - 1)));
            colorPickerHue = (float) (t * 360.0);
            pushPickerColor();
        }
    }

    private void applyHexInputToPicker(String raw) {
        String clean = sanitizeHex(raw);
        if (clean.length() == 6) {
            try {
                int rgb = Integer.parseInt(clean, 16) | 0xFF000000;
                float[] hsv = rgbToHsv(rgb);
                colorPickerHue = hsv[0];
                colorPickerSat = hsv[1];
                colorPickerVal = hsv[2];
                if (colorPickerApply != null) colorPickerApply.accept(rgb);
            } catch (NumberFormatException ignored) {}
        }
    }

    private static String sanitizeHex(String s) {
        if (s == null) return "";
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

    private static float[] rgbToHsv(int argb) {
        float r = ((argb >>> 16) & 0xFF) / 255f;
        float g = ((argb >>> 8) & 0xFF) / 255f;
        float b = (argb & 0xFF) / 255f;
        float max = Math.max(r, Math.max(g, b));
        float min = Math.min(r, Math.min(g, b));
        float d = max - min;
        float h = 0f;
        if (d > 1e-6f) {
            if (max == r) {
                h = 60f * (((g - b) / d) % 6f);
            } else if (max == g) {
                h = 60f * (((b - r) / d) + 2f);
            } else {
                h = 60f * (((r - g) / d) + 4f);
            }
            if (h < 0f) h += 360f;
        }
        float s = max <= 1e-6f ? 0f : (d / max);
        return new float[]{h, s, max};
    }

    private static int hsvToRgb(float h, float s, float v) {
        h = ((h % 360f) + 360f) % 360f;
        s = Math.max(0f, Math.min(1f, s));
        v = Math.max(0f, Math.min(1f, v));
        float c = v * s;
        float x = c * (1f - Math.abs(((h / 60f) % 2f) - 1f));
        float m = v - c;
        float rf, gf, bf;
        if (h < 60f) { rf = c; gf = x; bf = 0f; }
        else if (h < 120f) { rf = x; gf = c; bf = 0f; }
        else if (h < 180f) { rf = 0f; gf = c; bf = x; }
        else if (h < 240f) { rf = 0f; gf = x; bf = c; }
        else if (h < 300f) { rf = x; gf = 0f; bf = c; }
        else { rf = c; gf = 0f; bf = x; }
        int ri = Math.max(0, Math.min(255, Math.round((rf + m) * 255f)));
        int gi = Math.max(0, Math.min(255, Math.round((gf + m) * 255f)));
        int bi = Math.max(0, Math.min(255, Math.round((bf + m) * 255f)));
        return 0xFF000000 | (ri << 16) | (gi << 8) | bi;
    }
}
