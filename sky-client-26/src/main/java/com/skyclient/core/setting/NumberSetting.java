package com.skyclient.core.setting;

import com.google.gson.JsonElement;
import com.google.gson.JsonPrimitive;

public class NumberSetting extends Setting<Double> {
    private final double min;
    private final double max;
    private final double step;
    private final boolean integer;
    private final String suffix;

    public NumberSetting(String id, String name, String description, double defaultValue, double min, double max, double step, boolean integer, String suffix) {
        super(id, name, description, defaultValue);
        this.min = min;
        this.max = max;
        this.step = step;
        this.integer = integer;
        this.suffix = suffix == null ? "" : suffix;
    }

    public NumberSetting(String id, String name, String description, double defaultValue, double min, double max, double step) {
        this(id, name, description, defaultValue, min, max, step, false, "");
    }

    public double getMin() {
        return min;
    }

    public double getMax() {
        return max;
    }

    public double getStep() {
        return step;
    }

    public boolean isInteger() {
        return integer;
    }

    public String getSuffix() {
        return suffix;
    }

    public int getIntValue() {
        return (int) Math.round(getValue());
    }

    public float getFloatValue() {
        return getValue().floatValue();
    }

    @Override
    public void setValue(Double raw) {
        if (raw == null) return;
        double clamped = Math.max(min, Math.min(max, raw));
        if (step > 0) {
            clamped = Math.round(clamped / step) * step;
            clamped = Math.max(min, Math.min(max, clamped));
        }
        if (integer) {
            clamped = Math.round(clamped);
        }
        super.setValue(clamped);
    }

    public String formatValue() {
        if (integer) {
            return getIntValue() + suffix;
        }
        if (step >= 0.1) {
            return String.format(java.util.Locale.ROOT, "%.1f%s", getValue(), suffix);
        }
        return String.format(java.util.Locale.ROOT, "%.2f%s", getValue(), suffix);
    }

    @Override
    public JsonElement toJson() {
        return new JsonPrimitive(getValue());
    }

    @Override
    public void fromJson(JsonElement element) {
        if (element != null && element.isJsonPrimitive()) {
            setValue(element.getAsDouble());
        }
    }
}
