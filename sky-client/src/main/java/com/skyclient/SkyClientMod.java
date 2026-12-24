package com.skyclient;

import com.skyclient.core.ConfigManager;
import com.skyclient.core.KeybindManager;
import com.skyclient.core.ModuleManager;
import com.skyclient.hud.HudManager;
import com.skyclient.hud.elements.ComboHudElement;
import com.skyclient.hud.elements.ReachHudElement;
import com.skyclient.modules.general.ChatPositionModule;
import com.skyclient.modules.general.ScoreboardPositionModule;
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
import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.fabricmc.fabric.api.event.player.AttackEntityCallback;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.util.ActionResult;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.Vec3d;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class SkyClientMod implements ClientModInitializer {
    public static final String MOD_ID = "skyclient";
    public static final Logger LOGGER = LoggerFactory.getLogger("SkyClient");

    private int lastHurtTime = 0;

    @Override
    public void onInitializeClient() {
        ModuleManager mods = ModuleManager.getInstance();

        // Register HUD elements & HUD modules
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
        mods.register(new com.skyclient.modules.general.ScreenshotModule());

        // Settings Module
        mods.register(new ClientThemeModule());

        mods.finishRegistration();

        // Register Keybinds (Right Shift -> HUD Editor, V -> Freelook, C -> Zoom)
        KeybindManager.getInstance().register();

        // Load saved configuration & active profile
        ConfigManager.getInstance().load();

        // Register custom HUD layer (HudElementRegistry on 1.21.6+, reflective HudRenderCallback fallback on older Fabric API)
        registerHudLayers(mods);

        // AppleSkin-style food nutrition & Shulker Box tooltip summaries
        try {
            ItemTooltipCallback.EVENT.register((stack, tooltipContext, tooltipType, lines) -> {
                SaturationModule sat = mods.get(SaturationModule.class);
                if (sat != null) sat.appendTooltip(stack, lines);
                ShulkerTooltipModule shulker = mods.get(ShulkerTooltipModule.class);
                if (shulker != null) shulker.appendTooltip(stack, lines);
            });
        } catch (Throwable t) {
            LOGGER.warn("ItemTooltipCallback unavailable: {}", t.getMessage());
        }

        // Visual 9x3 Shulker Box tooltip grid overlay in container screens
        try {
            ScreenEvents.AFTER_INIT.register((client, screen, scaledWidth, scaledHeight) -> {
                ScreenEvents.afterRender(screen).register((renderedScreen, drawContext, mouseX, mouseY, tickDelta) -> {
                    ShulkerTooltipModule shulker = mods.get(ShulkerTooltipModule.class);
                    if (shulker != null) {
                        shulker.renderScreenOverlay(renderedScreen, drawContext, mouseX, mouseY);
                    }
                });
            });
        } catch (Throwable t) {
            LOGGER.warn("ScreenEvents unavailable for shulker preview: {}", t.getMessage());
        }

        // Event-driven Reach & Combo tracking on melee attack
        AttackEntityCallback.EVENT.register((player, world, hand, entity, hitResult) -> {
            if (world.isClient() && player != null && entity != null) {
                Vec3d eye = player.getEyePos();
                Box box = entity.getBoundingBox();
                double cx = Math.max(box.minX, Math.min(eye.x, box.maxX));
                double cy = Math.max(box.minY, Math.min(eye.y, box.maxY));
                double cz = Math.max(box.minZ, Math.min(eye.z, box.maxZ));
                double dist = eye.distanceTo(new Vec3d(cx, cy, cz));

                ReachHudElement reach = (ReachHudElement) HudManager.getInstance().getById("reach");
                if (reach != null) {
                    reach.recordHit(dist);
                }
                ComboHudElement combo = (ComboHudElement) HudManager.getInstance().getById("combo");
                if (combo != null) {
                    combo.incrementCombo();
                }
            }
            return ActionResult.PASS;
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

        LOGGER.info("Sky Client universal Fabric client initialized");
    }

    private static void renderSkyOverlaysAndHud(DrawContext context, ModuleManager mods) {
        MinecraftClient mc = MinecraftClient.getInstance();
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

    private static void registerHudLayers(ModuleManager mods) {
        try {
            ModernHudBridge.register(mods);
        } catch (Throwable modernErr) {
            LOGGER.warn("HudElementRegistry unavailable ({}); trying legacy HudRenderCallback fallback.", modernErr.getMessage());
            try {
                Class<?> callbackClass = Class.forName("net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback");
                Object eventObj = callbackClass.getField("EVENT").get(null);
                Object proxy = java.lang.reflect.Proxy.newProxyInstance(
                        SkyClientMod.class.getClassLoader(),
                        new Class<?>[]{callbackClass},
                        (p, method, args) -> {
                            if (args != null && args.length >= 1 && args[0] instanceof DrawContext ctx) {
                                SaturationModule sat = mods.get(SaturationModule.class);
                                if (sat != null) sat.renderOverlay(ctx, MinecraftClient.getInstance());
                                renderSkyOverlaysAndHud(ctx, mods);
                            }
                            return null;
                        }
                );
                eventObj.getClass().getMethod("register", Object.class).invoke(eventObj, proxy);
            } catch (Throwable legacyErr) {
                LOGGER.error("Failed registering HUD renderer on this Fabric API version", legacyErr);
            }
        }
    }

    private static final class ModernHudBridge {
        static void register(ModuleManager mods) {
            net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry.attachElementAfter(
                    net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements.MISC_OVERLAYS,
                    Identifier.of(MOD_ID, "hud"),
                    (context, tickCounter) -> renderSkyOverlaysAndHud(context, mods)
            );
            net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry.attachElementAfter(
                    net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements.FOOD_BAR,
                    Identifier.of(MOD_ID, "saturation_overlay"),
                    (context, tickCounter) -> {
                        SaturationModule sat = mods.get(SaturationModule.class);
                        if (sat != null) sat.renderOverlay(context, MinecraftClient.getInstance());
                    }
            );
            net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry.replaceElement(
                    net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements.CROSSHAIR,
                    vanilla -> (context, tickCounter) -> {
                        CrosshairModule crosshair = mods.get(CrosshairModule.class);
                        if (crosshair != null && crosshair.isEnabled()) {
                            crosshair.renderCustomCrosshair(context);
                        } else {
                            vanilla.render(context, tickCounter);
                        }
                    }
            );
        }
    }
}
