package com.skyclient.modules.visuals;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.ModuleManager;
import com.skyclient.core.SkyClientPresence;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.NumberSetting;
import com.skyclient.gui.RenderUtils;
import com.skyclient.gui.UiWidgets;
import com.skyclient.modules.pvp.ZoomModule;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.network.AbstractClientPlayerEntity;
import net.minecraft.client.network.PlayerListEntry;
import net.minecraft.client.option.Perspective;
import net.minecraft.client.render.Camera;
import net.minecraft.util.math.Vec3d;

import java.lang.reflect.Method;

/**
 * Projects clean player nametags in HUD space with the Sky Client crest icon beside players
 * running Sky Client (Lunar / Dawn Client style). Built without brittle entity-label mixins
 * so it stays 100% compatible with Sodium, Iris, and Fabric updates.
 */
public class NametagsModule extends Module {
    public final BooleanSetting showLogo = addSetting(new BooleanSetting("showLogo", "Sky Client Logo", "Display the Sky Client crest beside Sky Client users' nametags", true));
    public final BooleanSetting showSelf = addSetting(new BooleanSetting("showSelf", "Show Own Nametag", "Show your own Sky Client nametag when in third-person view", true));
    public final BooleanSetting showHealth = addSetting(new BooleanSetting("showHealth", "Show Health", "Display numeric HP next to player names", true));
    public final BooleanSetting showDistance = addSetting(new BooleanSetting("showDistance", "Show Distance", "Display distance in meters next to player names", false));
    public final BooleanSetting showPing = addSetting(new BooleanSetting("showPing", "Show Ping", "Display player latency when available", false));
    public final BooleanSetting showBackground = addSetting(new BooleanSetting("showBackground", "Rounded Pill", "Draw a clean dark rounded pill behind nametags", true));
    public final NumberSetting maxDistance = addSetting(new NumberSetting("maxDistance", "Max Distance", "Maximum distance to draw player nametags", 64.0, 12.0, 128.0, 4.0, true, "m"));

    private static boolean camMethodResolved = false;
    private static Method camPosMethod = null;

    public NametagsModule() {
        super("nametags", "Nametags", "Clean nametags with the Sky Client crest for Sky Client players.", ModuleCategory.VISUALS, true, true);
    }

