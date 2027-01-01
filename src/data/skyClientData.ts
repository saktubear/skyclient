export type ModuleCategory = 'HUD' | 'PVP' | 'VISUALS' | 'PERF' | 'GENERAL' | 'SETTINGS';

export interface ModuleOptionDef {
  id: string;
  label: string;
  type: 'boolean' | 'number' | 'enum' | 'color' | 'keybind';
  value: boolean | number | string;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  choices?: string[];
}

export interface SkyModuleDef {
  id: string;
  name: string;
  description: string;
  category: ModuleCategory;
  enabled: boolean;
  isNew?: boolean;
  hudId?: string;
  options: ModuleOptionDef[];
}

export interface HudElementState {
  id: string;
  name: string;
  moduleId: string;
  xPct: number;
  yPct: number;
  scaleX: number;
  scaleY: number;
  textSize: number;
  opacity: number;
  showBackground: boolean;
  bgColor: string;
  bgOpacity: number;
  showBorder: boolean;
  borderColor: string;
  cornerRadius: number;
  color: string;
  visible: boolean;
  alignment: 'LEFT' | 'CENTER' | 'RIGHT';
  fontStyle: 'SHADOW' | 'CLEAN' | 'SMOOTH' | 'OUTLINE';
}

export const DEFAULT_PROFILE_NAME = 'Default';

