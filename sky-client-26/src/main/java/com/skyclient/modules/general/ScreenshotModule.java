package com.skyclient.modules.general;

import com.skyclient.SkyClient26Mod;
import com.skyclient.core.Module;
import com.skyclient.core.ModuleCategory;
import com.skyclient.core.setting.BooleanSetting;
import net.minecraft.client.Minecraft;
import net.minecraft.nbt.Tag;
import net.minecraft.nbt.StringTag;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.network.chat.Style;
import net.minecraft.network.chat.contents.TranslatableContents;
import net.minecraft.ChatFormatting;
import net.minecraft.resources.Identifier;
import net.minecraft.util.Util;

import javax.imageio.ImageIO;
import java.awt.GraphicsEnvironment;
import java.awt.Image;
import java.awt.Toolkit;
import java.awt.datatransfer.DataFlavor;
import java.awt.datatransfer.Transferable;
import java.awt.datatransfer.UnsupportedFlavorException;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.util.Locale;
import java.util.Optional;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Screenshot enhancement module that adds a clickable [Copy] button to every screenshot message,
 * supports optional auto-copy, and copies PNG images across Linux, macOS, and Windows clipboards.
 */
public class ScreenshotModule extends Module {
    public static final Identifier COPY_ACTION_ID = Identifier.fromNamespaceAndPath("skyclient", "copy_screenshot");

    public final BooleanSetting copyButton = addSetting(new BooleanSetting("copyButton", "Show [Copy] Button", "Add a clickable Copy button to every screenshot chat message", true));
    public final BooleanSetting openButton = addSetting(new BooleanSetting("openButton", "Show [Open] Button", "Add a clickable Open Folder button beside Copy", false));
    public final BooleanSetting autoCopy = addSetting(new BooleanSetting("autoCopy", "Auto-Copy Screenshots", "Automatically copy taken screenshots to system clipboard", false));

    public ScreenshotModule() {
        super("screenshot", "Screenshot Copy", "Adds a clickable [Copy] button to every screenshot taken in chat.", ModuleCategory.GENERAL, true, true);
    }

    public Component decorateScreenshotMessage(Component original) {
        if (!isEnabled()) return original;

        File shotFile = extractScreenshotFile(original);
        if (shotFile == null) return original;

        if (autoCopy.getValue()) {
            copyScreenshotAsync(shotFile, Minecraft.getInstance(), false);
        }

        if (!copyButton.getValue() && !openButton.getValue()) {
            return original;
        }

        MutableComponent result = original.copy();
        if (copyButton.getValue()) {
            MutableComponent copyTag = Component.literal(" [Copy]").withStyle(style -> style
                    .withColor(0x10B981)
                    .withBold(true)
                    .withClickEvent(new ClickEvent.Custom(COPY_ACTION_ID, Optional.of(StringTag.valueOf(shotFile.getAbsolutePath()))))
                    .withHoverEvent(new HoverEvent.ShowText(Component.literal("Click to copy screenshot image to clipboard")))
            );
            result.append(copyTag);
        }
        if (openButton.getValue()) {
            MutableComponent openTag = Component.literal(" [Open]").withStyle(style -> style
                    .withColor(0xD4D4D8)
                    .withClickEvent(new ClickEvent.OpenFile(shotFile.getAbsoluteFile()))
                    .withHoverEvent(new HoverEvent.ShowText(Component.literal("Open screenshot file")))
            );
            result.append(openTag);
        }
        return result;
    }

    public static void handleCopyClick(Optional<Tag> payload, Minecraft mc) {
        if (payload.isEmpty()) {
            notifyUser(mc, "Missing screenshot path", false);
            return;
        }
        String path = payload.get().asString().orElse(null);
        if (path == null || path.isBlank() || mc == null || mc.gameDirectory == null) {
            notifyUser(mc, "Invalid screenshot path", false);
            return;
        }
        File file = resolveSafeScreenshot(mc.gameDirectory, path);
        if (file == null) {
            notifyUser(mc, "Blocked invalid screenshot path", false);
            return;
        }
        copyScreenshotAsync(file, mc, true);
    }

