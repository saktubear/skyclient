package com.skyclient.modules.visuals;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.WaypointManager;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.KeybindSetting;
import com.skyclient.core.setting.NumberSetting;
import com.skyclient.gui.RenderUtils;
import com.skyclient.gui.UiWidgets;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.util.math.Vec3d;
import org.lwjgl.glfw.GLFW;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Xaero's Minimap–style in-world waypoints rendered via HUD-layer 3D→2D camera projection.
 * Visible from any distance (beyond render distance, fog, walls, and unloaded chunks)
 * with zero custom shader dependencies (100% Sodium & Iris compatible).
 */
public class WaypointsModule extends Module {
    public final BooleanSetting showInWorld = addSetting(new BooleanSetting(
            "showInWorld", "Show In World", "Render waypoint markers in the world view", true));
    public final BooleanSetting showName = addSetting(new BooleanSetting(
            "showName", "Show Name", "Display the waypoint name beneath its badge", true));
    public final BooleanSetting showDistance = addSetting(new BooleanSetting(
            "showDistance", "Show Distance", "Display distance readout (e.g. 42m, 1.4km)", true));
    public final BooleanSetting showBeaconBeam = addSetting(new BooleanSetting(
            "showBeaconBeam", "Beacon Beam", "Draw a vertical light pillar visible from very far away", true));
    public final BooleanSetting edgeClamp = addSetting(new BooleanSetting(
            "edgeClamp", "Edge Indicators", "Pin off-screen waypoints to the screen edge with arrows", false));
    public final BooleanSetting crossDimNetherOverworld = addSetting(new BooleanSetting(
            "crossDim", "Nether / OW Sync", "Show Overworld ↔ Nether 8:1 portal equivalents", true));
    public final NumberSetting maxDistance = addSetting(new NumberSetting(
            "maxDistance", "Max Distance (0=Inf)", "Maximum visible distance in blocks (0 = Unlimited)", 0.0, 0.0, 50000.0, 250.0, true, "m"));
    public final NumberSetting markerScale = addSetting(new NumberSetting(
            "markerScale", "Marker Scale", "Size multiplier for waypoint badges and spacing", 1.0, 0.5, 1.8, 0.1, false, "x"));
    public final NumberSetting markerOpacity = addSetting(new NumberSetting(
            "markerOpacity", "Marker Opacity", "Opacity of waypoint badges, beams, and labels", 0.95, 0.25, 1.0, 0.05, false, ""));
    public final KeybindSetting addWaypointKey = addSetting(new KeybindSetting(
            "addKey", "Quick Add Key", "Open the quick-create waypoint dialog at your position", GLFW.GLFW_KEY_B));
    public final KeybindSetting openMenuKey = addSetting(new KeybindSetting(
            "menuKey", "Waypoints Menu Key", "Open the full Waypoints Manager screen", GLFW.GLFW_KEY_U));

    // Live camera snapshot updated by CameraMixin and GameRendererMixin
    private static volatile float camYaw = 0f;
    private static volatile float camPitch = 0f;
    private static volatile float camFov = 70f;
    private static volatile double camX = 0.0;
    private static volatile double camY = 0.0;
    private static volatile double camZ = 0.0;
    private static volatile boolean hasCamPos = false;
    private static volatile boolean hasCamRot = false;

    private static boolean camReflectDone = false;
    private static Method camPosMethod = null;
    private static Field vecXField = null;
    private static Field vecYField = null;
    private static Field vecZField = null;

    private static final class ProjectedMarker {
        final WaypointManager.Waypoint wp;
        final double distance;
        final double screenX;
        final double screenY;
        final double beamTopY;
        final boolean hasBeamTop;
        final boolean clamped;
        final int edgeDir; // 0=none, 1=left, 2=right, 3=up, 4=down
        final boolean crossDim;

        ProjectedMarker(WaypointManager.Waypoint wp, double distance, double screenX, double screenY,
                        double beamTopY, boolean hasBeamTop, boolean clamped, int edgeDir, boolean crossDim) {
            this.wp = wp;
            this.distance = distance;
            this.screenX = screenX;
            this.screenY = screenY;
            this.beamTopY = beamTopY;
            this.hasBeamTop = hasBeamTop;
            this.clamped = clamped;
            this.edgeDir = edgeDir;
            this.crossDim = crossDim;
        }
    }

    public WaypointsModule() {
        super("waypoints", "Waypoints", "Long-distance Xaero-style waypoints with beacons, colors, and dimension sync.", ModuleCategory.VISUALS, true, true);
    }