const RAW_INITIAL_MODULES: SkyModuleDef[] = [
  {
    id: 'fps',
    name: 'FPS',
    description: 'Displays real-time frames per second with 250ms cached updates.',
    category: 'HUD',
    enabled: true,
    hudId: 'fps',
    options: [
      { id: 'brackets', label: 'Square Brackets', type: 'boolean', value: false },
      { id: 'showLabel', label: 'Show FPS Label', type: 'boolean', value: true },
      { id: 'dynamicColor', label: 'Dynamic FPS Color', type: 'boolean', value: false },
      { id: 'lowFpsThreshold', label: 'Low FPS Threshold', type: 'number', value: 60, min: 15, max: 240, step: 5, suffix: ' FPS' },
    ],
  },
  {
    id: 'cps',
    name: 'CPS',
    description: 'Zero-allocation circular ring buffer tracking LMB & RMB clicks per second.',
    category: 'HUD',
    enabled: true,
    hudId: 'cps',
    options: [
      { id: 'showRmb', label: 'Show Right Click', type: 'boolean', value: true },
      { id: 'brackets', label: 'Square Brackets', type: 'boolean', value: false },
      { id: 'showLabel', label: 'Show CPS Label', type: 'boolean', value: true },
    ],
  },
  {
    id: 'ping',
    name: 'Ping',
    description: 'Displays server latency in milliseconds with 1s cached polling.',
    category: 'HUD',
    enabled: true,
    hudId: 'ping',
    options: [
      { id: 'brackets', label: 'Square Brackets', type: 'boolean', value: false },
      { id: 'showSuffix', label: "Show 'ms' Unit", type: 'boolean', value: true },
      { id: 'colorCode', label: 'Color-Code Latency', type: 'boolean', value: false },
    ],
  },
  {
    id: 'coordinates',
    name: 'Coordinates',
    description: 'Displays X / Y / Z coordinates, Nether equivalents, and facing tag.',
    category: 'HUD',
    enabled: true,
    hudId: 'coordinates',
    options: [
      { id: 'showNether', label: 'Nether Coords', type: 'boolean', value: true },
      { id: 'showFacing', label: 'Facing Tag', type: 'boolean', value: true },
    ],
  },
  {
    id: 'armor',
    name: 'Armor Status',
    description: 'Equipped armor and tool durability with vanilla-styled durability bars and numeric readouts.',
    category: 'HUD',
    enabled: true,
    hudId: 'armor',
    options: [
      { id: 'showHeld', label: 'Show Held Tool', type: 'boolean', value: true },
      { id: 'showOffhand', label: 'Show Offhand Tool', type: 'boolean', value: true },
      { id: 'percent', label: 'Percentage Mode', type: 'boolean', value: false },
      { id: 'horizontal', label: 'Horizontal Layout', type: 'boolean', value: false },
    ],
  },
  {
    id: 'potions',
    name: 'Potion Effects',
    description: 'Active potion icons, Roman amplifiers, and countdown timers.',
    category: 'HUD',
    enabled: true,
    hudId: 'potions',
    options: [
      { id: 'statusTimerStyle', label: 'Status Effect Timer', type: 'boolean', value: false },
      { id: 'showName', label: 'Show Effect Name', type: 'boolean', value: true },
      { id: 'compact', label: 'Compact Rows', type: 'boolean', value: false },
    ],
  },
  {
    id: 'keystrokes',
    name: 'Keystrokes',
    description: 'Real-time WASD, LMB/RMB CPS, Space, Shift, and Sprint overlay.',
    category: 'HUD',
    enabled: true,
    hudId: 'keystrokes',
    options: [
      { id: 'mouse', label: 'Mouse Buttons', type: 'boolean', value: true },
      { id: 'space', label: 'Spacebar', type: 'boolean', value: true },
      { id: 'shiftSprint', label: 'Shift & Sprint', type: 'boolean', value: true },
    ],
  },
  {
    id: 'compass',
    name: 'Direction Compass',
    description: 'Smooth horizontal cardinal direction tape across the top HUD.',
    category: 'HUD',
    enabled: false,
    hudId: 'compass',
    options: [],
  },
  {
    id: 'reach',
    name: 'Reach Display',
    description: 'Event-driven hit distance tracker calculated on melee attack.',
    category: 'HUD',
    enabled: true,
    isNew: true,
    hudId: 'reach',
    options: [],
  },
  {
    id: 'combo',
    name: 'Combo Counter',
    description: 'Tracks consecutive melee hits landed before taking damage.',
    category: 'HUD',
    enabled: false,
    isNew: true,
    hudId: 'combo',
    options: [],
  },
  {
    id: 'health',
    name: 'Health HUD',
    description: 'Numeric health and absorption display with progress bar.',
    category: 'HUD',
    enabled: false,
    hudId: 'health',
    options: [{ id: 'showBar', label: 'Progress Bar', type: 'boolean', value: true }],
  },
  {
    id: 'saturation',
    name: 'Saturation Overlay',
    description: 'Yellow drumstick-shaped saturation overlay over the hunger bar with held-food preview and tooltips.',
    category: 'HUD',
    enabled: true,
    isNew: true,
    options: [
      { id: 'showOverlay', label: 'Saturation Overlay', type: 'boolean', value: true },
      { id: 'showFoodPreview', label: 'Food Restore Preview', type: 'boolean', value: true },
      { id: 'showExhaustion', label: 'Exhaustion Strip', type: 'boolean', value: false },
      { id: 'showTooltip', label: 'Food Tooltip', type: 'boolean', value: true },
      { id: 'saturationColor', label: 'Saturation Color', type: 'color', value: '#FACC15' },
    ],
  },
  {
    id: 'clock',
    name: 'Clock',
    description: 'Real-world 12h/24h clock with optional Minecraft day time.',
    category: 'HUD',
    enabled: false,
    hudId: 'clock',
    options: [
      { id: '24h', label: '24-Hour Format', type: 'boolean', value: false },
      { id: 'mcTime', label: 'Show MC Time', type: 'boolean', value: false },
    ],
  },
  {
    id: 'memory',
    name: 'Memory Usage',
    description: 'Displays JVM heap usage percentage and megabytes.',
    category: 'HUD',
    enabled: false,
    hudId: 'memory',
    options: [{ id: 'showMb', label: 'Show Megabytes', type: 'boolean', value: true }],
  },
  {
    id: 'biome',
    name: 'Biome Display',
    description: 'Cached current biome indicator updated on biome transitions.',
    category: 'HUD',
    enabled: false,
    hudId: 'biome',
    options: [],
  },
  {
    id: 'media_player',
    name: 'Media Player',
    description: 'Clean Spotify & Now Playing overlay with album art. Stays completely empty when nothing is playing.',
    category: 'HUD',
    enabled: false,
    isNew: true,
    hudId: 'media_player',
    options: [
      { id: 'compact', label: 'Compact Mode', type: 'boolean', value: false },
      { id: 'showProgressBar', label: 'Progress Bar', type: 'boolean', value: true },
      { id: 'showWhenPaused', label: 'Show When Paused', type: 'boolean', value: true },
      { id: 'accentProgress', label: 'Use Theme Accent', type: 'boolean', value: false },
    ],
  },
  {
    id: 'freelook',
    name: 'Freelook',
    description: '360-degree perspective orbit without rotating your player body.',
    category: 'PVP',
    enabled: true,
    options: [
      { id: 'freelookKey', label: 'Freelook Key', type: 'keybind', value: 'V' },
      { id: 'mode', label: 'Activation', type: 'enum', value: 'HOLD', choices: ['HOLD', 'TOGGLE'] },
      { id: 'invertY', label: 'Invert Pitch', type: 'boolean', value: false },
      { id: 'thirdPerson', label: 'Auto Third Person', type: 'boolean', value: true },
    ],
  },
  {
    id: 'zoom',
    name: 'Zoom',
    description: 'Optical zoom with scroll wheel magnification and sensitivity scaling.',
    category: 'PVP',
    enabled: true,
    options: [
      { id: 'zoomKey', label: 'Zoom Key', type: 'keybind', value: 'C' },
      { id: 'magnification', label: 'Magnification', type: 'number', value: 3.5, min: 1.5, max: 12, step: 0.5, suffix: 'x' },
      { id: 'smooth', label: 'Smooth Transition', type: 'boolean', value: true },
      { id: 'scrollAdjust', label: 'Scroll Wheel Zoom', type: 'boolean', value: true },
      { id: 'lowerSens', label: 'Scale Sensitivity', type: 'boolean', value: true },
    ],
  },
  {
    id: 'toggle_sprint',
    name: 'Toggle Sprint',
    description: 'Maintains sprint persistently without holding the sprint key.',
    category: 'PVP',
    enabled: true,
    options: [
      { id: 'alwaysAutoSprint', label: 'Auto-Sprint Forever', type: 'boolean', value: true },
      { id: 'sprintKey', label: 'Sprint Toggle Key', type: 'keybind', value: 'NONE' },
      { id: 'disableInWater', label: 'Pause in Water', type: 'boolean', value: false },
    ],
  },
  {
    id: 'toggle_sneak',
    name: 'Toggle Sneak',
    description: 'Persistent crouch toggle with automatic GUI safety pause.',
    category: 'PVP',
    enabled: false,
    options: [
      { id: 'sneakKey', label: 'Sneak Toggle Key', type: 'keybind', value: 'NONE' },
      { id: 'disableInGui', label: 'Pause in Menus', type: 'boolean', value: true },
      { id: 'disableFlying', label: 'Pause While Flying', type: 'boolean', value: true },
    ],
  },
  {
    id: 'crosshair',
    name: 'Crosshair Studio',
    description: 'Adjust the vanilla crosshair size and color, or keep the original vanilla color.',
    category: 'PVP',
    enabled: false,
    isNew: true,
    options: [
      { id: 'size', label: 'Crosshair Size', type: 'number', value: 1.0, min: 0.5, max: 2.5, step: 0.1, suffix: 'x' },
      { id: 'keepVanillaColor', label: 'Keep Vanilla Color', type: 'boolean', value: true },
      { id: 'color', label: 'Color', type: 'color', value: '#FFFFFF' },
      { id: 'thirdPerson', label: 'Show in 3rd Person', type: 'boolean', value: false },
    ],
  },
  {
    id: 'fullbright',
    name: 'Fullbright',
    description: 'Non-destructive client lightmap boost without altering options.txt.',
    category: 'VISUALS',
    enabled: true,
    options: [
      { id: 'gamma', label: 'Brightness', type: 'number', value: 12, min: 1.5, max: 16, step: 0.5, suffix: 'x' },
    ],
  },
  {
    id: 'hitboxes',
    name: 'Hitboxes',
    description: 'Customizable entity hitboxes via 1.21.11 GizmoDrawing API.',
    category: 'VISUALS',
    enabled: true,
    isNew: true,
    options: [
      { id: 'playersOnly', label: 'Players Only', type: 'boolean', value: false },
      { id: 'livingOnly', label: 'Living Entities', type: 'boolean', value: true },
      { id: 'eyeLine', label: 'Eye Height Line', type: 'boolean', value: false },
      { id: 'lookVector', label: 'Look Vector', type: 'boolean', value: false },
      { id: 'lineWidth', label: 'Line Width', type: 'number', value: 1.5, min: 1.0, max: 4.0, step: 0.5, suffix: 'px' },
      { id: 'boxColor', label: 'Box Color', type: 'color', value: '#38BDF8' },
    ],
  },
  {
    id: 'damage_tint',
    name: 'Damage Tint',
    description: 'Customizable screen-edge hurt vignette and hurt-shake softening.',
    category: 'VISUALS',
    enabled: true,
    options: [
      { id: 'intensity', label: 'Intensity', type: 'number', value: 0.35, min: 0.05, max: 0.85, step: 0.05, suffix: '' },
      { id: 'reduceTilt', label: 'Reduce Hurt Shake', type: 'boolean', value: false },
    ],
  },
  {
    id: 'nametags',
    name: 'Nametags',
    description: 'Adds the Sky Client icon to vanilla nametags and optionally shows your own in F5/Freelook.',
    category: 'VISUALS',
    enabled: true,
    isNew: true,
    options: [
      { id: 'showSelf', label: 'Show Own Nametag', type: 'boolean', value: true },
    ],
  },
  {
    id: 'waypoints',
    name: 'Waypoints',
    description: 'Server-isolated world markers with optional beacon beams and distance tags.',
    category: 'VISUALS',
    enabled: true,
    isNew: true,
    options: [
      { id: 'addKey', label: 'Quick Add Key', type: 'keybind', value: 'B' },
      { id: 'showInWorld', label: 'Show In World', type: 'boolean', value: true },
      { id: 'showDistance', label: 'Show Distance', type: 'boolean', value: true },
      { id: 'showBeaconBeam', label: 'Beacon Beam', type: 'boolean', value: true },
      { id: 'edgeClamp', label: 'Edge Indicators', type: 'boolean', value: false },
      { id: 'crossDim', label: 'Nether / OW Sync', type: 'boolean', value: true },
      { id: 'markerScale', label: 'Marker Scale', type: 'number', value: 1.0, min: 0.5, max: 1.8, step: 0.1, suffix: 'x' },
    ],
  },
  {
    id: 'performance_mode',
    name: 'Performance Mode',
    description: 'Disables nonessential animations, extends HUD cache interval, trims shadows.',
    category: 'PERF',
    enabled: true,
    isNew: true,
    options: [
      { id: 'hudRefreshMs', label: 'HUD Cache Interval', type: 'number', value: 300, min: 100, max: 1000, step: 50, suffix: 'ms' },
      { id: 'disableShadows', label: 'Disable HUD Shadows', type: 'boolean', value: false },
      { id: 'disableAnim', label: 'Disable Animations', type: 'boolean', value: true },
      { id: 'lowDetailCards', label: 'Fast Flat Card Borders', type: 'boolean', value: false },
    ],
  },
  {
    id: 'unfocused_fps',
    name: 'Unfocused FPS Limit',
    description: 'Caps FPS automatically when Minecraft loses window focus.',
    category: 'PERF',
    enabled: true,
    options: [{ id: 'fpsCap', label: 'Unfocused Cap', type: 'number', value: 15, min: 5, max: 60, step: 5, suffix: ' FPS' }],
  },
  {
    id: 'scoreboard_pos',
    name: 'Scoreboard Position',
    description: 'Reposition, scale, or hide the vanilla sidebar scoreboard.',
    category: 'GENERAL',
    enabled: false,
    options: [
      { id: 'hide', label: 'Hide Scoreboard', type: 'boolean', value: false },
      { id: 'offsetX', label: 'Offset X', type: 'number', value: 0, min: -200, max: 200, step: 5, suffix: 'px' },
      { id: 'offsetY', label: 'Offset Y', type: 'number', value: 0, min: -150, max: 150, step: 5, suffix: 'px' },
    ],
  },
  {
    id: 'chat_pos',
    name: 'Chat Position',
    description: 'Adjust vanilla chat overlay X/Y offset and scale.',
    category: 'GENERAL',
    enabled: false,
    options: [
      { id: 'offsetX', label: 'Offset X', type: 'number', value: 0, min: -100, max: 200, step: 5, suffix: 'px' },
      { id: 'offsetY', label: 'Offset Y', type: 'number', value: 0, min: -150, max: 100, step: 5, suffix: 'px' },
    ],
  },
  {
    id: 'time_changer',
    name: 'Time & Weather',
    description: 'Client-side visual time lock and clear-weather override.',
    category: 'GENERAL',
    enabled: false,
    options: [
      { id: 'time', label: 'Time Preset', type: 'enum', value: 'NOON', choices: ['VANILLA', 'NOON', 'SUNSET', 'MIDNIGHT'] },
      { id: 'clearWeather', label: 'Clear Weather', type: 'boolean', value: true },
    ],
  },
  {
    id: 'shulker_tooltips',
    name: 'Shulker Box Tooltips',
    description: 'Shows a visual 9×3 inventory preview while holding the preview key (default Left Shift).',
    category: 'GENERAL',
    enabled: true,
    isNew: true,
    options: [
      { id: 'visualGrid', label: 'Visual 9×3 Grid', type: 'boolean', value: true },
      { id: 'requireHoldKey', label: 'Require Hold Key', type: 'boolean', value: true },
      { id: 'previewKey', label: 'Preview Key', type: 'keybind', value: 'LSHIFT' },
      { id: 'tintByColor', label: 'Dye-Color Tint', type: 'boolean', value: true },
      { id: 'textSummary', label: 'Text Summary', type: 'boolean', value: false },
    ],
  },
  {
    id: 'screenshot',
    name: 'Screenshot Copy',
    description: 'Adds a clickable [Copy] button to every screenshot message taken in chat.',
    category: 'GENERAL',
    enabled: true,
    isNew: true,
    options: [
      { id: 'copyButton', label: 'Show [Copy] Button', type: 'boolean', value: true },
      { id: 'openButton', label: 'Show [Open] Button', type: 'boolean', value: false },
      { id: 'autoCopy', label: 'Auto-Copy Screenshots', type: 'boolean', value: false },
    ],
  },
];

