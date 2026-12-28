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
  bgColor: '#0B1116',
  bgOpacity: 0.62,
  showBorder: true,
  borderColor: '#FFFFFF',
  borderOpacity: 0.12,
  cornerRadius: 6,
  paddingX: 6,
  paddingY: 4,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
  textSize: 1,
  textShadow: true,
  textColor: '#F1F5F9',
  alignment: 'LEFT',
  fontStyle: 'CLEAN',
};

const SWATCHES = ['#F8FAFC', '#2DD4BF', '#10B981', '#E11D48', '#38BDF8', '#A78BFA', '#F59E0B', '#94A3B8'];
const BG_SWATCHES = ['#06090D', '#0B1116', '#10161D', '#151B24', '#16121A', '#081815', '#1C0D14', '#0F172A'];

const INITIAL_WAYPOINTS: WaypointItem[] = [
  { id: 'wp-1', serverId: 'skyclient', name: 'Mid Fountain', initial: 'M', x: 0, y: 65, z: 0, dimension: 'Overworld', color: '#2DD4BF', enabled: true },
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
      { id: 'showDistance', label: 'Show Distance Tags', type: 'boolean', value: true },
      { id: 'showBeam', label: 'Show World Pillar', type: 'boolean', value: true },
      { id: 'perServerLock', label: 'Isolate Per Server', type: 'boolean', value: true },
      { id: 'maxDistance', label: 'Max Render Distance', type: 'number', value: 2500, min: 250, max: 5000, step: 250, suffix: 'm' },
      { id: 'waypointKey', label: 'Quick Add Keybind', type: 'keybind', value: 'B' },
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

function buildPreviewModules(): SkyModuleDef[] {
  const base = INITIAL_MODULES.filter((m) => m.id !== 'client_theme' && m.id !== 'discord_rpc').map((m) => ({
    ...m,
    options: m.options.map((o) => ({ ...o })),
  }));
  const custom = PREVIEW_ONLY_MODULES.map((m) => ({
    ...m,
    options: [
      ...m.options.map((o) => ({ ...o })),
      { id: 'keybind', label: 'Toggle Keybind', type: 'keybind' as const, value: 'NONE' },
    ],
  }));
  // Insert Waypoints and Discord RPC prominently
  const result = [...base];
  result.splice(3, 0, custom[0]); // Waypoints near Coordinates
  result.push(custom[1]);         // Discord RPC in General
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
  if (clean.length !== 6) return `rgba(11, 17, 22, ${alpha})`;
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
  const [panelOpacity, setPanelOpacity] = useState(0.84);
  const [accentColor, setAccentColor] = useState('#2DD4BF');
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
  const [newWpColor, setNewWpColor] = useState('#2DD4BF');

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
    setOptionsTab(mod.hudId ? tab : 'OPTIONS');
  };

  const applyQuickPreset = (hudId: string, preset: 'FROSTED' | 'DARK' | 'MINIMAL' | 'OUTLINE') => {
    if (preset === 'FROSTED') {
      updateHudStyle(hudId, { showBackground: true, bgColor: '#0B1116', bgOpacity: 0.56, showBorder: true, borderColor: '#FFFFFF', borderOpacity: 0.14, cornerRadius: 6 });
    } else if (preset === 'DARK') {
      updateHudStyle(hudId, { showBackground: true, bgColor: '#06090D', bgOpacity: 0.86, showBorder: true, borderColor: '#94A3B8', borderOpacity: 0.25, cornerRadius: 4 });
    } else if (preset === 'MINIMAL') {
      updateHudStyle(hudId, { showBackground: false, bgOpacity: 0, showBorder: false, cornerRadius: 0, textShadow: true });
    } else {
      updateHudStyle(hudId, { showBackground: true, bgColor: '#0B1116', bgOpacity: 0.28, showBorder: true, borderColor: accentColor, borderOpacity: 0.55, cornerRadius: 6 });
    }
    triggerFlash(`Applied ${preset.toLowerCase()} preset`);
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
    <div className="relative w-full h-full bg-[#070B0F] text-slate-100 overflow-hidden select-none font-sans">
      {/* Subtle in-world Minecraft backdrop */}
      <img
        src="/hero-banner.jpg"
        alt="Minecraft backdrop"
        className="absolute inset-0 w-full h-full object-cover opacity-45"
      />
      <div className="absolute inset-0 bg-[#06090D]/55" />

      {/* Top preview context strip: switch active server to verify server-isolated waypoints & Discord RPC */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0B1116]/85 backdrop-blur-md border border-white/[0.10]">
        <span className="text-[10px] font-mono text-slate-400 pr-1">Server</span>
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
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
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
                  <div className="px-2 py-0.5 rounded bg-[#0A0F14]/80 border border-white/[0.14] flex items-center gap-1.5 text-[10px] font-mono">
                    <span
                      className="w-3.5 h-3.5 rounded-sm flex items-center justify-center text-[9px] font-bold text-[#070B0F]"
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
                        background: `linear-gradient(to bottom, ${wp.color}, transparent)`,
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

        <div className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-md bg-[#0B1116]/75 border border-white/[0.10] flex flex-col items-center gap-0.5 font-mono text-[11px]">
          <span className="w-0.5 h-1.5 rounded-full" style={{ backgroundColor: accentColor }} />
          <div className="flex items-center gap-4 tracking-wider">
            <span className="text-slate-500">NW</span>
            <span className="text-slate-100 font-semibold">N</span>
            <span className="text-slate-500">NE</span>
            <span className="text-slate-100 font-semibold">E</span>
            <span className="text-slate-500">SE</span>
          </div>
        </div>

        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 pointer-events-auto">
          <div className="px-2.5 py-1.5 rounded-md bg-[#0B1116]/80 border border-white/[0.10] min-w-[128px]">
            <div className="flex items-center justify-between font-mono text-[10px] mb-1">
              <span className={previewHp / 20 < 0.3 ? 'text-rose-400 font-semibold' : 'text-slate-100'}>
                HP {previewHp.toFixed(1)}/20
              </span>
              {view === 'hud' && (
                <button
                  type="button"
                  onClick={() => setPreviewHp((hp) => (hp <= 5 ? 18.5 : 4.5))}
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
                  width: `${(previewHp / 20) * 100}%`,
                  backgroundColor: previewHp / 20 < 0.3 ? '#E11D48' : '#10B981',
                }}
              />
            </div>
          </div>

          <div className="px-2.5 py-1.5 rounded-md bg-[#0B1116]/80 border border-white/[0.10] min-w-[116px]">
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
            className="pointer-events-auto h-10 px-6 rounded-lg bg-[#0B1116]/90 backdrop-blur-md border border-white/[0.18] hover:border-white/35 flex items-center gap-2.5 cursor-pointer transition-colors"
          >
            <img src="/sky-crest.png?v=3" alt="Sky Client" className="w-4 h-4 object-contain" />
            <span className="text-xs font-semibold tracking-wider text-white">MODS</span>
          </button>
          <span className="mt-2.5 text-[11px] text-slate-400 font-mono">
            Click MODS to open menu · Switch servers top-right to test isolated waypoints
          </span>
        </div>
      )}

      {/* Main Clean Low-Glow Frosted Glass Client Window */}
      {view === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center p-3 sm:p-5">
          <div
            className="w-full max-w-[850px] h-[min(490px,92%)] rounded-xl border border-white/[0.12] backdrop-blur-xl flex flex-col overflow-hidden"
            style={{
              backgroundColor: `rgba(10, 15, 20, ${panelOpacity})`,
            }}
          >
            {/* Header: Clean 2-tab navigation (MODS, SETTINGS) — Waypoint menu removed */}
            <header className="h-11 shrink-0 px-3 sm:px-3.5 border-b border-white/[0.08] bg-white/[0.02] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 sm:min-w-[148px] shrink-0">
                <img src="/sky-crest.png?v=3" alt="Sky Client" className="w-4.5 h-4.5 object-contain opacity-90" />
                <span className="hidden xs:inline font-display text-[13px] font-bold tracking-tight text-white">
                  SKY <span style={{ color: accentColor }}>CLIENT</span>
                </span>
              </div>

              <nav className="flex items-center gap-1 p-0.5 rounded-lg bg-black/25 border border-white/[0.07]">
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
                      className={`h-6.5 px-3 sm:px-4 rounded-md text-[10.5px] font-medium tracking-wider transition-colors cursor-pointer ${
                        active
                          ? 'bg-white/[0.12] text-white border border-white/[0.15]'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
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
                  className="w-7 h-7 rounded-md bg-white/[0.04] hover:bg-white/[0.10] border border-white/[0.08] flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </header>

            <div className="flex-1 min-h-0 flex flex-col md:flex-row">
              {/* Left Sidebar: Profiles (stacks horizontally on mobile) */}
              <aside className="md:w-[158px] shrink-0 bg-black/20 border-b md:border-b-0 md:border-r border-white/[0.08] p-2 md:p-2.5 flex flex-row md:flex-col items-center md:items-stretch justify-between gap-2 overflow-x-auto md:overflow-x-visible">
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
                          style={{ backgroundColor: active ? accentColor : '#475569' }}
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
                    className="h-7 md:h-8 px-2.5 md:w-full rounded-md border border-white/[0.14] bg-white/[0.08] hover:bg-white/[0.13] text-[10.5px] font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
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
                              ? 'bg-[#0F9D68]/25 hover:bg-[#0F9D68]/35 border-[#10B981]/40 text-emerald-200'
                              : 'bg-[#C82848]/25 hover:bg-[#C82848]/35 border-[#E11D48]/40 text-rose-200'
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

                    {selectedMod.hudId && (
                      <div className="flex items-center justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-1 p-0.5 rounded-md bg-black/25 border border-white/[0.07]">
                          {(['OPTIONS', 'APPEARANCE'] as OptionsTab[]).map((ot) => {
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
                          className="h-6 px-2.5 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[10px] font-medium text-slate-300 cursor-pointer"
                        >
                          Copy Style to All
                        </button>
                      </div>
                    )}

                    {/* Module Options List */}
                    <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                      {!selectedMod.hudId || optionsTab === 'OPTIONS' ? (
                        <>
                          {selectedMod.options.map((opt) => {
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
                                  className="h-6.5 px-2.5 rounded bg-[#0F9D68] hover:bg-[#10B981] text-[10px] font-semibold text-white flex items-center gap-1 cursor-pointer"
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
                                      className="px-2.5 py-1.5 rounded-md bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-2"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span className="w-2 h-4 rounded-sm shrink-0" style={{ backgroundColor: wp.color }} />
                                        <div className="min-w-0">
                                          <div className="text-[11px] font-medium text-white truncate">{wp.name}</div>
                                          <div className="text-[9.5px] font-mono text-slate-400 tabular-nums">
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
                                              ? 'bg-[#0F9D68]/25 text-emerald-200 border border-[#10B981]/35'
                                              : 'bg-[#C82848]/25 text-rose-200 border border-[#E11D48]/35'
                                          }`}
                                        >
                                          {wp.enabled ? 'ON' : 'OFF'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setWaypoints((prev) => prev.filter((w) => w.id !== wp.id))}
                                          title="Delete waypoint"
                                          className="w-5.5 h-5.5 rounded bg-white/[0.04] hover:bg-[#C82848]/35 border border-white/[0.08] flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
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
                          <div className="text-[10px] font-mono text-slate-400">Quick Presets</div>
                          <div className="grid grid-cols-4 gap-1.5">
                            {(['FROSTED', 'DARK', 'MINIMAL', 'OUTLINE'] as const).map((preset) => (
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
                          <ToggleRow label="Visible on HUD" value={currentHudStyle.visible} onToggle={() => updateHudStyle(selectedMod.hudId!, { visible: !currentHudStyle.visible })} />
                          <ToggleRow label="Show Background" value={currentHudStyle.showBackground} onToggle={() => updateHudStyle(selectedMod.hudId!, { showBackground: !currentHudStyle.showBackground })} />
                          <SwatchRow label="Background Color" activeColor={currentHudStyle.bgColor} presets={BG_SWATCHES} onSelect={(c) => updateHudStyle(selectedMod.hudId!, { bgColor: c, showBackground: true })} />
                          <SliderRow label="Background Opacity" value={Math.round(currentHudStyle.bgOpacity * 100)} min={0} max={100} step={5} suffix="%" accent={accentColor} onChange={(v) => updateHudStyle(selectedMod.hudId!, { bgOpacity: v / 100 })} />
                          <ToggleRow label="Show Border" value={currentHudStyle.showBorder} onToggle={() => updateHudStyle(selectedMod.hudId!, { showBorder: !currentHudStyle.showBorder })} />
                          <SwatchRow label="Border Color" activeColor={currentHudStyle.borderColor} presets={SWATCHES} onSelect={(c) => updateHudStyle(selectedMod.hudId!, { borderColor: c, showBorder: true })} />
                          <SliderRow label="Corner Radius" value={currentHudStyle.cornerRadius} min={0} max={10} step={1} suffix="px" accent={accentColor} onChange={(v) => updateHudStyle(selectedMod.hudId!, { cornerRadius: v })} />
                          <SliderRow label="Text Size" value={currentHudStyle.textSize} min={0.6} max={2.0} step={0.05} suffix="x" accent={accentColor} onChange={(v) => updateHudStyle(selectedMod.hudId!, { textSize: v })} />
                          <ToggleRow label="Text Drop Shadow" value={currentHudStyle.textShadow} onToggle={() => updateHudStyle(selectedMod.hudId!, { textShadow: !currentHudStyle.textShadow })} />
                          <SwatchRow label="Text Color" activeColor={currentHudStyle.textColor} presets={SWATCHES} onSelect={(c) => updateHudStyle(selectedMod.hudId!, { textColor: c })} />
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
                    <SliderRow label="Glass Backdrop Opacity" value={Math.round(panelOpacity * 100)} min={55} max={96} step={2} suffix="%" accent={accentColor} onChange={(v) => setPanelOpacity(v / 100)} />
                    <ToggleRow label="Compact Single-Row Mod Tiles" value={compactView} onToggle={() => setCompactView((v) => !v)} />
                    <ToggleRow label="Performance Mode" value={perfMode} onToggle={() => setPerfMode((v) => !v)} />
                    <ToggleRow label="HUD Editor Grid Snap" value={gridSnap} onToggle={() => setGridSnap((v) => !v)} />
                    <ToggleRow label="HUD Editor Edge Guides" value={edgeSnap} onToggle={() => setEdgeSnap((v) => !v)} />
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setView('hud')}
                        className="h-7 px-3 rounded-md bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.10] text-[10.5px] font-medium text-slate-200 cursor-pointer"
                      >
                        Open HUD Editor
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerFlash('Config saved')}
                        className="h-7 px-3 rounded-md bg-[#0F9D68] hover:bg-[#10B981] text-[10.5px] font-semibold text-white cursor-pointer"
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
                                  ? 'bg-white/[0.14] border-white/[0.22] text-white'
                                  : f === 'NEW'
                                    ? 'bg-[#0F9D68]/15 border-[#10B981]/30 text-emerald-300 hover:bg-[#0F9D68]/25'
                                    : 'bg-white/[0.03] border-white/[0.07] text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]'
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

                    {/* Clean Low-Glow Frosted Module Cards */}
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
                              className="h-[36px] shrink-0 rounded-lg bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] hover:border-white/[0.15] flex items-center overflow-hidden transition-colors"
                            >
                              <button
                                type="button"
                                onClick={() => toggleModule(m.id)}
                                className="flex-1 min-w-0 h-full px-2.5 flex items-center gap-2 text-left cursor-pointer"
                              >
                                <Icon className="w-3.5 h-3.5 shrink-0 text-slate-300" strokeWidth={1.6} />
                                <span
                                  className={`font-display text-[12px] font-medium truncate ${
                                    m.enabled ? 'text-white' : 'text-slate-400'
                                  }`}
                                >
                                  {m.name}
                                </span>
                                <span
                                  className={`ml-auto text-[9px] font-mono font-semibold shrink-0 ${
                                    m.enabled ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  {m.enabled ? 'ON' : 'OFF'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openOptions(m, 'OPTIONS')}
                                title={`${m.name} settings`}
                                className="w-8 h-full border-l border-white/[0.07] flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer shrink-0"
                              >
                                <Settings className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div
                              key={m.id}
                              className={`h-[96px] shrink-0 rounded-lg p-2.5 flex flex-col justify-between border transition-colors ${
                                m.enabled
                                  ? 'bg-white/[0.05] border-white/[0.14] hover:border-white/[0.22]'
                                  : 'bg-white/[0.02] border-white/[0.07] hover:border-white/[0.14]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-1">
                                <button
                                  type="button"
                                  onClick={() => toggleModule(m.id)}
                                  className="flex-1 min-w-0 flex flex-col items-center justify-center pt-1 gap-1.5 cursor-pointer"
                                >
                                  <Icon
                                    className={`w-5 h-5 ${m.enabled ? 'text-slate-100' : 'text-slate-400'}`}
                                    strokeWidth={1.6}
                                  />
                                  <span
                                    className={`font-display text-[12px] font-medium tracking-tight truncate max-w-full ${
                                      m.enabled ? 'text-white' : 'text-slate-300'
                                    }`}
                                  >
                                    {m.name}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openOptions(m, 'OPTIONS')}
                                  title={`${m.name} settings`}
                                  className="w-6 h-6 -mt-0.5 -mr-0.5 rounded flex items-center justify-center text-slate-500 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
                                >
                                  <Settings className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => toggleModule(m.id)}
                                className={`w-full h-[25px] rounded-md border text-[9.5px] font-semibold tracking-wider transition-colors cursor-pointer shrink-0 ${
                                  m.enabled
                                    ? 'bg-[#0F9D68]/85 hover:bg-[#10B981] border-[#10B981]/60 text-white'
                                    : 'bg-[#B91C3C]/85 hover:bg-[#E11D48] border-[#E11D48]/55 text-white'
                                }`}
                              >
                                {m.enabled ? 'ENABLED' : 'DISABLED'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                {flash && (
                  <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-md bg-[#0B1116]/95 border border-white/[0.16] text-[10px] font-medium text-slate-100">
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
        style={{ backgroundColor: value ? '#0F9D68' : '#334155' }}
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
