import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpDown,
  Box,
  Camera,
  ChevronDown,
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
  LayoutGrid,
  MapPin,
  MessageSquare,
  Minus,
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
type TopTab = 'MODS' | 'SETTINGS' | 'WAYPOINTS' | 'PROFILES';

const DIRT_TILE_DATA_URI =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' shape-rendering='crispEdges'%3E%3Crect width='16' height='16' fill='%23593D28'/%3E%3Cpath fill='%234A3220' d='M0 0h2v1H0zM4 0h3v1H4zM9 0h2v1H9zM13 0h2v1h-2zM2 1h2v1H2zM7 1h2v1H7zM11 1h2v1h-2zM1 2h2v1H1zM5 2h2v1H5zM10 2h1v1h-1zM14 2h2v1h-2zM0 3h1v1H0zM3 3h2v1H3zM8 3h2v1H8zM12 3h2v1h-2zM2 4h1v1H2zM6 4h2v1H6zM11 4h2v1h-2zM15 4h1v1h-1zM0 5h2v1H0zM4 5h2v1H4zM9 5h2v1H9zM13 5h2v1h-2zM1 6h2v1H1zM7 6h1v1H7zM10 6h2v1h-2zM14 6h1v1h-1zM3 7h2v1H3zM6 7h2v1H6zM12 7h2v1h-2zM0 8h2v1H0zM5 8h1v1H5zM8 8h2v1H8zM13 8h2v1h-2zM2 9h2v1H2zM7 9h2v1H7zM11 9h2v1h-2zM15 9h1v1h-1zM1 10h1v1H1zM4 10h3v1H4zM9 10h2v1H9zM13 10h1v1h-1zM0 11h2v1H0zM6 11h2v1H6zM11 11h1v1h-1zM14 11h2v1h-2zM2 12h2v1H2zM8 12h1v1H8zM10 12h2v1h-2zM13 12h2v1h-2zM0 13h1v1H0zM5 13h2v1H5zM9 13h2v1H9zM15 13h1v1h-1zM1 14h2v1H1zM4 14h1v1H4zM7 14h2v1H7zM12 14h2v1h-2zM3 15h2v1H3zM8 15h2v1H8zM11 15h2v1h-2zM14 15h2v1h-2z'/%3E%3Cpath fill='%236B4A31' d='M3 0h1v1H3zM8 0h1v1H8zM12 0h1v1h-1zM0 1h1v1H0zM5 1h1v1H5zM10 1h1v1h-1zM14 1h2v1h-2zM3 2h2v1H3zM8 2h1v1H8zM12 2h1v1h-1zM1 3h2v1H1zM6 3h1v1H6zM10 3h2v1h-2zM14 3h1v1h-1zM0 4h1v1H0zM4 4h2v1H4zM9 4h1v1H9zM13 4h1v1h-1zM2 5h1v1H2zM7 5h1v1H7zM11 5h1v1h-1zM15 5h1v1h-1zM0 6h1v1H0zM4 6h2v1H4zM8 6h1v1H8zM12 6h2v1h-2zM1 7h1v1H1zM5 7h1v1H5zM10 7h2v1h-2zM14 7h2v1h-2zM3 8h2v1H3zM6 8h1v1H6zM11 8h1v1h-1zM15 8h1v1h-1zM0 9h1v1H0zM5 9h1v1H5zM9 9h1v1H9zM13 9h2v1h-2zM2 10h2v1H2zM7 10h2v1H7zM11 10h2v1h-2zM14 10h1v1h-1zM3 11h2v1H3zM9 11h1v1H9zM12 11h2v1h-2zM0 12h2v1H0zM4 12h2v1H4zM9 12h1v1H9zM15 12h1v1h-1zM2 13h2v1H2zM7 13h2v1H7zM11 13h2v1h-2zM0 14h1v1H0zM5 14h2v1H5zM10 14h1v1h-1zM14 14h1v1h-1zM1 15h2v1H1zM6 15h1v1H6zM10 15h1v1h-1zM13 15h1v1h-1z'/%3E%3Cpath fill='%233A2618' d='M6 0h1v1H6zM15 0h1v1h-1zM4 1h1v1H4zM13 1h1v1h-1zM0 2h1v1H0zM11 2h1v1h-1zM5 3h1v1H5zM15 3h1v1h-1zM3 4h1v1H3zM14 4h1v1h-1zM6 5h1v1H6zM12 5h1v1h-1zM3 6h1v1H3zM9 6h1v1H9zM0 7h1v1H0zM9 7h1v1H9zM4 8h1v1H4zM12 8h1v1h-1zM1 9h1v1H1zM10 9h1v1h-1zM6 10h1v1H6zM15 10h1v1h-1zM2 11h1v1H2zM8 11h1v1H8zM6 12h1v1H6zM12 12h1v1h-1zM4 13h1v1H4zM13 13h1v1h-1zM3 14h1v1H3zM9 14h1v1H9zM5 15h1v1H5zM15 15h1v1h-1z'/%3E%3Cpath fill='%237E7A76' d='M2 3h1v1H2zM12 6h1v1h-1zM6 13h1v1H6z'/%3E%3C/svg%3E\")";
type FilterTab = 'ALL' | 'NEW' | 'HUD' | 'PVP' | 'VISUALS' | 'PERF' | 'GENERAL';
type SortMode = 'DEFAULT' | 'AZ' | 'ENABLED';
type OptionsTab = 'OPTIONS' | 'APPEARANCE';
type PresetKey = 'GLASS' | 'SOLID' | 'MINIMAL' | 'OUTLINE';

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
  fontStyle: 'SHADOW',
};

