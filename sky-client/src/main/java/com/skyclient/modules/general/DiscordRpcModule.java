package com.skyclient.modules.general;

import com.google.gson.JsonArray;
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

import java.io.IOException;
import java.io.RandomAccessFile;
import java.net.StandardProtocolFamily;
import java.net.UnixDomainSocketAddress;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.channels.SocketChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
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
    private static final String WEBSITE_URL = "https://skyclient.cyou";
    private static final String DOWNLOAD_URL = "https://github.com/saktubear/skyclient/releases/latest";
    private static final long UPDATE_INTERVAL_MS = 10_000L;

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
    private volatile String lastSignature = "";
    private SocketChannel unixChannel = null;
    private RandomAccessFile winPipe = null;
    private boolean handshaked = false;

    public DiscordRpcModule() {
        super("discord_rpc", "Discord RPC", "Dedicated Sky Client Rich Presence that overrides Launcher RPC when enabled.", ModuleCategory.GENERAL, true, true);
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            try {
                clearOverrideLock();
                if (isConnected()) {
                    sendActivity(null, null, false);
                }
            } catch (Throwable ignored) {
            } finally {
                closeQuietly();
            }
        }, "SkyClient-DiscordRPC-Shutdown"));
    }

    @Override
    protected void onEnable() {
        lastUpdateMs = 0L;
        lastHeartbeatMs = 0L;
        lastSignature = "";
        writeOverrideLock();
        dispatchAsync(true);
    }

    @Override
    protected void onDisable() {
        lastSignature = "";
        clearOverrideLock();
        dispatchAsync(false);
    }

    @Override
    public void onTick() {
        long now = System.currentTimeMillis();
        if (now - lastUpdateMs < UPDATE_INTERVAL_MS) return;
        lastUpdateMs = now;
        if (isEnabled()) {
            writeOverrideLock();
        }
        dispatchAsync(isEnabled());
    }

    private void dispatchAsync(boolean active) {
        MinecraftClient mc = MinecraftClient.getInstance();
        String details = "In Main Menu";
        String stateLine = "Sky Client";
        int playerCount = 0;

        if (active && mc != null) {
            DetailMode mode = detailMode.getValue();
            String mcVer = safeVersion(mc);
            ServerInfo server = mc.getCurrentServerEntry();

            if (mc.isInSingleplayer()) {
                details = mode == DetailMode.MINIMAL ? "Playing Minecraft" : "Singleplayer Survival";
                stateLine = showMcVersion.getValue() ? ("Sky Client · " + mcVer) : "Sky Client";
            } else if (server != null && server.address != null && !server.address.isBlank()) {
                String cleanAddr = server.address.trim();
                if (mode == DetailMode.MINIMAL) {
                    details = "Playing Multiplayer";
                } else if (showServerIp.getValue()) {
                    details = cleanAddr;
                } else {
                    details = "Multiplayer Server";
                }
                if (mc.getNetworkHandler() != null) {
                    playerCount = mc.getNetworkHandler().getPlayerList().size();
                }
                if (mode == DetailMode.SERVER_AND_MODE && showPlayers.getValue() && playerCount > 0) {
                    stateLine = playerCount + " online" + (showMcVersion.getValue() ? " · " + mcVer : "");
                } else {
                    stateLine = showMcVersion.getValue() ? ("Sky Client · " + mcVer) : "Sky Client";
                }
            } else {
                details = mode == DetailMode.MINIMAL ? "Idle" : "In Menus";
                stateLine = showMcVersion.getValue() ? ("Sky Client · " + mcVer) : "Sky Client";
            }
        }

        final String finalDetails = details;
        final String finalState = stateLine;
        final boolean includeTimer = showElapsed.getValue();
        final String sig = active + "|" + finalDetails + "|" + finalState + "|" + includeTimer;
        if (active && sig.equals(lastSignature) && handshaked) return;

        executor.execute(() -> {
            try {
                if (!active) {
                    clearOverrideLock();
                    if (isConnected()) {
                        sendActivity(null, null, false);
                    }
                    closeQuietly();
                    lastSignature = sig;
                    return;
                }
                writeOverrideLock();
                if (!ensureConnected()) return;
                sendActivity(finalDetails, finalState, includeTimer);
                lastSignature = sig;
            } catch (Throwable ignored) {
                closeQuietly();
            }
        });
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

    private void writeOverrideLock() {
        if (overrideLockPath == null) return;
        long nowMs = System.currentTimeMillis();
        if (nowMs - lastHeartbeatMs < 3_000L) return;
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
            handshaked = true;
            return true;
        } catch (IOException e) {
            LOGGER.debug("Discord RPC handshake skipped: {}", e.getMessage());
            closeQuietly();
            return false;
        }
    }

    private boolean openWindowsPipe() {
        for (int i = 0; i < 10; i++) {
            try {
                winPipe = new RandomAccessFile("\\\\.\\pipe\\discord-ipc-" + i, "rw");
                return true;
            } catch (IOException ignored) {
                // Try next IPC slot
            }
        }
        return false;
    }

    private boolean openUnixSocket() {
        List<Path> dirs = new ArrayList<>();
        for (String env : new String[]{"XDG_RUNTIME_DIR", "TMPDIR", "TMP", "TEMP"}) {
            String val = System.getenv(env);
            if (val != null && !val.isBlank()) dirs.add(Path.of(val));
        }
        dirs.add(Path.of("/tmp"));
        String[] subdirs = {
                "",
                "app/com.discordapp.Discord",
                "app/com.discordapp.DiscordPTB",
                "app/com.discordapp.DiscordCanary",
                "app/dev.vencord.Vesktop",
                "app/io.github.vencord.Vesktop",
                "app/org.equicord.equibop",
                "snap.discord"
        };
        for (Path base : dirs) {
            for (String sub : subdirs) {
                Path folder = sub.isEmpty() ? base : base.resolve(sub);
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
        }
        return false;
    }

    private void sendActivity(String details, String stateLine, boolean includeTimer) throws IOException {
        JsonObject args = new JsonObject();
        args.addProperty("pid", processPid);
        if (details != null) {
            JsonObject activity = new JsonObject();
            activity.addProperty("type", 0);
            activity.addProperty("details", details);
            activity.addProperty("state", stateLine != null ? stateLine : "Sky Client");
            if (includeTimer) {
                JsonObject timestamps = new JsonObject();
                timestamps.addProperty("start", sessionStartEpoch);
                activity.add("timestamps", timestamps);
            }
            JsonObject assets = new JsonObject();
            assets.addProperty("large_image", "https://skyclient.cyou/sky-crest.png");
            assets.addProperty("large_text", "Sky Client");
            activity.add("assets", assets);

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

            args.add("activity", activity);
        }
        JsonObject payload = new JsonObject();
        payload.addProperty("cmd", "SET_ACTIVITY");
        payload.add("args", args);
        payload.addProperty("nonce", UUID.randomUUID().toString());
        writeFrame(1, payload.toString());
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
        }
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
