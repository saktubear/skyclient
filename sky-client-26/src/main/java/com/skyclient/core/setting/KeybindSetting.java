package com.skyclient.core.setting;

import com.google.gson.JsonElement;
import com.google.gson.JsonPrimitive;
import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.Minecraft;

public class KeybindSetting extends Setting<Integer> {
    private static final boolean[] MOUSE_BUTTON_DOWN = new boolean[16];
    private boolean wasDown = false;
    private long suppressUntilMs = 0L;

    public KeybindSetting(String id, String name, String description, int defaultKey) {
        super(id, name, description, defaultKey);
    }

    public static void updateMouseButtonState(int button, int action) {
        if (button >= 0 && button < MOUSE_BUTTON_DOWN.length) {
            MOUSE_BUTTON_DOWN[button] = (action == InputConstants.PRESS);
        }
    }

    public static boolean isMouseButtonDown(int button) {
        return button >= 0 && button < MOUSE_BUTTON_DOWN.length && MOUSE_BUTTON_DOWN[button];
    }

    public boolean isUnbound() {
        int code = getValue();
        return code == InputConstants.UNKNOWN.getValue() || (code <= 0 && code > -100);
    }

    public boolean isDown() {
        int code = getValue();
        if (code == InputConstants.UNKNOWN.getValue() || (code <= 0 && code > -100)) return false;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.getWindow() == null) return false;
        if (code <= -100) {
            int mouseBtn = -code - 100;
            return isMouseButtonDown(mouseBtn);
        }
        if (code >= 0 && code < 512) {
            return InputConstants.isKeyDown(code);
        }
        return false;
    }

    public void suppressBriefly() {
        this.wasDown = true;
        this.suppressUntilMs = System.currentTimeMillis() + 200L;
    }

    public void syncWhileInScreen() {
        this.wasDown = isDown();
    }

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

    public InputConstants.Key toInputKey() {
        int code = getValue();
        if (code == InputConstants.UNKNOWN.getValue() || (code <= 0 && code > -100)) {
            return InputConstants.UNKNOWN;
        }
        if (code <= -100) {
            int btn = -code - 100;
            return InputConstants.Type.MOUSE.getOrCreate(btn);
        }
        return InputConstants.Type.KEYBOARD.getOrCreate(code);
    }

    public String getDisplayName() {
        int code = getValue();
        if (code == InputConstants.UNKNOWN.getValue() || (code <= 0 && code > -100)) return "NONE";
        if (code <= -100) {
            int btn = -code - 100;
            return "MOUSE " + btn;
        }
        if (code == InputConstants.KEY_RSHIFT) return "RSHIFT";
        if (code == InputConstants.KEY_LSHIFT) return "LSHIFT";
        if (code == InputConstants.KEY_RCONTROL) return "RCTRL";
        if (code == InputConstants.KEY_LCONTROL) return "LCTRL";
        if (code == InputConstants.KEY_RALT) return "RALT";
        if (code == InputConstants.KEY_LALT) return "LALT";
        if (code == InputConstants.KEY_CAPSLOCK) return "CAPS";
        if (code == InputConstants.KEY_SPACE) return "SPACE";
        if (code == InputConstants.KEY_TAB) return "TAB";
        if (code == InputConstants.KEY_RETURN || code == InputConstants.KEY_NUMPADENTER) return "ENTER";
        String name = InputConstants.Type.KEYBOARD.getOrCreate(code).getDisplayName().getString();
        if (name == null || name.isEmpty()) return "KEY " + code;
        String upper = name.toUpperCase();
        return upper.length() > 12 ? upper.substring(0, 12) : upper;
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
