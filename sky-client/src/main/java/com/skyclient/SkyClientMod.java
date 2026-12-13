package com.skyclient;

import com.skyclient.core.ConfigManager;
import com.skyclient.core.KeybindManager;
import com.skyclient.core.ModuleManager;
import com.skyclient.hud.HudManager;
import com.skyclient.hud.elements.ComboHudElement;
import com.skyclient.hud.elements.ReachHudElement;
import com.skyclient.modules.general.ChatPositionModule;
import com.skyclient.modules.general.ScoreboardPositionModule;
import com.skyclient.modules.general.TimeWeatherModule;
import com.skyclient.modules.hud.HudModuleBootstrap;
import com.skyclient.modules.performance.PerformanceModeModule;
import com.skyclient.modules.performance.UnfocusedFpsModule;
import com.skyclient.modules.pvp.*;
import com.skyclient.modules.settings.ClientThemeModule;
import com.skyclient.modules.visuals.*;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.fabricmc.fabric.api.event.player.AttackEntityCallback;
import net.minecraft.client.MinecraftClient;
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

        // Performance Modules
        mods.register(new PerformanceModeModule());
        mods.register(new UnfocusedFpsModule());

        // General Modules
        mods.register(new ScoreboardPositionModule());
        mods.register(new ChatPositionModule());
        mods.register(new TimeWeatherModule());
        mods.register(new com.skyclient.modules.general.ScreenshotModule());

        // Settings Module
        mods.register(new ClientThemeModule());

        mods.finishRegistration();

        // Register Keybinds (Right Shift -> HUD Editor, V -> Freelook, C -> Zoom)
        KeybindManager.getInstance().register();

        // Load saved configuration & active profile
        ConfigManager.getInstance().load();

        // Register custom HUD layer using 1.21.11 HudElementRegistry
        HudElementRegistry.attachElementAfter(
                VanillaHudElements.MISC_OVERLAYS,
                Identifier.of(MOD_ID, "hud"),
                (context, tickCounter) -> {
                    MinecraftClient mc = MinecraftClient.getInstance();
                    DamageTintModule dmg = mods.get(DamageTintModule.class);
                    if (dmg != null) dmg.renderOverlay(context, mc);
                    LowHealthWarningModule lowHp = mods.get(LowHealthWarningModule.class);
                    if (lowHp != null) lowHp.renderOverlay(context, mc);
                    PotionAlertModule potAlert = mods.get(PotionAlertModule.class);
                    if (potAlert != null) potAlert.renderOverlay(context, mc);

                    HudManager.getInstance().renderHud(context);
                }
        );

        // Replace vanilla crosshair cleanly when Crosshair Studio is enabled
        HudElementRegistry.replaceElement(
                VanillaHudElements.CROSSHAIR,
                vanilla -> (context, tickCounter) -> {
                    CrosshairModule crosshair = mods.get(CrosshairModule.class);
                    if (crosshair != null && crosshair.isEnabled()) {
                        crosshair.renderCustomCrosshair(context);
                    } else {
                        vanilla.render(context, tickCounter);
                    }
                }
        );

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

        LOGGER.info("Sky Client initialized for Minecraft 1.21.11");
    }
}
