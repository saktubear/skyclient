package com.skyclient.modules.general;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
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

/**
 * Local Discord Rich Presence module communicating strictly over Discord's local IPC socket/pipe.
 * Presence is only published while this module is enabled and clears immediately when toggled off.
 */
public class DiscordRpcModule extends Module {
    private static final Logger LOGGER = LoggerFactory.getLogger("SkyClient");
    private static final String DISCORD_APP_ID = "1582252277366915170";
    private static final String WEBSITE_URL = "https://skyclient.cyou";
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
    private volatile long lastUpdateMs = 0L;
    private volatile String lastSignature = "";
    private volatile boolean workerRunning = false;
    private SocketChannel unixChannel = null;
    private RandomAccessFile winPipe = null;
    private boolean handshaked = false;

    public DiscordRpcModule() {
        super("discord_rpc", "Discord RPC", "Shows live Sky Client Rich Presence over local Discord IPC when enabled.", ModuleCategory.GENERAL, true, true);
    }

    @Override
    protected void onEnable() {
        lastUpdateMs = 0L;
        lastSignature = "";
        dispatchAsync(true);
    }

    @Override
    protected void onDisable() {
        lastSignature = "";
        dispatchAsync(false);
    }

    @Override
    public void onTick() {
        long now = System.currentTimeMillis();
        if (now - lastUpdateMs < UPDATE_INTERVAL_MS) return;
        lastUpdateMs = now;
        dispatchAsync(isEnabled());
    }

    private void dispatchAsync(boolean active) {
        if (workerRunning) return;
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
        if (sig.equals(lastSignature) && handshaked) return;

        workerRunning = true;
        Thread t = new Thread(() -> {
            try {
                if (!active) {
                    if (isConnected()) {
                        sendActivity(null, null, false);
                    }
                    closeQuietly();
                    lastSignature = sig;
                    return;
                }
                if (!ensureConnected()) return;
                sendActivity(finalDetails, finalState, includeTimer);
                lastSignature = sig;
            } catch (Throwable ignored) {
                closeQuietly();
            } finally {
                workerRunning = false;
            }
        }, "SkyClient-DiscordRPC");
        t.setDaemon(true);
        t.start();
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
            handshake.addProperty("client_id", DISCORD_APP_ID);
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
        args.addProperty("pid", ProcessHandle.current().pid());
        if (details != null) {
            JsonObject activity = new JsonObject();
            activity.addProperty("details", details);
            activity.addProperty("state", stateLine != null ? stateLine : "Sky Client");
            if (includeTimer) {
                JsonObject timestamps = new JsonObject();
                timestamps.addProperty("start", sessionStartEpoch);
                activity.add("timestamps", timestamps);
            }
            JsonObject assets = new JsonObject();
            assets.addProperty("large_text", "Sky Client");
            activity.add("assets", assets);

            JsonArray buttons = new JsonArray();
            JsonObject btn = new JsonObject();
            btn.addProperty("label", "Sky Client");
            btn.addProperty("url", WEBSITE_URL);
            buttons.add(btn);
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
