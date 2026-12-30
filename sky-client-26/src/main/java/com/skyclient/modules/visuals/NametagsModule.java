package com.skyclient.modules.visuals;

import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.SkyClientPresence;
import com.skyclient.core.SkyRoleService;
import com.skyclient.core.setting.BooleanSetting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.FontDescription;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.Identifier;

import java.util.UUID;

/**
 * Prepends the Sky Client crest glyph directly onto vanilla Minecraft player nametags
 * for players running Sky Client (matching Dawn Client and Lunar Client).
 * Verified premium Owners appear Red, verified Beta Testers appear Blue, and normal users White.
 * Leaves server prefixes, ranks, colors, font, background box, and distance fading 100% vanilla.
 */
public class NametagsModule extends Module {
    public static final String BADGE_CHAR = "\uE001";
    private static final FontDescription BADGE_FONT =
            new FontDescription.Resource(Identifier.fromNamespaceAndPath("skyclient", "badge"));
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

    public Component decorateNametag(AbstractClientPlayer target, Component original) {
        if (!isEnabled() || !showLogo.getValue() || target == null || original == null) {
            return original;
        }
        String raw = original.getString();
        if (raw == null || raw.isEmpty() || raw.contains(BADGE_CHAR)) {
            return original;
        }

        Minecraft mc = Minecraft.getInstance();
        boolean isSelf = mc != null && target == mc.player;
        if (mc != null && mc.player != null) {
            SkyClientPresence.markLocalPlayer(mc.player.getUUID(), mc.player.getName().getString());
            if (isSelf && !showSelf.getValue()) {
                return original;
            }
        }

        UUID targetUuid = target.getUUID();
        String playerName = target.getName().getString();
        SkyRoleService.Role role = SkyRoleService.getRole(targetUuid, playerName);

        boolean isSkyUser = isSelf
                || role.isSpecial()
                || SkyClientPresence.isSkyClientUser(targetUuid, playerName);
        if (!isSkyUser) {
            return original;
        }

        return Component.empty()
                .append(Component.literal(BADGE_CHAR).withStyle(styleForRole(role)))
                .append(Component.literal(" "))
                .append(original);
    }
}
