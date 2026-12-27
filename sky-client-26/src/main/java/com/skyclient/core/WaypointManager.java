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
import java.util.Locale;

/**
 * Lightweight waypoint store persisted to config/skyclient/waypoints.json.
 * Zero per-frame allocations when idle.
 */
public final class WaypointManager {
    private static final Logger LOGGER = LoggerFactory.getLogger("SkyClient");
    private static final WaypointManager INSTANCE = new WaypointManager();
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();

    public static final String DIM_OVERWORLD = "overworld";
    public static final String DIM_NETHER = "the_nether";
    public static final String DIM_END = "the_end";

    public static final class Waypoint {
        private String name;
        private String initial;
        private int x;
        private int y;
        private int z;
        private String dimension;
        private int color;
        private boolean enabled;

        public Waypoint(String name, int x, int y, int z, String dimension, int color, boolean enabled) {
            this(name, null, x, y, z, dimension, color, enabled);
        }

        public Waypoint(String name, String initial, int x, int y, int z, String dimension, int color, boolean enabled) {
            this.name = (name == null || name.isBlank()) ? "Waypoint" : name.trim();
            this.initial = sanitizeInitial(initial);
            this.x = x;
            this.y = y;
            this.z = z;
            this.dimension = normalizeDimension(dimension);
            this.color = color | 0xFF000000;
            this.enabled = enabled;
        }

        public String getName() { return name; }
        public void setName(String name) { this.name = (name == null || name.isBlank()) ? "Waypoint" : name.trim(); }
        public String getRawInitial() { return initial; }
        public String getInitial() {
            if (initial != null && !initial.isEmpty()) return initial;
            if (name != null && !name.isEmpty()) {
                return name.substring(0, 1).toUpperCase(Locale.ROOT);
            }
            return "W";
        }
        public void setInitial(String initial) { this.initial = sanitizeInitial(initial); }
        public int getX() { return x; }
        public void setX(int x) { this.x = x; }
        public int getY() { return y; }
        public void setY(int y) { this.y = y; }
        public int getZ() { return z; }
        public void setZ(int z) { this.z = z; }
        public String getDimension() { return dimension; }
        public void setDimension(String dimension) { this.dimension = normalizeDimension(dimension); }
        public int getColor() { return color; }
        public void setColor(int color) { this.color = color | 0xFF000000; }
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

    public void update(int index, Waypoint wp) {
        if (wp == null || index < 0 || index >= waypoints.size()) return;
        waypoints.set(index, wp);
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

    public static String sanitizeInitial(String raw) {
        if (raw == null) return "";
        String t = raw.trim();
        if (t.isEmpty()) return "";
        if (t.length() > 2) t = t.substring(0, 2);
        return t.toUpperCase(Locale.ROOT);
    }

    public static String normalizeDimension(String raw) {
        if (raw == null || raw.isBlank()) return DIM_OVERWORLD;
        String d = raw.trim().toLowerCase(Locale.ROOT);
        int colon = d.indexOf(':');
        if (colon >= 0 && colon + 1 < d.length()) {
            d = d.substring(colon + 1);
        }
        if (d.contains("nether")) return DIM_NETHER;
        if (d.contains("end")) return DIM_END;
        return DIM_OVERWORLD;
    }

    public static String dimensionLabel(String raw) {
        String d = normalizeDimension(raw);
        if (DIM_NETHER.equals(d)) return "Nether";
        if (DIM_END.equals(d)) return "End";
        return "Overworld";
    }

    public static String dimensionShort(String raw) {
        String d = normalizeDimension(raw);
        if (DIM_NETHER.equals(d)) return "NE";
        if (DIM_END.equals(d)) return "END";
        return "OW";
    }

    public static String nextDimension(String raw) {
        String d = normalizeDimension(raw);
        if (DIM_OVERWORLD.equals(d)) return DIM_NETHER;
        if (DIM_NETHER.equals(d)) return DIM_END;
        return DIM_OVERWORLD;
    }

    public static double[] projectCoordsForDimension(Waypoint wp, String currentDimRaw, boolean allowCrossDim) {
        if (wp == null) return null;
        String wpDim = normalizeDimension(wp.getDimension());
        String curDim = normalizeDimension(currentDimRaw);
        if (wpDim.equals(curDim)) {
            return new double[]{wp.getX() + 0.5, wp.getY() + 0.5, wp.getZ() + 0.5};
        }
        if (allowCrossDim) {
            if (DIM_OVERWORLD.equals(wpDim) && DIM_NETHER.equals(curDim)) {
                return new double[]{wp.getX() / 8.0 + 0.5, wp.getY() + 0.5, wp.getZ() / 8.0 + 0.5};
            }
            if (DIM_NETHER.equals(wpDim) && DIM_OVERWORLD.equals(curDim)) {
                return new double[]{wp.getX() * 8.0 + 0.5, wp.getY() + 0.5, wp.getZ() * 8.0 + 0.5};
            }
        }
        return null;
    }

    public static String formatDistance(double blocks) {
        if (!Double.isFinite(blocks) || blocks < 0) return "0m";
        if (blocks < 1000.0) {
            return Math.round(blocks) + "m";
        }
        if (blocks < 100000.0) {
            return String.format(Locale.ROOT, "%.1fkm", blocks / 1000.0);
        }
        return Math.round(blocks / 1000.0) + "km";
    }

    public void load() {
        waypoints.clear();
        if (!Files.exists(file)) {
            waypoints.add(new Waypoint("Spawn", "S", 0, 64, 0, DIM_OVERWORLD, 0xFF38BDF8, true));
            waypoints.add(new Waypoint("Base", "B", 128, 72, -96, DIM_OVERWORLD, 0xFF10B981, true));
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
                    String initial = obj.has("initial") ? obj.get("initial").getAsString() : "";
                    int x = obj.has("x") ? obj.get("x").getAsInt() : 0;
                    int y = obj.has("y") ? obj.get("y").getAsInt() : 64;
                    int z = obj.has("z") ? obj.get("z").getAsInt() : 0;
                    String dim = obj.has("dimension") ? obj.get("dimension").getAsString() : DIM_OVERWORLD;
                    int color = 0xFF38BDF8;
                    if (obj.has("color")) {
                        try {
                            String hex = obj.get("color").getAsString().replace("#", "");
                            long val = Long.parseLong(hex, 16);
                            if (hex.length() <= 6) val |= 0xFF000000L;
                            color = (int) val;
                        } catch (NumberFormatException ignored) {}
                    }
                    boolean enabled = !obj.has("enabled") || obj.get("enabled").getAsBoolean();
                    waypoints.add(new Waypoint(name, initial, x, y, z, dim, color, enabled));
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
                if (wp.initial != null && !wp.initial.isEmpty()) {
                    obj.addProperty("initial", wp.initial);
                }
                obj.addProperty("x", wp.x);
                obj.addProperty("y", wp.y);
                obj.addProperty("z", wp.z);
                obj.addProperty("dimension", wp.dimension);
                obj.addProperty("color", String.format(Locale.ROOT, "#%08X", wp.color));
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
