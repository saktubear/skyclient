package com.skyclient.core;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.fabricmc.loader.api.FabricLoader;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.IOException;
import java.io.Reader;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Lightweight waypoint store persisted to config/skyclient/waypoints.json.
 * Zero per-frame allocations when idle.
 */
public final class WaypointManager {
    private static final Logger LOGGER = LoggerFactory.getLogger("SkyClient");
    private static final WaypointManager INSTANCE = new WaypointManager();
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();

    public static final class Waypoint {
        private String name;
        private int x;
        private int y;
        private int z;
        private String dimension;
        private int color;
        private boolean enabled;

        public Waypoint(String name, int x, int y, int z, String dimension, int color, boolean enabled) {
            this.name = name;
            this.x = x;
            this.y = y;
            this.z = z;
            this.dimension = dimension;
            this.color = color;
            this.enabled = enabled;
        }

        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public int getX() { return x; }
        public void setX(int x) { this.x = x; }
        public int getY() { return y; }
        public void setY(int y) { this.y = y; }
        public int getZ() { return z; }
        public void setZ(int z) { this.z = z; }
        public String getDimension() { return dimension; }
        public void setDimension(String dimension) { this.dimension = dimension; }
        public int getColor() { return color; }
        public void setColor(int color) { this.color = color; }
        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }
    }

    private final Path file;
    private final List<Waypoint> waypoints = new ArrayList<>();
    private List<Waypoint> readOnlyView = Collections.emptyList();
    private boolean dirty = false;

    private WaypointManager() {
        this.file = FabricLoader.getInstance().getConfigDir().resolve("skyclient").resolve("waypoints.json");
    }

    public static WaypointManager getInstance() {
        return INSTANCE;
    }

    public List<Waypoint> getAll() {
        return readOnlyView;
    }

    public void add(Waypoint wp) {
        if (wp == null) return;
        waypoints.add(wp);
        rebuildView();
        dirty = true;
    }

    public void remove(int index) {
        if (index < 0 || index >= waypoints.size()) return;
        waypoints.remove(index);
        rebuildView();
        dirty = true;
    }

    public void markDirty() {
        dirty = true;
    }

    private void rebuildView() {
        readOnlyView = Collections.unmodifiableList(new ArrayList<>(waypoints));
    }

    public void load() {
        waypoints.clear();
        if (!Files.exists(file)) {
            waypoints.add(new Waypoint("Spawn", 0, 64, 0, "Overworld", 0xFF5B8DEF, true));
            waypoints.add(new Waypoint("Base", 128, 72, -96, "Overworld", 0xFF00B86B, true));
            rebuildView();
            save();
            return;
        }
        try (Reader r = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
            JsonElement parsed = JsonParser.parseReader(r);
            if (parsed.isJsonArray()) {
                for (JsonElement el : parsed.getAsJsonArray()) {
                    if (!el.isJsonObject()) continue;
                    JsonObject obj = el.getAsJsonObject();
                    String name = obj.has("name") ? obj.get("name").getAsString() : "Waypoint";
                    int x = obj.has("x") ? obj.get("x").getAsInt() : 0;
                    int y = obj.has("y") ? obj.get("y").getAsInt() : 64;
                    int z = obj.has("z") ? obj.get("z").getAsInt() : 0;
                    String dim = obj.has("dimension") ? obj.get("dimension").getAsString() : "Overworld";
                    int color = 0xFF5B8DEF;
                    if (obj.has("color")) {
                        try {
                            String hex = obj.get("color").getAsString().replace("#", "");
                            long val = Long.parseLong(hex, 16);
                            if (hex.length() <= 6) val |= 0xFF000000L;
                            color = (int) val;
                        } catch (NumberFormatException ignored) {}
                    }
                    boolean enabled = !obj.has("enabled") || obj.get("enabled").getAsBoolean();
                    waypoints.add(new Waypoint(name, x, y, z, dim, color, enabled));
                }
            }
        } catch (Exception e) {
            LOGGER.warn("Failed to load waypoints", e);
        }
        rebuildView();
        dirty = false;
    }

    public void saveIfDirty() {
        if (dirty) save();
    }

    public void save() {
        dirty = false;
        try {
            Files.createDirectories(file.getParent());
            JsonArray arr = new JsonArray();
            for (Waypoint wp : waypoints) {
                JsonObject obj = new JsonObject();
                obj.addProperty("name", wp.name);
                obj.addProperty("x", wp.x);
                obj.addProperty("y", wp.y);
                obj.addProperty("z", wp.z);
                obj.addProperty("dimension", wp.dimension);
                obj.addProperty("color", String.format("#%08X", wp.color));
                obj.addProperty("enabled", wp.enabled);
                arr.add(obj);
            }
            try (Writer w = Files.newBufferedWriter(file, StandardCharsets.UTF_8)) {
                GSON.toJson(arr, w);
            }
        } catch (IOException e) {
            LOGGER.warn("Failed to save waypoints", e);
        }
    }
}
