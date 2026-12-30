package com.skyclient.core;

import java.util.Locale;
import java.util.Set;
import java.util.UUID;

/**
 * Simple role list for Sky Client nametag icon colors (no server or perks needed).
 *
 * Just add a player's Minecraft username OR Mojang UUID inside OWNERS or BETA_TESTERS below.
 * Offline/cracked accounts (UUID version != 4) are always blocked and stay normal white.
 */
public final class SkyRoleService {
    // RED icon (#E53935)
    // Add Owner usernames or UUIDs in quotes, separated by commas:
    //   "YourName",
    //   "069a79f4-44e9-4726-a5be-fca90e38aaf5"
    public static final Set<String> OWNERS = Set.of(
    );

    // BLUE icon (#3B82F6)
    // Add Beta Tester usernames or UUIDs in quotes, separated by commas:
    //   "TesterName",
    //   "11111111-2222-4333-8444-555555555555"
    public static final Set<String> BETA_TESTERS = Set.of(
    );

    public enum Role {
        NORMAL(0xFFFFFF),
        BETA(0x3B82F6),
        OWNER(0xE53935);

        private final int color;

        Role(int color) {
            this.color = color;
        }

        public int getColor() {
            return color;
        }

        public boolean isSpecial() {
            return this == OWNER || this == BETA;
        }
    }

    private SkyRoleService() {}

    public static boolean isPremiumUuid(UUID uuid) {
        return uuid != null && uuid.version() == 4;
    }

    public static Role getRole(UUID uuid, String username) {
        // Block all offline/cracked accounts (even if they copy a real player's name).
        if (!isPremiumUuid(uuid)) {
            return Role.NORMAL;
        }
        if (matchesAny(OWNERS, uuid, username)) {
            return Role.OWNER;
        }
        if (matchesAny(BETA_TESTERS, uuid, username)) {
            return Role.BETA;
        }
        return Role.NORMAL;
    }

    private static boolean matchesAny(Set<String> list, UUID uuid, String username) {
        if (list == null || list.isEmpty()) return false;
        String dashed = uuid.toString().toLowerCase(Locale.ROOT);
        String undashed = dashed.replace("-", "");
        String nameLower = username == null ? "" : username.trim().toLowerCase(Locale.ROOT);

        for (String entry : list) {
            if (entry == null) continue;
            String clean = entry.trim().toLowerCase(Locale.ROOT);
            if (clean.isEmpty()) continue;
            String cleanNoDash = clean.replace("-", "");
            if (clean.equals(dashed)
                    || cleanNoDash.equals(undashed)
                    || (!nameLower.isEmpty() && clean.equals(nameLower))) {
                return true;
            }
        }
        return false;
    }
}
