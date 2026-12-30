package com.skyclient.core;

import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Simple role list for Sky Client nametag icon colors (no server or perks needed).
 *
 * Just add a player's Minecraft username OR Mojang UUID inside OWNERS or BETA_TESTERS below.
 * Offline/cracked accounts (UUID version != 4) are always blocked and stay normal white.
 */
public final class SkyRoleService {
    // RED icon (#FF2900)
    // Add Owner usernames or UUIDs in quotes, separated by commas:
    public static final Set<String> OWNERS = Set.of(
            "SkyInSilence"
    );

    // BLUE icon (#001EFF)
    // Add Beta Tester usernames or UUIDs in quotes, separated by commas:
    public static final Set<String> BETA_TESTERS = Set.of(
            "Lynokis"
    );

    // Pre-normalized lookup sets and per-UUID cache for zero-allocation hot-path checks.
    private static final Set<String> OWNERS_NORMALIZED = normalizeEntries(OWNERS);
    private static final Set<String> BETA_NORMALIZED = normalizeEntries(BETA_TESTERS);
    private static final ConcurrentHashMap<UUID, Role> ROLE_CACHE = new ConcurrentHashMap<>();
    private static final int MAX_CACHE_ENTRIES = 512;

    public enum Role {
        NORMAL(0xFFFFFF),
        BETA(0x001EFF),
        OWNER(0xFF2900);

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

    private static Set<String> normalizeEntries(Set<String> raw) {
        Set<String> out = new HashSet<>(raw.size() * 2);
        for (String entry : raw) {
            if (entry == null) continue;
            String clean = entry.trim().toLowerCase(Locale.ROOT);
            if (clean.isEmpty()) continue;
            out.add(clean);
            String noDash = clean.replace("-", "");
            if (!noDash.equals(clean)) {
                out.add(noDash);
            }
        }
        return Set.copyOf(out);
    }

    public static boolean isPremiumUuid(UUID uuid) {
        return uuid != null && uuid.version() == 4;
    }

    public static Role getRole(UUID uuid, String username) {
        // Block all offline/cracked accounts (even if they copy a real player's name).
        if (!isPremiumUuid(uuid)) {
            return Role.NORMAL;
        }

        Role cached = ROLE_CACHE.get(uuid);
        if (cached != null) {
            return cached;
        }

        Role resolved = resolveUncached(uuid, username);
        if (ROLE_CACHE.size() >= MAX_CACHE_ENTRIES) {
            ROLE_CACHE.clear();
        }
        ROLE_CACHE.put(uuid, resolved);
        return resolved;
    }

    private static Role resolveUncached(UUID uuid, String username) {
        String dashed = uuid.toString().toLowerCase(Locale.ROOT);
        String undashed = dashed.replace("-", "");
        String nameLower = (username == null || username.isEmpty())
                ? ""
                : username.trim().toLowerCase(Locale.ROOT);

        if (matches(OWNERS_NORMALIZED, dashed, undashed, nameLower)) {
            return Role.OWNER;
        }
        if (matches(BETA_NORMALIZED, dashed, undashed, nameLower)) {
            return Role.BETA;
        }
        return Role.NORMAL;
    }

    private static boolean matches(Set<String> normalized, String dashed, String undashed, String nameLower) {
        if (normalized.isEmpty()) return false;
        return normalized.contains(dashed)
                || normalized.contains(undashed)
                || (!nameLower.isEmpty() && normalized.contains(nameLower));
    }
}
