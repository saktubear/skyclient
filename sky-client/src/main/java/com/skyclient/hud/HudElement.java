package com.skyclient.hud;

import com.google.gson.JsonObject;
import com.skyclient.core.ConfigManager;
import com.skyclient.core.Module;
import com.skyclient.core.ModuleManager;
import com.skyclient.gui.RenderUtils;
import com.skyclient.modules.performance.PerformanceModeModule;
import com.skyclient.modules.settings.ClientThemeModule;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;

/**
 * Base class for all modular, draggable, event-driven cached HUD elements.
 * Coordinates are stored as normalized [0..1] screen anchors so layouts survive resolution changes.
 */
public abstract class HudElement {
    private final String id;
    private final String displayName;
    private final String moduleId;

    // Default layout
    private final double defaultAnchorX;
    private final double defaultAnchorY;
    private final boolean defaultVisible;
    private float defaultScaleX = 1.0f;
    private float defaultScaleY = 1.0f;
    private float defaultBgOpacity = 0.48f;
    private int defaultCornerRadius = 4;
    private HudAlignment defaultAlignment = HudAlignment.LEFT;

    // Active layout & style
    private double anchorX;
    private double anchorY;
    private float scaleX = 1.0f;
    private float scaleY = 1.0f;
    private float textSize = 1.0f;
    private float opacity = 1.0f;
    private boolean showBackground = true;
    private int backgroundColor = 0xFF09090C;
    private boolean useThemeBackground = false;
    private float backgroundOpacity = 0.55f;
    private boolean showBorder = false;
    private int borderColor = 0xFF5B8DEF;
    private float borderOpacity = 0.85f;
    private int cornerRadius = 4;
    private int paddingX = 5;
    private int paddingY = 3;
    private boolean textShadow = true;
    private int textColor = 0xFFFFFFFF;
    private boolean useThemeColor = false;
    private boolean visible;
    private HudAlignment alignment = HudAlignment.LEFT;
    private HudFontStyle fontStyle = HudFontStyle.SHADOW;

    // Lazy cached module references to avoid repeated lookups during per-frame rendering
    private Module cachedModule = null;
    private boolean moduleLookupDone = false;
    private ClientThemeModule cachedTheme = null;
    private PerformanceModeModule cachedPerf = null;

    // Caching state (event-driven + throttled refresh)
    protected boolean dirty = true;
    protected long lastRefreshMs = 0L;
    protected int cachedWidth = 60;
    protected int cachedHeight = 14;
    protected String cachedText = "";

    protected HudElement(String id, String displayName, String moduleId, double defaultAnchorX, double defaultAnchorY, boolean defaultVisible) {
        this.id = id;
        this.displayName = displayName;
        this.moduleId = moduleId;
        this.defaultAnchorX = defaultAnchorX;
        this.defaultAnchorY = defaultAnchorY;
        this.defaultVisible = defaultVisible;
        this.anchorX = defaultAnchorX;
        this.anchorY = defaultAnchorY;
        this.visible = defaultVisible;
    }

    protected void configureDefaults(float scaleX, float scaleY, float bgOpacity, int cornerRadius, HudAlignment alignment) {
        this.defaultScaleX = scaleX;
        this.defaultScaleY = scaleY;
        this.defaultBgOpacity = bgOpacity;
        this.defaultCornerRadius = cornerRadius;
        this.defaultAlignment = alignment;
        this.scaleX = scaleX;
        this.scaleY = scaleY;
        this.backgroundOpacity = bgOpacity;
        this.cornerRadius = cornerRadius;
        this.alignment = alignment;
    }

