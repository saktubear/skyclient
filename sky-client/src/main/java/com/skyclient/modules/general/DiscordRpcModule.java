package com.skyclient.modules.general;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import com.skyclient.core.setting.EnumSetting;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.ServerInfo;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.ByteArrayOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.net.StandardProtocolFamily;
import java.net.URI;
import java.net.UnixDomainSocketAddress;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.channels.SelectionKey;
import java.nio.channels.Selector;
import java.nio.channels.SocketChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Dedicated Sky Client Discord Rich Presence module communicating over Discord's local IPC socket/pipe.
 * Presence only publishes while this module is enabled, coordinates with Sky Launcher via a shared
 * override lock file so Client RPC always overrides Launcher RPC, and clears cleanly on disable/exit.
 */
public class DiscordRpcModule extends Module {
    private static final Logger LOGGER = LoggerFactory.getLogger("SkyClient");
    private static final String DEFAULT_CLIENT_APP_ID = "1582252277366915170";
    private static final String DEFAULT_ICON_URL =
            "https://cdn.discordapp.com/app-icons/1582252277366915170/3d6c8795a56fa2d28c8246b533279582.png?size=512";
    private static final String WEBSITE_URL = "https://skyclient.cyou";
    private static final String DOWNLOAD_URL = "https://github.com/saktubear/skyclient/releases/latest";
    private static final long UPDATE_INTERVAL_MS = 5_000L;
    private static final long KEEPALIVE_REFRESH_MS = 45_000L;
    private static final int IPC_READ_TIMEOUT_MS = 3_000;

    public enum DetailMode {
        SERVER_AND_MODE("Server & Mode"),
        SERVER_ONLY("Server Only"),
        MINIMAL("Minimal");

        private final String label;
        DetailMode(String label) { this.label = label; }
        public String getLabel() { return label; }
    }

    public final EnumSetting<DetailMode> detailMode = addSetting(
            new EnumSetting<>("displayMode", "Presence Detail", "Choose how much session info appears on Discord", DetailMode.SERVER_AND_MODE));
    public final BooleanSetting showServerIp = addSetting(
            new BooleanSetting("showServerIp", "Show Server IP", "Display multiplayer server address on your Discord profile", true));
    public final BooleanSetting showMcVersion = addSetting(
            new BooleanSetting("showMcVersion", "Show MC Version", "Include the active Minecraft version", true));
    public final BooleanSetting showElapsed = addSetting(
            new BooleanSetting("showElapsed", "Show Elapsed Timer", "Display session duration timer", true));
    public final BooleanSetting showPlayers = addSetting(
            new BooleanSetting("showPlayers", "Show Player Count", "Show online player count while in multiplayer", true));