    private static File resolveSafeScreenshot(File gameDir, String rawPath) {
        try {
            File screenshotsDir = new File(gameDir, "screenshots").getCanonicalFile();
            File candidate = new File(rawPath).getCanonicalFile();
            String basePath = screenshotsDir.getPath() + File.separator;
            String targetPath = candidate.getPath();
            if (!targetPath.startsWith(basePath)) {
                return null;
            }
            if (!targetPath.toLowerCase(Locale.ROOT).endsWith(".png")) {
                return null;
            }
            return candidate;
        } catch (IOException ignored) {
            return null;
        }
    }

    private static File extractScreenshotFile(Component text) {
        AtomicReference<File> found = new AtomicReference<>();
        text.visit((style, str) -> {
            if (found.get() == null && style.getClickEvent() instanceof ClickEvent.OpenFile openFile) {
                found.set(openFile.file());
            }
            return Optional.empty();
        }, Style.EMPTY);
        if (found.get() != null) return found.get();

        if (text.getContents() instanceof TranslatableContents tc) {
            for (Object arg : tc.getArgs()) {
                if (arg instanceof Component argText) {
                    File nested = extractScreenshotFile(argText);
                    if (nested != null) return nested;
                }
            }
        }
        return null;
    }

    private static void copyScreenshotAsync(File file, Minecraft mc, boolean notify) {
        Util.ioPool().execute(() -> {
            if (!waitForFileReady(file)) {
                if (notify && mc != null) {
                    notifyUser(mc, "Screenshot file not found or still saving", false);
                }
                return;
            }
            boolean ok = copyImageToSystemClipboard(file);
            if (notify && mc != null) {
                notifyUser(mc, ok ? "Copied screenshot to clipboard!" : "Failed to copy screenshot (check game log)", ok);
            }
        });
    }

    private static boolean waitForFileReady(File file) {
        for (int i = 0; i < 4; i++) {
            if (file.isFile() && file.length() > 0L) {
                return true;
            }
            try {
                Thread.sleep(100L);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
                break;
            }
        }
        return file.isFile() && file.length() > 0L;
    }

    private static void notifyUser(Minecraft mc, String message, boolean success) {
        if (mc == null) return;
        mc.execute(() -> {
            Component badge = Component.literal(message).withStyle(success ? ChatFormatting.GREEN : ChatFormatting.RED);
            if (mc.gui != null && mc.gui.hud != null) {
                mc.gui.hud.setOverlayMessage(badge, false);
            }
        });
    }

    private static boolean copyImageToSystemClipboard(File file) {
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        if (os.contains("win")) {
            if (tryWindowsPowerShellClipboard(file)) return true;
            if (tryAwtClipboard(file)) return true;
            return false;
        }
        if (os.contains("linux") || os.contains("unix")) {
            if (tryLinuxClipboardCommand(file)) return true;
        } else if (os.contains("mac")) {
            if (tryMacClipboardCommand(file)) return true;
        }
        return tryAwtClipboard(file);
    }

    private static boolean tryLinuxClipboardCommand(File file) {
        String wayland = System.getenv("WAYLAND_DISPLAY");
        String sessionType = System.getenv("XDG_SESSION_TYPE");
        boolean preferWayland = (wayland != null && !wayland.isBlank())
                || (sessionType != null && sessionType.equalsIgnoreCase("wayland"));
        if (preferWayland) {
            if (runPipeCommand(file, "wl-copy", "--type", "image/png")) return true;
        }
        if (runCommand(null, "xclip", "-selection", "clipboard", "-t", "image/png", "-i", file.getAbsolutePath())) {
            return true;
        }
        return runPipeCommand(file, "wl-copy", "--type", "image/png");
    }

    private static boolean tryMacClipboardCommand(File file) {
        String path = file.getAbsolutePath();
        String pngScript = "set the clipboard to (read (POSIX file (system attribute \"SKYCLIENT_SHOT_PATH\")) as «class PNGf»)";
        if (runCommand(path, "osascript", "-e", pngScript)) return true;
        String tiffScript = "set the clipboard to (read (POSIX file (system attribute \"SKYCLIENT_SHOT_PATH\")) as TIFF picture)";
        return runCommand(path, "osascript", "-e", tiffScript);
    }