    public String getId() {
        return id;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getModuleId() {
        return moduleId;
    }

    public boolean isModuleEnabled() {
        if (!moduleLookupDone) {
            cachedModule = ModuleManager.getInstance().getById(moduleId);
            if (cachedModule != null) {
                moduleLookupDone = true;
            }
        }
        return cachedModule == null || cachedModule.isEnabled();
    }

    private ClientThemeModule getThemeModule() {
        if (cachedTheme == null) {
            cachedTheme = ModuleManager.getInstance().get(ClientThemeModule.class);
        }
        return cachedTheme;
    }

    private PerformanceModeModule getPerfModule() {
        if (cachedPerf == null) {
            cachedPerf = ModuleManager.getInstance().get(PerformanceModeModule.class);
        }
        return cachedPerf;
    }

    public boolean shouldRender() {
        return visible && isModuleEnabled();
    }

    public void markDirty() {
        this.dirty = true;
    }

    public double getAnchorX() {
        return anchorX;
    }

    public double getAnchorY() {
        return anchorY;
    }

    public void setAnchor(double ax, double ay) {
        this.anchorX = Math.max(0.0, Math.min(1.0, ax));
        this.anchorY = Math.max(0.0, Math.min(1.0, ay));
        ConfigManager.getInstance().markDirty();
    }

    public float getScaleX() {
        return scaleX;
    }

    public void setScaleX(float scaleX) {
        this.scaleX = Math.max(0.5f, Math.min(2.5f, scaleX));
        ConfigManager.getInstance().markDirty();
    }

    public float getScaleY() {
        return scaleY;
    }

    public void setScaleY(float scaleY) {
        this.scaleY = Math.max(0.5f, Math.min(2.5f, scaleY));
        ConfigManager.getInstance().markDirty();
    }

    public float getTextSize() {
        return textSize;
    }

    public void setTextSize(float textSize) {
        this.textSize = Math.max(0.6f, Math.min(2.0f, textSize));
        this.dirty = true;
        ConfigManager.getInstance().markDirty();
    }

    public float getOpacity() {
        return opacity;
    }

    public void setOpacity(float opacity) {
        this.opacity = Math.max(0.1f, Math.min(1.0f, opacity));
        ConfigManager.getInstance().markDirty();
    }

    public boolean isShowBackground() {
        return showBackground;
    }

    public void setShowBackground(boolean showBackground) {
        this.showBackground = showBackground;
        ConfigManager.getInstance().markDirty();
    }

    public int getBackgroundColor() {
        return backgroundColor;
    }

    public void setBackgroundColor(int backgroundColor) {
        this.backgroundColor = backgroundColor;
        this.useThemeBackground = false;
        ConfigManager.getInstance().markDirty();
    }

    public boolean isUseThemeBackground() {
        return useThemeBackground;
    }

    public void setUseThemeBackground(boolean useThemeBackground) {
        this.useThemeBackground = useThemeBackground;
        ConfigManager.getInstance().markDirty();
    }

    public float getBackgroundOpacity() {
        return backgroundOpacity;
    }

    public void setBackgroundOpacity(float backgroundOpacity) {
        this.backgroundOpacity = Math.max(0.0f, Math.min(1.0f, backgroundOpacity));
        ConfigManager.getInstance().markDirty();
    }

    public boolean isShowBorder() {
        return showBorder;
    }

    public void setShowBorder(boolean showBorder) {
        this.showBorder = showBorder;
        ConfigManager.getInstance().markDirty();
    }

    public int getBorderColor() {
        return borderColor;
    }

    public void setBorderColor(int borderColor) {
        this.borderColor = borderColor;
        ConfigManager.getInstance().markDirty();
    }

    public float getBorderOpacity() {
        return borderOpacity;
    }

    public void setBorderOpacity(float borderOpacity) {
        this.borderOpacity = Math.max(0.1f, Math.min(1.0f, borderOpacity));
        ConfigManager.getInstance().markDirty();
    }

    public int getPaddingX() {
        return paddingX;
    }

    public void setPaddingX(int paddingX) {
        this.paddingX = Math.max(2, Math.min(14, paddingX));
        this.dirty = true;
        ConfigManager.getInstance().markDirty();
    }

    public int getPaddingY() {
        return paddingY;
    }

    public void setPaddingY(int paddingY) {
        this.paddingY = Math.max(1, Math.min(10, paddingY));
        this.dirty = true;
        ConfigManager.getInstance().markDirty();
    }

    public boolean isTextShadow() {
        return textShadow;
    }

    public void setTextShadow(boolean textShadow) {
        this.textShadow = textShadow;
        ConfigManager.getInstance().markDirty();
    }

    public void applyQuickStyle(String preset) {
        if (preset == null) return;
        switch (preset) {
            case "GLASS" -> {
                showBackground = true;
                backgroundColor = 0xFF14161B;
                useThemeBackground = false;
                backgroundOpacity = 0.56f;
                showBorder = true;
                borderColor = 0xFFFFFFFF;
                borderOpacity = 0.22f;
                cornerRadius = 5;
            }
            case "SOLID" -> {
                showBackground = true;
                backgroundColor = 0xFF0B0D11;
                useThemeBackground = false;
                backgroundOpacity = 0.90f;
                showBorder = true;
                borderColor = 0xFF5B8DEF;
                borderOpacity = 0.70f;
                cornerRadius = 4;
            }
            case "MINIMAL" -> {
                showBackground = false;
                backgroundOpacity = 0.0f;
                showBorder = false;
                cornerRadius = 0;
                textShadow = true;
            }
            case "OUTLINE" -> {
                showBackground = true;
                backgroundColor = 0xFF111318;
                useThemeBackground = false;
                backgroundOpacity = 0.30f;
                showBorder = true;
                borderColor = 0xFF00B86B;
                borderOpacity = 0.90f;
                cornerRadius = 6;
            }
        }
        this.dirty = true;
        ConfigManager.getInstance().markDirty();
    }

    public void copyStyleFrom(HudElement other) {
        if (other == null || other == this) return;
        this.opacity = other.opacity;
        this.showBackground = other.showBackground;
        this.backgroundColor = other.backgroundColor;
        this.useThemeBackground = other.useThemeBackground;
        this.backgroundOpacity = other.backgroundOpacity;
        this.showBorder = other.showBorder;
        this.borderColor = other.borderColor;
        this.borderOpacity = other.borderOpacity;
        this.cornerRadius = other.cornerRadius;
        this.paddingX = other.paddingX;
        this.paddingY = other.paddingY;
        this.textColor = other.textColor;
        this.useThemeColor = other.useThemeColor;
        this.textShadow = other.textShadow;
        this.alignment = other.alignment;
        this.fontStyle = other.fontStyle;
        this.dirty = true;
        ConfigManager.getInstance().markDirty();
    }

    public int getCornerRadius() {
        return cornerRadius;
    }

    public void setCornerRadius(int cornerRadius) {
        this.cornerRadius = Math.max(0, Math.min(8, cornerRadius));
        ConfigManager.getInstance().markDirty();
    }

    public int getTextColor() {
        return textColor;
    }

    public void setTextColor(int textColor) {
        this.textColor = textColor;
        this.useThemeColor = false;
        ConfigManager.getInstance().markDirty();
    }

    public boolean isUseThemeColor() {
        return useThemeColor;
    }

    public void setUseThemeColor(boolean useThemeColor) {
        this.useThemeColor = useThemeColor;
        ConfigManager.getInstance().markDirty();
    }

    public boolean isVisible() {
        return visible;
    }

    public void setVisible(boolean visible) {
        this.visible = visible;
        ConfigManager.getInstance().markDirty();
    }

    public HudAlignment getAlignment() {
        return alignment;
    }

    public void setAlignment(HudAlignment alignment) {
        this.alignment = alignment;
        ConfigManager.getInstance().markDirty();
    }

    public HudFontStyle getFontStyle() {
        return fontStyle;
    }

    public void setFontStyle(HudFontStyle fontStyle) {
        this.fontStyle = fontStyle;
        ConfigManager.getInstance().markDirty();
    }

    public void resetLayout() {
        this.anchorX = defaultAnchorX;
        this.anchorY = defaultAnchorY;
        this.scaleX = defaultScaleX;
        this.scaleY = defaultScaleY;
        this.textSize = 1.0f;
        this.opacity = 1.0f;
        this.showBackground = true;
        this.backgroundColor = 0xFF09090C;
        this.useThemeBackground = false;
        this.backgroundOpacity = defaultBgOpacity;
        this.showBorder = false;
        this.borderColor = 0xFF5B8DEF;
        this.borderOpacity = 0.85f;
        this.cornerRadius = defaultCornerRadius;
        this.paddingX = 5;
        this.paddingY = 3;
        this.textShadow = true;
        this.textColor = 0xFFFFFFFF;
        this.useThemeColor = false;
        this.visible = defaultVisible;
        this.alignment = defaultAlignment;
        this.fontStyle = HudFontStyle.SHADOW;
        this.dirty = true;
        ConfigManager.getInstance().markDirty();
    }

    public int getRenderX(int screenWidth) {
        int scaledW = Math.round(cachedWidth * scaleX);
        int maxX = Math.max(0, screenWidth - scaledW);
        return (int) Math.round(anchorX * maxX);
    }

    public int getRenderY(int screenHeight) {
        int scaledH = Math.round(cachedHeight * scaleY);
        int maxY = Math.max(0, screenHeight - scaledH);
        return (int) Math.round(anchorY * maxY);
    }

    public int getScaledWidth() {
        return Math.max(12, Math.round(cachedWidth * scaleX));
    }

    public int getScaledHeight() {
        return Math.max(10, Math.round(cachedHeight * scaleY));
    }

    public void setScreenPosition(int px, int py, int screenWidth, int screenHeight) {
        int maxX = Math.max(1, screenWidth - getScaledWidth());
        int maxY = Math.max(1, screenHeight - getScaledHeight());
        setAnchor((double) Math.max(0, Math.min(maxX, px)) / maxX, (double) Math.max(0, Math.min(maxY, py)) / maxY);
    }

    public void render(DrawContext ctx, MinecraftClient mc, boolean editorPreview) {
        long now = System.currentTimeMillis();
        long minInterval = getMinRefreshIntervalMs();
        if (!ignorePerfThrottle()) {
            PerformanceModeModule perf = getPerfModule();
            if (perf != null && perf.isEnabled()) {
                minInterval = Math.max(minInterval, perf.getHudRefreshIntervalMs());
            }
        }

        if (dirty || (minInterval > 0 && now - lastRefreshMs >= minInterval)) {
            refreshCache(mc, editorPreview);
            dirty = false;
            lastRefreshMs = now;
        }

        int screenW = ctx.getScaledWindowWidth();
        int screenH = ctx.getScaledWindowHeight();
        int rx = getRenderX(screenW);
        int ry = getRenderY(screenH);

        ctx.getMatrices().pushMatrix();
        try {
            ctx.getMatrices().translate(rx, ry);
            ctx.getMatrices().scale(scaleX, scaleY);
            drawCached(ctx, mc, editorPreview);
        } finally {
            ctx.getMatrices().popMatrix();
        }
    }

    protected long getMinRefreshIntervalMs() {
        return 0L; // 0 = purely event-driven unless overridden for clock/FPS/ping
    }

    protected boolean ignorePerfThrottle() {
        return false;
    }

    protected int resolveTextColor() {
        int base;
        if (useThemeColor) {
            ClientThemeModule theme = getThemeModule();
            base = theme != null ? theme.getActiveTheme().getTextColor() : 0xFFFFFFFF;
        } else {
            base = textColor;
        }
        return RenderUtils.withAlpha(base, opacity);
    }

    protected int resolveAccentColor() {
        ClientThemeModule theme = getThemeModule();
        int base = theme != null ? theme.getAccentColor() : 0xFF5B8DEF;
        return RenderUtils.withAlpha(base, opacity);
    }

    protected int resolveBackgroundColor() {
        if (!showBackground || backgroundOpacity <= 0.01f) return 0;
        int baseBg;
        if (useThemeBackground) {
            ClientThemeModule theme = getThemeModule();
            baseBg = theme != null ? theme.getActiveTheme().getHudBackground() : 0xB8111317;
        } else {
            baseBg = backgroundColor;
        }
        float combined = backgroundOpacity * opacity;
        return RenderUtils.withAlpha(baseBg, combined);
    }

    protected void drawElementFrame(DrawContext ctx) {
        int bg = resolveBackgroundColor();
        if ((bg >>> 24) > 0) {
            RenderUtils.drawRoundedRect(ctx, 0, 0, cachedWidth, cachedHeight, cornerRadius, bg);
        }
        if (showBorder) {
            RenderUtils.drawRoundedOutline(ctx, 0, 0, cachedWidth, cachedHeight, cornerRadius,
                    RenderUtils.withAlpha(borderColor, opacity * borderOpacity));
        }
    }

    protected boolean useDropShadow() {
        PerformanceModeModule perf = getPerfModule();
        if (perf != null && perf.isEnabled() && perf.shouldDisableTextShadows()) {
            return false;
        }
        return textShadow && fontStyle != HudFontStyle.CLEAN;
    }

    /**
     * Updates cached text and dimensions only when dirty or throttled timer expires.
     */
    protected abstract void refreshCache(MinecraftClient mc, boolean editorPreview);

    /**
     * Draws using cached values. Subclasses can override for multi-line / icon / bar layouts.
     */
    protected void drawCached(DrawContext ctx, MinecraftClient mc, boolean editorPreview) {
        TextRenderer tr = mc.textRenderer;
        drawElementFrame(ctx);
        drawScaledText(ctx, tr, cachedText, paddingX, paddingY, cachedWidth - paddingX * 2, resolveTextColor());
    }

    protected void drawScaledText(DrawContext ctx, TextRenderer tr, String text, int boxX, int boxY, int boxW, int color) {
        if (text == null || text.isEmpty()) return;
        boolean useSmooth = fontStyle == HudFontStyle.SMOOTH;
        int rawW = useSmooth ? com.skyclient.gui.UiWidgets.smoothWidth(tr, text) : tr.getWidth(text);
        int scaledW = Math.round(rawW * textSize);
        int offsetX = switch (alignment) {
            case LEFT -> 0;
            case CENTER -> Math.max(0, (boxW - scaledW) / 2);
            case RIGHT -> Math.max(0, boxW - scaledW);
        };
        if (Math.abs(textSize - 1.0f) < 0.02f) {
            if (useSmooth) {
                com.skyclient.gui.UiWidgets.drawSmooth(ctx, tr, text, boxX + offsetX, boxY, color, false);
            } else {
                ctx.drawText(tr, text, boxX + offsetX, boxY, color, useDropShadow());
            }
        } else {
            ctx.getMatrices().pushMatrix();
            try {
                ctx.getMatrices().translate(boxX + offsetX, boxY);
                ctx.getMatrices().scale(textSize, textSize);
                if (useSmooth) {
                    com.skyclient.gui.UiWidgets.drawSmooth(ctx, tr, text, 0, 0, color, false);
                } else {
                    ctx.drawText(tr, text, 0, 0, color, useDropShadow());
                }
            } finally {
                ctx.getMatrices().popMatrix();
            }
        }
    }

    public JsonObject toJson() {
        JsonObject obj = new JsonObject();
        obj.addProperty("anchorX", anchorX);
        obj.addProperty("anchorY", anchorY);
        obj.addProperty("scaleX", scaleX);
        obj.addProperty("scaleY", scaleY);
        obj.addProperty("textSize", textSize);
        obj.addProperty("opacity", opacity);
        obj.addProperty("showBackground", showBackground);
        obj.addProperty("backgroundColor", String.format("#%08X", backgroundColor));
        obj.addProperty("useThemeBackground", useThemeBackground);
        obj.addProperty("backgroundOpacity", backgroundOpacity);
        obj.addProperty("showBorder", showBorder);
        obj.addProperty("borderColor", String.format("#%08X", borderColor));
        obj.addProperty("borderOpacity", borderOpacity);
        obj.addProperty("cornerRadius", cornerRadius);
        obj.addProperty("paddingX", paddingX);
        obj.addProperty("paddingY", paddingY);
        obj.addProperty("textShadow", textShadow);
        obj.addProperty("textColor", String.format("#%08X", textColor));
        obj.addProperty("useThemeColor", useThemeColor);
        obj.addProperty("visible", visible);
        obj.addProperty("alignment", alignment.name());
        obj.addProperty("fontStyle", fontStyle.name());
        return obj;
    }

    public void fromJson(JsonObject obj) {
        if (obj.has("anchorX")) anchorX = Math.max(0, Math.min(1, obj.get("anchorX").getAsDouble()));
        if (obj.has("anchorY")) anchorY = Math.max(0, Math.min(1, obj.get("anchorY").getAsDouble()));
        if (obj.has("scaleX")) scaleX = Math.max(0.5f, Math.min(2.5f, obj.get("scaleX").getAsFloat()));
        if (obj.has("scaleY")) scaleY = Math.max(0.5f, Math.min(2.5f, obj.get("scaleY").getAsFloat()));
        if (obj.has("textSize")) textSize = Math.max(0.6f, Math.min(2.0f, obj.get("textSize").getAsFloat()));
        if (obj.has("opacity")) opacity = Math.max(0.1f, Math.min(1.0f, obj.get("opacity").getAsFloat()));
        if (obj.has("showBackground")) showBackground = obj.get("showBackground").getAsBoolean();
        if (obj.has("backgroundColor")) {
            try {
                String s = obj.get("backgroundColor").getAsString().replace("#", "");
                backgroundColor = (int) Long.parseLong(s, 16);
            } catch (Exception ignored) {}
        }
        if (obj.has("useThemeBackground")) useThemeBackground = obj.get("useThemeBackground").getAsBoolean();
        if (obj.has("backgroundOpacity")) backgroundOpacity = Math.max(0.0f, Math.min(1.0f, obj.get("backgroundOpacity").getAsFloat()));
        if (obj.has("showBorder")) showBorder = obj.get("showBorder").getAsBoolean();
        if (obj.has("borderColor")) {
            try {
                String s = obj.get("borderColor").getAsString().replace("#", "");
                borderColor = (int) Long.parseLong(s, 16);
            } catch (Exception ignored) {}
        }
        if (obj.has("borderOpacity")) borderOpacity = Math.max(0.1f, Math.min(1.0f, obj.get("borderOpacity").getAsFloat()));
        if (obj.has("cornerRadius")) cornerRadius = Math.max(0, Math.min(8, obj.get("cornerRadius").getAsInt()));
        if (obj.has("paddingX")) paddingX = Math.max(2, Math.min(14, obj.get("paddingX").getAsInt()));
        if (obj.has("paddingY")) paddingY = Math.max(1, Math.min(10, obj.get("paddingY").getAsInt()));
        if (obj.has("textShadow")) textShadow = obj.get("textShadow").getAsBoolean();
        if (obj.has("textColor")) {
            try {
                String s = obj.get("textColor").getAsString().replace("#", "");
                textColor = (int) Long.parseLong(s, 16);
            } catch (Exception ignored) {}
        }
        if (obj.has("useThemeColor")) useThemeColor = obj.get("useThemeColor").getAsBoolean();
        if (obj.has("visible")) visible = obj.get("visible").getAsBoolean();
        if (obj.has("alignment")) {
            try { alignment = HudAlignment.valueOf(obj.get("alignment").getAsString()); } catch (Exception ignored) {}
        }
        if (obj.has("fontStyle")) {
            try { fontStyle = HudFontStyle.valueOf(obj.get("fontStyle").getAsString()); } catch (Exception ignored) {}
        }
        this.dirty = true;
    }
}
