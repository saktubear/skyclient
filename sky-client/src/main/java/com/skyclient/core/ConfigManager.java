package com.skyclient.core;

import com.google.gson.*;
import com.skyclient.core.setting.Setting;
import com.skyclient.hud.HudElement;
import com.skyclient.hud.HudManager;
import net.fabricmc.loader.api.FabricLoader;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.Reader;
import java.io.Writer;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.function.BiConsumer;
import java.util.function.Consumer;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;

public final class ConfigManager {
    private static final Logger LOGGER = LoggerFactory.getLogger("SkyClient");
    private static final ConfigManager INSTANCE = new ConfigManager();
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final int CONFIG_VERSION = 2;
    private static final Set<String> LEGACY_PREMADE_PROFILES = Set.of(
            "minimal", "potpvp", "classic pvp", "boxing", "smp"
    );

    private final Path configDir;
    private final Path profilesDir;
    private final Path mainConfigFile;

    private String activeProfile = "Default";
    private boolean dirty = false;
    private long lastDirtyMs = 0L;

    private ConfigManager() {
        this.configDir = FabricLoader.getInstance().getConfigDir().resolve("skyclient");
        this.profilesDir = configDir.resolve("profiles");
        this.mainConfigFile = configDir.resolve("config.json");
    }

    public static ConfigManager getInstance() {
        return INSTANCE;
    }

    public String getActiveProfile() {
        return activeProfile;
    }

    public Path getConfigDir() {
        return configDir;
    }

    public void markDirty() {
        dirty = true;
        lastDirtyMs = System.currentTimeMillis();
    }

    public void tickAutoSave() {
        if (dirty && System.currentTimeMillis() - lastDirtyMs >= 750L) {
            save();
        }
        WaypointManager.getInstance().saveIfDirty();
    }

    public void load() {
        try {
            Files.createDirectories(profilesDir);
        } catch (IOException e) {
            LOGGER.warn("Failed to create Sky Client config directories", e);
        }

        WaypointManager.getInstance().load();

        if (!Files.exists(mainConfigFile)) {
            resetToSingleDefaultProfile();
            return;
        }

        try (Reader reader = Files.newBufferedReader(mainConfigFile, StandardCharsets.UTF_8)) {
            JsonObject root = JsonParser.parseReader(reader).getAsJsonObject();
            int version = root.has("configVersion") ? root.get("configVersion").getAsInt() : 1;
            if (version < CONFIG_VERSION) {
                // Clean up legacy premade & stale profiles and promote user's Default layout
                resetToSingleDefaultProfile();
                return;
            }

            pruneLegacyProfileFiles();

            if (root.has("activeProfile")) {
                activeProfile = root.get("activeProfile").getAsString();
            }
            if (activeProfile == null || activeProfile.isBlank()
                    || LEGACY_PREMADE_PROFILES.contains(activeProfile.toLowerCase())) {
                activeProfile = "Default";
            }
            applyJsonConfig(root);
        } catch (Exception e) {
            LOGGER.error("Failed to load Sky Client config, falling back to Default layout", e);
            resetToSingleDefaultProfile();
        }
        dirty = false;
    }

    private void resetToSingleDefaultProfile() {
        clearAllProfileFiles();
        this.activeProfile = "Default";
        HudManager.getInstance().applyPreset(HudPreset.DEFAULT);
        saveProfile("Default");
        save();
        dirty = false;
    }

    private void clearAllProfileFiles() {
        if (!Files.isDirectory(profilesDir)) return;
        try (Stream<Path> stream = Files.list(profilesDir)) {
            stream.filter(p -> p.toString().endsWith(".json")).forEach(p -> {
                try {
                    Files.deleteIfExists(p);
                } catch (IOException ignored) {
                }
            });
        } catch (IOException ignored) {
        }
    }

    private void pruneLegacyProfileFiles() {
        if (!Files.isDirectory(profilesDir)) return;
        try (Stream<Path> stream = Files.list(profilesDir)) {
            stream.filter(p -> p.toString().endsWith(".json")).forEach(p -> {
                String fn = p.getFileName().toString();
                String base = fn.substring(0, fn.length() - 5).toLowerCase();
                if (LEGACY_PREMADE_PROFILES.contains(base)) {
                    try {
                        Files.deleteIfExists(p);
                    } catch (IOException ignored) {
                    }
                }
            });
        } catch (IOException ignored) {
        }
    }

