package com.skyclient;

import com.skyclient.core.ConfigManager;
import com.skyclient.core.KeybindManager;
import com.skyclient.core.ModuleManager;
import com.skyclient.hud.HudManager;
import com.skyclient.hud.elements.ComboHudElement;
import com.skyclient.hud.elements.ReachHudElement;
import com.skyclient.modules.general.ChatPositionModule;
import com.skyclient.modules.general.ScoreboardPositionModule;
import com.skyclient.modules.general.ScreenshotModule;
import com.skyclient.modules.general.ShulkerTooltipModule;
import com.skyclient.modules.general.TimeWeatherModule;
import com.skyclient.modules.hud.HudModuleBootstrap;
import com.skyclient.modules.hud.SaturationModule;
import com.skyclient.modules.performance.PerformanceModeModule;
import com.skyclient.modules.performance.UnfocusedFpsModule;
import com.skyclient.modules.pvp.*;
import com.skyclient.modules.settings.ClientThemeModule;
import com.skyclient.modules.visuals.*;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.item.v1.ItemTooltipCallback;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.fabricmc.fabric.api.event.player.AttackEntityCallback;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.resources.Identifier;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class SkyClient26Mod implements ClientModInitializer {
    public static final String MOD_ID = "skyclient";
    public static final Logger LOGGER = LoggerFactory.getLogger("SkyClient");

    private int lastHurtTime = 0;

    @Override
    public void onInitializeClient() {
        ModuleManager mods = ModuleManager.getInstance();

        // Register all HUD elements & HUD modules
        HudModuleBootstrap.registerAll();
        mods.register(new SaturationModule());

        // PvP Modules
        mods.register(new FreelookModule());
        mods.register(new ZoomModule());
        mods.register(new ToggleSprintModule());
        mods.register(new ToggleSneakModule());
        mods.register(new CrosshairModule());

        // Visuals Modules
        mods.register(new FullbrightModule());
        mods.register(new HitboxModule());
        mods.register(new DamageTintModule());
        mods.register(new LowHealthWarningModule());
        mods.register(new PotionAlertModule());
        mods.register(new NametagsModule());

        // Performance Modules
        mods.register(new PerformanceModeModule());
        mods.register(new UnfocusedFpsModule());

        // General Modules
        mods.register(new ScoreboardPositionModule());
        mods.register(new ChatPositionModule());
        mods.register(new TimeWeatherModule());
        mods.register(new ShulkerTooltipModule());
        mods.register(new ScreenshotModule());

        // Settings Module
        mods.register(new ClientThemeModule());

        mods.finishRegistration();

        // Register Keybinds (Right Shift -> HUD Editor, V -> Freelook, C -> Zoom)
        KeybindManager.getInstance().register();

        // Load saved configuration & active profile
        ConfigManager.getInstance().load();

        // Register custom HUD layer & custom crosshair replacement via Fabric API
        HudElementRegistry.attachElementAfter(
                VanillaHudElements.MISC_OVERLAYS,
                Identifier.fromNamespaceAndPath(MOD_ID, "hud"),
                (context, tickCounter) -> renderSkyOverlaysAndHud(context, mods)
        );
        HudElementRegistry.replaceElement(
                VanillaHudElements.CROSSHAIR,
                vanilla -> (context, tickCounter) -> {
                    CrosshairModule crosshair = mods.get(CrosshairModule.class);
                    if (crosshair != null && crosshair.isEnabled()) {
                        crosshair.renderCustomCrosshair(context);
                    } else {
                        vanilla.extractRenderState(context, tickCounter);
                    }
                }
        );
        HudElementRegistry.attachElementAfter(
                VanillaHudElements.FOOD_BAR,
                Identifier.fromNamespaceAndPath(MOD_ID, "saturation_overlay"),
                (context, tickCounter) -> {
                    SaturationModule sat = mods.get(SaturationModule.class);
                    if (sat != null) sat.renderOverlay(context, Minecraft.getInstance());
                }
        );

        // AppleSkin-style food nutrition & Shulker Box tooltip summaries
        ItemTooltipCallback.EVENT.register((stack, tooltipContext, tooltipFlag, lines) -> {
            SaturationModule sat = mods.get(SaturationModule.class);
            if (sat != null) sat.appendTooltip(stack, lines);
            ShulkerTooltipModule shulker = mods.get(ShulkerTooltipModule.class);
            if (shulker != null) shulker.appendTooltip(stack, lines);
        });

        // Visual 9x3 Shulker Box tooltip grid overlay in container screens
        registerShulkerScreenOverlay(mods);

        // Event-driven Reach & Combo tracking on melee attack
        AttackEntityCallback.EVENT.register((player, level, hand, entity, hitResult) -> {
            if (level.isClientSide() && player != null && entity != null) {
                Vec3 eye = player.getEyePosition();
                AABB box = entity.getBoundingBox();
                double cx = Math.max(box.minX, Math.min(eye.x, box.maxX));
                double cy = Math.max(box.minY, Math.min(eye.y, box.maxY));
                double cz = Math.max(box.minZ, Math.min(eye.z, box.maxZ));
                double dist = eye.distanceTo(new Vec3(cx, cy, cz));

                ReachHudElement reach = (ReachHudElement) HudManager.getInstance().getById("reach");
                if (reach != null) {
                    reach.recordHit(dist);
                }
                ComboHudElement combo = (ComboHudElement) HudManager.getInstance().getById("combo");
                if (combo != null) {
                    combo.incrementCombo();
                }
            }
            return InteractionResult.PASS;
        });

        // Tick enabled modules, keybinds, combo hurt reset, and debounced config auto-save
        ClientTickEvents.END_CLIENT_TICK.register(client -> {
            KeybindManager.getInstance().handleTick(client);
            mods.tickEnabled();

            if (client.player != null) {
                int ht = client.player.hurtTime;
                if (ht > lastHurtTime && ht >= 9) {
                    ComboHudElement combo = (ComboHudElement) HudManager.getInstance().getById("combo");
                    if (combo != null) combo.resetCombo();
                }
                lastHurtTime = ht;
            } else {
                lastHurtTime = 0;
            }

            ConfigManager.getInstance().tickAutoSave();
        });

        LOGGER.info("Sky Client 26.x initialized with full OG feature parity");
    }

    private static void renderSkyOverlaysAndHud(GuiGraphicsExtractor context, ModuleManager mods) {
        Minecraft mc = Minecraft.getInstance();
        NametagsModule nametags = mods.get(NametagsModule.class);
        if (nametags != null) {
            try {
                nametags.renderNametags(context, mc);
            } catch (Throwable ignored) {}
        }
        DamageTintModule dmg = mods.get(DamageTintModule.class);
        if (dmg != null) dmg.renderOverlay(context, mc);
        LowHealthWarningModule lowHp = mods.get(LowHealthWarningModule.class);
        if (lowHp != null) lowHp.renderOverlay(context, mc);
        PotionAlertModule potAlert = mods.get(PotionAlertModule.class);
        if (potAlert != null) potAlert.renderOverlay(context, mc);

        HudManager.getInstance().renderHud(context);
    }

    private static void registerShulkerScreenOverlay(ModuleManager mods) {
        try {
            Class<?> screenEventsClass = Class.forName("net.fabricmc.fabric.api.client.screen.v1.ScreenEvents");
            Object afterInitEvent = screenEventsClass.getField("AFTER_INIT").get(null);
            Class<?> afterInitClass = Class.forName("net.fabricmc.fabric.api.client.screen.v1.ScreenEvents$AfterInit");

            java.lang.reflect.Method hookMethod = null;
            Class<?> hookInterface = null;
            for (String methodName : new String[]{"afterExtract", "afterRender"}) {
                try {
                    hookMethod = screenEventsClass.getMethod(methodName, net.minecraft.client.gui.screens.Screen.class);
                    String ifaceName = methodName.equals("afterExtract")
                            ? "net.fabricmc.fabric.api.client.screen.v1.ScreenEvents$AfterExtract"
                            : "net.fabricmc.fabric.api.client.screen.v1.ScreenEvents$AfterRender";
                    hookInterface = Class.forName(ifaceName);
                    break;
                } catch (Throwable ignored) {}
            }
            if (hookMethod == null || hookInterface == null) return;

            final java.lang.reflect.Method resolvedHookMethod = hookMethod;
            final Class<?> resolvedHookInterface = hookInterface;

            Object afterInitProxy = java.lang.reflect.Proxy.newProxyInstance(
                    SkyClient26Mod.class.getClassLoader(),
                    new Class<?>[]{afterInitClass},
                    (p, m, args) -> {
                        if (args != null && args.length >= 2 && args[1] instanceof net.minecraft.client.gui.screens.Screen screen) {
                            Object subEvent = resolvedHookMethod.invoke(null, screen);
                            Object subProxy = java.lang.reflect.Proxy.newProxyInstance(
                                    SkyClient26Mod.class.getClassLoader(),
                                    new Class<?>[]{resolvedHookInterface},
                                    (sp, sm, sargs) -> {
                                        if (sargs != null && sargs.length >= 4
                                                && sargs[0] instanceof net.minecraft.client.gui.screens.Screen renderedScreen
                                                && sargs[1] instanceof GuiGraphicsExtractor ctx
                                                && sargs[2] instanceof Integer mx
                                                && sargs[3] instanceof Integer my) {
                                            ShulkerTooltipModule shulker = mods.get(ShulkerTooltipModule.class);
                                            if (shulker != null) {
                                                shulker.renderScreenOverlay(renderedScreen, ctx, mx, my);
                                            }
                                        }
                                        return null;
                                    }
                            );
                            subEvent.getClass().getMethod("register", Object.class).invoke(subEvent, subProxy);
                        }
                        return null;
                    }
            );
            afterInitEvent.getClass().getMethod("register", Object.class).invoke(afterInitEvent, afterInitProxy);
        } catch (Throwable t) {
            LOGGER.warn("ScreenEvents hook unavailable for shulker preview: {}", t.getMessage());
        }
    }
}
