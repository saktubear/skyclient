package com.skyclient.modules.visuals;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.SkyClientPresence;
import com.skyclient.core.SkyRoleService;
import com.skyclient.core.setting.BooleanSetting;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.AbstractClientPlayerEntity;
import net.minecraft.text.Style;
import net.minecraft.text.StyleSpriteSource;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;

import java.util.UUID;

/**
 * Prepends the Sky Client crest glyph directly onto vanilla Minecraft player nametags
 * for players running Sky Client (matching Dawn Client and Lunar Client).
 * Verified premium Owners appear Red, verified Beta Testers appear Blue, and normal users White.
 * Leaves server prefixes, ranks, colors, font, background box, and distance fading 100% vanilla.
 */
public class NametagsModule extends Module {
    public static final String BADGE_CHAR = "\uE001";
    private static final StyleSpriteSource BADGE_FONT =
            new StyleSpriteSource.Font(Identifier.of("skyclient", "badge"));
    private static final Style BADGE_STYLE_NORMAL =
            Style.EMPTY.withFont(BADGE_FONT).withColor(SkyRoleService.Role.NORMAL.getColor());
    private static final Style BADGE_STYLE_BETA =
            Style.EMPTY.withFont(BADGE_FONT).withColor(SkyRoleService.Role.BETA.getColor());
    private static final Style BADGE_STYLE_OWNER =
            Style.EMPTY.withFont(BADGE_FONT).withColor(SkyRoleService.Role.OWNER.getColor());

    public final BooleanSetting showLogo = addSetting(new BooleanSetting(
            "showLogo",
            "Sky Client Icon",
            "Add the Sky Client logo beside vanilla nametags of Sky Client players",
            true
    ));
    public final BooleanSetting showSelf = addSetting(new BooleanSetting(
            "showSelf",
            "Show Own Nametag",
            "Show your own nametag (with Sky Client logo) in F5 and Freelook mode",
            true
    ));

    public NametagsModule() {
        super("nametags", "Nametags", "Adds the Sky Client icon to vanilla nametags and optionally shows your own in F5/Freelook.", ModuleCategory.VISUALS, true, true);
    }

    public boolean shouldShowOwnNametag() {
        return isEnabled() && showSelf.getValue();
    }

    private static Style styleForRole(SkyRoleService.Role role) {
        return switch (role) {
            case OWNER -> BADGE_STYLE_OWNER;
            case BETA -> BADGE_STYLE_BETA;
            default -> BADGE_STYLE_NORMAL;
        };
    }

    public Text decorateNametag(AbstractClientPlayerEntity target, Text original) {
        if (!isEnabled() || !showLogo.getValue() || target == null || original == null) {
            return original;
        }
        String raw = original.getString();
        if (raw == null || raw.isEmpty() || raw.contains(BADGE_CHAR)) {
            return original;
        }

        MinecraftClient mc = MinecraftClient.getInstance();
        boolean isSelf = mc != null && target == mc.player;
        if (mc != null && mc.player != null) {
            SkyClientPresence.markLocalPlayer(mc.player.getUuid(), mc.player.getName().getString());
            if (isSelf && !showSelf.getValue()) {
                return original;
            }
        }

        UUID targetUuid = target.getUuid();
        String playerName = target.getName().getString();
        SkyRoleService.Role role = SkyRoleService.getRole(targetUuid, playerName);

        boolean isSkyUser = isSelf
                || role.isSpecial()
                || SkyClientPresence.isSkyClientUser(targetUuid, playerName);
        if (!isSkyUser) {
            return original;
        }

        return Text.empty()
                .append(Text.literal(BADGE_CHAR).setStyle(styleForRole(role)))
                .append(Text.literal(" "))
                .append(original);
    }
}