    public void save() {
        dirty = false;
        try {
            Files.createDirectories(profilesDir);
            JsonObject root = serializeCurrentConfig();
            try (Writer writer = Files.newBufferedWriter(mainConfigFile, StandardCharsets.UTF_8)) {
                GSON.toJson(root, writer);
            }
            WaypointManager.getInstance().saveIfDirty();
        } catch (IOException e) {
            LOGGER.error("Failed to save Sky Client config", e);
        }
    }

    public void saveProfile(String profileName) {
        if (profileName == null || profileName.isBlank()) return;
        String safe = sanitizeName(profileName);
        this.activeProfile = profileName;
        try {
            Files.createDirectories(profilesDir);
            JsonObject root = serializeCurrentConfig();
            root.addProperty("activeProfile", profileName);
            Path file = profilesDir.resolve(safe + ".json");
            try (Writer writer = Files.newBufferedWriter(file, StandardCharsets.UTF_8)) {
                GSON.toJson(root, writer);
            }
            save();
        } catch (IOException e) {
            LOGGER.error("Failed to save profile {}", profileName, e);
        }
    }

    public boolean loadProfile(String profileName) {
        if (profileName == null || profileName.isBlank()) return false;
        String safe = sanitizeName(profileName);
        Path file = profilesDir.resolve(safe + ".json");
        if (!Files.exists(file)) {
            if ("Default".equalsIgnoreCase(profileName)) {
                this.activeProfile = "Default";
                HudManager.getInstance().applyPreset(HudPreset.DEFAULT);
                saveProfile("Default");
                return true;
            }
            return false;
        }
        try (Reader reader = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
            JsonObject root = JsonParser.parseReader(reader).getAsJsonObject();
            this.activeProfile = profileName;
            applyJsonConfig(root);
            save();
            return true;
        } catch (Exception e) {
            LOGGER.error("Failed to load profile {}", profileName, e);
            return false;
        }
    }

    public boolean deleteProfile(String profileName) {
        if (profileName == null || "Default".equalsIgnoreCase(profileName)) return false;
        Path file = profilesDir.resolve(sanitizeName(profileName) + ".json");
        try {
            boolean deleted = Files.deleteIfExists(file);
            if (deleted && profileName.equalsIgnoreCase(activeProfile)) {
                loadProfile("Default");
            }
            return deleted;
        } catch (IOException e) {
            return false;
        }
    }

    public boolean renameProfile(String oldName, String newName) {
        if (oldName == null || newName == null || newName.isBlank()) return false;
        if ("Default".equalsIgnoreCase(oldName)) return false;
        String cleanNew = newName.trim();
        Path oldFile = profilesDir.resolve(sanitizeName(oldName) + ".json");
        Path newFile = profilesDir.resolve(sanitizeName(cleanNew) + ".json");
        if (!Files.exists(oldFile) || Files.exists(newFile)) return false;
        try (Reader r = Files.newBufferedReader(oldFile, StandardCharsets.UTF_8)) {
            JsonObject obj = JsonParser.parseReader(r).getAsJsonObject();
            obj.addProperty("activeProfile", cleanNew);
            try (Writer w = Files.newBufferedWriter(newFile, StandardCharsets.UTF_8)) {
                GSON.toJson(obj, w);
            }
            Files.deleteIfExists(oldFile);
            if (oldName.equalsIgnoreCase(activeProfile)) {
                activeProfile = cleanNew;
                save();
            }
            return true;
        } catch (IOException e) {
            LOGGER.warn("Failed to rename profile {} to {}", oldName, cleanNew, e);
            return false;
        }
    }

