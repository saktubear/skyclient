import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpDown,
  Box,
  Camera,
  Clock,
  Compass,
  Crosshair,
  Eye,
  FastForward,
  Gamepad2,
  Gauge,
  Grid3x3,
  Heart,
  Keyboard,
  Layers,
  MapPin,
  MessageSquare,
  Monitor,
  MousePointerClick,
  Music,
  Pencil,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Swords,
  Trash2,
  Trees,
  Trophy,
  UserCheck,
  Wifi,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { INITIAL_MODULES, type SkyModuleDef, type ModuleOptionDef } from '../data/skyClientData';

type ViewMode = 'menu' | 'hud';
type TopTab = 'MODS' | 'SETTINGS';
type FilterTab = 'ALL' | 'NEW' | 'HUD' | 'PVP' | 'VISUALS' | 'PERF' | 'GENERAL';
type SortMode = 'DEFAULT' | 'AZ' | 'ENABLED';
type OptionsTab = 'OPTIONS' | 'APPEARANCE';

interface ServerEnv {
  id: string;
  label: string;
  address: string;
  players: string;
  activity: string;
}

const PREVIEW_SERVERS: ServerEnv[] = [
  {
    id: 'skyclient',
    label: 'play.skyclient.cyou',
    address: 'play.skyclient.cyou',
    players: '412 / 1000',
    activity: 'Duels Arena',
  },
  {
    id: 'mcpvp',
    label: 'mcpvp.club',
    address: 'mcpvp.club',
    players: '1,284 / 2000',
    activity: 'Crystal PvP',
  },
  {
    id: 'singleplayer',
    label: 'Singleplayer',
    address: 'Survival World',
    players: 'Solo',
    activity: 'Singleplayer Survival',
  },
];

interface WaypointItem {
  id: string;
  serverId: string;
  name: string;
  initial: string;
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
  bgColor: '#0D0D11',
  bgOpacity: 0.56,
  showBorder: true,
  borderColor: '#FFFFFF',
  borderOpacity: 0.14,
  cornerRadius: 6,
  paddingX: 6,
  paddingY: 4,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
  textSize: 1,
  textShadow: true,
  textColor: '#F4F4F5',
  alignment: 'LEFT',
  fontStyle: 'CLEAN',
};

const SWATCHES = ['#F8FAFC', '#00B562', '#10B981', '#E11D48', '#38BDF8', '#A78BFA', '#F59E0B', '#A1A1AA'];
const BG_SWATCHES = ['#09090B', '#0D0D11', '#121216', '#18181D', '#1F1F26', '#0A1410', '#160D10', '#111318'];

const INITIAL_WAYPOINTS: WaypointItem[] = [
  { id: 'wp-1', serverId: 'skyclient', name: 'Mid Fountain', initial: 'M', x: 0, y: 65, z: 0, dimension: 'Overworld', color: '#00B562', enabled: true },
  { id: 'wp-2', serverId: 'skyclient', name: 'Red Tower', initial: 'R', x: 142, y: 74, z: -88, dimension: 'Overworld', color: '#E11D48', enabled: true },
  { id: 'wp-3', serverId: 'mcpvp', name: 'Crystal Pit', initial: 'C', x: -24, y: 62, z: 56, dimension: 'Overworld', color: '#38BDF8', enabled: true },
  { id: 'wp-4', serverId: 'mcpvp', name: 'Obsidian Vault', initial: 'V', x: 210, y: 70, z: 120, dimension: 'Overworld', color: '#A78BFA', enabled: true },
  { id: 'wp-5', serverId: 'singleplayer', name: 'Starter Base', initial: 'S', x: 48, y: 72, z: -16, dimension: 'Overworld', color: '#10B981', enabled: true },
];

const PREVIEW_ONLY_MODULES: SkyModuleDef[] = [
  {
    id: 'waypoints',
    name: 'Waypoints',
    description: 'Server-isolated world markers visible cleanly from any distance.',
    category: 'HUD',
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
    id: 'discord_rpc',
    name: 'Discord RPC',
    description: 'Live Discord Rich Presence showing active client state and server.',
    category: 'GENERAL',
    enabled: true,
    isNew: true,
    options: [
      { id: 'displayMode', label: 'Presence Detail', type: 'enum', value: 'Server & Mode', choices: ['Server & Mode', 'Server Only', 'Minimal'] },
      { id: 'showServerIp', label: 'Show Server IP', type: 'boolean', value: true },
      { id: 'showMcVersion', label: 'Show MC Version', type: 'boolean', value: true },
      { id: 'showElapsed', label: 'Show Elapsed Timer', type: 'boolean', value: true },
      { id: 'showPlayers', label: 'Show Player Count', type: 'boolean', value: true },
      { id: 'customState', label: 'Custom State Line', type: 'text' as unknown as ModuleOptionDef['type'], value: 'Playing Sky Client' },
    ],
  },
];

function isPreviewOptionVisible(mod: SkyModuleDef, opt: ModuleOptionDef): boolean {
  const getBool = (id: string, fallback = false) => {
    const found = mod.options.find((o) => o.id === id);
    return found ? Boolean(found.value) : fallback;
  };
  switch (mod.id) {
    case 'fps':
      if (opt.id === 'lowFpsThreshold') return getBool('dynamicColor', false);
      break;
    case 'potions':
      if (opt.id === 'showName' || opt.id === 'compact') return !getBool('statusTimerStyle', false);
      break;
    case 'saturation':
      if (opt.id === 'saturationColor') return getBool('showOverlay', true);
      break;
    case 'hitboxes':
      if (opt.id === 'livingOnly') return !getBool('playersOnly', false);
      break;
    case 'crosshair':
      if (opt.id === 'color') return !getBool('keepVanillaColor', true);
      break;
    case 'toggle_sprint':
      if (opt.id === 'sprintKey') return !getBool('alwaysAutoSprint', true);
      break;
    case 'shulker_tooltips':
      if (opt.id === 'requireHoldKey' || opt.id === 'tintByColor') return getBool('visualGrid', true);
      if (opt.id === 'previewKey') return getBool('visualGrid', true) && getBool('requireHoldKey', true);
      break;
    case 'waypoints':
      if (
        opt.id === 'showDistance' ||
        opt.id === 'showBeaconBeam' ||
        opt.id === 'edgeClamp' ||
        opt.id === 'markerScale'
      ) {
        return getBool('showInWorld', true);
      }
      break;
    case 'media_player':
      if (opt.id === 'showProgressBar') return !getBool('compact', false);
      if (opt.id === 'accentProgress') return !getBool('compact', false) && getBool('showProgressBar', true);
      break;
    case 'scoreboard_pos':
      if (opt.id === 'offsetX' || opt.id === 'offsetY') return !getBool('hide', false);
      break;
    default:
      break;
  }
  return true;
}

