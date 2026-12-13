# Sky Client (Minecraft 1.21.11 · Fabric)

**Sky Client** is a lightweight, client-side Fabric PvP mod for **Minecraft 1.21.11** (Java 21) focused on minimal CPU/GPU/RAM overhead, an event-driven cached HUD architecture, and full compatibility with **Sodium** and **Iris**.

## Installation

1. Install **Fabric Loader** (`>= 0.18.0`) for **Minecraft 1.21.11**.
2. Place **Fabric API** (`0.141.7+1.21.11` or newer) into your `.minecraft/mods` folder.
3. Place `sky-client-1.0.0+1.21.11.jar` into your `.minecraft/mods` folder.
4. Launch Minecraft and press **Right Shift** in-game to open the **HUD Editor**, then click the central **MODS** button to open the Sky Client menu.

## Keybinds

| Action | Default Key |
| --- | --- |
| Open HUD Editor (with central `MODS` button) | `Right Shift` |
| Freelook | `V` |
| Optical Zoom | `C` |
| Toggle Sprint / Sneak | Configurable in Controls |

## Architecture & Performance Design

- **Event-Driven Cached HUD**: `HudElement` instances store normalized `[0..1]` screen anchor coordinates (surviving window/GUI scale changes) and only recompute formatted strings/dimensions when dirty events occur (clicks, hits, block movement) or throttled timers elapse.
- **Zero-Allocation Hot Paths**: `CpsHudElement` uses fixed circular `long[]` ring buffers (`CAPACITY = 128`); `ModuleManager` exposes an immutable snapshot of active modules updated only when modules are toggled.
- **Sodium & Iris Safe**: All 2D UI/HUD rendering uses Minecraft's native `DrawContext` and `RenderPipelines`, and custom hitboxes use 1.21.11's native `GizmoDrawing` pipeline without altering world shaders or OpenGL global state.
- **Performance Mode**: One toggle increases HUD cache intervals, disables menu fade animations, and removes drop shadows.

## Mixin Documentation

| Mixin | Purpose |
| --- | --- |
| `GameRendererMixin` | Applies smooth optical zoom FOV and optional hurt-tilt reduction. |
| `CameraMixin` | Redirects `Camera#setRotation` during `Camera#update` so Freelook orbits 360° without clipping. |
| `EntityMixin` | Captures local player look deltas while Freelook is active. |
| `MouseMixin` | Tracks LMB/RMB clicks for CPS, scroll-wheel zoom adjustment, and zoom sensitivity scaling. |
| `InGameHudMixin` | Applies custom scoreboard offset/scale and hides duplicate vanilla potion icons. |
| `ChatHudMixin` | Applies custom chat X/Y offset and scale. |
| `LightmapTextureManagerMixin` | Non-destructive client gamma override for Fullbright without mutating `options.txt`. |
| `DebugRendererMixin` & `EntityHitboxDebugRendererMixin` | Renders custom-colored entity hitboxes via `GizmoDrawing` without overlapping F3+B boxes. |
| `ClientWorldPropertiesMixin` | Client-side visual time-of-day and clear-weather overrides. |
| `InactivityFpsLimiterMixin` | Caps FPS while Minecraft is unfocused to reduce idle GPU/CPU usage. |

## Building from Source

```bash
./gradlew build
```

The remapped release `.jar` is output to `build/libs/sky-client-1.0.0+1.21.11.jar`.