    public List<String> listProfiles() {
        List<String> list = new ArrayList<>();
        list.add("Default");
        if (Files.isDirectory(profilesDir)) {
            try (Stream<Path> stream = Files.list(profilesDir)) {
                stream.filter(p -> p.toString().endsWith(".json")).sorted().forEach(p -> {
                    String fn = p.getFileName().toString();
                    String base = fn.substring(0, fn.length() - 5);
                    if (LEGACY_PREMADE_PROFILES.contains(base.toLowerCase())) return;
                    try (Reader r = Files.newBufferedReader(p, StandardCharsets.UTF_8)) {
                        JsonObject obj = JsonParser.parseReader(r).getAsJsonObject();
                        String display = obj.has("activeProfile") ? obj.get("activeProfile").getAsString() : base;
                        if (!LEGACY_PREMADE_PROFILES.contains(display.toLowerCase())
                                && list.stream().noneMatch(existing -> existing.equalsIgnoreCase(display))) {
                            list.add(display);
                        }
                    } catch (Exception ignored) {
                        if (list.stream().noneMatch(existing -> existing.equalsIgnoreCase(base))) {
                            list.add(base);
                        }
                    }
                });
            } catch (IOException ignored) {
            }
        }
        return list;
    }

    private JsonObject serializeCurrentConfig() {
        JsonObject root = new JsonObject();
        root.addProperty("configVersion", CONFIG_VERSION);
        root.addProperty("activeProfile", activeProfile);

        JsonObject modulesObj = new JsonObject();
        for (Module m : ModuleManager.getInstance().getAll()) {
            JsonObject mObj = new JsonObject();
            mObj.addProperty("enabled", m.isEnabled());
            JsonObject settingsObj = new JsonObject();
            for (Setting<?> s : m.getSettings()) {
                settingsObj.add(s.getId(), s.toJson());
            }
            mObj.add("settings", settingsObj);
            modulesObj.add(m.getId(), mObj);
        }
        root.add("modules", modulesObj);

        JsonObject hudObj = new JsonObject();
        for (HudElement el : HudManager.getInstance().getElements()) {
            hudObj.add(el.getId(), el.toJson());
        }
        root.add("hudElements", hudObj);
        return root;
    }

    private static final String SHARE_PREFIX = "SKY1:";
    private static final String SHARE_API_URL = "https://skyclient.cyou/api/share";
    private static final Pattern SHORT_CODE_PATTERN = Pattern.compile("^[A-HJ-NP-Z2-9]{6,7}$");
    private static final int MAX_SHARE_CODE_CHARS = 32768;
    private static final int MAX_SHARE_JSON_BYTES = 65536;
    private static final int SHARE_HTTP_TIMEOUT_MS = 6000;
    private static final Gson COMPACT_GSON = new Gson();

    public static String normalizeShortShareCode(String raw) {
        if (raw == null) return "";
        return raw.trim().toUpperCase(Locale.ROOT).replaceAll("[\\s-]+", "");
    }

    public static boolean isShortShareCode(String raw) {
        return SHORT_CODE_PATTERN.matcher(normalizeShortShareCode(raw)).matches();
    }

    /**
     * Generates a SKY1 payload on the caller thread, then uploads it asynchronously to
     * https://skyclient.cyou/api/share to receive a short 6-7 character code.
     * Callback receives (codeOrFallback, isShortCode). If the server is unreachable or
     * not configured, falls back cleanly to the offline SKY1 payload (isShortCode=false).
     */
    public void exportShortShareCode(BiConsumer<String, Boolean> onComplete) {
        String payload = exportShareCode();
        if (payload.isEmpty()) {
            onComplete.accept("", false);
            return;
        }
        Thread worker = new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                JsonObject req = new JsonObject();
                req.addProperty("payload", payload);
                byte[] body = COMPACT_GSON.toJson(req).getBytes(StandardCharsets.UTF_8);

                conn = (HttpURLConnection) URI.create(SHARE_API_URL).toURL().openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(SHARE_HTTP_TIMEOUT_MS);
                conn.setReadTimeout(SHARE_HTTP_TIMEOUT_MS);
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                conn.setRequestProperty("Accept", "application/json");
                conn.setRequestProperty("User-Agent", "SkyClient/1.0");
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(body);
                }

