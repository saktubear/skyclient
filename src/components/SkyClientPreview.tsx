import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Grid3x3,
  MapPin,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { INITIAL_MODULES, type SkyModuleDef, type ModuleOptionDef } from '../data/skyClientData';

type ClientThemeKey = 'slate' | 'oled' | 'graphite' | 'minimal';
type ViewMode = 'menu' | 'hud';
type TopTab = 'MODS' | 'SETTINGS' | 'WAYPOINTS';
type FilterTab = 'ALL' | 'NEW' | 'HUD' | 'PVP' | 'VISUALS' | 'PERF' | 'GENERAL';
type SortMode = 'DEFAULT' | 'AZ' | 'ENABLED';
type OptionsTab = 'OPTIONS' | 'APPEARANCE';

interface ThemePreset {
  id: ClientThemeKey;
  label: string;
  panelBg: string;
  hudBg: string;
  accent: string;
}

interface WaypointItem {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  dimension: string;
  color: string;
  enabled: boolean;
}

interface HudAppearance {
  visible: boolean;
  showBackground: boolean;
  bgColor: string;
  bgOpacity: number;
  showBorder: boolean;
  borderColor: string;
  borderOpacity: number;
  cornerRadius: number;
  paddingX: number;
  paddingY: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  textSize: number;
  textShadow: boolean;
  textColor: string;
  alignment: 'LEFT' | 'CENTER' | 'RIGHT';
  fontStyle: 'SHADOW' | 'CLEAN' | 'SMOOTH' | 'OUTLINE';
}

const DEFAULT_APPEARANCE: HudAppearance = {
  visible: true,
  showBackground: true,
  bgColor: '#0A0C10',
  bgOpacity: 0.68,
  showBorder: false,
  borderColor: '#FACC15',
  borderOpacity: 0.85,
  cornerRadius: 4,
  paddingX: 5,
  paddingY: 3,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
  textSize: 1,
  textShadow: true,
  textColor: '#FFFFFF',
  alignment: 'LEFT',
  fontStyle: 'SHADOW',
};

const THEMES: ThemePreset[] = [
  { id: 'slate', label: 'OLED Slate', panelBg: 'rgba(10, 12, 16, 0.90)', hudBg: 'rgba(8, 10, 13, 0.78)', accent: '#FACC15' },
  { id: 'oled', label: 'Pure OLED', panelBg: 'rgba(5, 6, 8, 0.94)', hudBg: 'rgba(4, 5, 7, 0.84)', accent: '#FACC15' },
  { id: 'graphite', label: 'Graphite', panelBg: 'rgba(20, 22, 27, 0.90)', hudBg: 'rgba(14, 16, 20, 0.72)', accent: '#00AF5C' },
  { id: 'minimal', label: 'Minimal Clear', panelBg: 'rgba(8, 10, 13, 0.78)', hudBg: 'rgba(0, 0, 0, 0.0)', accent: '#FFFFFF' },
];

const SWATCHES = ['#FFFFFF', '#FACC15', '#00AF5C', '#E11D48', '#38BDF8', '#A78BFA', '#FDE047', '#8E95A2'];
const BG_SWATCHES = ['#000000', '#080A0D', '#111318', '#181B22', '#1B1707', '#051A0F', '#220B12', '#0F172A'];

function contrastText(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#0A0C10';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 >= 160 ? '#0A0C10' : '#FFFFFF';
}

function getExtraOptions(mod: SkyModuleDef): ModuleOptionDef[] {
  const existing = mod.options;
  const has = (id: string) => existing.some((o) => o.id === id);
  const extras: ModuleOptionDef[] = [];
  if (mod.id === 'fps') {
    if (!has('showLabel')) extras.push({ id: 'showLabel', label: 'Show FPS Label', type: 'boolean', value: true });
    if (!has('dynamicColor')) extras.push({ id: 'dynamicColor', label: 'Dynamic FPS Color', type: 'boolean', value: false });
    if (!has('lowFpsThreshold')) extras.push({ id: 'lowFpsThreshold', label: 'Low FPS Threshold', type: 'number', value: 60, min: 15, max: 240, step: 5, suffix: ' FPS' });
  } else if (mod.id === 'cps') {
    if (!has('brackets')) extras.push({ id: 'brackets', label: 'Square Brackets', type: 'boolean', value: false });
    if (!has('showLabel')) extras.push({ id: 'showLabel', label: 'Show CPS Label', type: 'boolean', value: true });
  } else if (mod.id === 'ping') {
    if (!has('brackets')) extras.push({ id: 'brackets', label: 'Square Brackets', type: 'boolean', value: false });
    if (!has('showSuffix')) extras.push({ id: 'showSuffix', label: "Show 'ms' Unit", type: 'boolean', value: true });
    if (!has('colorCode')) extras.push({ id: 'colorCode', label: 'Color-Code Latency', type: 'boolean', value: false });
  } else if (mod.id === 'zoom') {
    if (!has('zoomSpeed')) extras.push({ id: 'zoomSpeed', label: 'Transition Speed', type: 'number', value: 14, min: 4, max: 30, step: 1 });
    if (!has('rememberScroll')) extras.push({ id: 'rememberScroll', label: 'Remember Scroll Level', type: 'boolean', value: false });
  } else if (mod.id === 'freelook') {
    if (!has('sensitivity')) extras.push({ id: 'sensitivity', label: 'Camera Sensitivity', type: 'number', value: 1.0, min: 0.3, max: 2.5, step: 0.1, suffix: 'x' });
    if (!has('invertX')) extras.push({ id: 'invertX', label: 'Invert Yaw', type: 'boolean', value: false });
  } else if (mod.id === 'toggle_sprint') {
    if (!has('disableInWater')) extras.push({ id: 'disableInWater', label: 'Pause in Water', type: 'boolean', value: false });
    if (!has('keepInGui')) extras.push({ id: 'keepInGui', label: 'Allow in Menus', type: 'boolean', value: true });
  } else if (mod.id === 'toggle_sneak') {
    if (!has('disableFlying')) extras.push({ id: 'disableFlying', label: 'Pause While Flying', type: 'boolean', value: true });
  } else if (mod.id === 'hitboxes') {
    if (!has('maxDist')) extras.push({ id: 'maxDist', label: 'Max Distance', type: 'number', value: 48, min: 12, max: 128, step: 4, suffix: 'm' });
  } else if (mod.id === 'damage_tint') {
    if (!has('edgeWidth')) extras.push({ id: 'edgeWidth', label: 'Vignette Depth', type: 'number', value: 1.0, min: 0.5, max: 2.5, step: 0.25, suffix: 'x' });
  } else if (mod.id === 'low_health') {
    if (!has('edgeWidth')) extras.push({ id: 'edgeWidth', label: 'Glow Depth', type: 'number', value: 1.0, min: 0.5, max: 2.5, step: 0.25, suffix: 'x' });
    if (!has('pulseSpeed')) extras.push({ id: 'pulseSpeed', label: 'Pulse Speed', type: 'number', value: 1.0, min: 0.3, max: 2.5, step: 0.1, suffix: 'x' });
  } else if (mod.id === 'potion_alert') {
    if (!has('duration')) extras.push({ id: 'duration', label: 'Banner Duration', type: 'number', value: 2.5, min: 1.0, max: 6.0, step: 0.5, suffix: 's' });
    if (!has('yOffset')) extras.push({ id: 'yOffset', label: 'Vertical Offset', type: 'number', value: 34, min: 10, max: 160, step: 2, suffix: 'px' });
    if (!has('borderColor')) extras.push({ id: 'borderColor', label: 'Border Color', type: 'color', value: '#FACC15' });
  } else if (mod.id === 'performance_mode') {
    if (!has('skipSoftShadows')) extras.push({ id: 'skipSoftShadows', label: 'Skip Panel Drop Shadows', type: 'boolean', value: true });
    if (!has('lowDetailCards')) extras.push({ id: 'lowDetailCards', label: 'Fast Flat Card Borders', type: 'boolean', value: false });
  }
  return [...existing, ...extras];
}