const TOGGLE_KEYBIND_MODULES = new Set(['fullbright', 'hitboxes', 'time_changer']);

export const INITIAL_MODULES: SkyModuleDef[] = RAW_INITIAL_MODULES.map((mod) =>
  !TOGGLE_KEYBIND_MODULES.has(mod.id)
    ? mod
    : {
        ...mod,
        options: [
          ...mod.options,
          { id: 'keybind', label: 'Toggle Keybind', type: 'keybind', value: 'NONE' },
        ],
      }
);

export const INITIAL_HUD_ELEMENTS: HudElementState[] = [
  { id: 'fps', name: 'FPS Counter', moduleId: 'fps', xPct: 1.5, yPct: 2, scaleX: 1, scaleY: 1, textSize: 1, opacity: 1, showBackground: true, bgColor: '#0B0F17', bgOpacity: 0.48, showBorder: false, borderColor: '#38BDF8', cornerRadius: 4, color: '#E2E8F0', visible: true, alignment: 'LEFT', fontStyle: 'SHADOW' },
  { id: 'cps', name: 'CPS Counter', moduleId: 'cps', xPct: 44.1, yPct: 2, scaleX: 1, scaleY: 0.95, textSize: 1, opacity: 1, showBackground: true, bgColor: '#0B0F17', bgOpacity: 0.48, showBorder: false, borderColor: '#38BDF8', cornerRadius: 4, color: '#E2E8F0', visible: true, alignment: 'LEFT', fontStyle: 'SHADOW' },
  { id: 'ping', name: 'Ping Counter', moduleId: 'ping', xPct: 1.5, yPct: 6.4, scaleX: 1, scaleY: 1, textSize: 1, opacity: 1, showBackground: true, bgColor: '#0B0F17', bgOpacity: 0.48, showBorder: false, borderColor: '#38BDF8', cornerRadius: 4, color: '#E2E8F0', visible: true, alignment: 'LEFT', fontStyle: 'SHADOW' },
  { id: 'coordinates', name: 'Coordinates', moduleId: 'coordinates', xPct: 2, yPct: 27, scaleX: 1, scaleY: 1, textSize: 1, opacity: 1, showBackground: true, bgColor: '#0B0F17', bgOpacity: 0.48, showBorder: false, borderColor: '#38BDF8', cornerRadius: 4, color: '#E2E8F0', visible: true, alignment: 'LEFT', fontStyle: 'SHADOW' },
  { id: 'reach', name: 'Reach Display', moduleId: 'reach', xPct: 42.6, yPct: 36.4, scaleX: 1, scaleY: 1, textSize: 1, opacity: 1, showBackground: true, bgColor: '#0B0F17', bgOpacity: 0.48, showBorder: false, borderColor: '#38BDF8', cornerRadius: 4, color: '#E2E8F0', visible: true, alignment: 'LEFT', fontStyle: 'SHADOW' },
  { id: 'combo', name: 'Combo Counter', moduleId: 'combo', xPct: 2, yPct: 48, scaleX: 1, scaleY: 1, textSize: 1, opacity: 1, showBackground: true, bgColor: '#0B0F17', bgOpacity: 0.48, showBorder: false, borderColor: '#38BDF8', cornerRadius: 4, color: '#E2E8F0', visible: false, alignment: 'LEFT', fontStyle: 'SHADOW' },
  { id: 'potions', name: 'Potion Effects', moduleId: 'potions', xPct: 82.1, yPct: 2, scaleX: 1, scaleY: 1, textSize: 1, opacity: 1, showBackground: true, bgColor: '#0B0F17', bgOpacity: 0.48, showBorder: false, borderColor: '#38BDF8', cornerRadius: 4, color: '#E2E8F0', visible: true, alignment: 'LEFT', fontStyle: 'SHADOW' },
  { id: 'compass', name: 'Direction Compass', moduleId: 'compass', xPct: 39, yPct: 3, scaleX: 1, scaleY: 1, textSize: 1, opacity: 1, showBackground: true, bgColor: '#0B0F17', bgOpacity: 0.48, showBorder: false, borderColor: '#38BDF8', cornerRadius: 4, color: '#E2E8F0', visible: false, alignment: 'CENTER', fontStyle: 'SHADOW' },
  { id: 'armor', name: 'Armor Status', moduleId: 'armor', xPct: 89, yPct: 83.6, scaleX: 1, scaleY: 1, textSize: 1, opacity: 1, showBackground: true, bgColor: '#0B0F17', bgOpacity: 0.48, showBorder: false, borderColor: '#38BDF8', cornerRadius: 4, color: '#E2E8F0', visible: true, alignment: 'RIGHT', fontStyle: 'SHADOW' },
  { id: 'keystrokes', name: 'Keystrokes', moduleId: 'keystrokes', xPct: 89, yPct: 45, scaleX: 1, scaleY: 1, textSize: 1, opacity: 1, showBackground: true, bgColor: '#0B0F17', bgOpacity: 0.55, showBorder: false, borderColor: '#38BDF8', cornerRadius: 4, color: '#E2E8F0', visible: true, alignment: 'CENTER', fontStyle: 'SHADOW' },
];