                int status = conn.getResponseCode();
                if (status >= 200 && status < 300) {
                    String respText = readHttpStream(conn.getInputStream());
                    JsonElement el = JsonParser.parseString(respText);
                    if (el.isJsonObject() && el.getAsJsonObject().has("code")) {
                        String code = normalizeShortShareCode(el.getAsJsonObject().get("code").getAsString());
                        if (SHORT_CODE_PATTERN.matcher(code).matches()) {
                            onComplete.accept(code, true);
                            return;
                        }
                    }
                }
            } catch (Exception e) {
                LOGGER.warn("Short share code API unavailable; falling back to offline SKY1 code", e);
            } finally {
                if (conn != null) conn.disconnect();
            }
            onComplete.accept(payload, false);
        }, "SkyClient-ShareExport");
        worker.setDaemon(true);
        worker.start();
    }

    /**
     * Resolves a 6-7 character short code asynchronously into its SKY1 payload via
     * https://skyclient.cyou/api/share?code=XXXXXX.
     */
    public void fetchSharePayloadAsync(String rawCode, Consumer<String> onPayloadReady, Consumer<String> onError) {
        String code = normalizeShortShareCode(rawCode);
        if (!SHORT_CODE_PATTERN.matcher(code).matches()) {
            onError.accept("Enter a 6-7 char code (or SKY1:)");
            return;
        }
        Thread worker = new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                String url = SHARE_API_URL + "?code=" + URLEncoder.encode(code, StandardCharsets.UTF_8);
                conn = (HttpURLConnection) URI.create(url).toURL().openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(SHARE_HTTP_TIMEOUT_MS);
                conn.setReadTimeout(SHARE_HTTP_TIMEOUT_MS);
                conn.setRequestProperty("Accept", "application/json");
                conn.setRequestProperty("User-Agent", "SkyClient/1.0");

                int status = conn.getResponseCode();
                if (status >= 200 && status < 300) {
                    String respText = readHttpStream(conn.getInputStream());
                    JsonElement el = JsonParser.parseString(respText);
                    if (el.isJsonObject() && el.getAsJsonObject().has("payload")) {
                        String payload = el.getAsJsonObject().get("payload").getAsString();
                        if (payload != null && payload.startsWith(SHARE_PREFIX)) {
                            onPayloadReady.accept(payload);
                            return;
                        }
                    }
                    onError.accept("Invalid response from share server");
                    return;
                }
                if (status == 404) {
                    onError.accept("Share code not found or expired");
                    return;
                }
                if (status == 503) {
                    onError.accept("Short codes not configured on server yet");
                    return;
                }
                onError.accept("Share server error (" + status + ")");
            } catch (Exception e) {
                LOGGER.warn("Failed fetching share code {}", code, e);
                onError.accept("Could not reach skyclient.cyou");
            } finally {
                if (conn != null) conn.disconnect();
            }
        }, "SkyClient-ShareImport");
        worker.setDaemon(true);
        worker.start();
    }

    private static String readHttpStream(InputStream in) throws IOException {
        if (in == null) return "";
        try (BufferedReader br = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            StringBuilder sb = new StringBuilder();
            char[] buf = new char[1024];
            int total = 0;
            int read;
            while ((read = br.read(buf)) != -1) {
                total += read;
                if (total > MAX_SHARE_CODE_CHARS + 4096) {
                    throw new IOException("Share response exceeds safety limit");
                }
                sb.append(buf, 0, read);
            }
            return sb.toString();
        }
    }

    /**
     * Exports all registered modules (enabled + settings) and HUD element layouts
     * into a compact, URL-safe SKY1 share code.
     */
    public String exportShareCode() {
        JsonObject root = serializeCurrentConfig();
        root.addProperty("shareFormat", 1);
        byte[] utf8 = COMPACT_GSON.toJson(root).getBytes(StandardCharsets.UTF_8);
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream();
             GZIPOutputStream gzip = new GZIPOutputStream(baos)) {
            gzip.write(utf8);
            gzip.finish();
            String encoded = Base64.getUrlEncoder().withoutPadding().encodeToString(baos.toByteArray());
            return SHARE_PREFIX + encoded;
        } catch (IOException e) {
            LOGGER.error("Failed to generate Sky Client share code", e);
            return "";
        }
    }

    /**
     * Safely validates, decompresses, and imports a SKY1 share code into active modules and HUD elements.
     * Returns a user-facing summary message on success, or throws IllegalArgumentException on invalid input.
     */
    public String importShareCode(String rawInput) {
        if (rawInput == null) {
            throw new IllegalArgumentException("Share code is empty");
        }
        String trimmed = rawInput.trim().replaceAll("\\s+", "");
        if (!trimmed.startsWith(SHARE_PREFIX)) {
            throw new IllegalArgumentException("Enter a 6-7 char code or SKY1: payload");
        }
        if (trimmed.length() <= SHARE_PREFIX.length()) {
            throw new IllegalArgumentException("Share code is missing data");
        }
        if (trimmed.length() > MAX_SHARE_CODE_CHARS) {
            throw new IllegalArgumentException("Share code is too large");
        }

        byte[] compressed;
        try {
            compressed = Base64.getUrlDecoder().decode(trimmed.substring(SHARE_PREFIX.length()));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Share code contains invalid characters");
        }

        String json;
        try (GZIPInputStream gzip = new GZIPInputStream(new ByteArrayInputStream(compressed));
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[1024];
            int total = 0;
            int read;
            while ((read = gzip.read(buf)) != -1) {
                total += read;
                if (total > MAX_SHARE_JSON_BYTES) {
                    throw new IllegalArgumentException("Decoded config exceeds safety limit");
                }
                out.write(buf, 0, read);
            }
            json = out.toString(StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (IOException e) {
            throw new IllegalArgumentException("Could not decompress share code");
        }

        JsonObject root;
        try {
            JsonElement el = JsonParser.parseString(json);
            if (!el.isJsonObject()) {
                throw new IllegalArgumentException("Share code payload is invalid");
            }
            root = el.getAsJsonObject();
        } catch (JsonParseException e) {
            throw new IllegalArgumentException("Share code JSON is corrupted");
        }

        int[] counts = applyJsonConfigCounted(root);
        save();
        return "Imported " + counts[0] + " mods & " + counts[1] + " HUD items";
    }

    private void applyJsonConfig(JsonObject root) {
        applyJsonConfigCounted(root);
    }

    private int[] applyJsonConfigCounted(JsonObject root) {
        int modCount = 0;
        int hudCount = 0;
        if (root.has("modules") && root.get("modules").isJsonObject()) {
            JsonObject modulesObj = root.getAsJsonObject("modules");
            for (Module m : ModuleManager.getInstance().getAll()) {
                if (modulesObj.has(m.getId()) && modulesObj.get(m.getId()).isJsonObject()) {
                    JsonObject mObj = modulesObj.getAsJsonObject(m.getId());
                    if (mObj.has("enabled")) {
                        m.setEnabled(mObj.get("enabled").getAsBoolean());
                    }
                    if (mObj.has("settings") && mObj.get("settings").isJsonObject()) {
                        JsonObject sObj = mObj.getAsJsonObject("settings");
                        for (Setting<?> s : m.getSettings()) {
                            if (sObj.has(s.getId())) {
                                s.fromJson(sObj.get(s.getId()));
                            }
                        }
                    }
                    modCount++;
                }
            }
        }
        if (root.has("hudElements") && root.get("hudElements").isJsonObject()) {
            JsonObject hudObj = root.getAsJsonObject("hudElements");
            for (HudElement el : HudManager.getInstance().getElements()) {
                if (hudObj.has(el.getId()) && hudObj.get(el.getId()).isJsonObject()) {
                    el.fromJson(hudObj.getAsJsonObject(el.getId()));
                    hudCount++;
                }
            }
        }
        ModuleManager.getInstance().rebuildEnabledCache();
        HudManager.getInstance().markAllDirty();
        KeybindManager.getInstance().syncToVanillaBindings();
        return new int[]{modCount, hudCount};
    }

    private String sanitizeName(String name) {
        return name.replaceAll("[^a-zA-Z0-9._ -]", "_").trim();
    }
}
