package com.skyclient.core.setting;

import com.google.gson.JsonElement;
import com.google.gson.JsonPrimitive;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.input.KeyInput;
import net.minecraft.client.util.InputUtil;
import org.lwjgl.glfw.GLFW;

public class KeybindSetting extends Setting<Integer> {
    private boolean wasDown = false;
    private long suppressUntilMs = 0L;

    public KeybindSetting(String id, String name, String description, int defaultGlfwKey) {
        super(id, name, description, defaultGlfwKey);
    }

    public boolean isUnbound() {
        int code = getValue();
        return code == GLFW.GLFW_KEY_UNKNOWN || code == 0;
    }

    public boolean isDown() {
        int code = getValue();
        if (code == GLFW.GLFW_KEY_UNKNOWN || code == 0) return false;
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc.getWindow() == null) return false;
        if (code <= -100) {
            int mouseBtn = -code - 100;
            return GLFW.glfwGetMouseButton(mc.getWindow().getHandle(), mouseBtn) == GLFW.GLFW_PRESS;
        }
        return InputUtil.isKeyPressed(mc.getWindow(), code);
    }

    /**
     * Suppresses edge triggers briefly after rebinding inside a GUI so releasing the bound key
     * doesn't immediately trigger a toggle when the screen closes.
     */
    public void suppressBriefly() {
        this.wasDown = true;
        this.suppressUntilMs = System.currentTimeMillis() + 200L;
    }

    /**
     * Keeps edge tracking synced while a GUI screen is open so key releases on screen close
     * never produce a phantom press.
     */
    public void syncWhileInScreen() {
        this.wasDown = isDown();
    }

    /**
     * Edge-triggered press check: returns true once per physical key/mouse press.
     */
    public boolean pollPressed() {
        boolean down = isDown();
        if (System.currentTimeMillis() < suppressUntilMs) {
            wasDown = down;
            return false;
        }
        boolean pressed = down && !wasDown;
        wasDown = down;
        return pressed;
    }

    public InputUtil.Key toInputKey() {
        int code = getValue();
        if (code == GLFW.GLFW_KEY_UNKNOWN || code == 0) {
            return InputUtil.UNKNOWN_KEY;
        }
        if (code <= -100) {
            int btn = -code - 100;
            return InputUtil.Type.MOUSE.createFromCode(btn);
        }
        return InputUtil.Type.KEYSYM.createFromCode(code);
    }

    public String getDisplayName() {
        int code = getValue();
        if (code == GLFW.GLFW_KEY_UNKNOWN || code == 0) return "NONE";
        if (code <= -100) {
            int btn = -code - 100;
            return "MOUSE " + (btn + 1);
        }
        switch (code) {
            case GLFW.GLFW_KEY_RIGHT_SHIFT: return "RSHIFT";
            case GLFW.GLFW_KEY_LEFT_SHIFT: return "LSHIFT";
            case GLFW.GLFW_KEY_RIGHT_CONTROL: return "RCTRL";
            case GLFW.GLFW_KEY_LEFT_CONTROL: return "LCTRL";
            case GLFW.GLFW_KEY_RIGHT_ALT: return "RALT";
            case GLFW.GLFW_KEY_LEFT_ALT: return "LALT";
            case GLFW.GLFW_KEY_CAPS_LOCK: return "CAPS";
            case GLFW.GLFW_KEY_SPACE: return "SPACE";
            case GLFW.GLFW_KEY_TAB: return "TAB";
            case GLFW.GLFW_KEY_ENTER, GLFW.GLFW_KEY_KP_ENTER: return "ENTER";
            default: {
                String name = InputUtil.fromKeyCode(new KeyInput(code, 0, 0)).getLocalizedText().getString();
                if (name == null || name.isEmpty()) return "KEY " + code;
                String upper = name.toUpperCase();
                return upper.length() > 12 ? upper.substring(0, 12) : upper;
            }
        }
    }

    @Override
    public JsonElement toJson() {
        return new JsonPrimitive(getValue());
    }

    @Override
    public void fromJson(JsonElement element) {
        if (element != null && element.isJsonPrimitive()) {
            setValue(element.getAsInt());
        }
    }
}