    public static void updateCameraRotation(float yaw, float pitch) {
        camYaw = yaw;
        camPitch = pitch;
        hasCamRot = true;
    }

    public static void updateCameraFov(float fov) {
        if (Float.isFinite(fov) && fov > 1f && fov < 179f) {
            camFov = fov;
        }
    }

    public static void updateCameraPosition(Object camera) {
        if (camera == null) return;
        if (!camReflectDone) {
            camReflectDone = true;
            String[] candidates = {"getCameraPos", "getPos", "position", "getPosition"};
            for (String name : candidates) {
                try {
                    Method m = camera.getClass().getMethod(name);
                    if (m.getParameterCount() == 0 && !m.getReturnType().isPrimitive()) {
                        camPosMethod = m;
                        Class<?> rt = m.getReturnType();
                        vecXField = rt.getField("x");
                        vecYField = rt.getField("y");
                        vecZField = rt.getField("z");
                        break;
                    }
                } catch (Throwable ignored) {
                    camPosMethod = null;
                }
            }
        }
        if (camPosMethod != null) {
            try {
                Object pos = camPosMethod.invoke(camera);
                if (pos != null) {
                    camX = vecXField.getDouble(pos);
                    camY = vecYField.getDouble(pos);
                    camZ = vecZField.getDouble(pos);
                    hasCamPos = true;
                }
            } catch (Throwable ignored) {
                hasCamPos = false;
            }
        }
    }

