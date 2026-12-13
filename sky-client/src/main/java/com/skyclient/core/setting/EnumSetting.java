package com.skyclient.core.setting;

import com.google.gson.JsonElement;
import com.google.gson.JsonPrimitive;

public class EnumSetting<E extends Enum<E>> extends Setting<E> {
    private final E[] values;

    public EnumSetting(String id, String name, String description, E defaultValue) {
        super(id, name, description, defaultValue);
        this.values = defaultValue.getDeclaringClass().getEnumConstants();
    }

    public E[] getValues() {
        return values;
    }

    public void cycle() {
        int next = (getValue().ordinal() + 1) % values.length;
        setValue(values[next]);
    }

    @Override
    public JsonElement toJson() {
        return new JsonPrimitive(getValue().name());
    }

    @Override
    public void fromJson(JsonElement element) {
        if (element != null && element.isJsonPrimitive()) {
            String name = element.getAsString();
            for (E constant : values) {
                if (constant.name().equalsIgnoreCase(name)) {
                    setValue(constant);
                    return;
                }
            }
        }
    }
}
