package com.skyclient.hud;

import com.skyclient.core.ConfigManager;
import com.skyclient.core.HudPreset;
import com.skyclient.core.Module;
import com.skyclient.core.ModuleManager;
import com.skyclient.gui.HudEditorScreen;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;

import java.util.*;

public final class HudManager {
    private static final HudManager INSTANCE = new HudManager();

    private final List<HudElement> elements = new ArrayList<>();
    private final Map<String, HudElement> byId = new LinkedHashMap<>();

    private HudManager() {}

    public static HudManager getInstance() {
        return INSTANCE;
    }

    public void register(HudElement element) {
        elements.add(element);
        byId.put(element.getId(), element);
    }

    public List<HudElement> getElements() {
        return Collections.unmodifiableList(elements);
    }

    public HudElement getById(String id) {
        return byId.get(id);
    }

    public HudElement findByModuleId(String moduleId) {
        for (HudElement el : elements) {
            if (el.getModuleId().equals(moduleId)) {
                return el;
            }
        }
        return null;
    }

    public void markAllDirty() {
        for (int i = 0, n = elements.size(); i < n; i++) {
            elements.get(i).markDirty();
        }
    }

    public void resetAllLayouts() {
        for (int i = 0, n = elements.size(); i < n; i++) {
            elements.get(i).resetLayout();
        }
        ConfigManager.getInstance().markDirty();
    }

    private final Set<String> loggedRenderErrors = new HashSet<>();

    public void renderHud(GuiGraphicsExtractor ctx) {
        Minecraft mc = Minecraft.getInstance();
        if (mc.gui.hud.isHidden()) return;
        if (mc.gui.screen() instanceof HudEditorScreen) return; // Editor renders its own interactive preview
        if (mc.player == null || mc.level == null) return;

        for (int i = 0, n = elements.size(); i < n; i++) {
            HudElement el = elements.get(i);
            if (el.shouldRender()) {
                try {
                    el.render(ctx, mc, false);
                } catch (Throwable t) {
                    if (loggedRenderErrors.add(el.getId())) {
                        com.skyclient.SkyClient26Mod.LOGGER.warn("HUD element '{}' threw during render", el.getId(), t);
                    }
                }
            }
        }
    }

    public void applyPreset(HudPreset preset) {
        for (Module m : ModuleManager.getInstance().getAll()) {
            m.resetToDefaults();
        }
        for (HudElement el : elements) {
            el.resetLayout();
        }
        markAllDirty();
        ConfigManager.getInstance().markDirty();
    }
}
