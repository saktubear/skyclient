package com.skyclient.core;

import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Tracks players known to be playing with Sky Client so the Nametags module can render
 * the Sky Client crest beside their name (Lunar / Dawn Client style).
 */
public final class SkyClientPresence {
    private static final Set<UUID> SKY_UUIDS = ConcurrentHashMap.newKeySet();
    private static final Set<String> SKY_NAMES = ConcurrentHashMap.newKeySet();
    private static volatile UUID localUuid = null;
    private static volatile String localName = null;

    private SkyClientPresence() {}

    public static void markLocalPlayer(UUID uuid, String name) {
        if (uuid != null) {
            localUuid = uuid;
            SKY_UUIDS.add(uuid);
        }
        if (name != null && !name.isBlank()) {
            String normalized = name.toLowerCase(Locale.ROOT);
            localName = normalized;
            SKY_NAMES.add(normalized);
        }
    }

    public static void registerPeer(UUID uuid, String name) {
        if (uuid != null) SKY_UUIDS.add(uuid);
        if (name != null && !name.isBlank()) SKY_NAMES.add(name.toLowerCase(Locale.ROOT));
    }

    public static void unregisterPeer(UUID uuid, String name) {
        if (uuid != null && !uuid.equals(localUuid)) SKY_UUIDS.remove(uuid);
        if (name != null && !name.isBlank()) {
            String normalized = name.toLowerCase(Locale.ROOT);
            if (!normalized.equals(localName)) SKY_NAMES.remove(normalized);
        }
    }

    public static void clearPeers() {
        SKY_UUIDS.clear();
        SKY_NAMES.clear();
        if (localUuid != null) SKY_UUIDS.add(localUuid);
        if (localName != null) SKY_NAMES.add(localName);
    }

    public static boolean isSkyClientUser(UUID uuid, String name) {
        if (uuid != null && (uuid.equals(localUuid) || SKY_UUIDS.contains(uuid))) {
            return true;
        }
        if (name != null && !name.isBlank()) {
            String normalized = name.toLowerCase(Locale.ROOT);
            return normalized.equals(localName) || SKY_NAMES.contains(normalized);
        }
        return false;
    }
}