    private static boolean tryWindowsPowerShellClipboard(File file) {
        String ps = "Add-Type -AssemblyName System.Windows.Forms; "
                + "Add-Type -AssemblyName System.Drawing; "
                + "$bytes = [System.IO.File]::ReadAllBytes($env:SKYCLIENT_SHOT_PATH); "
                + "$ms = New-Object System.IO.MemoryStream(,$bytes); "
                + "$img = [System.Drawing.Image]::FromStream($ms); "
                + "$bmp = New-Object System.Drawing.Bitmap($img); "
                + "try { [System.Windows.Forms.Clipboard]::SetImage($bmp); } "
                + "finally { $bmp.Dispose(); $img.Dispose(); $ms.Dispose(); }";
        String path = file.getAbsolutePath();
        if (runCommand(path, "powershell.exe", "-NoProfile", "-NonInteractive", "-STA", "-Command", ps)) return true;
        return runCommand(path, "pwsh.exe", "-NoProfile", "-NonInteractive", "-STA", "-Command", ps);
    }

    private static boolean tryAwtClipboard(File file) {
        try {
            if (GraphicsEnvironment.isHeadless()) {
                SkyClient26Mod.LOGGER.warn("AWT clipboard skipped: JVM is headless");
                return false;
            }
            BufferedImage raw = ImageIO.read(file);
            if (raw == null) {
                SkyClient26Mod.LOGGER.warn("AWT clipboard failed: ImageIO returned null for {}", file);
                return false;
            }
            BufferedImage argb = new BufferedImage(raw.getWidth(), raw.getHeight(), BufferedImage.TYPE_INT_ARGB);
            java.awt.Graphics2D g = argb.createGraphics();
            g.drawImage(raw, 0, 0, null);
            g.dispose();
            Toolkit.getDefaultToolkit().getSystemClipboard().setContents(new ImageSelection(argb), null);
            return true;
        } catch (Throwable t) {
            SkyClient26Mod.LOGGER.warn("AWT image clipboard fallback failed: {}", t.getMessage());
            return false;
        }
    }

    private static boolean runCommand(String shotPathEnv, String... cmd) {
        try {
            ProcessBuilder pb = new ProcessBuilder(cmd)
                    .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                    .redirectError(ProcessBuilder.Redirect.DISCARD);
            if (shotPathEnv != null) {
                pb.environment().put("SKYCLIENT_SHOT_PATH", shotPathEnv);
            }
            Process p = pb.start();
            boolean finished = p.waitFor(5L, TimeUnit.SECONDS);
            if (!finished) {
                // Tools like xclip/wl-copy can stay alive serving the clipboard; treat as failure only if exited non-zero
                return false;
            }
            return p.exitValue() == 0;
        } catch (Throwable t) {
            SkyClient26Mod.LOGGER.warn("Clipboard command {} failed: {}", cmd[0], t.getMessage());
            return false;
        }
    }

    private static boolean runPipeCommand(File file, String... cmd) {
        try {
            ProcessBuilder pb = new ProcessBuilder(cmd)
                    .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                    .redirectError(ProcessBuilder.Redirect.DISCARD);
            Process p = pb.start();
            try (OutputStream os = p.getOutputStream()) {
                Files.copy(file.toPath(), os);
            }
            boolean finished = p.waitFor(5L, TimeUnit.SECONDS);
            return finished && p.exitValue() == 0;
        } catch (Throwable t) {
            SkyClient26Mod.LOGGER.warn("Clipboard pipe command {} failed: {}", cmd[0], t.getMessage());
            return false;
        }
    }

    private record ImageSelection(Image image) implements Transferable {
        @Override
        public DataFlavor[] getTransferDataFlavors() {
            return new DataFlavor[]{DataFlavor.imageFlavor};
        }

        @Override
        public boolean isDataFlavorSupported(DataFlavor flavor) {
            return DataFlavor.imageFlavor.equals(flavor);
        }

        @Override
        public Object getTransferData(DataFlavor flavor) throws UnsupportedFlavorException, IOException {
            if (!isDataFlavorSupported(flavor)) {
                throw new UnsupportedFlavorException(flavor);
            }
            return image;
        }
    }
}