    private final long sessionStartEpoch = System.currentTimeMillis() / 1000L;
    private final String clientAppId = resolveClientAppId();
    private final Path overrideLockPath = resolveOverrideLockPath();
    private final long processPid = ProcessHandle.current().pid();
    private final ExecutorService executor = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "SkyClient-DiscordRPC");
        t.setDaemon(true);
        return t;
    });

    private volatile long lastUpdateMs = 0L;
    private volatile long lastHeartbeatMs = 0L;
    private volatile long lastSentAtMs = 0L;
    private volatile String lastSignature = "";
    private volatile String resolvedIconKeyOrUrl = DEFAULT_ICON_URL;
    private volatile boolean iconLookupStarted = false;
    private SocketChannel unixChannel = null;
    private RandomAccessFile winPipe = null;
    private boolean handshaked = false;

    private static final class Frame {
        final int opcode;
        final String evt;

        Frame(int opcode, String evt) {
            this.opcode = opcode;
            this.evt = evt;
        }
    }

    public DiscordRpcModule() {
        super("discord_rpc", "Discord RPC", "Dedicated Sky Client Rich Presence that overrides Launcher RPC when enabled.", ModuleCategory.GENERAL, true, true);
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            try {
                clearOverrideLock();
                if (isConnected()) {
                    sendClearActivity();
                }
            } catch (Throwable ignored) {
            } finally {
                closeQuietly();
            }
        }, "SkyClient-DiscordRPC-Shutdown"));
    }

    public void initializeAfterConfigLoad() {
        if (isEnabled()) {
            onEnable();
        } else {
            clearOverrideLock();
        }
    }

    @Override
    protected void onEnable() {
        lastUpdateMs = 0L;
        lastHeartbeatMs = 0L;
        lastSentAtMs = 0L;
        lastSignature = "";
        writeOverrideLock(true);
        dispatchAsync(true);
    }

    @Override
    protected void onDisable() {
        lastSignature = "";
        lastSentAtMs = 0L;
        clearOverrideLock();
        dispatchAsync(false);
    }

    @Override
    public void onTick() {
        long now = System.currentTimeMillis();
        if (now - lastUpdateMs < UPDATE_INTERVAL_MS) return;
        lastUpdateMs = now;
        if (isEnabled()) {
            writeOverrideLock(false);
        }
        dispatchAsync(isEnabled());
    }

    private void dispatchAsync(boolean active) {
        MinecraftClient mc = MinecraftClient.getInstance();
        String details = "In Menus";
        String stateLine = "Sky Client";

        if (active && mc != null) {
            DetailMode mode = detailMode.getValue();
            String mcVer = safeVersion(mc);
            ServerInfo server = mc.getCurrentServerEntry();

            if (mc.isInSingleplayer()) {
                details = mode == DetailMode.MINIMAL ? "Playing Minecraft" : "Singleplayer Survival";
                stateLine = showMcVersion.getValue() ? ("Sky Client \u00b7 " + mcVer) : "Sky Client";
            } else if (server != null && server.address != null && !server.address.isBlank()) {
                String cleanAddr = server.address.trim();
                if (mode == DetailMode.MINIMAL) {
                    details = "Playing Multiplayer";
                } else if (showServerIp.getValue()) {
                    details = cleanAddr;
                } else {
                    details = "Multiplayer Server";
                }
                int playerCount = mc.getNetworkHandler() != null
                        ? mc.getNetworkHandler().getPlayerList().size()
                        : 0;
                if (mode == DetailMode.SERVER_AND_MODE && showPlayers.getValue() && playerCount > 0) {
                    stateLine = playerCount + " online" + (showMcVersion.getValue() ? " \u00b7 " + mcVer : "");
                } else {
                    stateLine = showMcVersion.getValue() ? ("Sky Client \u00b7 " + mcVer) : "Sky Client";
                }
            } else {
                details = mode == DetailMode.MINIMAL ? "Idle" : "In Menus";
                stateLine = showMcVersion.getValue() ? ("Sky Client \u00b7 " + mcVer) : "Sky Client";
            }
        }

        final String finalDetails = details;
        final String finalState = stateLine;
        final boolean includeTimer = showElapsed.getValue();
        final String sig = active + "|" + finalDetails + "|" + finalState + "|" + includeTimer + "|" + resolvedIconKeyOrUrl;
        long nowMs = System.currentTimeMillis();
        if (active && sig.equals(lastSignature) && isConnected() && (nowMs - lastSentAtMs) < KEEPALIVE_REFRESH_MS) {
            return;
        }

        executor.execute(() -> {
            try {
                if (!active) {
                    clearOverrideLock();
                    if (isConnected()) {
                        sendClearActivity();
                    }
                    closeQuietly();
                    lastSignature = "";
                    lastSentAtMs = 0L;
                    return;
                }

                ensureIconResolved();
                writeOverrideLock(false);
                if (!ensureConnected()) {
                    return;
                }

                if (sendActivityWithFallback(finalDetails, finalState, includeTimer)) {
                    lastSignature = sig;
                    lastSentAtMs = System.currentTimeMillis();
                } else {
                    closeQuietly();
                    lastSignature = "";
                    lastSentAtMs = 0L;
                }
            } catch (Throwable err) {
                LOGGER.warn("Sky Client Discord RPC error: {}", err.getMessage());
                closeQuietly();
                lastSignature = "";
                lastSentAtMs = 0L;
            }
        });
    }

    private void ensureIconResolved() {
        if (iconLookupStarted) return;
        iconLookupStarted = true;
        try {
            HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(3))
                    .build();

            HttpRequest assetsReq = HttpRequest.newBuilder()
                    .uri(URI.create("https://discord.com/api/v10/oauth2/applications/" + clientAppId + "/assets"))
                    .timeout(Duration.ofSeconds(3))
                    .header("User-Agent", "SkyClient/1.0")
                    .GET()
                    .build();
            HttpResponse<String> assetsResp = client.send(assetsReq, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (assetsResp.statusCode() >= 200 && assetsResp.statusCode() < 300) {
                JsonElement el = JsonParser.parseString(assetsResp.body());
                if (el != null && el.isJsonArray()) {
                    JsonArray arr = el.getAsJsonArray();
                    String fallbackName = null;
                    for (JsonElement item : arr) {
                        if (!item.isJsonObject()) continue;
                        JsonObject obj = item.getAsJsonObject();
                        if (!obj.has("name")) continue;
                        String name = obj.get("name").getAsString();
                        if (fallbackName == null && !name.isBlank()) fallbackName = name;
                        String low = name.toLowerCase(Locale.ROOT);
                        if (low.contains("sky") || low.contains("icon") || low.contains("logo")) {
                            resolvedIconKeyOrUrl = name;
                            return;
                        }
                    }
                    if (fallbackName != null) {
                        resolvedIconKeyOrUrl = fallbackName;
                        return;
                    }
                }
            }

            HttpRequest rpcReq = HttpRequest.newBuilder()
                    .uri(URI.create("https://discord.com/api/v10/applications/" + clientAppId + "/rpc"))
                    .timeout(Duration.ofSeconds(3))
                    .header("User-Agent", "SkyClient/1.0")
                    .GET()
                    .build();
            HttpResponse<String> rpcResp = client.send(rpcReq, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (rpcResp.statusCode() >= 200 && rpcResp.statusCode() < 300) {
                JsonObject obj = JsonParser.parseString(rpcResp.body()).getAsJsonObject();
                if (obj.has("icon") && !obj.get("icon").isJsonNull()) {
                    String hash = obj.get("icon").getAsString().trim();
                    if (!hash.isEmpty()) {
                        resolvedIconKeyOrUrl = "https://cdn.discordapp.com/app-icons/" + clientAppId + "/" + hash + ".png?size=512";
                    }
                }
            }
        } catch (Throwable ignored) {
            // Keep DEFAULT_ICON_URL fallback
        }
    }

    private static String resolveClientAppId() {
        String prop = System.getProperty("skyclient.discordAppId");
        if (prop != null && !prop.isBlank()) return prop.trim();
        String env = System.getenv("SKYCLIENT_DISCORD_APP_ID");
        if (env != null && !env.isBlank()) return env.trim();
        return DEFAULT_CLIENT_APP_ID;
    }

    private static Path resolveOverrideLockPath() {
        String prop = System.getProperty("skyclient.rpcLock");
        if (prop != null && !prop.isBlank()) return Path.of(prop.trim());
        String env = System.getenv("SKYCLIENT_RPC_LOCK");
        if (env != null && !env.isBlank()) return Path.of(env.trim());

        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        String home = System.getProperty("user.home", "");
        if (os.contains("win")) {
            String appData = System.getenv("APPDATA");
            if (appData != null && !appData.isBlank()) {
                return Path.of(appData, "SkyLauncher", "client_rpc_active.json");
            }
        } else if (os.contains("mac")) {
            return Path.of(home, "Library", "Application Support", "SkyLauncher", "client_rpc_active.json");
        } else {
            String xdg = System.getenv("XDG_DATA_HOME");
            if (xdg != null && !xdg.isBlank()) {
                return Path.of(xdg, "SkyLauncher", "client_rpc_active.json");
            }
            return Path.of(home, ".local", "share", "SkyLauncher", "client_rpc_active.json");
        }
        return null;
    }

    private void writeOverrideLock(boolean force) {
        if (overrideLockPath == null) return;
        long nowMs = System.currentTimeMillis();
        if (!force && nowMs - lastHeartbeatMs < 3_000L) return;
        lastHeartbeatMs = nowMs;
        try {
            Path parent = overrideLockPath.getParent();
            if (parent != null) Files.createDirectories(parent);
            JsonObject obj = new JsonObject();
            obj.addProperty("active", true);
            obj.addProperty("pid", processPid);
            obj.addProperty("ts", nowMs / 1000L);
            obj.addProperty("appId", clientAppId);
            Files.writeString(overrideLockPath, obj.toString(), StandardCharsets.UTF_8);
        } catch (Throwable ignored) {
            // Non-fatal if launcher directory is read-only
        }
    }

    private void clearOverrideLock() {
        lastHeartbeatMs = 0L;
        if (overrideLockPath == null) return;
        try {
            if (!Files.exists(overrideLockPath)) return;
            String raw = Files.readString(overrideLockPath, StandardCharsets.UTF_8);
            JsonObject obj = JsonParser.parseString(raw).getAsJsonObject();
            long lockPid = obj.has("pid") ? obj.get("pid").getAsLong() : 0L;
            if (lockPid == 0L || lockPid == processPid) {
                Files.deleteIfExists(overrideLockPath);
            }
        } catch (Throwable ignored) {
            try { Files.deleteIfExists(overrideLockPath); } catch (Throwable ignored2) {}
        }
    }

    private String safeVersion(MinecraftClient mc) {
        try {
            String ver = mc.getGameVersion();
            return (ver == null || ver.isBlank()) ? "Fabric" : ver;
        } catch (Throwable ignored) {
            return "Fabric";
        }
    }

    private boolean isConnected() {
        return handshaked && ((unixChannel != null && unixChannel.isOpen()) || winPipe != null);
    }

    private boolean ensureConnected() {
        if (isConnected()) return true;
        closeQuietly();
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        boolean opened = os.contains("win") ? openWindowsPipe() : openUnixSocket();
        if (!opened) return false;
        try {
            JsonObject handshake = new JsonObject();
            handshake.addProperty("v", 1);
            handshake.addProperty("client_id", clientAppId);
            writeFrame(0, handshake.toString());

            Frame ready = readFrame();
            if (ready == null || ready.opcode == 2 || "ERROR".equalsIgnoreCase(ready.evt)) {
                LOGGER.warn("Discord RPC handshake rejected on local pipe");
                closeQuietly();
                return false;
            }
            handshaked = true;
            LOGGER.info("Connected Sky Client Discord RPC (appId={})", clientAppId);
            return true;
        } catch (IOException e) {
            LOGGER.warn("Discord RPC handshake failed: {}", e.getMessage());
            closeQuietly();
            return false;
        }
    }

    private boolean openWindowsPipe() {
        for (int i = 0; i < 10; i++) {
            String pipePath = "\\\\.\\pipe\\discord-ipc-" + i;
            for (int attempt = 0; attempt < 2; attempt++) {
                try {
                    winPipe = new RandomAccessFile(pipePath, "rw");
                    return true;
                } catch (IOException err) {
                    String msg = err.getMessage() != null ? err.getMessage().toLowerCase(Locale.ROOT) : "";
                    if (attempt == 0 && msg.contains("busy")) {
                        try { Thread.sleep(80); } catch (InterruptedException ignored) {}
                    } else {
                        break;
                    }
                }
            }
        }
        return false;
    }

    private static String detectUnixUid() {
        String uidEnv = System.getenv("UID");
        if (uidEnv != null && !uidEnv.isBlank() && uidEnv.trim().chars().allMatch(Character::isDigit)) {
            return uidEnv.trim();
        }
        try {
            String status = Files.readString(Path.of("/proc/self/status"), StandardCharsets.UTF_8);
            for (String line : status.split("\n")) {
                if (line.startsWith("Uid:")) {
                    String[] parts = line.substring(4).trim().split("\\s+");
                    if (parts.length > 0 && parts[0].chars().allMatch(Character::isDigit)) {
                        return parts[0];
                    }
                }
            }
        } catch (Throwable ignored) {
        }
        return null;
    }

    private boolean openUnixSocket() {
        Set<Path> baseDirs = new LinkedHashSet<>();
        for (String env : new String[]{"XDG_RUNTIME_DIR", "TMPDIR", "TMP", "TEMP"}) {
            String val = System.getenv(env);
            if (val != null && !val.isBlank()) baseDirs.add(Path.of(val.trim()));
        }
        String uid = detectUnixUid();
        if (uid != null) {
            baseDirs.add(Path.of("/run/user/" + uid));
        }
        baseDirs.add(Path.of("/tmp"));

        String[] subdirs = {
                "",
                "app/com.discordapp.Discord",
                "app/com.discordapp.DiscordPTB",
                "app/com.discordapp.DiscordCanary",
                "app/dev.vencord.Vesktop",
                "app/io.github.vencord.Vesktop",
                "app/org.equicord.equibop",
                "app/xyz.armcord.ArmCord",
                "app/app.legcord.Legcord",
                "app/com.spikehd.Dorion",
                "app/io.github.spacingbat3.webcord",
                "app/io.github.milkshiift.GoofCord",
                ".flatpak/com.discordapp.Discord/xdg-run",
                ".flatpak/com.discordapp.DiscordPTB/xdg-run",
                ".flatpak/com.discordapp.DiscordCanary/xdg-run",
                ".flatpak/dev.vencord.Vesktop/xdg-run",
                ".flatpak/io.github.vencord.Vesktop/xdg-run",
                ".flatpak/org.equicord.equibop/xdg-run",
                "snap.discord",
                "snap.discord-ptb",
                "snap.discord-canary",
                "snap.vesktop",
                "vesktop"
        };

        List<Path> dirs = new ArrayList<>();
        for (Path base : baseDirs) {
            for (String sub : subdirs) {
                Path folder = sub.isEmpty() ? base : base.resolve(sub);
                if (!dirs.contains(folder)) dirs.add(folder);
            }
        }

        for (Path folder : dirs) {
            if (!Files.isDirectory(folder)) continue;
            for (int i = 0; i < 10; i++) {
                Path sock = folder.resolve("discord-ipc-" + i);
                if (!Files.exists(sock)) continue;
                try {
                    SocketChannel ch = SocketChannel.open(StandardProtocolFamily.UNIX);
                    ch.connect(UnixDomainSocketAddress.of(sock));
                    unixChannel = ch;
                    return true;
                } catch (IOException ignored) {
                    // Try next socket
                }
            }
        }
        return false;
    }

    private JsonObject buildActivityPayload(
            String details,
            String stateLine,
            boolean includeTimer,
            boolean includeType,
            boolean includeButtons,
            boolean includeAssets
    ) {
        JsonObject activity = new JsonObject();
        if (includeType) {
            activity.addProperty("type", 0);
        }
        activity.addProperty("details", details);
        activity.addProperty("state", stateLine != null ? stateLine : "Sky Client");
        if (includeTimer) {
            JsonObject timestamps = new JsonObject();
            timestamps.addProperty("start", sessionStartEpoch);
            activity.add("timestamps", timestamps);
        }
        if (includeAssets && resolvedIconKeyOrUrl != null && !resolvedIconKeyOrUrl.isBlank()) {
            JsonObject assets = new JsonObject();
            assets.addProperty("large_image", resolvedIconKeyOrUrl);
            assets.addProperty("large_text", "Sky Client");
            activity.add("assets", assets);
        }
        if (includeButtons) {
            JsonArray buttons = new JsonArray();
            JsonObject btnSite = new JsonObject();
            btnSite.addProperty("label", "Website");
            btnSite.addProperty("url", WEBSITE_URL);
            buttons.add(btnSite);
            JsonObject btnDl = new JsonObject();
            btnDl.addProperty("label", "Download Sky Client");
            btnDl.addProperty("url", DOWNLOAD_URL);
            buttons.add(btnDl);
            activity.add("buttons", buttons);
        }

        JsonObject args = new JsonObject();
        args.addProperty("pid", processPid);
        args.add("activity", activity);

        JsonObject payload = new JsonObject();
        payload.addProperty("cmd", "SET_ACTIVITY");
        payload.add("args", args);
        payload.addProperty("nonce", UUID.randomUUID().toString());
        return payload;
    }

    private boolean sendActivityWithFallback(String details, String stateLine, boolean includeTimer) {
        boolean[][] attempts = {
                {true, true, true},
                {false, true, true},
                {false, false, true},
                {false, false, false}
        };

        for (boolean[] cfg : attempts) {
            JsonObject payload = buildActivityPayload(details, stateLine, includeTimer, cfg[0], cfg[1], cfg[2]);
            try {
                writeFrame(1, payload.toString());
                Frame reply = readFrame();
                if (reply == null) {
                    // Timeout (e.g. arRPC/Vesktop suppressing ACKs): treat frame as accepted without closing pipe.
                    return true;
                }
                if (reply.opcode == 2) {
                    return false;
                }
                if ("ERROR".equalsIgnoreCase(reply.evt)) {
                    LOGGER.debug("Discord RPC SET_ACTIVITY rejected variant (type={}, buttons={}, assets={}), trying simpler payload",
                            cfg[0], cfg[1], cfg[2]);
                    continue;
                }
                return true;
            } catch (IOException e) {
                LOGGER.warn("Discord RPC write/read error: {}", e.getMessage());
                return false;
            }
        }
        return false;
    }

    private static final com.google.gson.Gson NULL_GSON = new com.google.gson.GsonBuilder().serializeNulls().create();

    private void sendClearActivity() throws IOException {
        JsonObject args = new JsonObject();
        args.addProperty("pid", processPid);
        args.add("activity", com.google.gson.JsonNull.INSTANCE);
        JsonObject payload = new JsonObject();
        payload.addProperty("cmd", "SET_ACTIVITY");
        payload.add("args", args);
        payload.addProperty("nonce", UUID.randomUUID().toString());
        writeFrame(1, NULL_GSON.toJson(payload));
    }

    private void writeFrame(int opcode, String json) throws IOException {
        byte[] data = json.getBytes(StandardCharsets.UTF_8);
        ByteBuffer buf = ByteBuffer.allocate(8 + data.length).order(ByteOrder.LITTLE_ENDIAN);
        buf.putInt(opcode);
        buf.putInt(data.length);
        buf.put(data);
        buf.flip();
        if (unixChannel != null) {
            while (buf.hasRemaining()) {
                unixChannel.write(buf);
            }
        } else if (winPipe != null) {
            winPipe.write(buf.array());
        } else {
            throw new IOException("Discord IPC pipe closed");
        }
    }

    /**
     * Reads one IPC frame. Returns {@code null} on Unix read timeout (preserving open connection),
     * or throws {@link IOException} when the stream is broken/closed.
     */
    private Frame readFrame() throws IOException {
        byte[] header = new byte[8];
        if (!readExact(header)) {
            return null;
        }
        ByteBuffer hb = ByteBuffer.wrap(header).order(ByteOrder.LITTLE_ENDIAN);
        int opcode = hb.getInt();
        int len = hb.getInt();
        if (len < 0 || len > 1024 * 1024) {
            throw new IOException("Invalid Discord IPC frame length: " + len);
        }
        byte[] body = new byte[len];
        if (len > 0 && !readExact(body)) {
            throw new EOFException("Discord IPC frame truncated");
        }
        String evt = null;
        try {
            JsonObject obj = JsonParser.parseString(new String(body, StandardCharsets.UTF_8)).getAsJsonObject();
            if (obj.has("evt") && !obj.get("evt").isJsonNull()) {
                evt = obj.get("evt").getAsString();
            }
        } catch (Throwable ignored) {
        }
        return new Frame(opcode, evt);
    }

    private boolean readExact(byte[] dst) throws IOException {
        if (winPipe != null) {
            winPipe.readFully(dst);
            return true;
        }
        if (unixChannel != null) {
            ByteBuffer buf = ByteBuffer.wrap(dst);
            boolean prevBlocking = unixChannel.isBlocking();
            try (Selector selector = Selector.open()) {
                unixChannel.configureBlocking(false);
                unixChannel.register(selector, SelectionKey.OP_READ);
                long deadline = System.currentTimeMillis() + IPC_READ_TIMEOUT_MS;
                while (buf.hasRemaining()) {
                    long remaining = deadline - System.currentTimeMillis();
                    if (remaining <= 0) {
                        return false;
                    }
                    int ready = selector.select(remaining);
                    if (ready == 0) {
                        return false;
                    }
                    int n = unixChannel.read(buf);
                    if (n < 0) {
                        throw new EOFException("Discord IPC closed");
                    }
                }
            } finally {
                if (unixChannel.isOpen()) {
                    unixChannel.configureBlocking(prevBlocking);
                }
            }
            return true;
        }
        throw new IOException("Discord IPC closed");
    }

    private void closeQuietly() {
        handshaked = false;
        if (unixChannel != null) {
            try { unixChannel.close(); } catch (IOException ignored) {}
            unixChannel = null;
        }
        if (winPipe != null) {
            try { winPipe.close(); } catch (IOException ignored) {}
            winPipe = null;
        }
    }
}