    public void renderWorldMarkers(DrawContext ctx, MinecraftClient mc) {
        if (!isEnabled() || !showInWorld.getValue()) return;
        if (mc == null || mc.player == null || mc.world == null) return;
        if (mc.options != null && mc.options.hudHidden) return;
        if (mc.currentScreen != null) return;

        List<WaypointManager.Waypoint> all = WaypointManager.getInstance().getAll();
        if (all.isEmpty()) return;

        int screenW = ctx.getScaledWindowWidth();
        int screenH = ctx.getScaledWindowHeight();
        if (screenW <= 0 || screenH <= 0) return;

        double cx, cy, cz;
        if (hasCamPos) {
            cx = camX;
            cy = camY;
            cz = camZ;
        } else {
            Vec3d eye = mc.player.getEyePos();
            cx = eye.x;
            cy = eye.y;
            cz = eye.z;
        }

        float yaw = hasCamRot ? camYaw : mc.player.getYaw();
        float pitch = hasCamRot ? camPitch : mc.player.getPitch();
        float fov = camFov;

        double yawRad = Math.toRadians(yaw);
        double pitchRad = Math.toRadians(pitch);
        double sinY = Math.sin(yawRad);
        double cosY = Math.cos(yawRad);
        double sinP = Math.sin(pitchRad);
        double cosP = Math.cos(pitchRad);

        // Minecraft camera basis vectors (right-handed, yaw 0 = +Z South, pitch +90 = Down)
        double fx = -sinY * cosP;
        double fy = -sinP;
        double fz = cosY * cosP;

        double rx = -cosY;
        double rz = -sinY;

        double ux = -sinY * sinP;
        double uy = cosP;
        double uz = cosY * sinP;

        double tanHalfV = Math.tan(Math.toRadians(fov) * 0.5);
        if (tanHalfV < 1e-4) tanHalfV = 0.7;
        double tanHalfH = tanHalfV * ((double) screenW / (double) screenH);

        String currentDim = WaypointManager.normalizeDimension(mc.world.getRegistryKey().getValue().getPath());
        boolean allowCross = crossDimNetherOverworld.getValue();
        double maxDist = maxDistance.getValue();
        boolean clampEdges = edgeClamp.getValue();
        boolean beamEnabled = showBeaconBeam.getValue();

        List<ProjectedMarker> projected = new ArrayList<>();
        double margin = 20.0;

        for (int i = 0; i < all.size(); i++) {
            WaypointManager.Waypoint wp = all.get(i);
            if (!wp.isEnabled()) continue;

            double[] target = WaypointManager.projectCoordsForDimension(wp, currentDim, allowCross);
            if (target == null) continue;

            boolean isCross = !WaypointManager.normalizeDimension(wp.getDimension()).equals(currentDim);
            double dx = target[0] - cx;
            double dy = target[1] - cy;
            double dz = target[2] - cz;
            double dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (maxDist > 0.5 && dist > maxDist) continue;

            double depth = dx * fx + dy * fy + dz * fz;
            double right = dx * rx + dz * rz;
            double up = dx * ux + dy * uy + dz * uz;

            if (depth > 0.05) {
                double ndcX = right / (depth * tanHalfH);
                double ndcY = up / (depth * tanHalfV);
                double sx = (ndcX + 1.0) * 0.5 * screenW;
                double sy = (1.0 - ndcY) * 0.5 * screenH;

                boolean inBounds = sx >= -40 && sx <= screenW + 40 && sy >= -40 && sy <= screenH + 40;
                if (inBounds) {
                    double beamTopY = sy;
                    boolean hasBeam = false;
                    if (beamEnabled && dist > 3.0) {
                        double beamHeight = Math.max(48.0, Math.min(2400.0, Math.max(dist * 0.65, 220.0)));
                        double tdy = dy + beamHeight;
                        double tDepth = dx * fx + tdy * fy + dz * fz;
                        double tUp = dx * ux + tdy * uy + dz * uz;
                        if (tDepth > 0.05) {
                            double tNdcY = tUp / (tDepth * tanHalfV);
                            beamTopY = (1.0 - tNdcY) * 0.5 * screenH;
                            hasBeam = true;
                        } else {
                            // Top extends behind camera straight above waypoint -> clamp to top of screen
                            beamTopY = -8.0;
                            hasBeam = true;
                        }
                    }
                    projected.add(new ProjectedMarker(wp, dist, sx, sy, beamTopY, hasBeam, false, 0, isCross));
                    continue;
                }
            }

            if (clampEdges) {
                double dirX = depth > 0.0 ? right : -right;
                double dirY = depth > 0.0 ? up : -up;
                double nx = dirX / Math.max(1e-6, tanHalfH);
                double ny = dirY / Math.max(1e-6, tanHalfV);
                double maxX = screenW * 0.5 - margin;
                double maxY = screenH * 0.5 - margin;
                double scaleX = Math.abs(nx) > 1e-6 ? maxX / Math.abs(nx) : Double.MAX_VALUE;
                double scaleY = Math.abs(ny) > 1e-6 ? maxY / Math.abs(ny) : Double.MAX_VALUE;
                double s = Math.min(scaleX, scaleY);
                if (!Double.isFinite(s) || s <= 0) s = 0;
                double sx = screenW * 0.5 + nx * s;
                double sy = screenH * 0.5 - ny * s;
                int edgeDir;
                if (scaleX < scaleY) {
                    edgeDir = nx < 0 ? 1 : 2;
                } else {
                    edgeDir = ny > 0 ? 3 : 4;
                }
                projected.add(new ProjectedMarker(wp, dist, sx, sy, sy, false, true, edgeDir, isCross));
            }
        }

        if (projected.isEmpty()) return;

        // Draw farthest waypoints first so closer markers appear crisply on top
        projected.sort(Comparator.comparingDouble((ProjectedMarker m) -> m.distance).reversed());

        TextRenderer tr = mc.textRenderer;
        float scale = Math.max(0.5f, Math.min(1.8f, markerScale.getFloatValue()));
        float opacity = Math.max(0.25f, Math.min(1.0f, markerOpacity.getFloatValue()));
        boolean drawNames = showName.getValue();
        boolean drawDist = showDistance.getValue();

        int badgeSize = Math.max(11, Math.round(14 * scale));
        int halfBadge = badgeSize / 2;

        for (int i = 0; i < projected.size(); i++) {
            ProjectedMarker m = projected.get(i);
            int px = (int) Math.round(m.screenX);
            int py = (int) Math.round(m.screenY);
            int wpColor = m.wp.getColor() | 0xFF000000;

            // Optional vertical beacon light pillar (never fades with chunk distance!)
            if (m.hasBeamTop && !m.clamped && px >= -8 && px <= screenW + 8) {
                int topY = (int) Math.round(Math.min(m.beamTopY, py - halfBadge));
                int botY = Math.min(screenH + 4, py + halfBadge);
                int clampedTop = Math.max(-4, topY);
                if (botY > clampedTop + 4) {
                    int beamCoreW = Math.max(1, Math.round(2 * scale));
                    int beamGlowW = beamCoreW + 4;
                    int glowTop = RenderUtils.withAlpha(wpColor, 0.0f);
                    int glowMid = RenderUtils.withAlpha(wpColor, 0.24f * opacity);
                    int coreTop = RenderUtils.withAlpha(wpColor, 0.04f * opacity);
                    int coreBot = RenderUtils.withAlpha(wpColor, 0.62f * opacity);
                    ctx.fillGradient(px - beamGlowW / 2, clampedTop, px + (beamGlowW + 1) / 2, botY, glowTop, glowMid);
                    ctx.fillGradient(px - beamCoreW / 2, clampedTop, px + (beamCoreW + 1) / 2, botY, coreTop, coreBot);
                }
            }

            // Crisp rounded square badge with dark outline ring + waypoint initial
            int bx = px - halfBadge;
            int by = py - halfBadge;
            int bgCol = RenderUtils.withAlpha(wpColor, opacity);
            int outlineOuter = RenderUtils.withAlpha(0xFF070A0F, 0.85f * opacity);
            int outlineInner = RenderUtils.withAlpha(0xFFFFFFFF, 0.30f * opacity);

            RenderUtils.drawRoundedRect(ctx, bx - 1, by - 1, badgeSize + 2, badgeSize + 2, 3, outlineOuter);
            RenderUtils.drawRoundedRect(ctx, bx, by, badgeSize, badgeSize, 3, bgCol);
            RenderUtils.drawRoundedOutline(ctx, bx, by, badgeSize, badgeSize, 3, outlineInner);

            String initial = m.wp.getInitial();
            int iw = tr.getWidth(initial);
            int inkCol = RenderUtils.withAlpha(UiWidgets.contrastInk(wpColor), opacity);
            ctx.drawText(tr, initial, px - iw / 2, py - tr.fontHeight / 2 + 1, inkCol, false);

            // Directional arrow when clamped at screen edge
            if (m.clamped && m.edgeDir != 0) {
                String arrow = switch (m.edgeDir) {
                    case 1 -> "‹";
                    case 2 -> "›";
                    case 3 -> "▲";
                    default -> "▼";
                };
                int aw = tr.getWidth(arrow);
                int ax = switch (m.edgeDir) {
                    case 1 -> bx - aw - 3;
                    case 2 -> bx + badgeSize + 3;
                    default -> px - aw / 2;
                };
                int ay = switch (m.edgeDir) {
                    case 3 -> by - tr.fontHeight - 1;
                    case 4 -> by + badgeSize + 1;
                    default -> py - tr.fontHeight / 2 + 1;
                };
                ctx.drawText(tr, arrow, ax, ay, RenderUtils.withAlpha(wpColor, opacity), true);
            }

            // Label pill below badge (name + distance)
            String line1 = drawNames ? m.wp.getName() : "";
            if (m.crossDim && !line1.isEmpty()) {
                line1 += " [" + WaypointManager.dimensionShort(m.wp.getDimension()) + "]";
            }
            String line2 = drawDist ? WaypointManager.formatDistance(m.distance) : "";
            if (m.clamped && line1.length() > 14) {
                line1 = line1.substring(0, 13) + "…";
            }

            int pillY = by + badgeSize + 3;
            int pillBg = RenderUtils.withAlpha(0xFF0A0D13, 0.72f * opacity);
            int textWhite = RenderUtils.withAlpha(0xFFF8FAFC, opacity);
            int textDist = RenderUtils.withAlpha(0xFFCBD5E1, opacity);

            if (!line1.isEmpty() && !line2.isEmpty()) {
                int w1 = tr.getWidth(line1);
                int w2 = tr.getWidth(line2);
                int pillW = Math.max(w1, w2) + 8;
                int pillH = tr.fontHeight * 2 + 5;
                int pillX = Math.max(2, Math.min(screenW - pillW - 2, px - pillW / 2));
                if (pillY + pillH > screenH - 2) {
                    pillY = by - pillH - 3;
                }
                RenderUtils.drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 2, pillBg);
                ctx.drawText(tr, line1, pillX + (pillW - w1) / 2, pillY + 2, textWhite, true);
                ctx.drawText(tr, line2, pillX + (pillW - w2) / 2, pillY + tr.fontHeight + 3, textDist, true);
            } else if (!line1.isEmpty()) {
                int w1 = tr.getWidth(line1);
                int pillW = w1 + 8;
                int pillH = tr.fontHeight + 4;
                int pillX = Math.max(2, Math.min(screenW - pillW - 2, px - pillW / 2));
                if (pillY + pillH > screenH - 2) pillY = by - pillH - 3;
                RenderUtils.drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 2, pillBg);
                ctx.drawText(tr, line1, pillX + 4, pillY + 2, textWhite, true);
            } else if (!line2.isEmpty()) {
                int w2 = tr.getWidth(line2);
                int pillW = w2 + 8;
                int pillH = tr.fontHeight + 4;
                int pillX = Math.max(2, Math.min(screenW - pillW - 2, px - pillW / 2));
                if (pillY + pillH > screenH - 2) pillY = by - pillH - 3;
                RenderUtils.drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 2, pillBg);
                ctx.drawText(tr, line2, pillX + 4, pillY + 2, textDist, true);
            }
        }
    }
}
