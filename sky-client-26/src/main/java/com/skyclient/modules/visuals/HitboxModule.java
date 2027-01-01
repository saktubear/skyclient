package com.skyclient.modules.visuals;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.ColorSetting;
import com.skyclient.core.setting.NumberSetting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.CameraType;
import net.minecraft.gizmos.GizmoStyle;
import net.minecraft.client.renderer.culling.Frustum;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.minecraft.gizmos.Gizmos;

public class HitboxModule extends Module {
    public final BooleanSetting playersOnly = addSetting(new BooleanSetting("playersOnly", "Players Only", "Only draw hitboxes around players", false));
    public final BooleanSetting livingOnly = addSetting(new BooleanSetting("livingOnly", "Living Entities", "Exclude projectiles and item drops", true));
    public final BooleanSetting showEyeLine = addSetting(new BooleanSetting("eyeLine", "Eye Height Line", "Highlight entity eye-level plane", false));
    public final BooleanSetting showLookVector = addSetting(new BooleanSetting("lookVector", "Look Vector", "Show entity facing direction ray", false));
    public final NumberSetting lineWidth = addSetting(new NumberSetting("lineWidth", "Line Width", "Hitbox outline stroke width", 1.5, 1.0, 4.0, 0.5, false, "px"));
    public final NumberSetting maxDistance = addSetting(new NumberSetting("maxDist", "Max Distance", "Cull hitboxes farther than this distance for higher FPS", 48.0, 12.0, 128.0, 4.0, true, "m"));
    public final ColorSetting boxColor = addSetting(new ColorSetting("boxColor", "AABB Color", "Primary hitbox outline color", 0xFF38BDF8));
    public final ColorSetting eyeColor = addSetting(new ColorSetting("eyeColor", "Eye Line Color", "Color of eye height box", 0xFFF43F5E));
    public final ColorSetting lookColor = addSetting(new ColorSetting("lookColor", "Look Vector Color", "Color of entity gaze ray", 0xFF22D3EE));

    public HitboxModule() {
        super("hitboxes", "Hitboxes", "Customizable entity hitboxes with color, eye-line, and player filtering.", ModuleCategory.VISUALS, true, true);
    }

    @Override
    protected boolean supportsToggleKey() {
        return true;
    }

    public void renderCustomHitboxes(Frustum frustum, float tickProgress) {
        Minecraft mc = Minecraft.getInstance();
        if (mc.level == null) return;

        int strokeCol = boxColor.getValue();
        int eyeCol = eyeColor.getValue();
        int rayCol = lookColor.getValue();
        float width = lineWidth.getFloatValue();
        double maxDistSq = maxDistance.getValue() * maxDistance.getValue();
        Entity camEntity = mc.getCameraEntity();
        boolean firstPerson = mc.options.getCameraType() == CameraType.FIRST_PERSON;

        for (Entity entity : mc.level.entitiesForRendering()) {
            if (entity.isInvisible()) continue;
            if (entity == camEntity && firstPerson) continue;
            if (camEntity != null && entity.distanceToSqr(camEntity) > maxDistSq) continue;
            if (playersOnly.getValue() && !(entity instanceof Player)) continue;
            if (livingOnly.getValue() && !(entity instanceof LivingEntity)) continue;
            if (!frustum.isVisible(entity.getBoundingBox())) continue;

            Vec3 rawPos = entity.position();
            Vec3 lerpedPos = entity.getPosition(tickProgress);
            Vec3 offset = lerpedPos.subtract(rawPos);
            AABB box = entity.getBoundingBox().move(offset);

            Gizmos.cuboid(box, GizmoStyle.stroke(strokeCol, width));

            if (showEyeLine.getValue() && entity instanceof LivingEntity) {
                float eyeH = entity.getEyeHeight();
                AABB eyeAABB = new AABB(
                        box.minX, lerpedPos.y + eyeH - 0.01, box.minZ,
                        box.maxX, lerpedPos.y + eyeH + 0.01, box.maxZ
                );
                Gizmos.cuboid(eyeAABB, GizmoStyle.stroke(eyeCol, width));
            }

            if (showLookVector.getValue()) {
                Vec3 start = lerpedPos.add(0.0, entity.getEyeHeight(), 0.0);
                Vec3 rot = entity.getViewVector(tickProgress);
                Vec3 end = start.add(rot.x * 2.0, rot.y * 2.0, rot.z * 2.0);
                Gizmos.line(start, end, rayCol, width);
            }
        }
    }
}