const FONT_STYLE_LABELS: Record<HudAppearance['fontStyle'], string> = {
  SHADOW: 'Minecraft Shadow',
  CLEAN: 'Minecraft Clean',
  SMOOTH: 'Smooth Sans',
  OUTLINE: 'Minecraft Tag',
};

interface PresetConfig {
  key: PresetKey;
  showBackground: boolean;
  bgColor: string;
  bgOpacity: number;
  cornerRadius: number;
  showBorder: boolean;
  borderColor: string;
  borderOpacity: number;
  textShadow: boolean;
}

const DEFAULT_PRESETS: Record<PresetKey, PresetConfig> = {
  GLASS: {
    key: 'GLASS',
    showBackground: true,
    bgColor: '#14161B',
    bgOpacity: 0.56,
    cornerRadius: 5,
    showBorder: true,
    borderColor: '#FFFFFF',
    borderOpacity: 0.22,
    textShadow: true,
  },
  SOLID: {
    key: 'SOLID',
    showBackground: true,
    bgColor: '#0B0D11',
    bgOpacity: 0.9,
    cornerRadius: 4,
    showBorder: true,
    borderColor: '#5B8DEF',
    borderOpacity: 0.7,
    textShadow: true,
  },
  MINIMAL: {
    key: 'MINIMAL',
    showBackground: false,
    bgColor: '#14161B',
    bgOpacity: 0.0,
    cornerRadius: 0,
    showBorder: false,
    borderColor: '#FFFFFF',
    borderOpacity: 0.25,
    textShadow: true,
  },
  OUTLINE: {
    key: 'OUTLINE',
    showBackground: true,
    bgColor: '#111318',
    bgOpacity: 0.3,
    cornerRadius: 6,
    showBorder: true,
    borderColor: '#08B860',
    borderOpacity: 0.9,
    textShadow: true,
  },
};

interface ProfileSnapshot {
  enabledById: Record<string, boolean>;
  hudStyles: Record<string, HudAppearance>;
  accentColor: string;
  panelOpacity: number;
}

