package com.skyclient;

import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.fabricmc.fabric.api.event.player.AttackEntityCallback;
import net.minecraft.client.KeyMapping;
import net.minecraft.resources.Identifier;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class SkyClient26Mod implements ClientModInitializer {
    public static final String MOD_ID = "skyclient";
    public static final Logger LOGGER = LoggerFactory.getLogger("SkyClient");

    private static KeyMapping openMenuKey;
    private static KeyMapping toggleSprintKey;

    private boolean prevAttackDown = false;
    private boolean prevUseDown = false;
    private int lastHurtTime = 0;

    @Override
    public void onInitializeClient() {
        SkyConfig.get();

        KeyMapping.Category category = KeyMapping.Category.register(
                Identifier.fromNamespaceAndPath(MOD_ID, "main")
        );

        openMenuKey = KeyMappingHelper.registerKeyMapping(new KeyMapping(
                "key.skyclient.open_menu",
                InputConstants.Type.KEYBOARD,
                InputConstants.KEY_RSHIFT,
                category
        ));

        toggleSprintKey = KeyMappingHelper.registerKeyMapping(new KeyMapping(
                "key.skyclient.toggle_sprint",
                InputConstants.Type.KEYBOARD,
                InputConstants.KEY_G,
                category
        ));

        HudElementRegistry.attachElementAfter(
                VanillaHudElements.MISC_OVERLAYS,
                Identifier.fromNamespaceAndPath(MOD_ID, "hud"),
                (graphics, tickCounter) -> HudRenderer.renderHud(graphics)
        );

        HudElementRegistry.replaceElement(
                VanillaHudElements.CROSSHAIR,
                vanilla -> (graphics, tickCounter) -> {
                    if (SkyConfig.get().customCrosshair) {
                        HudRenderer.renderCustomCrosshair(graphics);
                    } else {
                        invokeHudElement(vanilla, graphics, tickCounter);
                    }
                }
        );

        AttackEntityCallback.EVENT.register((player, level, hand, entity, hitResult) -> {
            if (level.isClientSide() && player != null && entity != null) {
                Vec3 eye = player.getEyePosition();
                AABB box = entity.getBoundingBox();
                double cx = Math.max(box.minX, Math.min(eye.x, box.maxX));
                double cy = Math.max(box.minY, Math.min(eye.y, box.maxY));
                double cz = Math.max(box.minZ, Math.min(eye.z, box.maxZ));
                HudRenderer.recordHit(eye.distanceTo(new Vec3(cx, cy, cz)));
            }
            return InteractionResult.PASS;
        });

        ClientTickEvents.END_CLIENT_TICK.register(client -> {
            while (openMenuKey.consumeClick()) {
                if (client.screen == null) {
                    client.setScreen(new SkyMenuScreen());
                } else if (client.screen instanceof SkyMenuScreen) {
                    client.setScreen(null);
                }
            }

            while (toggleSprintKey.consumeClick()) {
                SkyConfig cfg = SkyConfig.get();
                cfg.toggleSprint = !cfg.toggleSprint;
                cfg.markDirty();
            }

            if (client.player != null) {
                if (SkyConfig.get().toggleSprint && client.options.keyUp.isDown() && !client.player.isShiftKeyDown()) {
                    client.player.setSprinting(true);
                }

                boolean attackDown = client.options.keyAttack.isDown();
                boolean useDown = client.options.keyUse.isDown();
                if (attackDown && !prevAttackDown && client.screen == null) {
                    HudRenderer.recordLeftClick();
                }
                if (useDown && !prevUseDown && client.screen == null) {
                    HudRenderer.recordRightClick();
                }
                prevAttackDown = attackDown;
                prevUseDown = useDown;

                int ht = client.player.hurtTime;
                if (ht > lastHurtTime && ht >= 9) {
                    HudRenderer.resetCombo();
                }
                lastHurtTime = ht;
            } else {
                prevAttackDown = false;
                prevUseDown = false;
                lastHurtTime = 0;
            }

            SkyConfig.get().saveIfDirty();
        });

        LOGGER.info("Sky Client 26.x initialized (unobfuscated Fabric API mode)");
    }

    private static java.lang.reflect.Method cachedHudMethod;

    private static void invokeHudElement(Object hudElement, Object graphics, Object tickCounter) {
        if (hudElement == null) {
            return;
        }
        try {
            if (cachedHudMethod == null) {
                for (java.lang.reflect.Method m : hudElement.getClass().getMethods()) {
                    if (m.getParameterCount() == 2
                            && (m.getName().equals("extractRenderState") || m.getName().equals("render"))) {
                        m.setAccessible(true);
                        cachedHudMethod = m;
                        break;
                    }
                }
            }
            if (cachedHudMethod != null) {
                cachedHudMethod.invoke(hudElement, graphics, tickCounter);
            }
        } catch (Throwable ignored) {
        }
    }
}