    public void renderNametags(DrawContext ctx, MinecraftClient mc) {
        if (!isEnabled() || mc == null || mc.player == null || mc.world == null) return;
        if (mc.options == null || mc.options.hudHidden || mc.currentScreen != null) return;
        if (mc.gameRenderer == null || mc.textRenderer == null) return;

        SkyClientPresence.markLocalPlayer(mc.player.getUuid(), mc.player.getName().getString());

        Camera camera = mc.gameRenderer.getCamera();
        if (camera == null) return;

        Vec3d camPos = readCameraPosSafe(camera);
        if (camPos == null) return;

        float yaw = camera.getYaw();
        float pitch = camera.getPitch();
        double yawRad = Math.toRadians(yaw);
        double pitchRad = Math.toRadians(pitch);

        double fwdX = -Math.sin(yawRad) * Math.cos(pitchRad);
        double fwdY = -Math.sin(pitchRad);
        double fwdZ = Math.cos(yawRad) * Math.cos(pitchRad);

        double rightX = -Math.cos(yawRad);
        double rightY = 0.0;
        double rightZ = -Math.sin(yawRad);

        double upX = rightY * fwdZ - rightZ * fwdY;
        double upY = rightZ * fwdX - rightX * fwdZ;
        double upZ = rightX * fwdY - rightY * fwdX;

        double fov = 70.0;
        try {
            fov = mc.options.getFov().getValue();
        } catch (Throwable ignored) {}
        ZoomModule zoom = ModuleManager.getInstance().get(ZoomModule.class);
        if (zoom != null) {
            fov *= zoom.getCurrentFactor();
        }
        fov = Math.max(5.0, Math.min(160.0, fov));

        int screenW = ctx.getScaledWindowWidth();
        int screenH = ctx.getScaledWindowHeight();
        double halfW = screenW * 0.5;
        double halfH = screenH * 0.5;
        double focal = halfH / Math.tan(Math.toRadians(fov * 0.5));
        double maxDist = maxDistance.getValue();
        boolean thirdPerson = mc.options.getPerspective() != Perspective.FIRST_PERSON;
        TextRenderer tr = mc.textRenderer;

        for (AbstractClientPlayerEntity target : mc.world.getPlayers()) {
            if (target == null || !target.isAlive() || target.isSpectator()) continue;
            boolean isSelf = target == mc.player;
            if (isSelf && (!showSelf.getValue() || !thirdPerson)) continue;
            if (!isSelf && target.isInvisibleTo(mc.player)) continue;

            double dist = Math.sqrt(target.squaredDistanceTo(camPos.x, camPos.y, camPos.z));
            if (dist > maxDist || dist < 0.25) continue;

            double headX = target.getX();
            double headY = target.getY() + target.getHeight() + (target.isSneaking() ? 0.34 : 0.48);
            double headZ = target.getZ();

            double dx = headX - camPos.x;
            double dy = headY - camPos.y;
            double dz = headZ - camPos.z;

            double zCam = dx * fwdX + dy * fwdY + dz * fwdZ;
            if (zCam <= 0.15) continue;

            double xCam = dx * rightX + dy * rightY + dz * rightZ;
            double yCam = dx * upX + dy * upY + dz * upZ;

            double sx = halfW + (xCam / zCam) * focal;
            double sy = halfH - (yCam / zCam) * focal;
            if (sx < -60 || sx > screenW + 60 || sy < -30 || sy > screenH + 30) continue;

            String playerName = target.getName().getString();
            String profileName = target.getGameProfile().name();
            boolean isSkyUser = isSelf || SkyClientPresence.isSkyClientUser(target.getUuid(), profileName);

            int hp = Math.max(0, (int) Math.ceil(target.getHealth() + target.getAbsorptionAmount()));
            int hpColor = hp >= 14 ? 0xFF4ADE80 : (hp >= 8 ? 0xFFFACC15 : 0xFFF87171);
            String hpText = showHealth.getValue() ? (hp + "HP") : "";
            String distText = showDistance.getValue() ? (Math.round(dist) + "m") : "";
            String pingText = "";
            if (showPing.getValue() && mc.getNetworkHandler() != null) {
                PlayerListEntry entry = mc.getNetworkHandler().getPlayerListEntry(target.getUuid());
                if (entry != null) pingText = Math.max(0, entry.getLatency()) + "ms";
            }

            int iconSize = (showLogo.getValue() && isSkyUser) ? 9 : 0;
            int iconGap = iconSize > 0 ? 3 : 0;
            int nameW = tr.getWidth(playerName);
            int hpW = hpText.isEmpty() ? 0 : (4 + tr.getWidth(hpText));
            int distW = distText.isEmpty() ? 0 : (4 + tr.getWidth(distText));
            int pingW = pingText.isEmpty() ? 0 : (4 + tr.getWidth(pingText));

            int contentW = iconSize + iconGap + nameW + hpW + distW + pingW;
            int padX = 4;
            int pillW = contentW + padX * 2;
            int pillH = 13;
            int px = (int) Math.round(sx - pillW * 0.5);
            int py = (int) Math.round(sy - pillH);

            if (showBackground.getValue()) {
                int bgCol = isSkyUser ? 0xC80E141D : 0x9E0A0C10;
                int borderCol = isSkyUser ? 0x5E38BDF8 : 0x26FFFFFF;
                RenderUtils.drawRoundedRect(ctx, px, py, pillW, pillH, 3, bgCol);
                RenderUtils.drawRoundedOutline(ctx, px, py, pillW, pillH, 3, borderCol);
            }

            int cursorX = px + padX;
            int textY = py + 3;

            if (iconSize > 0) {
                UiWidgets.drawSkyCrest(ctx, cursorX, py + 2, iconSize, 0xFF38BDF8);
                cursorX += iconSize + iconGap;
            }

            ctx.drawText(tr, playerName, cursorX, textY, isSkyUser ? 0xFFF8FAFC : 0xFFE2E8F0, true);
            cursorX += nameW;

            if (!hpText.isEmpty()) {
                cursorX += 4;
                ctx.drawText(tr, hpText, cursorX, textY, hpColor, true);
                cursorX += tr.getWidth(hpText);
            }
            if (!distText.isEmpty()) {
                cursorX += 4;
                ctx.drawText(tr, distText, cursorX, textY, 0xFF94A3B8, true);
                cursorX += tr.getWidth(distText);
            }
            if (!pingText.isEmpty()) {
                cursorX += 4;
                ctx.drawText(tr, pingText, cursorX, textY, 0xFF7DD3FC, true);
            }
        }
    }

    private static Vec3d readCameraPosSafe(Camera camera) {
        if (!camMethodResolved) {
            camMethodResolved = true;
            for (String name : new String[]{"getCameraPos", "getPos"}) {
                try {
                    Method m = camera.getClass().getMethod(name);
                    if (Vec3d.class.isAssignableFrom(m.getReturnType())) {
                        camPosMethod = m;
                        break;
                    }
                } catch (Throwable ignored) {}
            }
        }
        if (camPosMethod != null) {
            try {
                return (Vec3d) camPosMethod.invoke(camera);
            } catch (Throwable ignored) {}
        }
        return null;
    }
}
