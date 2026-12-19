package com.skyclient.core;

import java.util.*;

public final class ModuleManager {
    private static final ModuleManager INSTANCE = new ModuleManager();

    private final List<Module> modules = new ArrayList<>();
    private final Map<String, Module> byId = new LinkedHashMap<>();
    private final Map<Class<?>, Module> byClass = new HashMap<>();
    private List<Module> enabledSnapshot = Collections.emptyList();

    private ModuleManager() {}

    public static ModuleManager getInstance() {
        return INSTANCE;
    }

    public void register(Module module) {
        modules.add(module);
        byId.put(module.getId(), module);
        byClass.put(module.getClass(), module);
    }

    public void finishRegistration() {
        rebuildEnabledCache();
    }

    public void rebuildEnabledCache() {
        List<Module> active = new ArrayList<>();
        for (Module m : modules) {
            if (m.isEnabled()) {
                active.add(m);
            }
        }
        this.enabledSnapshot = Collections.unmodifiableList(active);
    }

    public List<Module> getAll() {
        return Collections.unmodifiableList(modules);
    }

    public List<Module> getEnabledModules() {
        return enabledSnapshot;
    }

    public Module getById(String id) {
        return byId.get(id);
    }

    @SuppressWarnings("unchecked")
    public <T extends Module> T get(Class<T> clazz) {
        Module exact = byClass.get(clazz);
        if (exact != null) {
            return (T) exact;
        }
        for (int i = 0, n = modules.size(); i < n; i++) {
            Module m = modules.get(i);
            if (clazz.isInstance(m)) {
                byClass.put(clazz, m);
                return (T) m;
            }
        }
        return null;
    }

    public List<Module> getByCategory(ModuleCategory category) {
        List<Module> result = new ArrayList<>();
        for (Module m : modules) {
            if (m.getCategory() == category) {
                result.add(m);
            }
        }
        return result;
    }

    public void tickEnabled() {
        List<Module> active = enabledSnapshot;
        for (int i = 0, n = active.size(); i < n; i++) {
            active.get(i).onTick();
        }
    }
}