function buildPreviewModules(): SkyModuleDef[] {
  const base = INITIAL_MODULES.filter(
    (m) => m.id !== 'client_theme' && m.id !== 'discord_rpc' && m.id !== 'waypoints'
  ).map((m) => ({
    ...m,
    options: m.options.map((o) => ({ ...o })),
  }));
  const waypointsCustom = {
    ...PREVIEW_ONLY_MODULES[0],
    options: PREVIEW_ONLY_MODULES[0].options.map((o) => ({ ...o })),
  };
  const result = [...base];
  result.splice(3, 0, waypointsCustom);
  return result;
}

function getModuleIcon(id: string) {
  switch (id) {
    case 'fps':
      return Gauge;
    case 'cps':
      return MousePointerClick;
    case 'ping':
      return Wifi;
    case 'coordinates':
      return Compass;
    case 'waypoints':
      return MapPin;
    case 'armor':
      return Shield;
    case 'potions':
      return Sparkles;
    case 'keystrokes':
      return Keyboard;
    case 'compass':
      return Compass;
    case 'reach':
      return Swords;
    case 'combo':
      return Trophy;
    case 'health':
      return Heart;
    case 'saturation':
      return Zap;
    case 'clock':
      return Clock;
    case 'memory':
      return Activity;
    case 'biome':
      return Trees;
    case 'media_player':
      return Music;
    case 'freelook':
      return Eye;
    case 'zoom':
      return ZoomIn;
    case 'toggle_sprint':
      return FastForward;
    case 'toggle_sneak':
      return Layers;
    case 'crosshair':
      return Crosshair;
    case 'fullbright':
      return Sun;
    case 'hitboxes':
      return Box;
    case 'damage_tint':
      return Shield;
    case 'nametags':
      return UserCheck;
    case 'performance_mode':
      return Zap;
    case 'unfocused_fps':
      return Monitor;
    case 'scoreboard_pos':
      return Trophy;
    case 'chat_pos':
      return MessageSquare;
    case 'time_changer':
      return Sun;
    case 'shulker_tooltips':
      return Box;
    case 'screenshot':
      return Camera;
    case 'discord_rpc':
      return Gamepad2;
    default:
      return Layers;
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(13, 13, 17, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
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

  const [activeServerId, setActiveServerId] = useState<string>('skyclient');
  const [panelOpacity, setPanelOpacity] = useState(0.56);
  const [accentColor, setAccentColor] = useState('#00B562');
  const [gridSnap, setGridSnap] = useState(true);
  const [edgeSnap, setEdgeSnap] = useState(true);
  const [perfMode, setPerfMode] = useState(true);
  const [flash, setFlash] = useState<string | null>(null);

  const [modules, setModules] = useState<SkyModuleDef[]>(buildPreviewModules);
  const [hudStyles, setHudStyles] = useState<Record<string, HudAppearance>>({});
  const [selectedModId, setSelectedModId] = useState<string | null>(null);
  const [optionsTab, setOptionsTab] = useState<OptionsTab>('OPTIONS');

  // Server-scoped waypoints
  const [waypoints, setWaypoints] = useState<WaypointItem[]>(INITIAL_WAYPOINTS);
  const [newWpName, setNewWpName] = useState('');
  const [newWpX, setNewWpX] = useState('64');
  const [newWpY, setNewWpY] = useState('72');
  const [newWpZ, setNewWpZ] = useState('-48');
  const [newWpColor, setNewWpColor] = useState('#00B562');

  // Discord RPC live custom status & elapsed seconds
  const [rpcCustomStatus, setRpcCustomStatus] = useState('Playing Sky Client');
  const [rpcSeconds, setRpcSeconds] = useState(874); // 14:34

  const [previewHp, setPreviewHp] = useState(18.5);
  const [previewFood, setPreviewFood] = useState(16);

  useEffect(() => {
    const id = window.setInterval(() => {
      setRpcSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const activeServer = PREVIEW_SERVERS.find((s) => s.id === activeServerId) ?? PREVIEW_SERVERS[0];

  // Strict per-server filtering: waypoints from server A stay strictly on server A
  const serverWaypoints = useMemo(
    () => waypoints.filter((w) => w.serverId === activeServerId),
    [waypoints, activeServerId],
  );

  const waypointsMod = modules.find((m) => m.id === 'waypoints');
  const discordMod = modules.find((m) => m.id === 'discord_rpc');

  const triggerFlash = (msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash((prev) => (prev === msg ? null : prev)), 1700);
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
    if (modId === 'discord_rpc' && optId === 'customState') {
      setRpcCustomStatus(String(nextVal));
    }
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
    const hasVisibleOpts = mod.options.some((o) => isPreviewOptionVisible(mod, o));
    if (!mod.hudId) {
      setOptionsTab('OPTIONS');
    } else if (!hasVisibleOpts) {
      setOptionsTab('APPEARANCE');
    } else {
      setOptionsTab(tab);
    }
  };

  const applyQuickPreset = (hudId: string, preset: 'GLASS' | 'SOLID' | 'MINIMAL' | 'OUTLINE') => {
    if (preset === 'GLASS') {
      updateHudStyle(hudId, { showBackground: true, bgColor: '#0D0D11', bgOpacity: 0.56, showBorder: true, borderColor: '#FFFFFF', borderOpacity: 0.14, cornerRadius: 6 });
    } else if (preset === 'SOLID') {
      updateHudStyle(hudId, { showBackground: true, bgColor: '#09090B', bgOpacity: 0.86, showBorder: true, borderColor: '#A1A1AA', borderOpacity: 0.25, cornerRadius: 4 });
    } else if (preset === 'MINIMAL') {
      updateHudStyle(hudId, { showBackground: false, bgOpacity: 0, showBorder: false, cornerRadius: 0, textShadow: true });
    } else {
      updateHudStyle(hudId, { showBackground: true, bgColor: '#0D0D11', bgOpacity: 0.28, showBorder: true, borderColor: accentColor, borderOpacity: 0.55, cornerRadius: 6 });
    }
    triggerFlash(`Applied ${preset.toLowerCase()} style`);
  };

  const getModOpt = (mod: SkyModuleDef | undefined, optId: string) =>
    mod?.options.find((o) => o.id === optId)?.value;

  const formatElapsed = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const addServerWaypoint = () => {
    const cleanName = newWpName.trim() || `Waypoint ${serverWaypoints.length + 1}`;
    const px = Number.parseInt(newWpX, 10);
    const py = Number.parseInt(newWpY, 10);
    const pz = Number.parseInt(newWpZ, 10);
    setWaypoints((prev) => [
      ...prev,
      {
        id: `wp-${Date.now()}`,
        serverId: activeServerId,
        name: cleanName,
        initial: cleanName.slice(0, 1).toUpperCase(),
        x: Number.isFinite(px) ? px : 0,
        y: Number.isFinite(py) ? py : 68,
        z: Number.isFinite(pz) ? pz : 0,
        dimension: 'Overworld',
        color: newWpColor,
        enabled: true,
      },
    ]);
    setNewWpName('');
    triggerFlash(`Saved to ${activeServer.label}`);
  };

  const fpsHudStyle = hudStyles.fps ?? DEFAULT_APPEARANCE;

  // Compute Discord RPC fields from module settings
  const rpcShowIp = Boolean(getModOpt(discordMod, 'showServerIp') ?? true);
  const rpcShowVersion = Boolean(getModOpt(discordMod, 'showMcVersion') ?? true);
  const rpcShowTimer = Boolean(getModOpt(discordMod, 'showElapsed') ?? true);
  const rpcShowPlayers = Boolean(getModOpt(discordMod, 'showPlayers') ?? true);
  const rpcMode = String(getModOpt(discordMod, 'displayMode') ?? 'Server & Mode');

  const rpcDetailsLine =
    rpcMode === 'Minimal'
      ? 'Minecraft'
      : rpcShowIp
        ? activeServer.address
        : activeServer.activity;

  const rpcStateParts: string[] = [];
  if (rpcMode !== 'Server Only' && rpcCustomStatus.trim()) {
    rpcStateParts.push(rpcCustomStatus.trim());
  }
  if (rpcMode === 'Server & Mode' && rpcShowIp) {
    rpcStateParts.push(activeServer.activity);
  }
  if (rpcShowPlayers && activeServerId !== 'singleplayer') {
    rpcStateParts.push(`${activeServer.players} players`);
  }
  const rpcStateLine = rpcStateParts.join(' · ') || 'Online';

  return (
    <div className="relative w-full h-full bg-[#09090B] text-zinc-100 overflow-hidden select-none font-sans">
      {/* Live in-world Minecraft backdrop clearly visible through translucent menu */}
      <img
        src="/hero-banner.jpg"
        alt="Minecraft backdrop"
        className="absolute inset-0 w-full h-full object-cover opacity-80"
      />
      <div className="absolute inset-0 bg-black/20" />

      {/* Top preview context strip: switch active server to verify server-isolated waypoints & Discord RPC */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0D0D11]/75 backdrop-blur-md border border-white/[0.12]">
        <span className="text-[10px] font-mono text-zinc-400 pr-1">Server</span>
        {PREVIEW_SERVERS.map((srv) => {
          const active = srv.id === activeServerId;
          return (
            <button
              key={srv.id}
              type="button"
              onClick={() => {
                setActiveServerId(srv.id);
                triggerFlash(`Connected to ${srv.label}`);
              }}
              className={`h-6 px-2 rounded text-[10px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-white/[0.12] text-white border border-white/[0.18]'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              {srv.label}
            </button>
          );
        })}
      </div>

      {/* HUD grid & alignment guides */}
      {view === 'hud' && gridSnap && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none border border-dashed border-white/[0.08]"
        />
      )}
      {view === 'hud' && edgeSnap && (
        <>
          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/10 pointer-events-none" />
          <div className="absolute top-1/2 left-0 right-0 h-px bg-white/10 pointer-events-none" />
        </>
      )}

      {/* World-space server-isolated waypoint markers (only visible when Waypoints mod is ON & matching server) */}
      {waypointsMod?.enabled && (
        <div
          className={`absolute inset-x-0 top-16 flex items-start justify-center gap-6 px-8 pointer-events-none transition-opacity duration-200 ${
            view === 'hud' ? 'opacity-95' : 'opacity-45'
          }`}
        >
          {serverWaypoints
            .filter((w) => w.enabled)
            .slice(0, 4)
            .map((wp, i) => {
              const showBeam = Boolean(getModOpt(waypointsMod, 'showBeam') ?? true);
              const showDist = Boolean(getModOpt(waypointsMod, 'showDistance') ?? true);
              const dist = Math.round(Math.hypot(wp.x, wp.z)) || 42 + i * 35;
              return (
                <div
                  key={wp.id}
                  className="flex flex-col items-center"
                  style={{ marginTop: `${(i % 2) * 14}px` }}
                >
                  <div className="px-2 py-0.5 rounded bg-[#0D0D11]/80 border border-white/[0.14] flex items-center gap-1.5 text-[10px] font-mono">
                    <span
                      className="w-3.5 h-3.5 rounded-sm flex items-center justify-center text-[9px] font-bold text-[#09090B]"
                      style={{ backgroundColor: wp.color }}
                    >
                      {wp.initial}
                    </span>
                    <span className="text-slate-100">{wp.name}</span>
                    {showDist && <span className="text-slate-400 tabular-nums">{dist}m</span>}
                  </div>
                  {showBeam && (
                    <div
                      className="w-px h-14 opacity-45"
                      style={{
                        backgroundColor: wp.color,
                      }}
                    />
                  )}
                </div>
              );
            })}
        </div>
      )}

      {/* Background live HUD elements */}
      <div
        className={`absolute inset-0 p-4 pointer-events-none transition-opacity duration-200 ${
          view === 'hud' ? 'opacity-100' : 'opacity-40'
        }`}
      >
        <div
          className="inline-flex flex-col gap-0.5 font-mono text-[11px] tabular-nums"
          style={{
            backgroundColor: fpsHudStyle.showBackground ? hexToRgba(fpsHudStyle.bgColor, fpsHudStyle.bgOpacity) : 'transparent',
            opacity: fpsHudStyle.opacity,
            borderRadius: fpsHudStyle.cornerRadius,
            padding: `${fpsHudStyle.paddingY}px ${fpsHudStyle.paddingX + 3}px`,
            border: fpsHudStyle.showBorder
              ? `1px solid ${hexToRgba(fpsHudStyle.borderColor, fpsHudStyle.borderOpacity)}`
              : '1px solid transparent',
            color: fpsHudStyle.textColor,
          }}
        >
          <span className="font-semibold">240 FPS</span>
          <span className="text-slate-400 text-[10px]">24 ms · 12 CPS</span>
        </div>

        <div className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-md bg-[#0D0D11]/70 border border-white/[0.12] flex flex-col items-center gap-0.5 font-mono text-[11px]">
          <span className="w-0.5 h-1.5 rounded-full" style={{ backgroundColor: accentColor }} />
          <div className="flex items-center gap-4 tracking-wider">
            <span className="text-zinc-500">NW</span>
            <span className="text-zinc-100 font-semibold">N</span>
            <span className="text-zinc-500">NE</span>
            <span className="text-zinc-100 font-semibold">E</span>
            <span className="text-zinc-500">SE</span>
          </div>
        </div>

        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 pointer-events-auto">
          <div className="px-2.5 py-1.5 rounded-md bg-[#0D0D11]/75 border border-white/[0.12] min-w-[128px]">
            <div className="flex items-center justify-between font-mono text-[10px] mb-1">
              <span className={previewHp / 20 < 0.3 ? 'text-rose-400 font-semibold' : 'text-zinc-100'}>
                HP {previewHp.toFixed(1)}/20
              </span>
              {view === 'hud' && (
                <button
                  type="button"
                  onClick={() => setPreviewHp((hp) => (hp <= 5 ? 18.5 : 4.5))}
                  className="text-[9px] text-zinc-400 hover:text-white cursor-pointer"
                >
                  test
                </button>
              )}
            </div>
            <div className="h-1 w-full bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full transition-all"
                style={{
                  width: `${(previewHp / 20) * 100}%`,
                  backgroundColor: previewHp / 20 < 0.3 ? '#E11D48' : '#00B562',
                }}
              />
            </div>
          </div>

          <div className="px-2.5 py-1.5 rounded-md bg-[#0D0D11]/75 border border-white/[0.12] min-w-[116px]">
            <div className="flex items-center justify-between font-mono text-[10px] mb-1">
              <span className="text-slate-100">Food {previewFood}/20</span>
              {view === 'hud' && (
                <button
                  type="button"
                  onClick={() => setPreviewFood((f) => (f <= 6 ? 16 : 5))}
                  className="text-[9px] text-slate-400 hover:text-white cursor-pointer"
                >
                  test
                </button>
              )}
            </div>
            <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full transition-all"
                style={{
                  width: `${(previewFood / 20) * 100}%`,
                  backgroundColor: previewFood <= 6 ? '#E11D48' : '#94A3B8',
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Live Discord Rich Presence Preview — ONLY rendered when Discord RPC mod is ON */}
      {discordMod?.enabled && (
        <div className="hidden sm:block absolute bottom-3 left-3 z-20 w-[238px] rounded-lg bg-[#111214]/92 backdrop-blur-md border border-white/[0.10] p-2.5 pointer-events-none">
          <div className="flex items-center justify-between text-[9.5px] font-mono text-slate-400 mb-2">
            <span>Discord Rich Presence</span>
            <span className="text-emerald-400">Active</span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-md bg-[#181B20] border border-white/[0.08] flex items-center justify-center shrink-0">
              <img src="/sky-crest.png?v=3" alt="Sky Client" className="w-6 h-6 object-contain" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold text-white truncate">
                Sky Client{rpcShowVersion ? ' · 1.21.11' : ''}
              </div>
              <div className="text-[10px] text-slate-300 truncate">{rpcDetailsLine}</div>
              <div className="text-[9.5px] text-slate-400 truncate">{rpcStateLine}</div>
              {rpcShowTimer && (
                <div className="text-[9px] font-mono text-emerald-400/90 tabular-nums mt-0.5">
                  {formatElapsed(rpcSeconds)} elapsed
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* HUD Editor View */}
      {view === 'hud' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <button
            type="button"
            onClick={() => setView('menu')}
            className="pointer-events-auto h-10 px-6 rounded-lg bg-[#0D0D11]/75 backdrop-blur-md border border-white/[0.16] hover:bg-[#141418]/90 hover:border-white/30 flex items-center gap-2.5 cursor-pointer transition-colors"
          >
            <img src="/sky-crest.png?v=3" alt="Sky Client" className="w-4 h-4 object-contain" />
            <span className="text-xs font-semibold tracking-wider text-white">MODS</span>
          </button>
          <span className="mt-2.5 text-[11px] text-zinc-200 font-mono bg-black/45 px-2.5 py-1 rounded">
            Click MODS to open menu · Switch servers top-right to test isolated waypoints
          </span>
        </div>
      )}

      {/* Main Translucent Neutral Client Window */}
      {view === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center p-3 sm:p-5">
          <div
            className="w-full max-w-[850px] h-[min(496px,92%)] rounded-lg border border-white/[0.14] backdrop-blur-md flex flex-col overflow-hidden"
            style={{
              backgroundColor: `rgba(10, 10, 13, ${panelOpacity})`,
            }}
          >
            {/* Header */}
            <header className="h-11 shrink-0 px-3 sm:px-3.5 border-b border-white/[0.10] bg-black/25 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 sm:min-w-[148px] shrink-0">
                <img src="/sky-crest.png?v=3" alt="Sky Client" className="w-4.5 h-4.5 object-contain opacity-95" />
                <span className="hidden xs:inline font-display text-[13px] font-bold tracking-tight text-white">
                  SKY <span className="text-zinc-400">CLIENT</span>
                </span>
              </div>

              <nav className="flex items-center gap-1">
                {(['MODS', 'SETTINGS'] as TopTab[]).map((tab) => {
                  const active = topTab === tab && !selectedMod;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setSelectedModId(null);
                        setTopTab(tab);
                      }}
                      className={`h-7 px-3.5 sm:px-4 rounded-md text-[10.5px] font-medium tracking-wider transition-colors cursor-pointer ${
                        active
                          ? 'bg-white/[0.16] text-white border border-white/[0.20]'
                          : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08] border border-transparent'
                      }`}
                    >
                      {tab}
                    </button>
                  );
                })}
              </nav>

              <div className="sm:min-w-[148px] flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setView('hud')}
                  title="Close to HUD Editor"
                  className="w-7 h-7 rounded-md bg-white/[0.10] hover:bg-[#C92A3E] border border-white/[0.12] hover:border-[#E1354B] flex items-center justify-center text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </header>

            <div className="flex-1 min-h-0 flex flex-col md:flex-row">
              {/* Left Sidebar: Profiles (stacks horizontally on mobile) */}
              <aside className="md:w-[158px] shrink-0 bg-black/20 border-b md:border-b-0 md:border-r border-white/[0.10] p-2 md:p-2.5 flex flex-row md:flex-col items-center md:items-stretch justify-between gap-2 overflow-x-auto md:overflow-x-visible">
                <div className="flex flex-row md:flex-col items-center md:items-stretch gap-1.5 min-w-0 md:min-h-0 md:overflow-y-auto">
                  <div className="hidden md:flex px-1.5 pb-0.5 items-center justify-between">
                    <span className="text-[10px] font-medium text-slate-400">Profiles</span>
                    <span className="text-[10px] font-mono text-slate-500">{profiles.length}</span>
                  </div>
                  {profiles.map((p) => {
                    const active = activeProfile === p;
                    const isDefault = p === 'Default';
                    const isRenaming = renamingProfile === p;
                    return (
                      <div
                        key={p}
                        className={`h-7 px-2 rounded-md border flex items-center gap-1.5 transition-colors ${
                          active
                            ? 'bg-white/[0.09] border-white/[0.16] text-white'
                            : 'bg-white/[0.02] border-white/[0.06] text-slate-300 hover:bg-white/[0.05]'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: active ? '#00B562' : '#71717A' }}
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
                            className="flex-1 min-w-0 text-left text-[11px] font-medium truncate cursor-pointer"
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
                            className="text-slate-500 hover:text-slate-200 cursor-pointer shrink-0"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-row md:flex-col items-center md:items-stretch gap-1.5 shrink-0">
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
                      className="w-28 md:w-full h-7 px-2 rounded-md bg-black/40 border border-white/25 text-[10.5px] text-white placeholder-slate-500 outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCreatingProfile(true)}
                      className="h-7 px-2.5 md:w-full rounded-md border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] text-[10px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      + New Profile
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setView('hud')}
                    className="h-7 md:h-8 px-2.5 md:w-full rounded-md bg-[#E4E4E7] hover:bg-white text-[10.5px] font-bold tracking-wide text-[#0A0A0D] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Edit HUD Layout
                  </button>
                </div>
              </aside>

              {/* Main Content Viewport */}
              <div className="flex-1 min-w-0 min-h-0 flex flex-col p-3 overflow-hidden relative">
                {selectedMod ? (
                  <div className="flex flex-col h-full min-h-0 gap-2.5 overflow-hidden">
                    {/* Selected Module Top Bar */}
                    <div className="flex items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => setSelectedModId(null)}
                          className="h-7 px-2.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[10.5px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
                        >
                          Back
                        </button>
                        <span className="font-display text-[14px] font-semibold text-white truncate">
                          {selectedMod.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleModule(selectedMod.id)}
                          className={`h-7 px-3 rounded-md border text-[10px] font-semibold tracking-wider transition-colors cursor-pointer ${
                            selectedMod.enabled
                              ? 'bg-[#00B562] hover:bg-[#00C96E] border-[#00B562] text-white'
                              : 'bg-[#C92A3E] hover:bg-[#E1354B] border-[#C92A3E] text-white'
                          }`}
                        >
                          {selectedMod.enabled ? 'ENABLED' : 'DISABLED'}
                        </button>
                        {selectedMod.hudId && (
                          <button
                            type="button"
                            onClick={() => {
                              updateHudStyle(selectedMod.hudId!, DEFAULT_APPEARANCE);
                              triggerFlash('Reset to defaults');
                            }}
                            className="h-7 px-2.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[10px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-400 shrink-0">{selectedMod.description}</p>

                    {selectedMod.hudId && (() => {
                      const hasModSettings = selectedMod.options.some((o) => isPreviewOptionVisible(selectedMod, o));
                      const tabs: OptionsTab[] = hasModSettings ? ['OPTIONS', 'APPEARANCE'] : ['APPEARANCE'];
                      return (
                        <div className="flex items-center justify-between gap-2 shrink-0">
                          <div className="flex items-center gap-1 p-0.5 rounded-md bg-black/25 border border-white/[0.07]">
                            {tabs.map((ot) => {
                              const act = optionsTab === ot;
                              return (
                                <button
                                  key={ot}
                                  type="button"
                                  onClick={() => setOptionsTab(ot)}
                                  className={`h-6 px-3 rounded text-[10px] font-medium tracking-wider cursor-pointer transition-colors ${
                                    act ? 'bg-white/[0.12] text-white' : 'text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  {ot === 'OPTIONS' ? 'SETTINGS' : 'STYLE'}
                                </button>
                              );
                            })}
                          </div>
                          {optionsTab === 'APPEARANCE' && (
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
                              className="h-6 px-2.5 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[10px] font-medium text-slate-300 cursor-pointer"
                            >
                              Copy Style to All
                            </button>
                          )}
                        </div>
                      );
                    })()}

                    {/* Module Options List */}
                    <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                      {!selectedMod.hudId || optionsTab === 'OPTIONS' ? (
                        <>
                          {selectedMod.options
                            .filter((opt) => isPreviewOptionVisible(selectedMod, opt))
                            .map((opt) => {
                            if (opt.type === 'boolean') {
                              return (
                                <ToggleRow
                                  key={opt.id}
                                  label={opt.label}
                                  value={Boolean(opt.value)}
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
                                  accent={accentColor}
                                  onChange={(v) => updateOption(selectedMod.id, opt.id, v)}
                                />
                              );
                            }
                            if (opt.type === 'enum' && opt.choices) {
                              return (
                                <div key={opt.id} className="h-8 px-3 rounded-md bg-white/[0.03] border border-white/[0.08] flex items-center justify-between">
                                  <span className="text-[11px] text-slate-200">{opt.label}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const idx = opt.choices!.indexOf(String(opt.value));
                                      updateOption(selectedMod.id, opt.id, opt.choices![(idx + 1) % opt.choices!.length]);
                                    }}
                                    className="h-5.5 px-2.5 rounded bg-black/35 border border-white/[0.12] hover:border-white/25 text-[10px] font-medium text-white cursor-pointer"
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
                            if ((opt.type as string) === 'text') {
                              return (
                                <div key={opt.id} className="h-8 px-3 rounded-md bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-3">
                                  <span className="text-[11px] text-slate-200 shrink-0">{opt.label}</span>
                                  <input
                                    value={String(opt.value)}
                                    onChange={(e) => updateOption(selectedMod.id, opt.id, e.target.value)}
                                    placeholder="Custom status..."
                                    className="w-[180px] h-5.5 px-2 rounded bg-black/35 border border-white/[0.10] focus:border-white/25 text-[10.5px] text-white outline-none"
                                  />
                                </div>
                              );
                            }
                            return (
                              <div key={opt.id} className="h-8 px-3 rounded-md bg-white/[0.03] border border-white/[0.08] flex items-center justify-between">
                                <span className="text-[11px] text-slate-200">{opt.label}</span>
                                <span className="h-5.5 px-2.5 rounded bg-black/35 border border-white/[0.10] text-[10px] font-mono text-slate-300 flex items-center">
                                  {String(opt.value)}
                                </span>
                              </div>
                            );
                          })}

                          {/* Server-Scoped Waypoints Manager directly inside the Waypoints Mod */}
                          {selectedMod.id === 'waypoints' && (
                            <div className="pt-2 space-y-2 border-t border-white/[0.08]">
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <div className="text-[11.5px] font-semibold text-white">
                                    Server Waypoints ({activeServer.label})
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    Waypoints saved here only appear when connected to {activeServer.label}.
                                  </div>
                                </div>
                                <div className="flex items-center gap-1">
                                  {PREVIEW_SERVERS.map((s) => (
                                    <button
                                      key={s.id}
                                      type="button"
                                      onClick={() => setActiveServerId(s.id)}
                                      className={`h-6 px-2 rounded text-[9.5px] font-mono cursor-pointer transition-colors ${
                                        activeServerId === s.id
                                          ? 'bg-white/[0.12] text-white border border-white/[0.18]'
                                          : 'bg-white/[0.03] text-slate-400 hover:text-white border border-white/[0.06]'
                                      }`}
                                    >
                                      {s.id === 'skyclient' ? 'skyclient' : s.id}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Add Waypoint form */}
                              <div className="p-2 rounded-md bg-white/[0.03] border border-white/[0.08] flex flex-wrap items-center gap-1.5">
                                <input
                                  value={newWpName}
                                  onChange={(e) => setNewWpName(e.target.value)}
                                  placeholder="Waypoint name..."
                                  className="flex-1 min-w-[120px] h-6.5 px-2 rounded bg-black/35 border border-white/[0.10] text-[10.5px] text-white placeholder-slate-500 outline-none"
                                />
                                <input
                                  value={newWpX}
                                  onChange={(e) => setNewWpX(e.target.value)}
                                  placeholder="X"
                                  className="w-12 h-6.5 px-1.5 rounded bg-black/35 border border-white/[0.10] text-[10px] font-mono text-white text-center outline-none"
                                />
                                <input
                                  value={newWpY}
                                  onChange={(e) => setNewWpY(e.target.value)}
                                  placeholder="Y"
                                  className="w-11 h-6.5 px-1.5 rounded bg-black/35 border border-white/[0.10] text-[10px] font-mono text-white text-center outline-none"
                                />
                                <input
                                  value={newWpZ}
                                  onChange={(e) => setNewWpZ(e.target.value)}
                                  placeholder="Z"
                                  className="w-12 h-6.5 px-1.5 rounded bg-black/35 border border-white/[0.10] text-[10px] font-mono text-white text-center outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = SWATCHES[(SWATCHES.indexOf(newWpColor) + 1) % SWATCHES.length];
                                    setNewWpColor(next);
                                  }}
                                  title="Cycle color"
                                  className="w-6.5 h-6.5 rounded border border-white/20 cursor-pointer shrink-0"
                                  style={{ backgroundColor: newWpColor }}
                                />
                                <button
                                  type="button"
                                  onClick={addServerWaypoint}
                                  className="h-6.5 px-2.5 rounded bg-[#00B562] hover:bg-[#00C96E] text-[10px] font-semibold text-white flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                  Add
                                </button>
                              </div>

                              {/* Waypoints scoped strictly to active server */}
                              {serverWaypoints.length > 0 ? (
                                <div className="space-y-1">
                                  {serverWaypoints.map((wp) => (
                                    <div
                                      key={wp.id}
                                      className="px-2.5 py-1.5 rounded-md bg-white/[0.04] border border-white/[0.08] flex items-center justify-between gap-2"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span className="w-2 h-4 rounded-sm shrink-0" style={{ backgroundColor: wp.color }} />
                                        <div className="min-w-0">
                                          <div className="text-[11px] font-medium text-white truncate">{wp.name}</div>
                                          <div className="text-[9.5px] font-mono text-zinc-400 tabular-nums">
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
                                          className={`h-5.5 px-2.5 rounded text-[9.5px] font-semibold cursor-pointer ${
                                            wp.enabled
                                              ? 'bg-[#00B562] text-white'
                                              : 'bg-[#26262C]/85 text-zinc-300 border border-white/[0.10]'
                                          }`}
                                        >
                                          {wp.enabled ? 'ON' : 'OFF'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setWaypoints((prev) => prev.filter((w) => w.id !== wp.id))}
                                          title="Delete waypoint"
                                          className="w-5.5 h-5.5 rounded bg-white/[0.06] hover:bg-[#C92A3E] border border-white/[0.10] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="py-4 text-center text-[10.5px] text-slate-400 border border-dashed border-white/[0.08] rounded-md">
                                  No waypoints saved for {activeServer.label} yet.
                                </div>
                              )}
                            </div>
                          )}

                          {/* Live Discord RPC preview inside its own settings */}
                          {selectedMod.id === 'discord_rpc' && (
                            <div className="pt-2 border-t border-white/[0.08]">
                              <div className="text-[10px] font-mono text-slate-400 mb-1.5">
                                {selectedMod.enabled ? 'Live Discord Rich Presence Preview' : 'Rich Presence Hidden (Module Disabled)'}
                              </div>
                              {selectedMod.enabled ? (
                                <div className="p-2.5 rounded-md bg-[#111214]/90 border border-white/[0.08] flex items-center gap-3">
                                  <div className="w-11 h-11 rounded-md bg-[#181B20] border border-white/[0.08] flex items-center justify-center shrink-0">
                                    <img src="/sky-crest.png?v=3" alt="Sky Client" className="w-7 h-7 object-contain" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-[11.5px] font-semibold text-white">
                                      Sky Client{rpcShowVersion ? ' · 1.21.11' : ''}
                                    </div>
                                    <div className="text-[10.5px] text-slate-300">{rpcDetailsLine}</div>
                                    <div className="text-[10px] text-slate-400">{rpcStateLine}</div>
                                    {rpcShowTimer && (
                                      <div className="text-[9.5px] font-mono text-emerald-400 tabular-nums mt-0.5">
                                        {formatElapsed(rpcSeconds)} elapsed
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <div className="p-2.5 rounded-md bg-white/[0.02] border border-dashed border-white/[0.08] text-[10.5px] text-slate-400">
                                  Toggle Discord RPC ON above to publish Rich Presence to Discord.
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="text-[10px] font-mono text-slate-400">Presets</div>
                          <div className="grid grid-cols-4 gap-1.5">
                            {(['GLASS', 'SOLID', 'MINIMAL', 'OUTLINE'] as const).map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => applyQuickPreset(selectedMod.hudId!, preset)}
                                className="h-6.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[10px] font-medium text-slate-200 cursor-pointer"
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                          <SliderRow label="Text Size" value={currentHudStyle.textSize} min={0.6} max={2.0} step={0.05} suffix="x" accent={accentColor} onChange={(v) => updateHudStyle(selectedMod.hudId!, { textSize: v })} />
                          <SwatchRow label="Text Color" activeColor={currentHudStyle.textColor} presets={SWATCHES} onSelect={(c) => updateHudStyle(selectedMod.hudId!, { textColor: c })} />
                          <ToggleRow label="Text Drop Shadow" value={currentHudStyle.textShadow} onToggle={() => updateHudStyle(selectedMod.hudId!, { textShadow: !currentHudStyle.textShadow })} />
                          <div className="h-7.5 px-3 rounded-md bg-white/[0.03] border border-white/[0.08] flex items-center justify-between">
                            <span className="text-[11px] text-slate-200">Font</span>
                            <button
                              type="button"
                              onClick={() => {
                                const order: HudAppearance['fontStyle'][] = ['SHADOW', 'CLEAN', 'SMOOTH', 'OUTLINE'];
                                const next = order[(order.indexOf(currentHudStyle.fontStyle) + 1) % order.length];
                                updateHudStyle(selectedMod.hudId!, { fontStyle: next });
                              }}
                              className="h-5.5 px-2.5 rounded bg-black/35 border border-white/[0.12] hover:border-white/25 text-[10px] font-medium text-white cursor-pointer"
                            >
                              {currentHudStyle.fontStyle}
                            </button>
                          </div>
                          <ToggleRow label="Show Background" value={currentHudStyle.showBackground} onToggle={() => updateHudStyle(selectedMod.hudId!, { showBackground: !currentHudStyle.showBackground })} />
                          {currentHudStyle.showBackground && (
                            <>
                              <SwatchRow label="Background Color" activeColor={currentHudStyle.bgColor} presets={BG_SWATCHES} onSelect={(c) => updateHudStyle(selectedMod.hudId!, { bgColor: c, showBackground: true })} />
                              <SliderRow label="Background Opacity" value={Math.round(currentHudStyle.bgOpacity * 100)} min={0} max={100} step={5} suffix="%" accent={accentColor} onChange={(v) => updateHudStyle(selectedMod.hudId!, { bgOpacity: v / 100 })} />
                              <SliderRow label="Corner Radius" value={currentHudStyle.cornerRadius} min={0} max={8} step={1} suffix="px" accent={accentColor} onChange={(v) => updateHudStyle(selectedMod.hudId!, { cornerRadius: v })} />
                            </>
                          )}
                          <ToggleRow label="Show Border" value={currentHudStyle.showBorder} onToggle={() => updateHudStyle(selectedMod.hudId!, { showBorder: !currentHudStyle.showBorder })} />
                          {currentHudStyle.showBorder && (
                            <SwatchRow label="Border Color" activeColor={currentHudStyle.borderColor} presets={SWATCHES} onSelect={(c) => updateHudStyle(selectedMod.hudId!, { borderColor: c, showBorder: true })} />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ) : topTab === 'SETTINGS' ? (
                  <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                    <div className="text-[12px] font-semibold text-white pb-0.5">
                      Client &amp; Editor Settings
                    </div>
                    <SwatchRow label="Accent Highlight" activeColor={accentColor} presets={SWATCHES} onSelect={setAccentColor} />
                    <SliderRow label="Menu Opacity" value={Math.round(panelOpacity * 100)} min={20} max={95} step={1} suffix="%" accent={accentColor} onChange={(v) => setPanelOpacity(v / 100)} />
                    <ToggleRow label="Compact Single-Row Mod Tiles" value={compactView} onToggle={() => setCompactView((v) => !v)} />
                    <ToggleRow label="Performance Mode" value={perfMode} onToggle={() => setPerfMode((v) => !v)} />
                    <ToggleRow label="HUD Editor Grid Snap" value={gridSnap} onToggle={() => setGridSnap((v) => !v)} />
                    <ToggleRow label="HUD Editor Edge Guides" value={edgeSnap} onToggle={() => setEdgeSnap((v) => !v)} />
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setView('hud')}
                        className="h-7 px-3 rounded-md bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-[10.5px] font-medium text-zinc-100 cursor-pointer"
                      >
                        Open HUD Editor
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerFlash('Config saved')}
                        className="h-7 px-3 rounded-md bg-[#00B562] hover:bg-[#00C96E] text-[10.5px] font-semibold text-white cursor-pointer"
                      >
                        Save Config
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Filter Bar + Sort + Search */}
                    <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 pb-2.5">
                      <div className="flex flex-wrap items-center gap-1">
                        {(['ALL', 'NEW', 'HUD', 'PVP', 'VISUALS', 'PERF', 'GENERAL'] as FilterTab[]).map((f) => {
                          const active = filter === f;
                          return (
                            <button
                              key={f}
                              type="button"
                              onClick={() => setFilter(f)}
                              className={`h-6 px-2.5 rounded-md text-[10px] font-medium tracking-wider border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-white border-white text-[#0A0A0D] font-semibold'
                                  : f === 'NEW'
                                    ? 'bg-[#00B562]/15 border-[#00B562]/40 text-[#4ADE80] hover:bg-[#00B562]/25'
                                    : 'bg-white/[0.06] border-white/[0.10] text-zinc-300 hover:text-white hover:bg-white/[0.12]'
                              }`}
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
                              ? 'text-white bg-white/[0.12] border-white/20'
                              : 'text-slate-400 bg-white/[0.03] border-white/[0.07] hover:text-white'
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
                              ? 'text-white bg-white/[0.12] border-white/20'
                              : 'text-slate-400 bg-white/[0.03] border-white/[0.07] hover:text-white'
                          }`}
                        >
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                        <div className="flex-1 sm:flex-none sm:w-[132px] min-w-[110px] h-6 px-2 rounded-md bg-black/30 border border-white/[0.09] focus-within:border-white/25 flex items-center gap-1.5">
                          <Search className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                          <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search..."
                            className="w-full bg-transparent text-[10.5px] text-white placeholder-slate-500 outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Translucent Neutral Lunar-Style Module Cards */}
                    <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                      <div
                        className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 auto-rows-max ${
                          compactView ? 'gap-1.5' : 'gap-2'
                        }`}
                      >
                        {filteredModules.map((m) => {
                          const Icon = getModuleIcon(m.id);
                          return compactView ? (
                            <div
                              key={m.id}
                              className={`h-[36px] shrink-0 rounded-md border flex items-center overflow-hidden transition-colors ${
                                m.enabled
                                  ? 'bg-[#16161B]/65 border-white/[0.14] hover:border-white/[0.24]'
                                  : 'bg-[#101014]/50 border-white/[0.10] hover:border-white/[0.18]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => toggleModule(m.id)}
                                className="flex-1 min-w-0 h-full px-2.5 flex items-center gap-2 text-left cursor-pointer"
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: m.enabled ? '#00B562' : '#C92A3E' }}
                                />
                                <Icon className="w-3.5 h-3.5 shrink-0 text-zinc-200" strokeWidth={1.6} />
                                <span
                                  className={`font-display text-[12px] font-medium truncate ${
                                    m.enabled ? 'text-white' : 'text-zinc-300'
                                  }`}
                                >
                                  {m.name}
                                </span>
                                <span
                                  className={`ml-auto text-[9px] font-mono font-semibold shrink-0 ${
                                    m.enabled ? 'text-[#4ADE80]' : 'text-[#F87171]'
                                  }`}
                                >
                                  {m.enabled ? 'ON' : 'OFF'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openOptions(m, 'OPTIONS')}
                                title={`${m.name} settings`}
                                className="w-8 h-full border-l border-white/[0.14] bg-[#34343B]/85 hover:bg-[#464650] flex items-center justify-center text-zinc-200 hover:text-white transition-colors cursor-pointer shrink-0"
                              >
                                <Settings className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div
                              key={m.id}
                              className={`relative h-[122px] shrink-0 rounded-[7px] border flex flex-col overflow-hidden transition-colors ${
                                m.enabled
                                  ? 'bg-[#121216]/55 hover:bg-[#18181E]/65 border-white/[0.15]'
                                  : 'bg-[#101014]/45 hover:bg-[#16161B]/60 border-white/[0.12]'
                              }`}
                            >
                              {m.isNew && (
                                <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-sm bg-[#00B562]/20 text-[8.5px] font-bold tracking-wider text-[#4ADE80] pointer-events-none">
                                  NEW
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => toggleModule(m.id)}
                                className="flex-1 min-h-0 flex flex-col items-center justify-center gap-2 px-3 cursor-pointer"
                              >
                                <Icon
                                  className={`w-7 h-7 ${m.enabled ? 'text-white' : 'text-zinc-300'}`}
                                  strokeWidth={1.7}
                                />
                                <span
                                  className={`font-display text-[13px] font-medium tracking-tight truncate max-w-full ${
                                    m.enabled ? 'text-white' : 'text-zinc-300'
                                  }`}
                                >
                                  {m.name}
                                </span>
                              </button>

                              {/* Single bottom bar: [ ENABLED (green) / DISABLED (red) | grey gear ] */}
                              <div className="h-[28px] shrink-0 flex border-t border-white/[0.15]">
                                <button
                                  type="button"
                                  onClick={() => toggleModule(m.id)}
                                  className={`flex-1 h-full text-[10px] font-bold tracking-[0.16em] transition-colors cursor-pointer ${
                                    m.enabled
                                      ? 'bg-[#00B562] hover:bg-[#00C96E] text-white'
                                      : 'bg-[#C92A3E] hover:bg-[#E1354B] text-white'
                                  }`}
                                >
                                  {m.enabled ? 'ENABLED' : 'DISABLED'}
                                </button>
                                <div className="w-px bg-white/[0.16]" />
                                <button
                                  type="button"
                                  onClick={() => openOptions(m, 'OPTIONS')}
                                  title={`${m.name} settings`}
                                  className="w-[34px] h-full shrink-0 bg-[#34343B]/90 hover:bg-[#464650] flex items-center justify-center text-zinc-200 hover:text-white transition-colors cursor-pointer"
                                >
                                  <Settings className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                {flash && (
                  <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-md bg-[#111114]/90 border border-white/[0.18] text-[10px] font-medium text-zinc-100">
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

function ToggleRow({
  label,
  value,
  onToggle,
}: {
  label: string;
  value: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="w-full h-7.5 px-3 rounded-md bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] flex items-center justify-between gap-2 transition-colors cursor-pointer"
    >
      <span className="text-[11px] text-slate-200 truncate">{label}</span>
      <span
        className="w-7.5 h-3.5 rounded-full relative shrink-0 transition-colors"
        style={{ backgroundColor: value ? '#00B562' : '#3F3F46' }}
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
    <div className="px-3 py-1.5 rounded-md bg-white/[0.03] border border-white/[0.08] space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-200">{label}</span>
        <span className="font-mono tabular-nums text-slate-300">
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
        className="w-full h-1.5 rounded appearance-none bg-black/45 cursor-pointer"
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
    <div className="h-8 px-3 rounded-md bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-2">
      <span className="text-[11px] text-slate-200 truncate">{label}</span>
      <div className="flex items-center gap-1 shrink-0">
        {presets.map((col) => (
          <button
            key={col}
            type="button"
            onClick={() => onSelect(col)}
            className={`w-4 h-3.5 rounded-[3px] cursor-pointer border ${
              activeColor.toUpperCase() === col.toUpperCase() ? 'border-white scale-110' : 'border-white/20'
            }`}
            style={{ backgroundColor: col }}
          />
        ))}
      </div>
    </div>
  );
}
