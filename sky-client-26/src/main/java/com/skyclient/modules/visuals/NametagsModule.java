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
 * Verified premium Owners appear #FF2900 Red, Beta Testers appear #001EFF Blue, and normal users White.
 * Toggle the Nametags module off to hide the crest icon.
 */
public class NametagsModule extends Module {
    public static final String BADGE_CHAR = "\uE001";
    public static final String BADGE_CHAR_OWNER = "\uE002";
    public static final String BADGE_CHAR_BETA = "\uE003";
    private static final FontDescription BADGE_FONT =
            new FontDescription.Resource(Identifier.fromNamespaceAndPath("skyclient", "badge"));
    private static final Style BADGE_STYLE =
            Style.EMPTY.withFont(BADGE_FONT).withColor(0xFFFFFF);

    // Pre-built immutable prefixes to reduce per-frame object allocations in crowded lobbies.
    private static final Component BADGE_NORMAL = Component.literal(BADGE_CHAR).withStyle(BADGE_STYLE);
    private static final Component BADGE_OWNER = Component.literal(BADGE_CHAR_OWNER).withStyle(BADGE_STYLE);
    private static final Component BADGE_BETA = Component.literal(BADGE_CHAR_BETA).withStyle(BADGE_STYLE);
    private static final Component BADGE_SPACE = Component.literal(" ");

    private UUID lastLocalUuid = null;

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

    private static Component badgePrefixForRole(SkyRoleService.Role role) {
        return switch (role) {
            case OWNER -> BADGE_OWNER;
            case BETA -> BADGE_BETA;
            default -> BADGE_NORMAL;
        };
    }

    private static boolean containsAnyBadge(String raw) {
        return raw.contains(BADGE_CHAR)
                || raw.contains(BADGE_CHAR_OWNER)
                || raw.contains(BADGE_CHAR_BETA);
    }

    public Component decorateNametag(AbstractClientPlayer target, Component original) {
        if (!isEnabled() || target == null || original == null) {
            return original;
        }

        Minecraft mc = Minecraft.getInstance();
        boolean isSelf = mc != null && target == mc.player;
        if (mc != null && mc.player != null) {
            UUID localUuid = mc.player.getUUID();
            if (!localUuid.equals(lastLocalUuid)) {
                lastLocalUuid = localUuid;
                SkyClientPresence.markLocalPlayer(localUuid, mc.player.getName().getString());
            }
            if (isSelf && !showSelf.getValue()) {
                return original;
            }
        }

        UUID targetUuid = target.getUUID();
        String playerName = target.getName().getString();
        SkyRoleService.Role role = SkyRoleService.getRole(targetUuid, playerName);

        // Skip walking the full Component tree when this player has no badge to render.
        boolean isSkyUser = isSelf
                || role.isSpecial()
                || SkyClientPresence.isSkyClientUser(targetUuid, playerName);
        if (!isSkyUser) {
            return original;
        }

        String raw = original.getString();
        if (raw == null || raw.isEmpty() || containsAnyBadge(raw)) {
            return original;
        }

        return Component.empty()
                .append(badgePrefixForRole(role))
                .append(BADGE_SPACE)
                .append(original);
    }
}