const SWATCHES = ['#F8FAFC', '#08B860', '#10B981', '#E11D48', '#38BDF8', '#A78BFA', '#F59E0B', '#A1A1AA'];
const BG_SWATCHES = ['#09090B', '#0D0D11', '#14161B', '#18181D', '#1F1F26', '#0A1410', '#160D10', '#111318'];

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
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [creatingProfile, setCreatingProfile] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [renamingProfile, setRenamingProfile] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [selectedPresetKey, setSelectedPresetKey] = useState<PresetKey>('GLASS');
  const [presetConfigs, setPresetConfigs] = useState<Record<PresetKey, PresetConfig>>(() => ({
    GLASS: { ...DEFAULT_PRESETS.GLASS },
    SOLID: { ...DEFAULT_PRESETS.SOLID },
    MINIMAL: { ...DEFAULT_PRESETS.MINIMAL },
    OUTLINE: { ...DEFAULT_PRESETS.OUTLINE },
  }));

  const [activeServerId, setActiveServerId] = useState<string>('skyclient');
  const [panelOpacity, setPanelOpacity] = useState(0.76);
  const [accentColor, setAccentColor] = useState('#5AD7C5');
  const [gridSnap, setGridSnap] = useState(true);
  const [edgeSnap, setEdgeSnap] = useState(true);
  const [perfMode] = useState(true);
  const [menuKeybind, setMenuKeybind] = useState('RSHIFT');
  const [listeningMenuKey, setListeningMenuKey] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  const [modules, setModules] = useState<SkyModuleDef[]>(buildPreviewModules);
  const [hudStyles, setHudStyles] = useState<Record<string, HudAppearance>>({});
  const [profileSnapshots, setProfileSnapshots] = useState<Record<string, ProfileSnapshot>>({});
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

  useEffect(() => {
    if (!listeningMenuKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      if (e.key === 'Escape') {
        setListeningMenuKey(false);
        return;
      }
      const label =
        e.code === 'ShiftRight'
          ? 'RSHIFT'
          : e.code === 'ShiftLeft'
            ? 'LSHIFT'
            : e.code === 'ControlRight'
              ? 'RCTRL'
              : e.code === 'ControlLeft'
                ? 'LCTRL'
                : e.key.length === 1
                  ? e.key.toUpperCase()
                  : e.code.replace(/^Key/, '').toUpperCase();
      setMenuKeybind(label);
      setListeningMenuKey(false);
      triggerFlash(`Menu keybind set to ${label}`);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [listeningMenuKey]);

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

  const activePreset = presetConfigs[selectedPresetKey];

  const updateActivePreset = (patch: Partial<PresetConfig>) => {
    setPresetConfigs((prev) => ({
      ...prev,
      [selectedPresetKey]: { ...prev[selectedPresetKey], ...patch },
    }));
  };

  const captureSnapshot = (): ProfileSnapshot => {
    const enabledById: Record<string, boolean> = {};
    modules.forEach((m) => {
      enabledById[m.id] = m.enabled;
    });
    const clonedStyles: Record<string, HudAppearance> = {};
    Object.entries(hudStyles).forEach(([k, v]) => {
      clonedStyles[k] = { ...v };
    });
    return {
      enabledById,
      hudStyles: clonedStyles,
      accentColor,
      panelOpacity,
    };
  };

  const saveCurrentToProfile = (targetName: string) => {
    const snap = captureSnapshot();
    setProfileSnapshots((prev) => ({ ...prev, [targetName]: snap }));
  };

  const loadProfileByName = (targetName: string) => {
    saveCurrentToProfile(activeProfile);
    const snap = profileSnapshots[targetName];
    if (snap) {
      setModules((prev) =>
        prev.map((m) => ({
          ...m,
          enabled: snap.enabledById[m.id] ?? m.enabled,
        })),
      );
      setHudStyles(snap.hudStyles);
      setAccentColor(snap.accentColor);
      setPanelOpacity(snap.panelOpacity);
    } else if (targetName === 'PvP') {
      const pvpIds = new Set(['fps', 'cps', 'ping', 'armor', 'potions', 'keystrokes', 'reach', 'combo', 'health', 'crosshair', 'toggle_sprint', 'hitboxes', 'damage_tint', 'freelook', 'zoom', 'performance_mode']);
      setModules((prev) => prev.map((m) => ({ ...m, enabled: pvpIds.has(m.id) })));
      applyPresetToAllHud(presetConfigs.OUTLINE, false);
    } else if (targetName === 'Minimal') {
      const minIds = new Set(['fps', 'coordinates', 'toggle_sprint', 'fullbright', 'performance_mode']);
      setModules((prev) => prev.map((m) => ({ ...m, enabled: minIds.has(m.id) })));
      applyPresetToAllHud(presetConfigs.MINIMAL, false);
    }
    setActiveProfile(targetName);
    setProfileDropdownOpen(false);
    setRenamingProfile(null);
    triggerFlash(`Loaded profile: ${targetName}`);
  };

  const createProfile = () => {
    const nm = newProfileName.trim();
    if (!nm) return;
    saveCurrentToProfile(activeProfile);
    saveCurrentToProfile(nm);
    if (!profiles.includes(nm)) {
      setProfiles((prev) => [...prev, nm]);
    }
    setActiveProfile(nm);
    setNewProfileName('');
    setCreatingProfile(false);
    setProfileDropdownOpen(false);
    triggerFlash(`Saved profile: ${nm}`);
  };

  const applyPresetToAllHud = (preset: PresetConfig, notify = true) => {
    setHudStyles((prev) => {
      const next = { ...prev };
      modules.forEach((m) => {
        if (!m.hudId) return;
        const base = prev[m.hudId] ?? DEFAULT_APPEARANCE;
        next[m.hudId] = {
          ...base,
          showBackground: preset.showBackground,
          bgColor: preset.bgColor,
          bgOpacity: preset.bgOpacity,
          cornerRadius: preset.cornerRadius,
          showBorder: preset.showBorder,
          borderColor: preset.borderColor,
          borderOpacity: preset.borderOpacity,
          textShadow: preset.textShadow,
        };
      });
      return next;
    });
    if (notify) {
      triggerFlash(`Applied ${preset.key} preset to all HUD`);
    }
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
          className="inline-flex flex-col gap-0.5 font-minecraft text-[11px] tabular-nums"
          style={{
            backgroundColor: fpsHudStyle.showBackground ? hexToRgba(fpsHudStyle.bgColor, fpsHudStyle.bgOpacity) : 'transparent',
            opacity: fpsHudStyle.opacity,
            borderRadius: fpsHudStyle.cornerRadius,
            padding: `${fpsHudStyle.paddingY}px ${fpsHudStyle.paddingX + 3}px`,
            border: fpsHudStyle.showBorder
              ? `1px solid ${hexToRgba(fpsHudStyle.borderColor, fpsHudStyle.borderOpacity)}`
              : '1px solid transparent',
            color: fpsHudStyle.textColor,
            textShadow: fpsHudStyle.textShadow ? '1px 1px 0 rgba(0,0,0,0.85)' : 'none',
          }}
        >
          <span>240 FPS</span>
          <span className="text-slate-300 text-[9.5px]">24 ms · 12 CPS</span>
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
            className="pointer-events-auto h-9 px-5 rounded-[2px] bg-[#181818]/85 border border-white/[0.18] hover:bg-[#262626]/95 hover:border-white/30 flex items-center gap-2 cursor-pointer transition-colors"
          >
            <img src="/sky-crest.png?v=3" alt="Sky Client" className="w-4 h-4 object-contain" />
            <span className="text-[11px] font-bold tracking-[0.08em] text-white">MODS</span>
          </button>
          <span className="mt-2 text-[10.5px] text-zinc-200 font-mono bg-black/55 px-2.5 py-1 rounded-[2px]">
            Click MODS to open menu · Switch servers top-right to test isolated waypoints
          </span>
        </div>
      )}

      {/* Matte Neutral Charcoal Sky Client Window (Strict Reference Blueprint) */}
      {view === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center p-2.5 sm:p-5 bg-black/15">
          <div
            className="w-full max-w-[790px] h-[min(448px,86%)] rounded-[3px] border border-black/60 backdrop-blur-[6px] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_18px_48px_rgba(0,0,0,0.58)] flex flex-col overflow-hidden font-sans"
            style={{
              backgroundColor: 'rgba(26, 25, 22, 0.84)',
            }}
          >
            {/* Header: Crest + SKY CLIENT (left) · Text Tabs (center-left) · Single Close Button (right) */}
            <header className="h-[42px] shrink-0 px-3 border-b border-white/[0.07] bg-[#161513]/88 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex items-center gap-2 select-none shrink-0">
                  <img src="/sky-crest.png?v=3" alt="Sky Client" className="w-5 h-5 object-contain brightness-125" />
                  <span className="font-sans font-extrabold text-[13.5px] tracking-[0.06em] text-white leading-none">
                    SKY <span className="font-normal text-[#CFCFCF]">CLIENT</span>
                  </span>
                </div>

                <nav aria-label="Client sections" className="flex items-center gap-1.5 ml-1 sm:ml-2">
                  {(
                    [
                      { id: 'MODS' as TopTab, label: 'MODS' },
                      { id: 'SETTINGS' as TopTab, label: 'SETTINGS' },
                      { id: 'WAYPOINTS' as TopTab, label: 'WAYPOINTS' },
                      { id: 'PROFILES' as TopTab, label: 'PROFILES' },
                    ] as const
                  ).map(({ id, label }) => {
                    const active = topTab === id && !selectedMod;
                    const isProfilesActive = active && id === 'PROFILES';
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setSelectedModId(null);
                          setProfileDropdownOpen(false);
                          setListeningMenuKey(false);
                          setTopTab(id);
                        }}
                        className={`h-[24px] px-2.5 sm:px-3.5 rounded-[2px] text-[10px] font-semibold tracking-[0.09em] transition-colors cursor-pointer border whitespace-nowrap ${
                          isProfilesActive
                            ? 'bg-gradient-to-b from-[#3A2714] to-[#5A3713]/90 border-[#CE7711] text-[#F5A841] shadow-[inset_0_1px_0_rgba(255,229,176,0.45)]'
                            : active
                              ? 'bg-[#3B3936] border-white/[0.14] text-white'
                              : 'bg-black/25 border-white/[0.06] text-[#9E9E9E] hover:text-white hover:bg-white/[0.08]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <button
                type="button"
                onClick={() => setView('hud')}
                title="Close to HUD Editor"
                aria-label="Close to HUD Editor"
                className="w-[22px] h-[22px] rounded-[2px] bg-[#3A3A35]/90 hover:bg-[#B83232] border border-white/[0.10] flex items-center justify-center text-[#DCDCDC] hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" strokeWidth={2.4} />
              </button>
            </header>

            {/* Body: Left Sidebar + Main Content */}
            <div className="flex-1 min-h-0 flex overflow-hidden">
              {/* Left Sidebar: Stacked Profile List (top) + Stacked Action Buttons (bottom) */}
              <aside className="hidden md:flex w-[166px] shrink-0 bg-[#141311]/55 border-r border-white/[0.07] p-2 flex-col justify-between gap-2 relative z-20">
                {/* Stacked Profile Rows */}
                <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
                  <div className="rounded-[2px] border border-white/[0.12] bg-black/20 divide-y divide-white/[0.08] overflow-hidden">
                    {profiles.map((p) => {
                      const isActive = p === activeProfile;
                      const isDefault = p === 'Default';
                      const isRenaming = renamingProfile === p;

                      const commitRename = () => {
                        const nextName = renameValue.trim();
                        if (nextName && nextName !== p && !profiles.includes(nextName)) {
                          setProfiles((prev) => prev.map((x) => (x === p ? nextName : x)));
                          setProfileSnapshots((prev) => {
                            const copy = { ...prev };
                            if (copy[p]) {
                              copy[nextName] = copy[p];
                              delete copy[p];
                            }
                            return copy;
                          });
                          if (activeProfile === p) setActiveProfile(nextName);
                          triggerFlash(`Renamed profile: ${nextName}`);
                        }
                        setRenamingProfile(null);
                      };

                      return (
                        <div
                          key={p}
                          className={`group min-h-[26px] px-2 flex items-center justify-between gap-1 transition-colors ${
                            isActive
                              ? 'bg-[#47473F]/90 text-white'
                              : 'bg-transparent text-[#BDBDBD] hover:bg-white/[0.07] hover:text-white'
                          }`}
                        >
                          {isRenaming ? (
                            <input
                              autoFocus
                              value={renameValue}
                              onChange={(e) => setRenameValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitRename();
                                else if (e.key === 'Escape') setRenamingProfile(null);
                              }}
                              onBlur={commitRename}
                              className="w-full h-[18px] px-1.5 rounded-[2px] bg-black/60 border border-white/25 text-[10px] text-white outline-none"
                            />
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => loadProfileByName(p)}
                                className="flex-1 min-w-0 h-[26px] flex items-center gap-1.5 text-left cursor-pointer"
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${
                                    isActive ? 'bg-white' : 'bg-white/35'
                                  }`}
                                />
                                <span
                                  className={`text-[10px] truncate ${
                                    isActive ? 'font-semibold text-white' : 'font-normal text-[#C2C2C2]'
                                  }`}
                                >
                                  {p}
                                </span>
                              </button>
                              <div className="flex items-center gap-0.5 shrink-0">
                                {!isDefault && (
                                  <button
                                    type="button"
                                    title={`Delete ${p}`}
                                    aria-label={`Delete ${p}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setProfiles((prev) => prev.filter((x) => x !== p));
                                      if (activeProfile === p) loadProfileByName('Default');
                                      triggerFlash(`Deleted profile: ${p}`);
                                    }}
                                    className="opacity-0 group-hover:opacity-100 w-4 h-4 rounded-[2px] flex items-center justify-center text-[#A0A0A0] hover:text-white hover:bg-[#B83232] transition-opacity cursor-pointer"
                                  >
                                    <X className="w-2.5 h-2.5" strokeWidth={2.4} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  title={`Rename ${p}`}
                                  aria-label={`Rename ${p}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setRenamingProfile(p);
                                    setRenameValue(p);
                                  }}
                                  className="w-4 h-4 rounded-[2px] flex items-center justify-center text-[#A0A0A0] hover:text-white hover:bg-white/15 cursor-pointer"
                                >
                                  <Pencil className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Bottom Sidebar Actions */}
                <div className="space-y-1.5 shrink-0">
                  {creatingProfile && (
                    <div className="flex items-center gap-1">
                      <input
                        autoFocus
                        value={newProfileName}
                        onChange={(e) => setNewProfileName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') createProfile();
                          else if (e.key === 'Escape') {
                            setCreatingProfile(false);
                            setNewProfileName('');
                          }
                        }}
                        placeholder="Profile name..."
                        className="flex-1 min-w-0 h-[24px] px-1.5 rounded-[2px] bg-[#1F1E1C] border border-white/20 text-[10px] text-white placeholder-[#8E8E8E] outline-none"
                      />
                      <button
                        type="button"
                        onClick={createProfile}
                        className="h-[24px] px-2 rounded-[2px] bg-[#00B364] hover:bg-[#09C974] text-[9.5px] font-bold text-white cursor-pointer shrink-0"
                      >
                        OK
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      setCreatingProfile((v) => !v);
                    }}
                    className="w-full h-[26px] rounded-[2px] bg-[#26231F]/90 hover:bg-[#34302B] border border-white/[0.14] flex items-center justify-center text-[9px] font-semibold tracking-[0.06em] text-[#E4E4E4] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    SAVE AS NEW PROFILE
                  </button>

                  <button
                    type="button"
                    onClick={() => setView('hud')}
                    className="w-full h-[26px] rounded-[2px] bg-[#4F7AC9] hover:bg-[#5D88D6] border border-[#6C96E2] text-[9.5px] font-bold tracking-[0.07em] text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    EDIT HUD LAYOUT
                  </button>
                </div>
              </aside>

              {/* Main Content Viewport */}
              <div className="flex-1 min-w-0 min-h-0 flex flex-col p-2.5 overflow-hidden relative">
                {selectedMod ? (
                  <div className="flex flex-col h-full min-h-0 gap-2 overflow-hidden">
                    {/* Selected Module Top Bar */}
                    <div className="flex items-center justify-between gap-2 shrink-0 pb-1 border-b border-white/[0.08]">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => setSelectedModId(null)}
                          className="h-[24px] px-2.5 rounded-[2px] bg-[#3B3936] hover:bg-[#4A4743] border border-white/[0.12] text-[9.5px] font-semibold tracking-[0.06em] text-white transition-colors cursor-pointer"
                        >
                          BACK
                        </button>
                        <span className="font-semibold text-[12.5px] text-white truncate">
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
                          <SliderRow label="Text Size" value={currentHudStyle.textSize} min={0.6} max={2.0} step={0.05} suffix="x" accent={accentColor} onChange={(v) => updateHudStyle(selectedMod.hudId!, { textSize: v })} />
                          <SwatchRow label="Text Color" activeColor={currentHudStyle.textColor} presets={SWATCHES} onSelect={(c) => updateHudStyle(selectedMod.hudId!, { textColor: c })} />
                          <ToggleRow label="Text Drop Shadow" value={currentHudStyle.textShadow} onToggle={() => updateHudStyle(selectedMod.hudId!, { textShadow: !currentHudStyle.textShadow })} />
                          <div className="h-7.5 px-3 rounded-md bg-white/[0.03] border border-white/[0.08] flex items-center justify-between">
                            <span className="text-[11px] font-minecraft text-slate-200">Font</span>
                            <button
                              type="button"
                              onClick={() => {
                                const order: HudAppearance['fontStyle'][] = ['SHADOW', 'CLEAN', 'SMOOTH', 'OUTLINE'];
                                const next = order[(order.indexOf(currentHudStyle.fontStyle) + 1) % order.length];
                                updateHudStyle(selectedMod.hudId!, { fontStyle: next });
                              }}
                              className="h-5.5 px-2.5 rounded bg-black/35 border border-white/[0.12] hover:border-white/25 text-[9.5px] font-minecraft text-white cursor-pointer"
                            >
                              {FONT_STYLE_LABELS[currentHudStyle.fontStyle]}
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
                ) : topTab === 'WAYPOINTS' ? (
                  <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-white/[0.08]">
                      <div>
                        <h3 className="text-[12px] font-semibold text-white">
                          Waypoints · {activeServer.label}
                        </h3>
                        <p className="text-[10px] text-[#9E9E9E]">
                          Saved strictly per server so markers never leak across worlds.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nm = newWpName.trim();
                          if (!nm) return;
                          setWaypoints((prev) => [
                            ...prev,
                            {
                              id: `wp_${Date.now()}`,
                              serverId: activeServerId,
                              name: nm,
                              initial: nm.slice(0, 1).toUpperCase(),
                              x: Number(newWpX) || 0,
                              y: Number(newWpY) || 64,
                              z: Number(newWpZ) || 0,
                              dimension: 'overworld',
                              color: newWpColor,
                              enabled: true,
                            },
                          ]);
                          setNewWpName('');
                          triggerFlash(`Added waypoint: ${nm}`);
                        }}
                        className="h-[24px] px-3 rounded-[2px] bg-[#00B364] hover:bg-[#09C974] text-[9.5px] font-bold tracking-[0.06em] text-white cursor-pointer"
                      >
                        + ADD
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                      <input
                        value={newWpName}
                        onChange={(e) => setNewWpName(e.target.value)}
                        placeholder="Waypoint name..."
                        className="col-span-2 h-[24px] px-2 rounded-[2px] bg-[#2B2926] border border-white/[0.14] text-[10px] text-white placeholder-[#949494] outline-none"
                      />
                      <input
                        value={newWpX}
                        onChange={(e) => setNewWpX(e.target.value)}
                        placeholder="X"
                        className="h-[24px] px-2 rounded-[2px] bg-[#2B2926] border border-white/[0.14] text-[10px] text-white outline-none"
                      />
                      <input
                        value={newWpY}
                        onChange={(e) => setNewWpY(e.target.value)}
                        placeholder="Y"
                        className="h-[24px] px-2 rounded-[2px] bg-[#2B2926] border border-white/[0.14] text-[10px] text-white outline-none"
                      />
                      <input
                        value={newWpZ}
                        onChange={(e) => setNewWpZ(e.target.value)}
                        placeholder="Z"
                        className="h-[24px] px-2 rounded-[2px] bg-[#2B2926] border border-white/[0.14] text-[10px] text-white outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      {serverWaypoints.map((wp) => (
                        <div
                          key={wp.id}
                          className="rounded-[2px] border border-white/[0.08] bg-[#393732]/75 px-2.5 py-1.5 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-[1px] shrink-0"
                              style={{ backgroundColor: wp.color }}
                            />
                            <span className="text-[11px] font-medium text-white truncate">
                              {wp.name}
                            </span>
                            <span className="text-[10px] font-mono text-[#A6A6A6] shrink-0">
                              {wp.x}, {wp.y}, {wp.z}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setWaypoints((prev) =>
                                  prev.map((x) => (x.id === wp.id ? { ...x, enabled: !x.enabled } : x)),
                                )
                              }
                              className={`h-[22px] px-2.5 rounded-[2px] text-[9px] font-bold tracking-[0.05em] cursor-pointer ${
                                wp.enabled
                                  ? 'bg-[#00B364] hover:bg-[#09C974] text-white'
                                  : 'bg-[#B83232] hover:bg-[#CE3B3B] text-white'
                              }`}
                            >
                              {wp.enabled ? 'SHOWN' : 'HIDDEN'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setWaypoints((prev) => prev.filter((x) => x.id !== wp.id))
                              }
                              className="w-[22px] h-[22px] rounded-[2px] bg-[#524F48] hover:bg-[#B83232] flex items-center justify-center text-[#E0E0E0] hover:text-white cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                      {serverWaypoints.length === 0 && (
                        <div className="rounded-[2px] border border-white/[0.08] bg-black/20 p-4 text-center text-[10.5px] text-[#9E9E9E]">
                          No waypoints saved for {activeServer.label}.
                        </div>
                      )}
                    </div>
                  </div>
                ) : topTab === 'SETTINGS' ? (
                  <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
                    <div className="rounded-[2px] border border-white/[0.08] bg-[#393732]/75 px-3 py-2 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[11.5px] text-white">
                          Menu Keybind
                        </div>
                        <div className="text-[10px] text-[#A8A8A8]">
                          Press in-game to open or close the Sky Client menu
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setListeningMenuKey((v) => !v)}
                        className={`h-[24px] min-w-[84px] px-2.5 rounded-[2px] border text-[10px] font-mono font-semibold transition-colors cursor-pointer ${
                          listeningMenuKey
                            ? 'bg-[#4F7AC9] border-[#6C96E2] text-white'
                            : 'bg-[#26231F] border-white/[0.14] hover:border-white/30 text-white'
                        }`}
                      >
                        {listeningMenuKey ? 'Press key...' : menuKeybind}
                      </button>
                    </div>

                    <div className="rounded-[2px] border border-white/[0.08] bg-[#393732]/75 px-3 py-2 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[11.5px] text-white">
                          Compact Module Tiles
                        </div>
                        <div className="text-[10px] text-[#A8A8A8]">
                          Show single-row module tiles instead of tall cards
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={compactView}
                        onClick={() => setCompactView((v) => !v)}
                        className={`w-[36px] h-[18px] rounded-[2px] border p-0.5 flex items-center transition-colors cursor-pointer shrink-0 ${
                          compactView
                            ? 'bg-[#00B364] border-[#00B364] justify-end'
                            : 'bg-[#524F48] border-white/[0.12] justify-start'
                        }`}
                      >
                        <span className="w-[12px] h-[12px] rounded-[1px] bg-white" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                      <button
                        type="button"
                        onClick={() => setView('hud')}
                        className="h-[26px] px-3 rounded-[2px] bg-[#4F7AC9] hover:bg-[#5D88D6] border border-[#6C96E2] text-[9.5px] font-bold tracking-[0.06em] text-white uppercase cursor-pointer"
                      >
                        Open HUD Editor
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          saveCurrentToProfile(activeProfile);
                          triggerFlash('Config saved');
                        }}
                        className="h-[26px] px-3 rounded-[2px] bg-[#00B364] hover:bg-[#09C974] border border-[#00B364] text-[9.5px] font-bold tracking-[0.06em] text-white uppercase cursor-pointer"
                      >
                        Save Config
                      </button>
                    </div>
                  </div>
                ) : topTab === 'PROFILES' ? (
                  <div className="flex-1 min-h-0 flex flex-col p-1">
                    <div className="flex-1 min-h-0 overflow-y-auto rounded-[2px] border border-white/[0.12] bg-[#1E1E1E] p-3">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {profiles.map((p) => {
                          const isActive = p === activeProfile;
                          return (
                            <button
                              key={p}
                              type="button"
                              onClick={() => loadProfileByName(p)}
                              style={{
                                backgroundImage: DIRT_TILE_DATA_URI,
                                backgroundSize: '32px 32px',
                                imageRendering: 'pixelated',
                                boxShadow: isActive
                                  ? 'inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -1px 0 #CE7711, inset 1px 0 0 #E89B2E, inset -1px 0 0 #E89B2E, 0 0 0 1px #CE7711'
                                  : 'inset 0 1px 0 rgba(255,255,255,0.08)',
                              }}
                              className={`relative h-[66px] w-full overflow-hidden rounded-[1px] border transition-all cursor-pointer flex items-center justify-center px-3 group ${
                                isActive
                                  ? 'border-[#CE7711]'
                                  : 'border-white/[0.14] hover:border-[#CE7711]/75'
                              }`}
                            >
                              <span
                                className={`absolute inset-0 transition-colors ${
                                  isActive
                                    ? 'bg-[#100A04]/28'
                                    : 'bg-[#100A04]/48 group-hover:bg-[#100A04]/32'
                                }`}
                              />
                              <span className="relative z-10 text-[11px] font-bold tracking-[0.07em] text-white uppercase truncate drop-shadow-[1px_1px_0_rgba(0,0,0,0.95)]">
                                {p}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Sharp Rectangular Filter Bar + Grid/Sort + Search */}
                    <div className="shrink-0 flex flex-wrap items-center gap-1 pb-2">
                      {(['ALL', 'NEW', 'HUD', 'PVP', 'VISUALS', 'PERF', 'GENERAL'] as FilterTab[]).map((f) => {
                        const active = filter === f;
                        const chipCls =
                          f === 'NEW'
                            ? active
                              ? 'bg-[#489132] border-[#61B547] text-white'
                              : 'bg-[#3D7829] border-black/25 text-white hover:bg-[#489132]'
                            : active
                              ? 'bg-[#4E85FF] border-[#75A2FF] text-white'
                              : 'bg-[#4E6484]/85 border-black/25 text-[#E8EEF7] hover:bg-[#5A7396]';
                        return (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setFilter(f)}
                            className={`h-[21px] px-2 rounded-[2px] border text-[9px] font-bold tracking-[0.04em] transition-colors cursor-pointer whitespace-nowrap ${chipCls}`}
                          >
                            {f}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => setCompactView((v) => !v)}
                        title={compactView ? 'Switch to cards' : 'Switch to compact tiles'}
                        className={`w-[21px] h-[21px] rounded-[2px] border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                          compactView
                            ? 'text-white bg-[#4E85FF]/35 border-[#4E85FF]/70'
                            : 'text-[#CFCFCF] bg-transparent border-transparent hover:text-white hover:bg-white/[0.08]'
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
                        className={`w-[21px] h-[21px] rounded-[2px] border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                          sortMode !== 'DEFAULT'
                            ? 'text-white bg-[#4E85FF]/35 border-[#4E85FF]/70'
                            : 'text-[#CFCFCF] bg-transparent border-transparent hover:text-white hover:bg-white/[0.08]'
                        }`}
                      >
                        <ArrowUpDown className="w-3 h-3" />
                      </button>

                      <div className="flex-1 min-w-[90px] h-[21px] px-2 rounded-[2px] bg-[#2B2926]/90 border border-white/[0.14] focus-within:border-white/30 flex items-center gap-1.5">
                        <Search className="w-2.5 h-2.5 text-[#A0A0A0] shrink-0" />
                        <input
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search..."
                          className="w-full bg-transparent text-[10px] font-sans text-white placeholder-[#969696] outline-none"
                        />
                      </div>
                    </div>

                    {/* 3-Column Matte Charcoal Module Cards (Strict Reference Blueprint) */}
                    <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                      <div
                        className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 auto-rows-max ${
                          compactView ? 'gap-1.5' : 'gap-[6px]'
                        }`}
                      >
                        {filteredModules.map((m) => {
                          const Icon = getModuleIcon(m.id);
                          return compactView ? (
                            <div
                              key={m.id}
                              className="h-[32px] shrink-0 rounded-[2px] border border-white/[0.08] bg-[#393732]/82 hover:bg-[#44423C]/90 flex items-center overflow-hidden transition-colors"
                            >
                              <button
                                type="button"
                                onClick={() => toggleModule(m.id)}
                                className="flex-1 min-w-0 h-full px-2 flex items-center gap-1.5 text-left cursor-pointer"
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-[1px] shrink-0"
                                  style={{ backgroundColor: m.enabled ? '#00B364' : '#B83232' }}
                                />
                                <Icon
                                  className={`w-3.5 h-3.5 shrink-0 ${m.enabled ? 'text-white' : 'text-[#A8A8A8]'}`}
                                  strokeWidth={1.85}
                                />
                                <span className="text-[10.5px] font-medium text-[#EFEFEF] truncate">
                                  {m.name}
                                </span>
                                <span
                                  className="ml-auto text-[8.5px] font-bold px-1.5 py-[1px] rounded-[2px] text-white shrink-0"
                                  style={{ backgroundColor: m.enabled ? '#00B364' : '#B83232' }}
                                >
                                  {m.enabled ? 'ON' : 'OFF'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openOptions(m, 'OPTIONS')}
                                title={`${m.name} options`}
                                className="w-[26px] h-full border-l border-black/35 bg-[#524F48]/85 hover:bg-[#605D56] flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
                              >
                                <Settings className="w-3 h-3" strokeWidth={2} />
                              </button>
                            </div>
                          ) : (
                            <div
                              key={m.id}
                              className="relative h-[126px] shrink-0 rounded-[2px] border border-white/[0.08] bg-[#393732]/78 hover:bg-[#44423C]/85 flex flex-col overflow-hidden transition-colors"
                            >
                              {m.isNew && (
                                <span className="absolute top-1.5 left-1.5 px-1.5 py-[1px] rounded-[2px] bg-[#3D7829] text-[8px] font-bold tracking-[0.04em] text-white pointer-events-none leading-tight">
                                  NEW
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() => toggleModule(m.id)}
                                className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 px-2 cursor-pointer"
                              >
                                <Icon
                                  className={`w-[32px] h-[32px] transition-colors ${
                                    m.enabled ? 'text-white' : 'text-[#B5B5B5]'
                                  }`}
                                  strokeWidth={1.8}
                                />
                                <span className="font-sans font-medium text-[11px] text-[#ECECEC] truncate max-w-full">
                                  {m.name}
                                </span>
                              </button>

                              {/* Flush Split Middle Action Bar: OPTIONS | gear */}
                              <div className="h-[22px] shrink-0 flex border-t border-black/35 bg-[#524F48]/90">
                                <button
                                  type="button"
                                  onClick={() => openOptions(m, 'OPTIONS')}
                                  className="flex-1 h-full hover:bg-[#605D56] text-[9.5px] font-semibold tracking-[0.08em] text-white transition-colors cursor-pointer"
                                >
                                  OPTIONS
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openOptions(m, 'OPTIONS')}
                                  title={`${m.name} settings`}
                                  aria-label={`${m.name} settings`}
                                  className="w-[26px] h-full border-l border-black/35 hover:bg-[#605D56] flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
                                >
                                  <Settings className="w-3 h-3" strokeWidth={2.1} />
                                </button>
                              </div>

                              {/* Flush Bottom Status Bar: ENABLED / DISABLED */}
                              <button
                                type="button"
                                onClick={() => toggleModule(m.id)}
                                className={`w-full h-[22px] shrink-0 text-[9.5px] font-bold tracking-[0.09em] text-white transition-colors cursor-pointer ${
                                  m.enabled
                                    ? 'bg-[#00B364] hover:bg-[#09C974]'
                                    : 'bg-[#B83232] hover:bg-[#CE3B3B]'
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
                  <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-[2px] bg-[#181715]/95 border border-white/[0.18] text-[10px] text-white">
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
      className="w-full h-7.5 px-3 rounded-[2px] bg-[#393732]/75 hover:bg-[#44423C]/85 border border-white/[0.08] flex items-center justify-between gap-2 transition-colors cursor-pointer"
    >
      <span className="text-[10.5px] text-[#E6E6E6] truncate">{label}</span>
      <span
        className="w-8 h-4 rounded-[2px] relative shrink-0 transition-colors"
        style={{ backgroundColor: value ? '#00B364' : '#524F48' }}
      >
        <span
          className={`absolute top-0.5 w-3 h-3 rounded-[1px] bg-white ${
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
        <span className="font-minecraft text-slate-200">{label}</span>
        <span className="font-minecraft tabular-nums text-slate-300">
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
  allowCustomPicker = false,
  onSelect,
}: {
  label: string;
  activeColor: string;
  presets: string[];
  allowCustomPicker?: boolean;
  onSelect: (color: string) => void;
}) {
  return (
    <div className="h-8 px-3 rounded-md bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-2">
      <span className="text-[11px] font-minecraft text-slate-200 truncate">{label}</span>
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
        {allowCustomPicker && (
          <label
            title="Custom color picker"
            className="w-4 h-3.5 rounded-[3px] cursor-pointer border border-white/30 overflow-hidden relative flex items-center justify-center"
            style={{
              background: 'linear-gradient(90deg, #ff3b30, #ffcc00, #34c759, #38bdf8, #af52de)',
            }}
          >
            <input
              type="color"
              value={activeColor.length === 7 ? activeColor : '#08B860'}
              onChange={(e) => onSelect(e.target.value.toUpperCase())}
              className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
            />
          </label>
        )}
      </div>
    </div>
  );
}