export const MIXIN_INVENTORY = [
  { name: 'GameRendererMixin', target: 'GameRenderer#getFov, #tiltViewWhenHurt', reason: 'Smooth optical zoom magnification and optional hurt-shake reduction.' },
  { name: 'CameraMixin', target: 'Camera#update -> Camera#setRotation', reason: '360-degree Freelook camera orbit with accurate third-person wall clipping.' },
  { name: 'EntityMixin', target: 'Entity#changeLookDirection', reason: 'Routes mouse look deltas into Freelook without rotating the player body.' },
  { name: 'MouseMixin', target: 'Mouse#onMouseButton, #onMouseScroll, #updateMouse', reason: 'Event-driven CPS ring buffer, scroll zoom adjustment, and zoom sensitivity scaling.' },
  { name: 'InGameHudMixin', target: 'InGameHud#renderScoreboardSidebar, #renderStatusEffectOverlay', reason: 'Custom scoreboard offset/scale and hiding duplicate vanilla potion icons.' },
  { name: 'ChatHudMixin', target: 'ChatHud#render', reason: 'Custom chat X/Y positioning and scaling.' },
  { name: 'LightmapTextureManagerMixin', target: 'LightmapTextureManager#update', reason: 'Non-destructive client Fullbright gamma override without mutating options.txt.' },
  { name: 'DebugRendererMixin & EntityHitboxDebugRendererMixin', target: 'DebugRenderer#render, EntityHitboxDebugRenderer#drawHitbox', reason: 'Custom-colored hitboxes rendered via 1.21.11 GizmoDrawing API (Sodium & Iris safe).' },
  { name: 'ClientWorldPropertiesMixin', target: 'ClientWorld$Properties#getTimeOfDay, #isRaining, #isThundering', reason: 'Client-side visual time lock and clear-weather override.' },
  { name: 'InactivityFpsLimiterMixin', target: 'InactivityFpsLimiter#update', reason: 'Caps FPS when Minecraft window loses focus to save CPU/GPU.' },
  { name: 'ScreenshotRecorderMixin & ScreenMixin', target: 'ScreenshotRecorder#saveScreenshot, Screen#handleClickEvent', reason: 'Appends clickable [Copy] image button to every screenshot chat message.' },
];
