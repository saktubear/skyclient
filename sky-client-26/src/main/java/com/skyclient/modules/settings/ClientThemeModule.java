package com.skyclient.modules.settings;

import com.skyclient.core.ClientTheme;
import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.ColorSetting;
import com.skyclient.core.setting.EnumSetting;
import com.skyclient.core.setting.KeybindSetting;
import com.skyclient.core.setting.NumberSetting;
import com.mojang.blaze3d.platform.InputConstants;

public class ClientThemeModule extends Module {
    public final KeybindSetting menuKey = addSetting(new KeybindSetting("menuKey", "HUD Editor / Menu Key", "Key or mouse button to open Sky Client HUD Editor & Menu", InputConstants.KEY_RSHIFT));
    public final EnumSetting<ClientTheme> theme = addSetting(new EnumSetting<>("theme", "Theme", "Translucent OLED slate UI palette", ClientTheme.DARK_GLASS));
    public final ColorSetting accentOverride = addSetting(new ColorSetting("accent", "Accent Color", "Primary UI accent color", 0xFFFACC15));
    public final NumberSetting panelOpacity = addSetting(new NumberSetting("panelOpacity", "Menu Opacity", "Opacity of the Sky Client mod menu window", 0.90, 0.55, 1.0, 0.05, false, ""));
    public final NumberSetting animationSpeed = addSetting(new NumberSetting("animSpeed", "Animation Speed", "Transition speed multiplier for Sky Client menus", 1.0, 0.25, 2.5, 0.25, false, "x"));
    public final BooleanSetting compactGrid = addSetting(new BooleanSetting("compactGrid", "Compact Card Grid", "Use ultra-compact single-row mod tiles", false));
    public final BooleanSetting showCardBorders = addSetting(new BooleanSetting("cardBorders", "Card Borders", "Show crisp hairline borders around mod cards", true));
    public final BooleanSetting snapToGrid = addSetting(new BooleanSetting("snapGrid", "Snap to Grid", "Snap HUD elements to grid in the HUD Editor", true));
    public final BooleanSetting snapToEdges = addSetting(new BooleanSetting("snapEdges", "Edge & Center Snap", "Snap HUD elements to screen edges and centerlines", true));
    public final NumberSetting gridSize = addSetting(new NumberSetting("gridSize", "Grid Size", "Grid cell size in scaled pixels", 8.0, 4.0, 24.0, 2.0, true, "px"));

    public ClientThemeModule() {
        super("client_theme", "Sky Client Theme", "Customize OLED slate themes, accents, opacity, card density, and editor snapping.", ModuleCategory.SETTINGS, true);
    }

    @Override
    protected boolean supportsToggleKey() {
        return false;
    }

    public ClientTheme getActiveTheme() {
        return theme.getValue();
    }

    public int getAccentColor() {
        return accentOverride.getValue();
    }
}