export default function SkyClientPreview() {
  const [view, setView] = useState<ViewMode>('menu');
  const [topTab, setTopTab] = useState<TopTab>('MODS');
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('DEFAULT');
  const [compactView, setCompactView] = useState(false);
  const [search, setSearch] = useState('');

  const [profiles, setProfiles] = useState<string[]>(['Default', 'Main', 'PvP', 'Minimal']);
  const [activeProfile, setActiveProfile] = useState('Default');
  const [creatingProfile, setCreatingProfile] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [renamingProfile, setRenamingProfile] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const [themeKey, setThemeKey] = useState<ClientThemeKey>('slate');
  const [accentOverride, setAccentOverride] = useState<string>('#FACC15');
  const [panelOpacity, setPanelOpacity] = useState(0.90);
  const [gridSnap, setGridSnap] = useState(true);
  const [edgeSnap, setEdgeSnap] = useState(true);
  const [perfMode, setPerfMode] = useState(true);
  const [lowDetailCards, setLowDetailCards] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  const [modules, setModules] = useState<SkyModuleDef[]>(() =>
    INITIAL_MODULES.map((m) => ({
      ...m,
      options: getExtraOptions(m).map((o) => ({ ...o })),
    })),
  );
  const [hudStyles, setHudStyles] = useState<Record<string, HudAppearance>>({});
  const [selectedModId, setSelectedModId] = useState<string | null>(null);
  const [optionsTab, setOptionsTab] = useState<OptionsTab>('OPTIONS');

  const [waypoints, setWaypoints] = useState<WaypointItem[]>([
    { id: 'wp-1', name: 'Spawn', x: 0, y: 64, z: 0, dimension: 'Overworld', color: '#FACC15', enabled: true },
    { id: 'wp-2', name: 'Base', x: 128, y: 72, z: -96, dimension: 'Overworld', color: '#00AF5C', enabled: true },
  ]);

  const [previewHp, setPreviewHp] = useState(18.5);
  const [previewFood, setPreviewFood] = useState(16);

  const theme = THEMES.find((t) => t.id === themeKey) ?? THEMES[0];
  const accent = accentOverride;
  const accentInk = contrastText(accent);

  const triggerFlash = (msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash((prev) => (prev === msg ? null : prev)), 1600);
  };

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = modules.filter((m) => {
      const catOk =
        filter === 'ALL'
          ? true
          : filter === 'NEW'
            ? Boolean(m.isNew)
            : filter === 'GENERAL'
              ? m.category === 'GENERAL' || m.category === 'SETTINGS'
              : m.category === filter;
      if (!catOk) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q);
    });
    if (sortMode === 'AZ') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortMode === 'ENABLED') {
      return [...list].sort((a, b) => Number(b.enabled) - Number(a.enabled) || a.name.localeCompare(b.name));
    }
    return list;
  }, [modules, filter, sortMode, search]);

  const selectedMod = modules.find((m) => m.id === selectedModId) ?? null;
  const currentHudStyle: HudAppearance = selectedMod?.hudId
    ? (hudStyles[selectedMod.hudId] ?? DEFAULT_APPEARANCE)
    : DEFAULT_APPEARANCE;

  const updateHudStyle = (hudId: string, patch: Partial<HudAppearance>) => {
    setHudStyles((prev) => ({
      ...prev,
      [hudId]: { ...(prev[hudId] ?? DEFAULT_APPEARANCE), ...patch },
    }));
  };

  const toggleModule = (id: string) => {
    setModules((prev) => prev.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m)));
  };

  const updateOption = (modId: string, optId: string, nextVal: boolean | number | string) => {
    setModules((prev) =>
      prev.map((m) =>
        m.id !== modId
          ? m
          : {
              ...m,
              options: m.options.map((o) => (o.id === optId ? { ...o, value: nextVal } : o)),
            },
      ),
    );
  };

  const openOptions = (mod: SkyModuleDef, tab: OptionsTab) => {
    setSelectedModId(mod.id);
    setOptionsTab(mod.hudId ? tab : 'OPTIONS');
  };

  const applyTheme = (key: ClientThemeKey) => {
    const next = THEMES.find((t) => t.id === key) ?? THEMES[0];
    setThemeKey(key);
    setAccentOverride(next.accent);
  };

  const applyQuickPreset = (hudId: string, preset: 'GLASS' | 'SOLID' | 'MINIMAL' | 'OUTLINE') => {
    if (preset === 'GLASS') {
      updateHudStyle(hudId, { showBackground: true, bgColor: '#111318', bgOpacity: 0.56, showBorder: true, borderColor: '#FFFFFF', borderOpacity: 0.25, cornerRadius: 5 });
    } else if (preset === 'SOLID') {
      updateHudStyle(hudId, { showBackground: true, bgColor: '#080A0D', bgOpacity: 0.92, showBorder: true, borderColor: '#FACC15', borderOpacity: 0.75, cornerRadius: 4 });
    } else if (preset === 'MINIMAL') {
      updateHudStyle(hudId, { showBackground: false, bgOpacity: 0, showBorder: false, cornerRadius: 0, textShadow: true });
    } else {
      updateHudStyle(hudId, { showBackground: true, bgColor: '#0C0E13', bgOpacity: 0.30, showBorder: true, borderColor: '#00AF5C', borderOpacity: 0.90, cornerRadius: 6 });
    }
    triggerFlash(`Applied ${preset} preset`);
  };

  const fpsHudStyle = hudStyles.fps ?? DEFAULT_APPEARANCE;

  return (
    <div className="relative w-full h-full bg-[#06070A] text-white overflow-hidden select-none font-sans">
      <img
        src="/hero-banner.jpg"
        alt="In-game backdrop"
        className="absolute inset-0 w-full h-full object-cover opacity-50"
      />
      <div className="absolute inset-0 bg-black/45" />

      {view === 'hud' && gridSnap && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
      )}
      {view === 'hud' && edgeSnap && (
        <>
          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/15 pointer-events-none" />
          <div className="absolute top-1/2 left-0 right-0 h-px bg-white/15 pointer-events-none" />
        </>
      )}

      {/* Background live HUD elements */}
      <div
        className={`absolute inset-0 p-4 pointer-events-none ${
          view === 'hud' ? 'opacity-100' : 'opacity-40'
        }`}
      >
        <div
          className="inline-flex flex-col gap-0.5 font-mono text-[11px] tabular-nums"
          style={{
            backgroundColor: fpsHudStyle.showBackground ? fpsHudStyle.bgColor : 'transparent',
            opacity: fpsHudStyle.opacity,
            borderRadius: fpsHudStyle.cornerRadius,
            padding: `${fpsHudStyle.paddingY + 2}px ${fpsHudStyle.paddingX + 4}px`,
            border: fpsHudStyle.showBorder ? `1px solid ${fpsHudStyle.borderColor}` : '1px solid rgba(255,255,255,0.14)',
            color: fpsHudStyle.textColor,
          }}
        >
          <span className="font-semibold">240 FPS</span>
          <span className="text-[#8E95A2] text-[10px]">24 ms · 12 CPS</span>
        </div>

        <div
          className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded border border-white/15 flex flex-col items-center gap-0.5 font-mono text-[11px]"
          style={{ backgroundColor: theme.hudBg }}
        >
          <span className="w-0.5 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
          <div className="flex items-center gap-4 tracking-wider">
            <span className="text-[#8E95A2]">NW</span>
            <span className="text-white font-bold">N</span>
            <span className="text-[#8E95A2]">NE</span>
            <span className="text-white font-bold">E</span>
            <span className="text-[#8E95A2]">SE</span>
          </div>
        </div>

        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 flex items-center gap-3 pointer-events-auto">
          <div
            className="px-2.5 py-1.5 rounded border border-white/15 min-w-[128px]"
            style={{ backgroundColor: theme.hudBg }}
          >
            <div className="flex items-center justify-between font-mono text-[10px] mb-1">
              <span className={previewHp / 20 < 0.3 ? 'text-[#E11D48] font-semibold' : 'text-white'}>
                HP {previewHp.toFixed(1)}/20
              </span>
              {view === 'hud' && (
                <button
                  type="button"
                  onClick={() => setPreviewHp((hp) => (hp <= 5 ? 18.5 : 4.5))}
                  className="text-[9px] text-[#8E95A2] hover:text-white cursor-pointer"
                >
                  test
                </button>
              )}
            </div>
            <div className="h-1 w-full bg-[#181B22] rounded-full overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${(previewHp / 20) * 100}%`,
                  backgroundColor: previewHp / 20 < 0.3 ? '#E11D48' : '#00AF5C',
                }}
              />
            </div>
          </div>

          <div
            className="px-2.5 py-1.5 rounded border border-white/15 min-w-[116px]"
            style={{ backgroundColor: theme.hudBg }}
          >
            <div className="flex items-center justify-between font-mono text-[10px] mb-1">
              <span className="text-white">Food {previewFood}/20</span>
              {view === 'hud' && (
                <button
                  type="button"
                  onClick={() => setPreviewFood((f) => (f <= 6 ? 16 : 5))}
                  className="text-[9px] text-[#8E95A2] hover:text-white cursor-pointer"
                >
                  test
                </button>
              )}
            </div>
            <div className="h-1 w-full bg-[#181B22] rounded-full overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${(previewFood / 20) * 100}%`,
                  backgroundColor: previewFood <= 6 ? '#E11D48' : '#FACC15',
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* HUD Editor View */}
      {view === 'hud' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <button
            type="button"
            onClick={() => setView('menu')}
            className="pointer-events-auto h-10 px-6 rounded-md bg-[#0A0C10]/90 border hover:border-white flex items-center gap-3 cursor-pointer"
            style={{ borderColor: accent }}
          >
            <img src="/sky-crest.png?v=2" alt="Sky Client" className="w-5 h-5 rounded" />
            <span className="text-sm font-bold tracking-wider text-white">MODS</span>
          </button>
          <span className="absolute bottom-3 text-[11px] text-[#B8C0CC] font-mono">
            Click MODS to open menu · Use test on HP/Food to preview alerts
          </span>
        </div>
      )}

      {/* Main Sky Client Hybrid Menu (Clean, Distinct, Icon-Free Cards) */}
      {view === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center p-2.5 sm:p-4">
          <div
            className="w-full max-w-[820px] h-[min(470px,100%)] rounded-xl border border-white/[0.14] flex flex-col overflow-hidden"
            style={{
              backgroundColor: theme.panelBg.replace(/[\d.]+\)$/, `${panelOpacity})`),
            }}
          >
            {/* Header */}
            <header className="h-11 shrink-0 px-3.5 border-b border-dashed border-white/[0.14] bg-[#07080B]/95 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-[148px]">
                <img src="/sky-crest.png?v=2" alt="Sky Client" className="w-5 h-5 rounded" />
                <span className="font-display text-[13.5px] font-extrabold tracking-[-0.02em] text-white">
                  SKY<span className="text-[#8E95A2] font-semibold ml-1">CLIENT</span>
                  <span className="text-[#EF4444]">.</span>
                </span>
              </div>

              <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08]">
                {(['MODS', 'SETTINGS', 'WAYPOINTS'] as TopTab[]).map((tab) => {
                  const active = topTab === tab && !selectedMod;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setSelectedModId(null);
                        setTopTab(tab);
                      }}
                      className={`h-6.5 px-3.5 rounded-md text-[10px] font-semibold tracking-wider transition-colors cursor-pointer ${
                        active ? 'shadow-sm' : 'text-[#8E95A2] hover:text-white hover:bg-white/[0.05]'
                      }`}
                      style={active ? { backgroundColor: accent, color: accentInk } : undefined}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>

              <div className="min-w-[130px] flex justify-end">
                <button
                  type="button"
                  onClick={() => setView('hud')}
                  title="Close to HUD Editor"
                  className="w-7 h-7 rounded-md bg-white/[0.04] hover:bg-[#E11D48]/90 border border-white/[0.10] hover:border-[#E11D48] flex items-center justify-center text-[#B8C0CC] hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </header>

            <div className="flex-1 min-h-0 flex">
              {/* Left Sidebar: Profiles */}
              <aside className="w-[152px] shrink-0 bg-[#080A0D]/95 border-r border-white/[0.10] p-2.5 flex flex-col justify-between gap-2">
                <div className="space-y-1.5 min-h-0 overflow-y-auto">
                  <div className="px-1 flex items-center justify-between">
                    <span className="text-[9.5px] font-mono font-bold text-[#EF4444]">
                      ( Profiles )
                    </span>
                  </div>
                  {profiles.map((p) => {
                    const active = activeProfile === p;
                    const isDefault = p === 'Default';
                    const isRenaming = renamingProfile === p;
                    return (
                      <div
                        key={p}
                        className={`h-7 px-2 rounded border flex items-center gap-1.5 ${
                          active
                            ? 'bg-[#181B22] border-white/25 text-white'
                            : 'bg-[#0D0F14] border-white/[0.08] text-[#B8C0CC] hover:bg-[#14171E]'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: active ? '#00AF5C' : '#525866' }}
                        />
                        {isRenaming ? (
                          <input
                            autoFocus
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && renameValue.trim()) {
                                const nextName = renameValue.trim();
                                setProfiles((prev) => prev.map((x) => (x === p ? nextName : x)));
                                if (activeProfile === p) setActiveProfile(nextName);
                                setRenamingProfile(null);
                              } else if (e.key === 'Escape') {
                                setRenamingProfile(null);
                              }
                            }}
                            onBlur={() => setRenamingProfile(null)}
                            className="flex-1 min-w-0 bg-transparent text-[10.5px] text-white outline-none"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveProfile(p);
                              triggerFlash(`Loaded profile: ${p}`);
                            }}
                            className="flex-1 min-w-0 text-left text-[10.5px] font-medium truncate cursor-pointer"
                          >
                            {p}
                          </button>
                        )}
                        {!isDefault && !isRenaming && (
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingProfile(p);
                              setRenameValue(p);
                            }}
                            title="Rename profile"
                            className="text-[#6B7280] hover:text-white cursor-pointer shrink-0"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-1.5 shrink-0">
                  {creatingProfile ? (
                    <input
                      autoFocus
                      value={newProfileName}
                      onChange={(e) => setNewProfileName(e.target.value)}
                      placeholder="Name + Enter"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newProfileName.trim()) {
                          const nm = newProfileName.trim();
                          if (!profiles.includes(nm)) setProfiles((prev) => [...prev, nm]);
                          setActiveProfile(nm);
                          setCreatingProfile(false);
                          setNewProfileName('');
                          triggerFlash(`Saved profile: ${nm}`);
                        } else if (e.key === 'Escape') {
                          setCreatingProfile(false);
                          setNewProfileName('');
                        }
                      }}
                      className="w-full h-7 px-2 rounded bg-[#06070A] border text-[10px] text-white placeholder-[#6B7280] outline-none"
                      style={{ borderColor: accent }}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCreatingProfile(true)}
                      className="w-full h-7 rounded-md border border-white/[0.10] bg-white/[0.03] hover:bg-white/[0.07] hover:border-white/20 text-[9.5px] font-mono font-medium tracking-wider text-[#9AA1AE] hover:text-white transition-colors cursor-pointer"
                    >
                      + NEW PROFILE
                    </button>
                  )}
                  <div className="pt-1 flex items-center justify-end gap-1 pointer-events-none">
                    <span className="font-script text-[13px] font-bold text-[#FFD400] leading-none -rotate-3">
                      move hud
                    </span>
                    <RedDashedArrow className="w-8 h-3.5 -rotate-90 text-[#E11D48] shrink-0" />
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('hud')}
                    className="w-full h-8 rounded-md text-[10px] font-bold tracking-wider transition-all cursor-pointer hover:brightness-105"
                    style={{ backgroundColor: accent, color: accentInk }}
                  >
                    EDIT HUD LAYOUT
                  </button>
                </div>
              </aside>

              {/* Main Content Area */}
              <div className="flex-1 min-w-0 min-h-0 flex flex-col p-3 overflow-hidden relative">
                {selectedMod ? (
                  <div className="flex flex-col h-full min-h-0 gap-2 overflow-hidden">
                    <div className="flex items-center justify-between gap-2 pb-1 shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => setSelectedModId(null)}
                          className="h-7 px-2.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.10] text-[10px] font-medium text-[#D4D8E0] hover:text-white transition-colors cursor-pointer"
                        >
                          &lt; Back
                        </button>
                        <span className="font-display text-[14px] font-bold text-white truncate">
                          {selectedMod.name}<span className="text-[#EF4444]">.</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleModule(selectedMod.id)}
                          className={`h-7 px-3 rounded-md border text-[10px] font-bold tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
                            selectedMod.enabled
                              ? 'bg-[#00AF5C]/18 hover:bg-[#00AF5C]/28 border-[#00AF5C]/45 text-[#4ADE80]'
                              : 'bg-[#E11D48]/18 hover:bg-[#E11D48]/28 border-[#E11D48]/50 text-[#FB7185]'
                          }`}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: selectedMod.enabled ? '#00AF5C' : '#E11D48' }}
                          />
                          {selectedMod.enabled ? 'ENABLED' : 'DISABLED'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedMod.hudId) updateHudStyle(selectedMod.hudId, DEFAULT_APPEARANCE);
                            triggerFlash('Reset to defaults');
                          }}
                          className="h-7 px-2.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.10] text-[10px] font-medium text-[#9AA1AE] hover:text-white transition-colors cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>
                    </div>

                    <p className="text-[10.5px] text-[#8E95A2] -mt-1 shrink-0">{selectedMod.description}</p>

                    {selectedMod.hudId && (
                      <div className="flex items-center justify-between gap-2 pb-1 shrink-0">
                        <div className="flex items-center gap-1.5">
                          {(['OPTIONS', 'APPEARANCE'] as OptionsTab[]).map((ot) => {
                            const act = optionsTab === ot;
                            return (
                              <button
                                key={ot}
                                type="button"
                                onClick={() => setOptionsTab(ot)}
                                className="h-6 px-3.5 rounded text-[10px] font-bold tracking-wider border cursor-pointer"
                                style={{
                                  backgroundColor: act ? accent : '#14171E',
                                  borderColor: act ? accent : 'rgba(255,255,255,0.12)',
                                  color: act ? accentInk : '#8E95A2',
                                }}
                              >
                                {ot}
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const copied = { ...currentHudStyle };
                            setHudStyles((prev) => {
                              const next = { ...prev };
                              modules.forEach((m) => {
                                if (m.hudId) next[m.hudId] = { ...copied };
                              });
                              return next;
                            });
                            triggerFlash('Style copied to all HUD elements');
                          }}
                          className="h-6 px-2.5 rounded bg-[#14171E] hover:bg-[#1D212A] border border-white/[0.12] text-[9.5px] font-semibold text-[#D4D8E0] cursor-pointer"
                        >
                          COPY STYLE TO ALL
                        </button>
                      </div>
                    )}

                    <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                      {!selectedMod.hudId || optionsTab === 'OPTIONS' ? (
                        selectedMod.options.length > 0 ? (
                          selectedMod.options.map((opt) => {
                            if (opt.type === 'boolean') {
                              return (
                                <ToggleRow
                                  key={opt.id}
                                  label={opt.label}
                                  value={Boolean(opt.value)}
                                  accent={accent}
                                  onToggle={() => updateOption(selectedMod.id, opt.id, !opt.value)}
                                />
                              );
                            }
                            if (opt.type === 'number') {
                              return (
                                <SliderRow
                                  key={opt.id}
                                  label={opt.label}
                                  value={Number(opt.value)}
                                  min={opt.min ?? 0}
                                  max={opt.max ?? 100}
                                  step={opt.step ?? 1}
                                  suffix={opt.suffix ?? ''}
                                  accent={accent}
                                  onChange={(v) => updateOption(selectedMod.id, opt.id, v)}
                                />
                              );
                            }
                            if (opt.type === 'enum' && opt.choices) {
                              return (
                                <div key={opt.id} className="h-8 px-3 rounded bg-[#111318] border border-white/[0.10] flex items-center justify-between">
                                  <span className="text-[11px] text-white">{opt.label}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const idx = opt.choices!.indexOf(String(opt.value));
                                      updateOption(selectedMod.id, opt.id, opt.choices![(idx + 1) % opt.choices!.length]);
                                    }}
                                    className="h-5.5 px-2.5 rounded bg-[#181B22] border border-white/[0.16] hover:border-white/30 text-[10px] font-semibold text-white cursor-pointer"
                                  >
                                    {String(opt.value)}
                                  </button>
                                </div>
                              );
                            }
                            if (opt.type === 'color') {
                              return (
                                <SwatchRow
                                  key={opt.id}
                                  label={opt.label}
                                  activeColor={String(opt.value)}
                                  presets={SWATCHES}
                                  onSelect={(c) => updateOption(selectedMod.id, opt.id, c)}
                                />
                              );
                            }
                            return (
                              <div key={opt.id} className="h-8 px-3 rounded bg-[#111318] border border-white/[0.10] flex items-center justify-between">
                                <span className="text-[11px] text-white">{opt.label}</span>
                                <span className="h-5.5 px-2.5 rounded bg-[#06070A] border border-white/[0.12] text-[10px] font-mono text-[#D4D8E0] flex items-center">
                                  {String(opt.value)}
                                </span>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-[11px] text-[#8E95A2] py-4">
                            Switch to APPEARANCE to customize background, border, padding, scale, and colors.
                          </div>
                        )
                      ) : (
                        <div className="space-y-1.5">
                          <div className="text-[9.5px] font-mono font-bold tracking-wider" style={{ color: accent }}>
                            QUICK STYLE PRESETS
                          </div>
                          <div className="grid grid-cols-4 gap-1.5">
                            {(['GLASS', 'SOLID', 'MINIMAL', 'OUTLINE'] as const).map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => applyQuickPreset(selectedMod.hudId!, preset)}
                                className="h-6.5 rounded bg-[#14171E] hover:bg-[#1D212A] border border-white/[0.12] text-[10px] font-semibold text-white cursor-pointer"
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                          <ToggleRow label="Visible on HUD" value={currentHudStyle.visible} accent={accent} onToggle={() => updateHudStyle(selectedMod.hudId!, { visible: !currentHudStyle.visible })} />
                          <ToggleRow label="Show Background" value={currentHudStyle.showBackground} accent={accent} onToggle={() => updateHudStyle(selectedMod.hudId!, { showBackground: !currentHudStyle.showBackground })} />
                          <SwatchRow label="Background Color" activeColor={currentHudStyle.bgColor} presets={BG_SWATCHES} onSelect={(c) => updateHudStyle(selectedMod.hudId!, { bgColor: c, showBackground: true })} />
                          <SliderRow label="Background Opacity" value={Math.round(currentHudStyle.bgOpacity * 100)} min={0} max={100} step={5} suffix="%" accent={accent} onChange={(v) => updateHudStyle(selectedMod.hudId!, { bgOpacity: v / 100 })} />
                          <ToggleRow label="Show Border" value={currentHudStyle.showBorder} accent={accent} onToggle={() => updateHudStyle(selectedMod.hudId!, { showBorder: !currentHudStyle.showBorder })} />
                          <SwatchRow label="Border Color" activeColor={currentHudStyle.borderColor} presets={SWATCHES} onSelect={(c) => updateHudStyle(selectedMod.hudId!, { borderColor: c, showBorder: true })} />
                          <SliderRow label="Border Opacity" value={Math.round(currentHudStyle.borderOpacity * 100)} min={10} max={100} step={5} suffix="%" accent={accent} onChange={(v) => updateHudStyle(selectedMod.hudId!, { borderOpacity: v / 100 })} />
                          <SliderRow label="Corner Radius" value={currentHudStyle.cornerRadius} min={0} max={8} step={1} suffix="px" accent={accent} onChange={(v) => updateHudStyle(selectedMod.hudId!, { cornerRadius: v })} />
                          <SliderRow label="Horizontal Padding" value={currentHudStyle.paddingX} min={2} max={14} step={1} suffix="px" accent={accent} onChange={(v) => updateHudStyle(selectedMod.hudId!, { paddingX: v })} />
                          <SliderRow label="Vertical Padding" value={currentHudStyle.paddingY} min={1} max={10} step={1} suffix="px" accent={accent} onChange={(v) => updateHudStyle(selectedMod.hudId!, { paddingY: v })} />
                          <SliderRow label="Scale X" value={currentHudStyle.scaleX} min={0.5} max={2.5} step={0.1} suffix="x" accent={accent} onChange={(v) => updateHudStyle(selectedMod.hudId!, { scaleX: v })} />
                          <SliderRow label="Scale Y" value={currentHudStyle.scaleY} min={0.5} max={2.5} step={0.1} suffix="x" accent={accent} onChange={(v) => updateHudStyle(selectedMod.hudId!, { scaleY: v })} />
                          <SliderRow label="Text Size" value={currentHudStyle.textSize} min={0.6} max={2.0} step={0.05} suffix="x" accent={accent} onChange={(v) => updateHudStyle(selectedMod.hudId!, { textSize: v })} />
                          <ToggleRow label="Text Drop Shadow" value={currentHudStyle.textShadow} accent={accent} onToggle={() => updateHudStyle(selectedMod.hudId!, { textShadow: !currentHudStyle.textShadow })} />
                          <SwatchRow label="Text Color" activeColor={currentHudStyle.textColor} presets={SWATCHES} onSelect={(c) => updateHudStyle(selectedMod.hudId!, { textColor: c })} />
                          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                const order: HudAppearance['alignment'][] = ['LEFT', 'CENTER', 'RIGHT'];
                                const next = order[(order.indexOf(currentHudStyle.alignment) + 1) % order.length];
                                updateHudStyle(selectedMod.hudId!, { alignment: next });
                              }}
                              className="h-7 rounded bg-[#14171E] border border-white/[0.12] text-[10px] font-semibold text-white cursor-pointer"
                            >
                              Align: {currentHudStyle.alignment}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const order: HudAppearance['fontStyle'][] = ['SHADOW', 'CLEAN', 'SMOOTH', 'OUTLINE'];
                                const next = order[(order.indexOf(currentHudStyle.fontStyle) + 1) % order.length];
                                updateHudStyle(selectedMod.hudId!, { fontStyle: next });
                              }}
                              className="h-7 rounded bg-[#14171E] border border-white/[0.12] text-[10px] font-semibold text-white cursor-pointer"
                            >
                              Font: {currentHudStyle.fontStyle}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : topTab === 'WAYPOINTS' ? (
                  <div className="flex flex-col h-full min-h-0 gap-2 overflow-hidden">
                    <div className="flex items-center justify-between shrink-0">
                      <span className="text-xs font-bold text-white">Waypoints</span>
                      <button
                        type="button"
                        onClick={() => {
                          const idx = waypoints.length + 1;
                          setWaypoints((prev) => [
                            ...prev,
                            {
                              id: `wp-${Date.now()}`,
                              name: `Waypoint ${idx}`,
                              x: 64 * idx,
                              y: 70,
                              z: -32 * idx,
                              dimension: 'Overworld',
                              color: SWATCHES[idx % SWATCHES.length],
                              enabled: true,
                            },
                          ]);
                          triggerFlash('Waypoint saved');
                        }}
                        className="h-6.5 px-3 rounded bg-[#00AF5C] hover:bg-[#10C46B] text-[10px] font-bold text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        ADD AT PLAYER
                      </button>
                    </div>
                    <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                      {waypoints.map((wp) => (
                        <div key={wp.id} className="px-2.5 py-2 rounded bg-[#111318] border border-white/[0.10] flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-2.5 h-5 rounded-sm shrink-0" style={{ backgroundColor: wp.color }} />
                            <div className="min-w-0">
                              <div className="text-[11px] font-semibold text-white flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 text-[#8E95A2]" />
                                {wp.name}
                              </div>
                              <div className="text-[9.5px] font-mono text-[#8E95A2]">
                                {wp.x}, {wp.y}, {wp.z} · {wp.dimension}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setWaypoints((prev) =>
                                  prev.map((w) => (w.id === wp.id ? { ...w, enabled: !w.enabled } : w)),
                                )
                              }
                              className="h-6 px-3 rounded text-[9.5px] font-bold text-white cursor-pointer"
                              style={{ backgroundColor: wp.enabled ? '#00AF5C' : '#E11D48' }}
                            >
                              {wp.enabled ? 'ON' : 'OFF'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setWaypoints((prev) => prev.filter((w) => w.id !== wp.id))}
                              className="w-6 h-6 rounded bg-[#220B12] border border-[#E11D48]/60 flex items-center justify-center text-white cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : topTab === 'SETTINGS' ? (
                  <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                    <div className="text-xs font-bold text-white pb-0.5">
                      Client Theme, Performance &amp; Editor Settings
                    </div>
                    <div className="h-8 px-3 rounded bg-[#111318] border border-white/[0.10] flex items-center justify-between">
                      <span className="text-[11px] text-white">Active Theme</span>
                      <button
                        type="button"
                        onClick={() => {
                          const idx = THEMES.findIndex((t) => t.id === themeKey);
                          applyTheme(THEMES[(idx + 1) % THEMES.length].id);
                        }}
                        className="h-5.5 px-3 rounded bg-[#181B22] border border-white/[0.16] hover:border-white/30 text-[10px] font-semibold text-white cursor-pointer"
                      >
                        {theme.label}
                      </button>
                    </div>
                    <SwatchRow label="Accent Color" activeColor={accent} presets={SWATCHES} onSelect={setAccentOverride} />
                    <SliderRow label="Menu Opacity" value={Math.round(panelOpacity * 100)} min={55} max={100} step={5} suffix="%" accent={accent} onChange={(v) => setPanelOpacity(v / 100)} />
                    <ToggleRow label="Compact Single-Row Mod Tiles" value={compactView} accent={accent} onToggle={() => setCompactView((v) => !v)} />
                    <ToggleRow label="Performance Mode (Low CPU / GPU)" value={perfMode} accent={accent} onToggle={() => setPerfMode((v) => !v)} />
                    <ToggleRow label="Fast Flat Borders (Zero Corner Textures)" value={lowDetailCards} accent={accent} onToggle={() => setLowDetailCards((v) => !v)} />
                    <ToggleRow label="HUD Editor Grid Snap" value={gridSnap} accent={accent} onToggle={() => setGridSnap((v) => !v)} />
                    <ToggleRow label="HUD Editor Edge & Element Guides" value={edgeSnap} accent={accent} onToggle={() => setEdgeSnap((v) => !v)} />
                    <div className="flex flex-wrap items-center gap-2 pt-1.5">
                      <button
                        type="button"
                        onClick={() => setView('hud')}
                        className="h-7 px-3 rounded bg-[#220B12] border border-[#E11D48]/70 text-[10px] font-semibold text-white cursor-pointer"
                      >
                        Reset HUD Layout
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerFlash('Config saved')}
                        className="h-7 px-3 rounded bg-[#00AF5C] hover:bg-[#10C46B] text-[10px] font-bold text-white cursor-pointer"
                      >
                        Save Config Now
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Toolbar: Clean Category Filter Pills + Grid + Sort + Search */}
                    <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 pb-2.5">
                      <div className="flex flex-wrap items-center gap-1">
                        {(['ALL', 'NEW', 'HUD', 'PVP', 'VISUALS', 'PERF', 'GENERAL'] as FilterTab[]).map((f) => {
                          const active = filter === f;
                          return (
                            <button
                              key={f}
                              type="button"
                              onClick={() => setFilter(f)}
                              className="h-6 px-2.5 rounded-md text-[9.5px] font-semibold tracking-wider border transition-colors cursor-pointer"
                              style={{
                                backgroundColor: active
                                  ? accent
                                  : f === 'NEW'
                                    ? 'rgba(0,175,92,0.12)'
                                    : 'rgba(255,255,255,0.03)',
                                borderColor: active
                                  ? accent
                                  : f === 'NEW'
                                    ? 'rgba(0,175,92,0.40)'
                                    : 'rgba(255,255,255,0.08)',
                                color: active ? accentInk : f === 'NEW' ? '#4ADE80' : '#9AA1AE',
                              }}
                            >
                              {f}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCompactView((v) => !v)}
                          title={compactView ? 'Switch to cards' : 'Switch to compact tiles'}
                          className={`w-6 h-6 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                            compactView
                              ? 'text-white bg-white/[0.10] border-white/20'
                              : 'text-[#8E95A2] bg-white/[0.03] border-white/[0.08] hover:text-white hover:bg-white/[0.07]'
                          }`}
                        >
                          <Grid3x3 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next: SortMode = sortMode === 'DEFAULT' ? 'AZ' : sortMode === 'AZ' ? 'ENABLED' : 'DEFAULT';
                            setSortMode(next);
                            triggerFlash(`Sort: ${next}`);
                          }}
                          title={`Sort: ${sortMode}`}
                          className={`w-6 h-6 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                            sortMode !== 'DEFAULT'
                              ? 'text-white bg-white/[0.10] border-white/20'
                              : 'text-[#8E95A2] bg-white/[0.03] border-white/[0.08] hover:text-white hover:bg-white/[0.07]'
                          }`}
                        >
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                        <div className="w-[126px] h-6 px-2 rounded-md bg-black/40 border border-white/[0.10] focus-within:border-white/25 flex items-center gap-1.5">
                          <Search className="w-2.5 h-2.5 text-[#6B7280] shrink-0" />
                          <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="search..."
                            className="w-full bg-transparent text-[10px] text-white placeholder-[#6B7280] outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Clean Minimal Cards: Bigger Name + ENABLED/DISABLED (green/red) + Settings */}
                    <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                      <div
                        className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 auto-rows-max ${
                          compactView ? 'gap-1.5' : 'gap-2.5'
                        }`}
                      >
                        {filteredModules.map((m) =>
                          compactView ? (
                            <div
                              key={m.id}
                              className={`h-[38px] shrink-0 bg-[#0F1218] hover:bg-[#141820] border border-white/[0.09] hover:border-white/[0.18] flex items-center overflow-hidden transition-colors ${
                                lowDetailCards ? 'rounded-none' : 'rounded-lg'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => toggleModule(m.id)}
                                className="flex-1 min-w-0 h-full px-2.5 flex items-center gap-2 text-left cursor-pointer"
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: m.enabled ? '#00AF5C' : '#E11D48' }}
                                />
                                <span
                                  className={`font-display text-[12.5px] font-bold truncate ${
                                    m.enabled ? 'text-white' : 'text-[#D4D8E0]'
                                  }`}
                                >
                                  {m.name}
                                </span>
                                {m.isNew && (
                                  <span className="ml-auto text-[8px] font-mono font-semibold text-[#4ADE80] shrink-0">
                                    NEW
                                  </span>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => openOptions(m, 'OPTIONS')}
                                title={`${m.name} settings`}
                                className="w-8 h-full border-l border-white/[0.08] flex items-center justify-center text-[#8E95A2] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
                              >
                                <Settings className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div
                              key={m.id}
                              className={`h-[94px] shrink-0 flex flex-col justify-between p-3 bg-[#0F1218] hover:bg-[#131720] border border-white/[0.09] hover:border-white/[0.18] transition-colors ${
                                lowDetailCards ? 'rounded-none' : 'rounded-lg'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => toggleModule(m.id)}
                                className="w-full min-w-0 text-left cursor-pointer"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`font-display text-[14px] font-bold tracking-[-0.015em] leading-tight truncate ${
                                      m.enabled ? 'text-white' : 'text-[#D4D8E0]'
                                    }`}
                                  >
                                    {m.name}
                                  </span>
                                  {m.isNew && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#00AF5C]/12 border border-[#00AF5C]/40 text-[7.5px] font-mono font-semibold text-[#4ADE80] leading-none shrink-0">
                                      NEW
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-[#838A98] truncate mt-0.5">
                                  {m.description}
                                </div>
                              </button>

                              {/* Clean inset controls: ENABLED/DISABLED button + Settings button */}
                              <div className="flex items-center gap-1.5 shrink-0 pt-1.5">
                                <button
                                  type="button"
                                  onClick={() => toggleModule(m.id)}
                                  className={`flex-1 h-[27px] rounded-md border text-[9.5px] font-bold tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                    m.enabled
                                      ? 'bg-[#00AF5C]/16 hover:bg-[#00AF5C]/26 border-[#00AF5C]/45 text-[#4ADE80]'
                                      : 'bg-[#E11D48]/18 hover:bg-[#E11D48]/28 border-[#E11D48]/50 text-[#FB7185]'
                                  }`}
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: m.enabled ? '#00AF5C' : '#E11D48' }}
                                  />
                                  {m.enabled ? 'ENABLED' : 'DISABLED'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openOptions(m, 'OPTIONS')}
                                  title={`${m.name} settings`}
                                  className="h-[27px] w-[29px] shrink-0 rounded-md bg-white/[0.04] hover:bg-white/[0.10] border border-white/[0.10] hover:border-white/25 flex items-center justify-center text-[#9AA1AE] hover:text-white transition-colors cursor-pointer"
                                >
                                  <Settings className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  </>
                )}

                {flash && (
                  <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-[#0A0C10]/95 border border-[#00AF5C] text-[10px] font-semibold text-white">
                    {flash}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RedDashedArrow({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 42"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M112 10 C82 2, 54 38, 18 28 C12 26, 9 20, 8 11"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="6 6"
      />
      <path
        d="M3 16 L8 9 L15 15"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ToggleRow({
  label,
  value,
  onToggle,
}: {
  label: string;
  value: boolean;
  accent?: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="w-full h-7.5 px-3 rounded bg-[#111318] hover:bg-[#181B22] border border-white/[0.10] hover:border-white/[0.18] flex items-center justify-between gap-2 transition-colors cursor-pointer"
    >
      <span className="text-[10.5px] text-white truncate">{label}</span>
      <span
        className="w-7.5 h-3.5 rounded-full relative shrink-0"
        style={{ backgroundColor: value ? '#00AF5C' : '#2A2F3A' }}
      >
        <span
          className={`absolute top-0.5 w-2.5 h-2.5 rounded-full bg-white ${
            value ? 'right-0.5' : 'left-0.5'
          }`}
        />
      </span>
    </button>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  suffix,
  accent,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix: string;
  accent: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="px-3 py-1.5 rounded bg-[#111318] border border-white/[0.10] space-y-1">
      <div className="flex items-center justify-between text-[10.5px]">
        <span className="text-white">{label}</span>
        <span className="font-mono tabular-nums" style={{ color: accent }}>
          {Number.isInteger(step) ? Math.round(value) : value.toFixed(step < 0.1 ? 2 : 1)}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded appearance-none bg-[#06070A] cursor-pointer"
        style={{ accentColor: accent }}
      />
    </div>
  );
}

function SwatchRow({
  label,
  activeColor,
  presets,
  onSelect,
}: {
  label: string;
  activeColor: string;
  presets: string[];
  onSelect: (color: string) => void;
}) {
  return (
    <div className="h-8 px-3 rounded bg-[#111318] border border-white/[0.10] flex items-center justify-between gap-2">
      <span className="text-[10.5px] text-white truncate">{label}</span>
      <div className="flex items-center gap-1 shrink-0">
        {presets.map((col) => (
          <button
            key={col}
            type="button"
            onClick={() => onSelect(col)}
            className={`w-4 h-3.5 rounded-[3px] cursor-pointer border ${
              activeColor.toUpperCase() === col.toUpperCase() ? 'border-white scale-110' : 'border-white/25'
            }`}
            style={{ backgroundColor: col }}
          />
        ))}
      </div>
    </div>
  );
}
