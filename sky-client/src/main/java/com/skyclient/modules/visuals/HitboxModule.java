package com.skyclient.modules.visuals;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.ColorSetting;
import com.skyclient.core.setting.NumberSetting;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.option.Perspective;
import net.minecraft.client.render.DrawStyle;
import net.minecraft.client.render.Frustum;
import net.minecraft.entity.Entity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.Vec3d;
import net.minecraft.world.debug.gizmo.GizmoDrawing;

public class HitboxModule extends Module {
    public final BooleanSetting playersOnly = addSetting(new BooleanSetting("playersOnly", "Players Only", "Only draw hitboxes around players", false));
    public final BooleanSetting livingOnly = addSetting(new BooleanSetting("livingOnly", "Living Entities", "Exclude projectiles and item drops", true));
    public final BooleanSetting showEyeLine = addSetting(new BooleanSetting("eyeLine", "Eye Height Line", "Highlight entity eye-level plane", false));
    public final BooleanSetting showLookVector = addSetting(new BooleanSetting("lookVector", "Look Vector", "Show entity facing direction ray", false));
    public final NumberSetting lineWidth = addSetting(new NumberSetting("lineWidth", "Line Width", "Hitbox outline stroke width", 1.5, 1.0, 4.0, 0.5, false, "px"));
    public final NumberSetting maxDistance = addSetting(new NumberSetting("maxDist", "Max Distance", "Cull hitboxes farther than this distance for higher FPS", 48.0, 12.0, 128.0, 4.0, true, "m"));
    public final ColorSetting boxColor = addSetting(new ColorSetting("boxColor", "Box Color", "Primary hitbox outline color", 0xFF38BDF8));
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
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc.world == null) return;

        int strokeCol = boxColor.getValue();
        int eyeCol = eyeColor.getValue();
        int rayCol = lookColor.getValue();
        float width = lineWidth.getFloatValue();
        double maxDistSq = maxDistance.getValue() * maxDistance.getValue();
        Entity camEntity = mc.getCameraEntity();
        boolean firstPerson = mc.options.getPerspective() == Perspective.FIRST_PERSON;

        for (Entity entity : mc.world.getEntities()) {
            if (entity.isInvisible()) continue;
            if (entity == camEntity && firstPerson) continue;
            if (camEntity != null && entity.squaredDistanceTo(camEntity) > maxDistSq) continue;
            if (playersOnly.getValue() && !(entity instanceof PlayerEntity)) continue;
            if (livingOnly.getValue() && !(entity instanceof LivingEntity)) continue;
            if (!frustum.isVisible(entity.getBoundingBox())) continue;

            Vec3d rawPos = entity.getEntityPos();
            Vec3d lerpedPos = entity.getLerpedPos(tickProgress);
            Vec3d offset = lerpedPos.subtract(rawPos);
            Box box = entity.getBoundingBox().offset(offset);

            GizmoDrawing.box(box, DrawStyle.stroked(strokeCol, width));

            if (showEyeLine.getValue() && entity instanceof LivingEntity) {
                float eyeH = entity.getStandingEyeHeight();
                Box eyeBox = new Box(
                        box.minX, lerpedPos.y + eyeH - 0.01, box.minZ,
                        box.maxX, lerpedPos.y + eyeH + 0.01, box.maxZ
                );
                GizmoDrawing.box(eyeBox, DrawStyle.stroked(eyeCol, width));
            }

            if (showLookVector.getValue()) {
                Vec3d start = lerpedPos.add(0.0, entity.getStandingEyeHeight(), 0.0);
                Vec3d rot = entity.getRotationVec(tickProgress);
                Vec3d end = start.add(rot.x * 2.0, rot.y * 2.0, rot.z * 2.0);
                GizmoDrawing.line(start, end, rayCol, width);
            }
        }
    }
}
