package com.skyclient.core.setting;

import com.google.gson.JsonElement;

import java.util.function.Consumer;

public abstract class Setting<T> {
    private final String id;
    private final String name;
    private final String description;
    private final T defaultValue;
    protected T value;
    private Consumer<T> onChange;

    protected Setting(String id, String name, String description, T defaultValue) {
        this.id = id;
        this.name = name;
        this.description = description;
        this.defaultValue = defaultValue;
        this.value = defaultValue;
    }

    public String getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public T getValue() {
        return value;
    }

    public T getDefaultValue() {
        return defaultValue;
    }

    public void setValue(T value) {
        if (value == null) return;
        this.value = value;
        if (onChange != null) {
            onChange.accept(this.value);
        }
    }

    public Setting<T> onChange(Consumer<T> listener) {
        this.onChange = listener;
        return this;
    }

    public void reset() {
        setValue(defaultValue);
    }

    public abstract JsonElement toJson();

    public abstract void fromJson(JsonElement element);
}
