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
        if (payload.isEmpty()) return;
        String path = payload.get().asString().orElse(null);
        if (path == null || path.isBlank()) return;
        File file = new File(path);
        if (!file.isFile()) {
            notifyUser(mc, "Screenshot file not found", false);
            return;
        }
        copyScreenshotAsync(file, mc, true);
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
            boolean ok = copyImageToSystemClipboard(file);
            if (notify && mc != null) {
                notifyUser(mc, ok ? "Copied screenshot to clipboard!" : "Could not access system image clipboard", ok);
            }
        });
    }

    private static void notifyUser(Minecraft mc, String message, boolean success) {
        if (mc == null) return;
        mc.execute(() -> {
            Component badge = Component.literal(message).withStyle(success ? ChatFormatting.GREEN : ChatFormatting.RED);
            if (mc.gui.hud != null) {
                mc.gui.hud.setOverlayMessage(badge, false);
            }
        });
    }

    private static boolean copyImageToSystemClipboard(File file) {
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        if (os.contains("linux") || os.contains("unix")) {
            if (tryLinuxClipboardCommand(file)) return true;
        } else if (os.contains("mac")) {
            if (tryMacClipboardCommand(file)) return true;
        }
        if (tryAwtClipboard(file)) return true;
        if (os.contains("win")) {
            return tryWindowsPowerShellClipboard(file);
        }
        return false;
    }

    private static boolean tryLinuxClipboardCommand(File file) {
        // Wayland first if WAYLAND_DISPLAY is active, then X11 xclip
        String wayland = System.getenv("WAYLAND_DISPLAY");
        if (wayland != null && !wayland.isBlank()) {
            if (runPipeCommand(file, "wl-copy", "--type", "image/png")) return true;
        }
        if (runCommand("xclip", "-selection", "clipboard", "-t", "image/png", "-i", file.getAbsolutePath())) {
            return true;
        }
        return runPipeCommand(file, "wl-copy", "--type", "image/png");
    }

    private static boolean tryMacClipboardCommand(File file) {
        String escaped = file.getAbsolutePath().replace("\\", "\\\\").replace("\"", "\\\"");
        String script = "set the clipboard to (read (POSIX file \"" + escaped + "\") as «class PNGf»)";
        return runCommand("osascript", "-e", script);
    }

    private static boolean tryWindowsPowerShellClipboard(File file) {
        String escaped = file.getAbsolutePath().replace("'", "''");
        String ps = "Add-Type -AssemblyName System.Windows.Forms; "
                + "[System.Windows.Forms.Clipboard]::SetImage([System.Drawing.Image]::FromFile('" + escaped + "'))";
        return runCommand("powershell", "-NoProfile", "-STA", "-Command", ps);
    }

    private static boolean tryAwtClipboard(File file) {
        try {
            if (GraphicsEnvironment.isHeadless()) {
                System.setProperty("java.awt.headless", "false");
            }
            BufferedImage img = ImageIO.read(file);
            if (img == null) return false;
            Toolkit.getDefaultToolkit().getSystemClipboard().setContents(new ImageSelection(img), null);
            return true;
        } catch (Throwable t) {
            SkyClient26Mod.LOGGER.debug("AWT image clipboard fallback failed", t);
            return false;
        }
    }

    private static boolean runCommand(String... cmd) {
        try {
            Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
            return p.waitFor() == 0;
        } catch (Throwable ignored) {
            return false;
        }
    }

    private static boolean runPipeCommand(File file, String... cmd) {
        try {
            Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
            try (OutputStream os = p.getOutputStream()) {
                Files.copy(file.toPath(), os);
            }
            return p.waitFor() == 0;
        } catch (Throwable ignored) {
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
