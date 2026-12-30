import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  CloudRain,
  Compass,
  Eye,
  EyeOff,
  FolderOpen,
  Gamepad2,
  Globe,
  Layers,
  Monitor,
  Palette,
  Play,
  Plus,
  Power,
  RefreshCw,
  Search,
  Server,
  Shirt,
  SlidersHorizontal,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { AmbientRainCanvas } from './AmbientRainCanvas';
import backdropNight from '../assets/images/minecraft_shader_night_1798101128074.jpg';
import backdropDusk from '../assets/images/minecraft_shader_dusk_1798101130001.jpg';
import backdropValley from '../assets/images/minecraft_valley_clean_1798101446948.jpg';
import backdropAlpine from '../assets/images/scenery_alpine_night_1798039861838.jpg';
import backdropVoxel from '../assets/images/scenery_voxel_dusk_1798039862026.jpg';

type ActiveScreen =
  | 'title'
  | 'singleplayer'
  | 'multiplayer'
  | 'mods'
  | 'wardrobe'
  | 'options'
  | 'quit';

type AccentThemeId = 'yellow' | 'red' | 'white';
type ModCategory = 'ALL' | 'HUD' | 'PVP' | 'VISUALS';
type TitleScreenStyle = 'skyclient' | 'vanilla';

interface PanoramaScene {
  id: string;
  name: string;
  biome: string;
  src: string;
}

interface WorldEntry {
  id: string;
  name: string;
  mode: 'Survival' | 'Creative' | 'Hardcore';
  version: string;
  lastPlayed: string;
  seed: string;
  sizeMb: number;
}

interface ServerEntry {
  id: string;
  name: string;
  address: string;
  motdTop: string;
  motdBottom: string;
  playersOnline: number;
  playersMax: number;
  pingMs: number;
  version: string;
  featured?: boolean;
}

interface QuickMod {
  id: string;
  name: string;
  category: Exclude<ModCategory, 'ALL'>;
  summary: string;
  enabled: boolean;
}

interface PlayerProfile {
  id: string;
  username: string;
  accountType: 'Microsoft' | 'SkyPass';
  skinPrimary: string;
  skinAccent: string;
  visorColor: string;
}

interface CloakStyle {
  id: string;
  name: string;
  primary: string;
  border: string;
  emblem: string;
}

const PANORAMA_SCENES: PanoramaScene[] = [
  { id: 'night', name: 'Midnight Valley', biome: 'Dark Oak & Starlight', src: backdropNight },
  { id: 'dusk', name: 'Golden Dusk', biome: 'Sunlit Citadel', src: backdropDusk },
  { id: 'valley', name: 'Overworld Ridge', biome: 'Clear Shaders', src: backdropValley },
  { id: 'alpine', name: 'Alpine Night', biome: 'Snowy Peaks', src: backdropAlpine },
  { id: 'voxel', name: 'Amber Horizon', biome: 'Voxel Canyon', src: backdropVoxel },
];

const SPLASH_LINES: string[] = [
  '100% Pure Obsidian!',
  'Zero telemetry, pure FPS!',
  'Canary Yellow Precision!',
  'Built for Fabric 1.21.11!',
  'AppleSkin-style Saturation!',
  'Crystal smooth 240+ Hz!',
  'Custom HUD & Capes Ready!',
  'Also try Sky Launcher!',
];

const INITIAL_WORLDS: WorldEntry[] = [
  {
    id: 'smp-main',
    name: 'Obsidian Citadel SMP',
    mode: 'Survival',
    version: '1.21.11',
    lastPlayed: 'Today, 04:18',
    seed: '-482910447182',
    sizeMb: 284,
  },
  {
    id: 'crystal-lab',
    name: 'Crystal PvP Practice Arena',
    mode: 'Creative',
    version: '1.21.11',
    lastPlayed: 'Yesterday, 22:05',
    seed: '771920384110',
    sizeMb: 96,
  },
  {
    id: 'hardcore-run',
    name: 'Canary Hardcore Season 4',
    mode: 'Hardcore',
    version: '1.21.11',
    lastPlayed: '3 days ago',
    seed: '104982736195',
    sizeMb: 412,
  },
  {
    id: 'redstone-grid',
    name: 'Superflat Redstone Lab',
    mode: 'Creative',
    version: '1.21.11',
    lastPlayed: 'Last week',
    seed: '000000000001',
    sizeMb: 42,
  },
];

const INITIAL_SERVERS: ServerEntry[] = [
  {
    id: 'skyclient',
    name: 'Sky Client Official Network',
    address: 'play.skyclient.cyou',
    motdTop: 'Sky Client Network  [1.21.x]',
    motdBottom: 'Duels, Crystal PvP & Cosmetic Showcase',
    playersOnline: 412,
    playersMax: 1000,
    pingMs: 14,
    version: '1.21.11',
    featured: true,
  },
  {
    id: 'mcpvp',
    name: 'MCPvP Club',
    address: 'mcpvp.club',
    motdTop: 'MCPVP.CLUB  -  Competitive Tier Testing',
    motdBottom: 'Sword, Netherite Pot & Crystal Practice',
    playersOnline: 1284,
    playersMax: 2000,
    pingMs: 24,
    version: '1.21.11',
    featured: true,
  },
  {
    id: 'minemen',
    name: 'Minemen Club',
    address: 'minemen.club',
    motdTop: 'Minemen Club  |  NA / EU / AS',
    motdBottom: 'Ranked Boxing, Nodebuff & BedFight',
    playersOnline: 846,
    playersMax: 1500,
    pingMs: 36,
    version: '1.21.11',
  },
  {
    id: 'hoplite',
    name: 'Hoplite Battle Royale',
    address: 'hoplite.gg',
    motdTop: 'Hoplite  -  Civ & UHC Battlegrounds',
    motdBottom: 'Custom mythic weapons & solo/squad queues',
    playersOnline: 619,
    playersMax: 1200,
    pingMs: 41,
    version: '1.21.11',
  },
];

const INITIAL_MODS: QuickMod[] = [
  {
    id: 'saturation',
    name: 'Saturation Overlay',
    category: 'HUD',
    summary: 'Auto-outlines any resource pack hunger icon with customizable color.',
    enabled: true,
  },
  {
    id: 'armorhud',
    name: 'Armor & Offhand HUD',
    category: 'HUD',
    summary: 'Shows equipped armor, offhand item, durability bars, and numeric values.',
    enabled: true,
  },
  {
    id: 'keystrokes',
    name: 'Keystrokes',
    category: 'HUD',
    summary: 'Minimal obsidian WASD, Space, and CPS counter with clean highlights.',
    enabled: true,
  },
  {
    id: 'fps',
    name: 'FPS & Ping Display',
    category: 'HUD',
    summary: 'Low-overhead frame rate and server latency readout.',
    enabled: true,
  },
  {
    id: 'togglesprint',
    name: 'Toggle Sprint / Sneak',
    category: 'PVP',
    summary: 'Responsive sprint lock with crisp HUD state indicator.',
    enabled: true,
  },
  {
    id: 'hitboxes',
    name: 'Clean Hitboxes',
    category: 'PVP',
    summary: 'Sharp entity bounding box and eye-line overlays.',
    enabled: false,
  },
  {
    id: 'coordinates',
    name: 'Coordinates',
    category: 'HUD',
    summary: 'Compact XYZ position, facing direction, and chunk coordinates overlay.',
    enabled: true,
  },
  {
    id: 'zoom',
    name: 'Optic Zoom',
    category: 'VISUALS',
    summary: 'Smooth cinematic zoom with scroll-wheel magnification.',
    enabled: true,
  },
  {
    id: 'fullbright',
    name: 'Gamma Fullbright',
    category: 'VISUALS',
    summary: 'Zero-flicker cave and night visibility boost.',
    enabled: false,
  },
];

const PROFILES: PlayerProfile[] = [
  {
    id: 'skyvanguard',
    username: 'SkyVanguard',
    accountType: 'Microsoft',
    skinPrimary: '#18181B',
    skinAccent: '#FACC15',
    visorColor: '#FACC15',
  },
  {
    id: 'crimsonace',
    username: 'CrimsonAce',
    accountType: 'Microsoft',
    skinPrimary: '#1F1215',
    skinAccent: '#DC2626',
    visorColor: '#EF4444',
  },
  {
    id: 'snowcrest',
    username: 'SnowCrest',
    accountType: 'SkyPass',
    skinPrimary: '#27272A',
    skinAccent: '#FFFFFF',
    visorColor: '#FFFFFF',
  },
];

const CLOAKS: CloakStyle[] = [
  {
    id: 'obsidian-gold',
    name: 'Obsidian Canary',
    primary: '#09090C',
    border: '#FACC15',
    emblem: '#FACC15',
  },
  {
    id: 'crimson-crest',
    name: 'Crimson Crest',
    primary: '#19080A',
    border: '#DC2626',
    emblem: '#EF4444',
  },
  {
    id: 'monolith-white',
    name: 'Monolith White',
    primary: '#111115',
    border: '#FFFFFF',
    emblem: '#FFFFFF',
  },
  {
    id: 'none',
    name: 'No Cloak',
    primary: '#09090C',
    border: '#3F3F46',
    emblem: '#52525B',
  },
];

const ACCENT_THEMES: Record<
  AccentThemeId,
  {
    label: string;
    primaryBg: string;
    primaryHover: string;
    primaryBorder: string;
    primaryText: string;
    accentHex: string;
    ringHex: string;
  }
> = {
  yellow: {
    label: 'Canary Yellow',
    primaryBg: '#FACC15',
    primaryHover: '#FDE047',
    primaryBorder: '#EAB308',
    primaryText: '#000000',
    accentHex: '#FACC15',
    ringHex: 'rgba(250, 204, 21, 0.45)',
  },
  red: {
    label: 'Crimson Red',
    primaryBg: '#DC2626',
    primaryHover: '#EF4444',
    primaryBorder: '#B91C1C',
    primaryText: '#FFFFFF',
    accentHex: '#EF4444',
    ringHex: 'rgba(239, 68, 68, 0.45)',
  },
  white: {
    label: 'Stark White',
    primaryBg: '#FFFFFF',
    primaryHover: '#E4E4E7',
    primaryBorder: '#D4D4D8',
    primaryText: '#000000',
    accentHex: '#FFFFFF',
    ringHex: 'rgba(255, 255, 255, 0.45)',
  },
};

function BlockyPlayerAvatar({
  profile,
  size = 36,
}: {
  profile: PlayerProfile;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      className="rounded-md border border-white/20 shrink-0"
      aria-hidden="true"
    >
      <rect width="16" height="16" fill={profile.skinPrimary} />
      <rect x="0" y="0" width="16" height="4" fill="#09090C" />
      <rect x="2" y="1" width="12" height="2" fill={profile.skinAccent} />
      <rect x="2" y="5" width="12" height="9" fill="#E4D4C3" />
      <rect x="2" y="4" width="12" height="2" fill="#18181B" />
      <rect x="3" y="7" width="3" height="2" fill="#09090C" />
      <rect x="10" y="7" width="3" height="2" fill="#09090C" />
      <rect x="4" y="7.5" width="1.5" height="1.2" fill={profile.visorColor} />
      <rect x="10.5" y="7.5" width="1.5" height="1.2" fill={profile.visorColor} />
      <rect x="6" y="11" width="4" height="1.5" fill="#A1887F" />
    </svg>
  );
}

function PingSignalBars({ pingMs }: { pingMs: number }) {
  const activeBars = pingMs < 25 ? 5 : pingMs < 45 ? 4 : pingMs < 80 ? 3 : 2;
  const barColor =
    pingMs < 45 ? '#FACC15' : pingMs < 90 ? '#FFFFFF' : '#EF4444';

  return (
    <div className="flex items-end gap-[2px] h-3.5" aria-label={`${pingMs} ms ping`}>
      {[1, 2, 3, 4, 5].map((bar) => (
        <span
          key={bar}
          style={{
            height: `${bar * 20}%`,
            backgroundColor: bar <= activeBars ? barColor : 'rgba(255,255,255,0.16)',
          }}
          className="w-[3px] rounded-[1px] block"
        />
      ))}
    </div>
  );
}

export default function SkyTitleScreenPreview() {
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('title');
  const [screenStyle, setScreenStyle] = useState<TitleScreenStyle>('skyclient');
  const [sceneIndex, setSceneIndex] = useState<number>(0);
  const [splashIndex, setSplashIndex] = useState<number>(0);
  const [accentTheme, setAccentTheme] = useState<AccentThemeId>('yellow');
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [rainEnabled, setRainEnabled] = useState<boolean>(true);
  const [cleanShowcase, setCleanShowcase] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [vanillaNotice, setVanillaNotice] = useState<string | null>(null);

  // Panorama subtle parallax & continuous horizontal drift
  const [pointerOffset, setPointerOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [panProgress, setPanProgress] = useState<number>(0);

  // Worlds state
  const [worlds, setWorlds] = useState<WorldEntry[]>(INITIAL_WORLDS);
  const [selectedWorldId, setSelectedWorldId] = useState<string>(INITIAL_WORLDS[0].id);
  const [worldSearch, setWorldSearch] = useState<string>('');
  const [creatingWorld, setCreatingWorld] = useState<boolean>(false);
  const [newWorldName, setNewWorldName] = useState<string>('New Sky World');
  const [newWorldMode, setNewWorldMode] = useState<WorldEntry['mode']>('Survival');

  // Servers state
  const [servers, setServers] = useState<ServerEntry[]>(INITIAL_SERVERS);
  const [selectedServerId, setSelectedServerId] = useState<string>(INITIAL_SERVERS[0].id);
  const [serverSearch, setServerSearch] = useState<string>('');
  const [directConnectOpen, setDirectConnectOpen] = useState<boolean>(false);
  const [directIp, setDirectIp] = useState<string>('play.skyclient.cyou');
  const [addingServer, setAddingServer] = useState<boolean>(false);
  const [newServerName, setNewServerName] = useState<string>('');
  const [newServerIp, setNewServerIp] = useState<string>('');

  // Mods state
  const [mods, setMods] = useState<QuickMod[]>(INITIAL_MODS);
  const [modCategory, setModCategory] = useState<ModCategory>('ALL');
  const [modSearch, setModSearch] = useState<string>('');

  // Wardrobe / Account state
  const [activeProfileId, setActiveProfileId] = useState<string>(PROFILES[0].id);
  const [activeCloakId, setActiveCloakId] = useState<string>(CLOAKS[0].id);

  // Options state
  const [fov, setFov] = useState<number>(90);
  const [renderDistance, setRenderDistance] = useState<number>(16);
  const [guiScale, setGuiScale] = useState<number>(3);
  const [scrimDim, setScrimDim] = useState<number>(58);

  // Launch / Connecting simulation & Quit state
  const [connectingTarget, setConnectingTarget] = useState<{
    kind: 'world' | 'server';
    title: string;
    subtitle: string;
    progress: number;
    stage: string;
  } | null>(null);
  const [clientExited, setClientExited] = useState<boolean>(false);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const theme = ACCENT_THEMES[accentTheme];
  const currentScene = PANORAMA_SCENES[sceneIndex];
  const activeProfile = PROFILES.find((p) => p.id === activeProfileId) ?? PROFILES[0];
  const activeCloak = CLOAKS.find((c) => c.id === activeCloakId) ?? CLOAKS[0];
  const enabledModCount = useMemo(() => mods.filter((m) => m.enabled).length, [mods]);
  const totalPlayersOnline = useMemo(
    () => servers.reduce((sum, s) => sum + s.playersOnline, 0),
    [servers],
  );

  // Play crisp Minecraft-inspired UI click using Web Audio API
  const playClickSfx = useCallback(
    (pitchMultiplier = 1) => {
      if (!sfxEnabled || typeof window === 'undefined') return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520 * pitchMultiplier, now);
        osc.frequency.exponentialRampToValueAtTime(240 * pitchMultiplier, now + 0.045);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.055);
      } catch {
        // Ignore audio context restrictions
      }
    },
    [sfxEnabled],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(Boolean(mq?.matches));
    sync();
    mq?.addEventListener?.('change', sync);
    return () => mq?.removeEventListener?.('change', sync);
  }, []);

  // Slow continuous panorama drift
  useEffect(() => {
    if (reducedMotion) return;
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      setPanProgress(Math.sin(elapsed * 0.08));
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  // Keyboard Escape handler
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (connectingTarget) {
        setConnectingTarget(null);
        return;
      }
      if (cleanShowcase) {
        setCleanShowcase(false);
        return;
      }
      if (activeScreen !== 'title') {
        playClickSfx(0.85);
        setActiveScreen('title');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeScreen, cleanShowcase, connectingTarget, playClickSfx]);

  // Progress animation when loading a world or server
  useEffect(() => {
    if (!connectingTarget) return;
    if (connectingTarget.progress >= 100) return;

    const timer = window.setInterval(() => {
      setConnectingTarget((prev) => {
        if (!prev) return null;
        const next = Math.min(100, prev.progress + 14);
        let stage = prev.stage;
        if (next >= 35 && next < 75) {
          stage =
            prev.kind === 'world'
              ? 'Building terrain & loading Fabric chunks...'
              : 'Encrypting session & authenticating SkyPass...';
        } else if (next >= 75 && next < 100) {
          stage =
            prev.kind === 'world'
              ? 'Initializing 33 Sky Client HUD modules...'
              : 'Downloading world state & ping telemetry...';
        } else if (next >= 100) {
          stage =
            prev.kind === 'world'
              ? 'Ready in Singleplayer Preview'
              : 'Connected to Server Preview';
        }
        return { ...prev, progress: next, stage };
      });
    }, 220);

    return () => window.clearInterval(timer);
  }, [connectingTarget]);

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const xNorm = e.clientX / window.innerWidth - 0.5;
    const yNorm = e.clientY / window.innerHeight - 0.5;
    setPointerOffset({ x: xNorm * -18, y: yNorm * -12 });
  };

  const openScreen = (screen: ActiveScreen) => {
    playClickSfx(1);
    setActiveScreen(screen);
  };

  const cycleScene = () => {
    playClickSfx(1.12);
    setSceneIndex((prev) => (prev + 1) % PANORAMA_SCENES.length);
  };

  const cycleAccent = () => {
    playClickSfx(1.18);
    setAccentTheme((prev) => (prev === 'yellow' ? 'red' : prev === 'red' ? 'white' : 'yellow'));
  };

  const cycleSplash = () => {
    playClickSfx(1.25);
    setSplashIndex((prev) => (prev + 1) % SPLASH_LINES.length);
  };

  const startLaunchSimulation = (kind: 'world' | 'server', title: string, subtitle: string) => {
    playClickSfx(1.15);
    setConnectingTarget({
      kind,
      title,
      subtitle,
      progress: 8,
      stage: kind === 'world' ? 'Reading level.dat & region headers...' : 'Resolving server DNS...',
    });
  };

  const refreshServerPings = () => {
    playClickSfx(1.08);
    setServers((prev) =>
      prev.map((srv) => ({
        ...srv,
        pingMs: Math.max(9, Math.min(72, srv.pingMs + Math.round((Math.random() - 0.5) * 10))),
        playersOnline: Math.max(12, srv.playersOnline + Math.round((Math.random() - 0.5) * 18)),
      })),
    );
  };

  const handleCreateWorld = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newWorldName.trim();
    if (!trimmed) return;
    playClickSfx(1.12);
    const created: WorldEntry = {
      id: `world-${Date.now()}`,
      name: trimmed,
      mode: newWorldMode,
      version: '1.21.11',
      lastPlayed: 'Just now',
      seed: String(Math.floor(100000000000 + Math.random() * 899999999999)),
      sizeMb: 18,
    };
    setWorlds((prev) => [created, ...prev]);
    setSelectedWorldId(created.id);
    setCreatingWorld(false);
    setNewWorldName('New Sky World');
  };

  const handleAddServer = (e: React.FormEvent) => {
    e.preventDefault();
    const ip = newServerIp.trim();
    if (!ip) return;
    playClickSfx(1.12);
    const created: ServerEntry = {
      id: `srv-${Date.now()}`,
      name: newServerName.trim() || ip,
      address: ip,
      motdTop: `${newServerName.trim() || ip}  [1.21.11]`,
      motdBottom: 'Added via Sky Client Title Screen Preview',
      playersOnline: 128,
      playersMax: 500,
      pingMs: 28,
      version: '1.21.11',
    };
    setServers((prev) => [...prev, created]);
    setSelectedServerId(created.id);
    setAddingServer(false);
    setNewServerName('');
    setNewServerIp('');
  };

  const filteredWorlds = useMemo(() => {
    const q = worldSearch.trim().toLowerCase();
    if (!q) return worlds;
    return worlds.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        w.mode.toLowerCase().includes(q) ||
        w.seed.includes(q),
    );
  }, [worldSearch, worlds]);

  const filteredServers = useMemo(() => {
    const q = serverSearch.trim().toLowerCase();
    if (!q) return servers;
    return servers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        s.motdBottom.toLowerCase().includes(q),
    );
  }, [serverSearch, servers]);

  const filteredMods = useMemo(() => {
    const q = modSearch.trim().toLowerCase();
    return mods.filter((m) => {
      const catMatch = modCategory === 'ALL' || m.category === modCategory;
      const textMatch =
        !q || m.name.toLowerCase().includes(q) || m.summary.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [modCategory, modSearch, mods]);

  const selectedWorld = worlds.find((w) => w.id === selectedWorldId) ?? worlds[0];
  const selectedServer = servers.find((s) => s.id === selectedServerId) ?? servers[0];

  if (clientExited) {
    return (
      <div className="relative w-screen h-screen bg-black text-white flex flex-col items-center justify-center p-6 select-none">
        <div className="max-w-md w-full bg-[#09090C] border border-white/15 rounded-2xl p-8 text-center shadow-2xl">
          <img
            src="/sky-crest.png"
            alt="Sky Client Crest"
            className="w-14 h-14 mx-auto mb-5 object-contain opacity-90"
          />
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Minecraft Client Closed
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Session ended cleanly with exit code 0. Relaunch anytime to inspect the Title Screen preview.
          </p>
          <button
            type="button"
            onClick={() => {
              playClickSfx(1.1);
              setClientExited(false);
              setActiveScreen('title');
            }}
            style={{
              backgroundColor: theme.primaryBg,
              color: theme.primaryText,
              borderColor: theme.primaryBorder,
            }}
            className="mt-6 w-full h-11 rounded-lg border font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-transform hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            Relaunch Title Screen
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      onMouseMove={handlePointerMove}
      className="relative w-screen h-screen overflow-hidden bg-black text-white select-none"
    >
      {/* Animated Shader Panorama Layer */}
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden pointer-events-none"
      >
        <img
          src={currentScene.src}
          alt=""
          style={{
            transform: reducedMotion
              ? 'scale(1.04)'
              : `translate3d(${(panProgress * 28 + pointerOffset.x).toFixed(2)}px, ${pointerOffset.y.toFixed(2)}px, 0) scale(1.14)`,
            transition: 'transform 120ms ease-out',
          }}
          className="w-full h-full object-cover object-center will-change-transform"
        />

        {/* Solid Scrim (Lighter & softly blurred in Vanilla mode, dark obsidian in Sky Client mode) */}
        <div
          style={{
            backgroundColor:
              screenStyle === 'vanilla'
                ? 'rgba(0, 0, 0, 0.18)'
                : `rgba(0, 0, 0, ${Math.min(0.92, Math.max(0.25, (scrimDim * 0.72) / 100))})`,
          }}
          className={`absolute inset-0 transition-colors duration-200 ${
            screenStyle === 'vanilla' ? 'backdrop-blur-[2px]' : ''
          }`}
        />
      </div>

      {/* Optional Ambient Rain Canvas (Sky Client mode only) */}
      {rainEnabled && screenStyle === 'skyclient' && <AmbientRainCanvas />}

      {/* Minimal Architectural Corner Frame when in Clean Showcase Mode */}
      {cleanShowcase && (
        <button
          type="button"
          onClick={() => {
            playClickSfx(0.95);
            setCleanShowcase(false);
          }}
          className="fixed bottom-5 right-5 z-30 h-9 px-3.5 rounded-lg bg-[#09090C]/90 border border-white/20 text-xs font-medium text-zinc-200 hover:border-white/45 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Eye className="w-3.5 h-3.5 text-[#FACC15]" />
          Restore Title UI (Esc)
        </button>
      )}

      {/* Main Title Screen Chrome */}
      {!cleanShowcase && (
        <div className="relative z-10 w-full h-full flex flex-col justify-between p-4 sm:p-6 lg:p-8">
          {/* Top Corner Controls */}
          <header className="flex items-start justify-between gap-4">
            {/* Top-Left: Active Profile Switcher (Sky Client mode) or Preview Label (Vanilla mode) */}
            {screenStyle === 'skyclient' ? (
              <button
                type="button"
                onClick={() => openScreen('wardrobe')}
                className="group flex items-center gap-3 px-3 py-2 rounded-xl bg-[#09090C]/85 border border-white/15 hover:border-white/35 transition-all cursor-pointer shadow-lg"
              >
                <BlockyPlayerAvatar profile={activeProfile} size={34} />
                <div className="text-left pr-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold text-white leading-none">
                      {activeProfile.username}
                    </span>
                  </div>
                  <span className="block mt-1 text-[11px] text-zinc-400 leading-none">
                    {activeProfile.accountType} · {activeCloak.name}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition-colors" />
              </button>
            ) : (
              <div className="h-9 px-3 bg-black/55 border border-white/25 inline-flex items-center gap-2 text-xs font-mono text-zinc-200 whitespace-nowrap">
                <span>Vanilla Title Screen</span>
                <span className="text-zinc-400">·</span>
                <span className="text-zinc-300">Preview Only</span>
              </div>
            )}

            {/* Top-Right: Style Toggle (Sky Client / Vanilla), Panorama, Accent, Rain, Sound & Hide UI */}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <div
                role="group"
                aria-label="Title screen style"
                className="h-9 p-1 rounded-lg bg-[#09090C]/90 border border-white/20 inline-flex items-center gap-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(1.08);
                    setScreenStyle('skyclient');
                    setVanillaNotice(null);
                  }}
                  style={
                    screenStyle === 'skyclient'
                      ? {
                          backgroundColor: theme.primaryBg,
                          color: theme.primaryText,
                        }
                      : undefined
                  }
                  className={`h-full px-2.5 rounded-md text-xs font-display font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    screenStyle === 'skyclient'
                      ? ''
                      : 'text-zinc-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  Sky Client
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(0.95);
                    setScreenStyle('vanilla');
                    setVanillaNotice(null);
                  }}
                  className={`h-full px-2.5 rounded-md text-xs font-display font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    screenStyle === 'vanilla'
                      ? 'bg-[#E5E5E5] text-[#111111]'
                      : 'text-zinc-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  Vanilla
                </button>
              </div>
              <button
                type="button"
                onClick={cycleScene}
                title="Switch Panorama Backdrop"
                className="h-9 px-3 rounded-lg bg-[#09090C]/85 border border-white/15 hover:border-white/35 text-xs font-medium text-zinc-200 inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" style={{ color: theme.accentHex }} />
                <span className="hidden sm:inline">{currentScene.name}</span>
              </button>

              {screenStyle === 'skyclient' && (
                <>
                  <button
                    type="button"
                    onClick={cycleAccent}
                    title="Cycle Theme Accent (Yellow / Red / White)"
                    className="h-9 px-3 rounded-lg bg-[#09090C]/85 border border-white/15 hover:border-white/35 text-xs font-medium text-zinc-200 inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <span
                      style={{ backgroundColor: theme.accentHex }}
                      className="w-2.5 h-2.5 rounded-sm border border-black/40 shrink-0"
                    />
                    <span className="hidden md:inline">{theme.label}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playClickSfx(1.05);
                      setRainEnabled((r) => !r);
                    }}
                    aria-label="Toggle Ambient Rain"
                    title={rainEnabled ? 'Disable Rain Atmosphere' : 'Enable Rain Atmosphere'}
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                      rainEnabled
                        ? 'bg-[#09090C]/90 border-white/30 text-white'
                        : 'bg-[#09090C]/70 border-white/12 text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    <CloudRain className="w-4 h-4" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setSfxEnabled((s) => !s)}
                aria-label="Toggle Click Sounds"
                title={sfxEnabled ? 'Mute UI Click SFX' : 'Enable UI Click SFX'}
                className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                  sfxEnabled
                    ? 'bg-[#09090C]/90 border-white/30 text-white'
                    : 'bg-[#09090C]/70 border-white/12 text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  playClickSfx(0.9);
                  setCleanShowcase(true);
                }}
                aria-label="Hide Title Screen UI"
                title="Inspect Panorama Only"
                className="w-9 h-9 rounded-lg bg-[#09090C]/85 border border-white/15 hover:border-white/35 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <EyeOff className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Center Minecraft Title Lockup & Menu Buttons */}
          {screenStyle === 'vanilla' ? (
            <main className="flex-1 flex flex-col items-center justify-center my-auto py-4">
              {/* Classic Vanilla Blocky Wordmark + Splash Text */}
              <div className="relative flex flex-col items-center text-center mb-10 sm:mb-12">
                <div className="relative px-4">
                  <h1
                    style={{
                      textShadow: '0 4px 0 #3F3F3F, 0 8px 0 rgba(0,0,0,0.65)',
                    }}
                    className="font-mono font-black uppercase tracking-[0.14em] text-4xl sm:text-6xl md:text-[64px] leading-none text-[#E4E4E4]"
                  >
                    MINECRAFT
                  </h1>
                  <p
                    style={{ textShadow: '0 2px 0 rgba(0,0,0,0.85)' }}
                    className="mt-1.5 font-mono font-bold uppercase tracking-[0.38em] text-xs sm:text-sm text-[#CFCFCF]"
                  >
                    Java Edition
                  </p>
                  <button
                    type="button"
                    onClick={cycleSplash}
                    title="Click to cycle splash text"
                    style={{ textShadow: '2px 2px 0 #3F3F00' }}
                    className="hidden sm:block absolute -bottom-1 -right-8 md:-right-16 -rotate-[18deg] font-mono font-bold text-sm md:text-[15px] text-[#FFFF55] hover:scale-105 active:scale-95 transition-transform cursor-pointer whitespace-nowrap"
                  >
                    {SPLASH_LINES[splashIndex]}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={cycleSplash}
                  style={{ textShadow: '2px 2px 0 #3F3F00' }}
                  className="sm:hidden mt-3 font-mono font-bold text-xs text-[#FFFF55] cursor-pointer whitespace-nowrap"
                >
                  {SPLASH_LINES[splashIndex]}
                </button>
              </div>

              {/* Authentic Vanilla Beveled Stone Button Stack */}
              <nav
                aria-label="Vanilla Minecraft Title Screen Navigation"
                className="w-full max-w-[400px] flex flex-col gap-2"
              >
                <button
                  type="button"
                  onClick={() => openScreen('singleplayer')}
                  className="w-full h-10 bg-[#737373] hover:bg-[#5E709E] border-2 border-t-[#A8A8A8] border-l-[#A8A8A8] border-r-[#3A3A3A] border-b-[#3A3A3A] hover:border-t-[#8DA4DC] hover:border-l-[#8DA4DC] hover:border-r-[#2B3754] hover:border-b-[#2B3754] outline outline-2 outline-black text-white font-mono text-sm [text-shadow:2px_2px_0_#383838] cursor-pointer transition-colors whitespace-nowrap"
                >
                  Singleplayer
                </button>

                <button
                  type="button"
                  onClick={() => openScreen('multiplayer')}
                  className="w-full h-10 bg-[#737373] hover:bg-[#5E709E] border-2 border-t-[#A8A8A8] border-l-[#A8A8A8] border-r-[#3A3A3A] border-b-[#3A3A3A] hover:border-t-[#8DA4DC] hover:border-l-[#8DA4DC] hover:border-r-[#2B3754] hover:border-b-[#2B3754] outline outline-2 outline-black text-white font-mono text-sm [text-shadow:2px_2px_0_#383838] cursor-pointer transition-colors whitespace-nowrap"
                >
                  Multiplayer
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(0.95);
                    setVanillaNotice('Minecraft Realms preview is disabled in offline mode.');
                  }}
                  className="w-full h-10 bg-[#737373] hover:bg-[#5E709E] border-2 border-t-[#A8A8A8] border-l-[#A8A8A8] border-r-[#3A3A3A] border-b-[#3A3A3A] hover:border-t-[#8DA4DC] hover:border-l-[#8DA4DC] hover:border-r-[#2B3754] hover:border-b-[#2B3754] outline outline-2 outline-black text-white font-mono text-sm [text-shadow:2px_2px_0_#383838] cursor-pointer transition-colors whitespace-nowrap"
                >
                  Minecraft Realms
                </button>

                <div className="pt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openScreen('options')}
                    aria-label="Language"
                    title="Language & Display Options"
                    className="w-10 h-10 shrink-0 bg-[#737373] hover:bg-[#5E709E] border-2 border-t-[#A8A8A8] border-l-[#A8A8A8] border-r-[#3A3A3A] border-b-[#3A3A3A] hover:border-t-[#8DA4DC] hover:border-l-[#8DA4DC] hover:border-r-[#2B3754] hover:border-b-[#2B3754] outline outline-2 outline-black text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Globe className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openScreen('options')}
                    className="flex-1 h-10 bg-[#737373] hover:bg-[#5E709E] border-2 border-t-[#A8A8A8] border-l-[#A8A8A8] border-r-[#3A3A3A] border-b-[#3A3A3A] hover:border-t-[#8DA4DC] hover:border-l-[#8DA4DC] hover:border-r-[#2B3754] hover:border-b-[#2B3754] outline outline-2 outline-black text-white font-mono text-sm [text-shadow:2px_2px_0_#383838] cursor-pointer transition-colors whitespace-nowrap"
                  >
                    Options...
                  </button>

                  <button
                    type="button"
                    onClick={() => openScreen('quit')}
                    className="flex-1 h-10 bg-[#737373] hover:bg-[#5E709E] border-2 border-t-[#A8A8A8] border-l-[#A8A8A8] border-r-[#3A3A3A] border-b-[#3A3A3A] hover:border-t-[#8DA4DC] hover:border-l-[#8DA4DC] hover:border-r-[#2B3754] hover:border-b-[#2B3754] outline outline-2 outline-black text-white font-mono text-sm [text-shadow:2px_2px_0_#383838] cursor-pointer transition-colors whitespace-nowrap"
                  >
                    Quit Game
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playClickSfx(1.1);
                      setScreenStyle('skyclient');
                      setVanillaNotice(null);
                    }}
                    aria-label="Switch to Sky Client Title Screen"
                    title="Switch to Sky Client Title Screen"
                    className="w-10 h-10 shrink-0 bg-[#737373] hover:bg-[#5E709E] border-2 border-t-[#A8A8A8] border-l-[#A8A8A8] border-r-[#3A3A3A] border-b-[#3A3A3A] hover:border-t-[#8DA4DC] hover:border-l-[#8DA4DC] hover:border-r-[#2B3754] hover:border-b-[#2B3754] outline outline-2 outline-black text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Layers className="w-4 h-4" />
                  </button>
                </div>

                {vanillaNotice && (
                  <p className="mt-2 text-center text-xs font-mono text-white bg-black/65 border border-white/20 px-3 py-1.5">
                    {vanillaNotice}
                  </p>
                )}
              </nav>
            </main>
          ) : (
            <main className="flex-1 flex flex-col items-center justify-center my-auto py-4">
              {/* Title Emblem + Splash Text */}
              <div className="relative flex flex-col items-center text-center mb-8 sm:mb-10">
                <div className="relative inline-flex items-center gap-4 sm:gap-5 px-5 py-3">
                  {/* Architectural Obsidian Crest Frame */}
                  <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#09090C] border border-white/20 flex items-center justify-center shadow-2xl shrink-0">
                    <span
                      style={{ backgroundColor: theme.accentHex }}
                      className="absolute -top-px left-3 right-3 h-[2px] rounded-full"
                    />
                    <img
                      src="/sky-crest.png"
                      alt="Sky Client Crest"
                      className="w-9 h-9 sm:w-11 sm:h-11 object-contain"
                    />
                  </div>

                  {/* Bold Architectural Title Wordmark */}
                  <div className="text-left">
                    <h1 className="font-display font-black uppercase tracking-[0.07em] text-3xl sm:text-5xl md:text-[54px] leading-none text-white drop-shadow-[0_6px_18px_rgba(0,0,0,0.9)]">
                      SKY <span style={{ color: theme.accentHex }}>CLIENT</span>
                    </h1>
                    <p className="mt-2 font-mono text-[11px] sm:text-xs tracking-[0.14em] uppercase text-zinc-300/90 tabular-nums">
                      Minecraft 1.21.11 · Fabric Loader · {enabledModCount}/{mods.length} Modules
                    </p>
                  </div>

                  {/* Classic Tilted Minecraft Splash Text (Clickable) */}
                  <button
                    type="button"
                    onClick={cycleSplash}
                    title="Click to cycle splash text"
                    className="hidden sm:block absolute -top-3 -right-8 md:-right-14 -rotate-6 px-2 py-0.5 font-display font-extrabold text-xs md:text-sm tracking-tight text-[#FACC15] drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)] hover:scale-105 active:scale-95 transition-transform cursor-pointer whitespace-nowrap"
                  >
                    {SPLASH_LINES[splashIndex]}
                  </button>
                </div>

                {/* Mobile Splash Text Fallback */}
                <button
                  type="button"
                  onClick={cycleSplash}
                  className="sm:hidden mt-1 font-display font-extrabold text-xs text-[#FACC15] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] cursor-pointer whitespace-nowrap"
                >
                  {SPLASH_LINES[splashIndex]}
                </button>
              </div>

              {/* Tactile Minecraft Title Menu Stack */}
              <nav
                aria-label="Minecraft Title Screen Navigation"
                className="w-full max-w-[380px] flex flex-col gap-2.5"
              >
                {/* Primary CTA: Singleplayer */}
                <button
                  type="button"
                  onClick={() => openScreen('singleplayer')}
                  style={{
                    backgroundColor: theme.primaryBg,
                    color: theme.primaryText,
                    borderColor: theme.primaryBorder,
                  }}
                  className="group relative w-full h-12 px-4 rounded-xl border font-display font-extrabold text-[15px] tracking-tight flex items-center justify-between shadow-[0_14px_30px_-10px_rgba(0,0,0,0.85)] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer whitespace-nowrap"
                >
                  <span className="inline-flex items-center gap-3">
                    <Gamepad2 className="w-4.5 h-4.5 shrink-0" />
                    Singleplayer
                  </span>
                  <span className="text-[11px] font-mono font-bold opacity-75 tabular-nums">
                    {worlds.length} Worlds
                  </span>
                </button>

                {/* Secondary High-Contrast CTA: Multiplayer */}
                <button
                  type="button"
                  onClick={() => openScreen('multiplayer')}
                  className="group w-full h-12 px-4 rounded-xl bg-[#09090C]/92 border border-white/25 hover:border-white/55 hover:bg-[#121218] text-white font-display font-bold text-[15px] tracking-tight flex items-center justify-between shadow-[0_12px_28px_-12px_rgba(0,0,0,0.9)] transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer whitespace-nowrap"
                >
                  <span className="inline-flex items-center gap-3">
                    <Globe className="w-4.5 h-4.5 text-white shrink-0" />
                    Multiplayer
                  </span>
                  <span className="text-[11px] font-mono text-zinc-400 group-hover:text-zinc-200 tabular-nums">
                    {totalPlayersOnline.toLocaleString()} Online
                  </span>
                </button>

                {/* Sky Client Mods Quick Access */}
                <button
                  type="button"
                  onClick={() => openScreen('mods')}
                  className="group w-full h-11 px-4 rounded-xl bg-[#09090C]/88 border border-white/15 hover:border-white/40 hover:bg-[#121218] text-white font-display font-semibold text-sm flex items-center justify-between transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer whitespace-nowrap"
                >
                  <span className="inline-flex items-center gap-3">
                    <Layers className="w-4 h-4 shrink-0" style={{ color: theme.accentHex }} />
                    Sky Client Mods
                  </span>
                  <span
                    style={{ color: theme.accentHex }}
                    className="text-[11px] font-mono font-semibold tabular-nums"
                  >
                    {enabledModCount} Enabled
                  </span>
                </button>

                {/* Two-Column Action Row: Wardrobe & Options */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => openScreen('wardrobe')}
                    className="h-11 px-3.5 rounded-xl bg-[#09090C]/88 border border-white/15 hover:border-white/40 hover:bg-[#121218] text-zinc-100 font-display font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer whitespace-nowrap"
                  >
                    <Shirt className="w-4 h-4 text-zinc-300 shrink-0" />
                    Wardrobe
                  </button>

                  <button
                    type="button"
                    onClick={() => openScreen('options')}
                    className="h-11 px-3.5 rounded-xl bg-[#09090C]/88 border border-white/15 hover:border-white/40 hover:bg-[#121218] text-zinc-100 font-display font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-zinc-300 shrink-0" />
                    Options...
                  </button>
                </div>

                {/* Bottom Utility Row: Quick Reconnect + Crimson Quit Game */}
                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      startLaunchSimulation(
                        'server',
                        'Sky Client Official Network',
                        'play.skyclient.cyou',
                      )
                    }
                    className="flex-1 h-10 px-3.5 rounded-xl bg-[#09090C]/82 border border-white/14 hover:border-white/35 hover:bg-[#14141A] text-xs font-medium text-zinc-200 inline-flex items-center justify-between transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <Wifi className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accentHex }} />
                      <span className="truncate">Quick Join: play.skyclient.cyou</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openScreen('quit')}
                    className="h-10 px-4 rounded-xl bg-[#DC2626] hover:bg-[#EF4444] border border-[#B91C1C] text-white font-display font-bold text-xs inline-flex items-center justify-center gap-2 transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Power className="w-3.5 h-3.5 shrink-0" />
                    Quit Game
                  </button>
                </div>
              </nav>
            </main>
          )}

          {/* Bottom Authentic Minecraft Footer (Unboxed Plain Text) */}
          <footer className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] sm:text-xs font-mono">
            {screenStyle === 'vanilla' ? (
              <div className="text-white [text-shadow:1px_1px_0_#383838] tabular-nums">
                Minecraft 1.21.11 / Fabric (Modded)
              </div>
            ) : (
              <div className="flex items-center gap-2 text-zinc-400/90 tabular-nums">
                <span className="text-zinc-200 font-semibold">Sky Client 1.0.15</span>
                <span>·</span>
                <span>Minecraft 1.21.11 / Fabric</span>
              </div>
            )}
            <div
              className={
                screenStyle === 'vanilla'
                  ? 'text-white [text-shadow:1px_1px_0_#383838]'
                  : 'text-zinc-400'
              }
            >
              Copyright Mojang AB. Do not distribute!
            </div>
          </footer>
        </div>
      )}

      {/* =====================================================================
          INTERACTIVE SUB-SCREENS (Singleplayer, Multiplayer, Mods, Wardrobe, Options, Quit)
         ===================================================================== */}
      {activeScreen !== 'title' && !cleanShowcase && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-20 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
        >
          {/* 1. SINGLEPLAYER WORLDS SCREEN */}
          {activeScreen === 'singleplayer' && (
            <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#09090C] border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-white/12 flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">Select World</h2>
                  <p className="text-xs text-zinc-400">Singleplayer saves on Fabric 1.21.11</p>
                </div>
                <button
                  type="button"
                  onClick={() => openScreen('title')}
                  className="w-8 h-8 rounded-lg bg-[#14141A] border border-white/15 hover:border-white/40 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-6 pt-4 pb-3 flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={worldSearch}
                    onChange={(e) => setWorldSearch(e.target.value)}
                    placeholder="Filter worlds by name, mode, or seed..."
                    className="w-full h-10 pl-10 pr-3 rounded-lg bg-[#111116] border border-white/12 focus:border-white/35 outline-none text-sm text-white placeholder:text-zinc-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(1.08);
                    setCreatingWorld((c) => !c);
                  }}
                  style={{
                    backgroundColor: theme.primaryBg,
                    color: theme.primaryText,
                    borderColor: theme.primaryBorder,
                  }}
                  className="h-10 px-4 rounded-lg border font-display font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Create New World
                </button>
              </div>

              {creatingWorld && (
                <form
                  onSubmit={handleCreateWorld}
                  className="mx-6 mb-3 p-4 rounded-xl bg-[#111116] border border-white/15 flex flex-col sm:flex-row items-end gap-3"
                >
                  <div className="w-full sm:flex-1">
                    <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                      World Name
                    </label>
                    <input
                      type="text"
                      value={newWorldName}
                      onChange={(e) => setNewWorldName(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-black border border-white/15 text-sm text-white outline-none focus:border-white/40"
                    />
                  </div>
                  <div className="w-full sm:w-40">
                    <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                      Game Mode
                    </label>
                    <select
                      value={newWorldMode}
                      onChange={(e) => setNewWorldMode(e.target.value as WorldEntry['mode'])}
                      className="w-full h-9 px-2.5 rounded-lg bg-black border border-white/15 text-sm text-white outline-none"
                    >
                      <option value="Survival">Survival</option>
                      <option value="Creative">Creative</option>
                      <option value="Hardcore">Hardcore</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-lg bg-white text-black font-display font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    Save World
                  </button>
                </form>
              )}

              <div className="flex-1 overflow-y-auto px-6 py-2 space-y-2">
                {filteredWorlds.map((world) => {
                  const isSelected = world.id === selectedWorld?.id;
                  return (
                    <div
                      key={world.id}
                      onClick={() => {
                        playClickSfx(1.02);
                        setSelectedWorldId(world.id);
                      }}
                      onDoubleClick={() =>
                        startLaunchSimulation('world', world.name, `${world.mode} · Seed ${world.seed}`)
                      }
                      style={{
                        borderColor: isSelected ? theme.accentHex : 'rgba(255,255,255,0.1)',
                      }}
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#14141B]' : 'bg-[#0E0E13] hover:bg-[#121218]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-lg bg-black border border-white/15 flex items-center justify-center shrink-0">
                          <FolderOpen
                            className="w-5 h-5"
                            style={{ color: isSelected ? theme.accentHex : '#A1A1AA' }}
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display font-bold text-sm text-white truncate">
                            {world.name}
                          </h3>
                          <p className="text-xs text-zinc-400 font-mono truncate tabular-nums mt-0.5">
                            {world.mode} · {world.version} · {world.sizeMb} MB
                          </p>
                          <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                            Last played {world.lastPlayed} · Seed {world.seed}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startLaunchSimulation(
                            'world',
                            world.name,
                            `${world.mode} · Seed ${world.seed}`,
                          );
                        }}
                        className="h-9 px-3.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Play
                      </button>
                    </div>
                  );
                })}
                {filteredWorlds.length === 0 && (
                  <div className="py-10 text-center text-sm text-zinc-500">
                    No worlds match "{worldSearch}".
                  </div>
                )}
              </div>

              <div className="px-6 py-4 border-t border-white/12 bg-[#060608] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={!selectedWorld || worlds.length <= 1}
                  onClick={() => {
                    if (!selectedWorld || worlds.length <= 1) return;
                    playClickSfx(0.8);
                    const remaining = worlds.filter((w) => w.id !== selectedWorld.id);
                    setWorlds(remaining);
                    setSelectedWorldId(remaining[0].id);
                  }}
                  className="h-10 px-4 rounded-lg bg-[#14141A] border border-white/12 hover:border-red-500/60 hover:text-red-400 disabled:opacity-40 text-xs font-semibold text-zinc-300 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete World
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => openScreen('title')}
                    className="h-10 px-4 rounded-lg bg-[#14141A] border border-white/15 hover:border-white/35 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={!selectedWorld}
                    onClick={() => {
                      if (!selectedWorld) return;
                      startLaunchSimulation(
                        'world',
                        selectedWorld.name,
                        `${selectedWorld.mode} · Seed ${selectedWorld.seed}`,
                      );
                    }}
                    style={{
                      backgroundColor: theme.primaryBg,
                      color: theme.primaryText,
                      borderColor: theme.primaryBorder,
                    }}
                    className="h-10 px-5 rounded-lg border font-display font-bold text-xs inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Play Selected World
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2. MULTIPLAYER SERVERS SCREEN */}
          {activeScreen === 'multiplayer' && (
            <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#09090C] border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-white/12 flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">Play Multiplayer</h2>
                  <p className="text-xs text-zinc-400 tabular-nums">
                    {servers.length} saved servers · {totalPlayersOnline.toLocaleString()} players online
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openScreen('title')}
                  className="w-8 h-8 rounded-lg bg-[#14141A] border border-white/15 hover:border-white/40 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-6 pt-4 pb-3 flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={serverSearch}
                    onChange={(e) => setServerSearch(e.target.value)}
                    placeholder="Search servers..."
                    className="w-full h-10 pl-10 pr-3 rounded-lg bg-[#111116] border border-white/12 focus:border-white/35 outline-none text-sm text-white placeholder:text-zinc-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(1.05);
                    setDirectConnectOpen((v) => !v);
                    setAddingServer(false);
                  }}
                  className="h-10 px-3.5 rounded-lg bg-[#14141A] border border-white/15 hover:border-white/35 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  Direct Connection
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(1.05);
                    setAddingServer((v) => !v);
                    setDirectConnectOpen(false);
                  }}
                  style={{
                    backgroundColor: theme.primaryBg,
                    color: theme.primaryText,
                    borderColor: theme.primaryBorder,
                  }}
                  className="h-10 px-3.5 rounded-lg border font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Server
                </button>
                <button
                  type="button"
                  onClick={refreshServerPings}
                  aria-label="Refresh Server Pings"
                  className="w-10 h-10 rounded-lg bg-[#14141A] border border-white/15 hover:border-white/35 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              {directConnectOpen && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!directIp.trim()) return;
                    startLaunchSimulation('server', 'Direct Connection', directIp.trim());
                  }}
                  className="mx-6 mb-3 p-4 rounded-xl bg-[#111116] border border-white/15 flex flex-col sm:flex-row items-end gap-3"
                >
                  <div className="w-full sm:flex-1">
                    <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                      Server Address
                    </label>
                    <input
                      type="text"
                      value={directIp}
                      onChange={(e) => setDirectIp(e.target.value)}
                      placeholder="play.example.net"
                      className="w-full h-9 px-3 rounded-lg bg-black border border-white/15 text-sm text-white font-mono outline-none focus:border-white/40"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-lg bg-white text-black font-display font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    Join Server
                  </button>
                </form>
              )}

              {addingServer && (
                <form
                  onSubmit={handleAddServer}
                  className="mx-6 mb-3 p-4 rounded-xl bg-[#111116] border border-white/15 flex flex-col sm:flex-row items-end gap-3"
                >
                  <div className="w-full sm:w-44">
                    <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                      Server Name
                    </label>
                    <input
                      type="text"
                      value={newServerName}
                      onChange={(e) => setNewServerName(e.target.value)}
                      placeholder="My SMP"
                      className="w-full h-9 px-3 rounded-lg bg-black border border-white/15 text-sm text-white outline-none"
                    />
                  </div>
                  <div className="w-full sm:flex-1">
                    <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                      Server IP
                    </label>
                    <input
                      type="text"
                      value={newServerIp}
                      onChange={(e) => setNewServerIp(e.target.value)}
                      placeholder="play.skyclient.cyou"
                      className="w-full h-9 px-3 rounded-lg bg-black border border-white/15 text-sm text-white font-mono outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-lg bg-white text-black font-display font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    Save
                  </button>
                </form>
              )}

              <div className="flex-1 overflow-y-auto px-6 py-2 space-y-2">
                {filteredServers.map((srv) => {
                  const isSelected = srv.id === selectedServer?.id;
                  return (
                    <div
                      key={srv.id}
                      onClick={() => {
                        playClickSfx(1.02);
                        setSelectedServerId(srv.id);
                      }}
                      onDoubleClick={() =>
                        startLaunchSimulation('server', srv.name, srv.address)
                      }
                      style={{
                        borderColor: isSelected ? theme.accentHex : 'rgba(255,255,255,0.1)',
                      }}
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#14141B]' : 'bg-[#0E0E13] hover:bg-[#121218]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-lg bg-black border border-white/15 flex items-center justify-center shrink-0">
                          <Server
                            className="w-5 h-5"
                            style={{ color: srv.featured ? theme.accentHex : '#A1A1AA' }}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-display font-bold text-sm text-white truncate">
                              {srv.name}
                            </h3>
                            <span className="font-mono text-[11px] text-zinc-500 truncate">
                              {srv.address}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-300 truncate mt-0.5">{srv.motdTop}</p>
                          <p className="text-[11px] text-zinc-500 truncate">{srv.motdBottom}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <span className="font-mono text-xs text-zinc-200 tabular-nums">
                              {srv.playersOnline}/{srv.playersMax}
                            </span>
                            <PingSignalBars pingMs={srv.pingMs} />
                          </div>
                          <span className="block font-mono text-[11px] text-zinc-500 tabular-nums mt-0.5">
                            {srv.pingMs} ms · {srv.version}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startLaunchSimulation('server', srv.name, srv.address);
                          }}
                          className="h-9 px-3.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-display font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Join
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="px-6 py-4 border-t border-white/12 bg-[#060608] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => openScreen('title')}
                  className="h-10 px-4 rounded-lg bg-[#14141A] border border-white/15 hover:border-white/35 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedServer}
                  onClick={() => {
                    if (!selectedServer) return;
                    startLaunchSimulation('server', selectedServer.name, selectedServer.address);
                  }}
                  style={{
                    backgroundColor: theme.primaryBg,
                    color: theme.primaryText,
                    borderColor: theme.primaryBorder,
                  }}
                  className="h-10 px-5 rounded-lg border font-display font-bold text-xs inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Wifi className="w-3.5 h-3.5" />
                  Join Selected Server
                </button>
              </div>
            </div>
          )}

          {/* 3. SKY CLIENT MODS QUICK MENU */}
          {activeScreen === 'mods' && (
            <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#09090C] border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-white/12 flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">Sky Client Modules</h2>
                  <p className="text-xs text-zinc-400 tabular-nums">
                    {enabledModCount} of {mods.length} pre-launch modules active
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openScreen('title')}
                  className="w-8 h-8 rounded-lg bg-[#14141A] border border-white/15 hover:border-white/40 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-6 pt-4 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {(['ALL', 'HUD', 'PVP', 'VISUALS'] as ModCategory[]).map((cat) => {
                    const active = modCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          playClickSfx(1.05);
                          setModCategory(cat);
                        }}
                        style={
                          active
                            ? {
                                backgroundColor: theme.primaryBg,
                                color: theme.primaryText,
                                borderColor: theme.primaryBorder,
                              }
                            : undefined
                        }
                        className={`h-8 px-3 rounded-lg border text-xs font-display font-bold cursor-pointer whitespace-nowrap transition-colors ${
                          active
                            ? ''
                            : 'bg-[#14141A] border-white/12 text-zinc-300 hover:border-white/30'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full sm:w-60">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={modSearch}
                    onChange={(e) => setModSearch(e.target.value)}
                    placeholder="Filter modules..."
                    className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#111116] border border-white/12 focus:border-white/35 outline-none text-xs text-white placeholder:text-zinc-500"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredMods.map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => {
                      playClickSfx(mod.enabled ? 0.9 : 1.15);
                      setMods((prev) =>
                        prev.map((m) => (m.id === mod.id ? { ...m, enabled: !m.enabled } : m)),
                      );
                    }}
                    style={{
                      borderColor: mod.enabled ? theme.ringHex : 'rgba(255,255,255,0.1)',
                    }}
                    className="p-4 rounded-xl bg-[#0E0E13] hover:bg-[#14141B] border text-left flex flex-col justify-between gap-3 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                          {mod.category}
                        </span>
                        <h3 className="font-display font-bold text-sm text-white mt-0.5">
                          {mod.name}
                        </h3>
                      </div>

                      <span
                        style={{
                          backgroundColor: mod.enabled ? theme.primaryBg : '#18181F',
                          color: mod.enabled ? theme.primaryText : '#71717A',
                        }}
                        className="px-2.5 py-1 rounded-md text-[11px] font-mono font-bold uppercase shrink-0"
                      >
                        {mod.enabled ? 'ON' : 'OFF'}
                      </span>
                    </div>

                    <p className="text-xs text-zinc-400 leading-relaxed">{mod.summary}</p>
                  </button>
                ))}
              </div>

              <div className="px-6 py-4 border-t border-white/12 bg-[#060608] flex items-center justify-between">
                <span className="text-xs text-zinc-500">
                  Press <span className="font-mono text-zinc-300">RShift</span> in-game to edit HUD layout
                </span>
                <button
                  type="button"
                  onClick={() => openScreen('title')}
                  className="h-9 px-4 rounded-lg bg-white text-black font-display font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {/* 4. WARDROBE & ACCOUNT SWITCHER */}
          {activeScreen === 'wardrobe' && (
            <div className="w-full max-w-2xl bg-[#09090C] border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-white/12 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Wardrobe & Account
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Switch active profile and preview Sky Client cloaks
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openScreen('title')}
                  className="w-8 h-8 rounded-lg bg-[#14141A] border border-white/15 hover:border-white/40 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Left Column: Account & Cloak Controls */}
                <div className="space-y-5">
                  <div>
                    <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2.5">
                      Signed Accounts
                    </h3>
                    <div className="space-y-2">
                      {PROFILES.map((profile) => {
                        const isSelected = profile.id === activeProfile.id;
                        return (
                          <button
                            key={profile.id}
                            type="button"
                            onClick={() => {
                              playClickSfx(1.08);
                              setActiveProfileId(profile.id);
                            }}
                            style={{
                              borderColor: isSelected ? theme.accentHex : 'rgba(255,255,255,0.1)',
                            }}
                            className="w-full p-3 rounded-xl bg-[#0E0E13] hover:bg-[#14141B] border flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="flex items-center gap-3">
                              <BlockyPlayerAvatar profile={profile} size={32} />
                              <div className="text-left">
                                <div className="font-display font-bold text-sm text-white">
                                  {profile.username}
                                </div>
                                <div className="text-[11px] text-zinc-400">{profile.accountType}</div>
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="w-4 h-4" style={{ color: theme.accentHex }} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2.5">
                      Sky Client Cloak
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {CLOAKS.map((cloak) => {
                        const active = cloak.id === activeCloak.id;
                        return (
                          <button
                            key={cloak.id}
                            type="button"
                            onClick={() => {
                              playClickSfx(1.1);
                              setActiveCloakId(cloak.id);
                            }}
                            style={{
                              borderColor: active ? theme.accentHex : 'rgba(255,255,255,0.12)',
                            }}
                            className="p-2.5 rounded-lg bg-[#0E0E13] border text-left flex items-center gap-2.5 cursor-pointer"
                          >
                            <span
                              style={{
                                backgroundColor: cloak.primary,
                                borderColor: cloak.border,
                              }}
                              className="w-4 h-6 rounded-sm border shrink-0"
                            />
                            <span className="text-xs font-medium text-white truncate">
                              {cloak.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right Column: Clean Geometric Skin + Cloak Preview */}
                <div className="rounded-xl bg-[#050507] border border-white/12 p-5 flex flex-col items-center justify-between">
                  <div className="w-full flex items-center justify-between text-xs text-zinc-400 font-mono">
                    <span>{activeProfile.username}</span>
                    <span>{activeCloak.name}</span>
                  </div>

                  <div className="my-6 flex items-center justify-center gap-6">
                    {/* Crisp Geometric Minecraft Character Silhouette */}
                    <div className="flex flex-col items-center">
                      <BlockyPlayerAvatar profile={activeProfile} size={48} />
                      <div
                        style={{ backgroundColor: activeProfile.skinPrimary }}
                        className="w-12 h-16 mt-1 rounded-sm border border-white/20 flex flex-col items-center justify-center"
                      >
                        <span
                          style={{ backgroundColor: activeProfile.skinAccent }}
                          className="w-6 h-1.5 rounded-full"
                        />
                      </div>
                      <div className="flex gap-1 mt-1">
                        <div className="w-5.5 h-12 bg-[#141418] border border-white/15 rounded-sm" />
                        <div className="w-5.5 h-12 bg-[#141418] border border-white/15 rounded-sm" />
                      </div>
                    </div>

                    {/* Cloak Swatch Card */}
                    {activeCloak.id !== 'none' && (
                      <div
                        style={{
                          backgroundColor: activeCloak.primary,
                          borderColor: activeCloak.border,
                        }}
                        className="w-16 h-28 rounded-lg border-2 flex flex-col items-center justify-center shadow-lg"
                      >
                        <img
                          src="/sky-crest.png"
                          alt=""
                          className="w-8 h-8 object-contain opacity-95"
                        />
                        <span
                          style={{ backgroundColor: activeCloak.emblem }}
                          className="w-6 h-0.5 mt-3 rounded-full"
                        />
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openScreen('title')}
                    style={{
                      backgroundColor: theme.primaryBg,
                      color: theme.primaryText,
                      borderColor: theme.primaryBorder,
                    }}
                    className="w-full h-10 rounded-lg border font-display font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    Equip & Return to Title
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 5. OPTIONS SCREEN */}
          {activeScreen === 'options' && (
            <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#09090C] border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-white/12 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">Options</h2>
                  <p className="text-xs text-zinc-400">
                    Client display, panorama backdrop, and theme accent
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openScreen('title')}
                  className="w-8 h-8 rounded-lg bg-[#14141A] border border-white/15 hover:border-white/40 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-xl bg-[#0E0E13] border border-white/10">
                    <div className="flex justify-between text-xs mb-2">
                      <span className="font-medium text-zinc-200">Field of View (FOV)</span>
                      <span className="font-mono text-zinc-400 tabular-nums">{fov}°</span>
                    </div>
                    <input
                      type="range"
                      min={70}
                      max={110}
                      value={fov}
                      onChange={(e) => setFov(Number(e.target.value))}
                      className="w-full accent-[#FACC15] cursor-pointer"
                    />
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#0E0E13] border border-white/10">
                    <div className="flex justify-between text-xs mb-2">
                      <span className="font-medium text-zinc-200">Render Distance</span>
                      <span className="font-mono text-zinc-400 tabular-nums">
                        {renderDistance} chunks
                      </span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={32}
                      value={renderDistance}
                      onChange={(e) => setRenderDistance(Number(e.target.value))}
                      className="w-full accent-[#FACC15] cursor-pointer"
                    />
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#0E0E13] border border-white/10">
                    <div className="flex justify-between text-xs mb-2">
                      <span className="font-medium text-zinc-200">GUI Scale</span>
                      <span className="font-mono text-zinc-400 tabular-nums">{guiScale}x</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={4}
                      value={guiScale}
                      onChange={(e) => setGuiScale(Number(e.target.value))}
                      className="w-full accent-[#FACC15] cursor-pointer"
                    />
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#0E0E13] border border-white/10">
                    <div className="flex justify-between text-xs mb-2">
                      <span className="font-medium text-zinc-200">Background Scrim Dim</span>
                      <span className="font-mono text-zinc-400 tabular-nums">{scrimDim}%</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={85}
                      value={scrimDim}
                      onChange={(e) => setScrimDim(Number(e.target.value))}
                      className="w-full accent-[#FACC15] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Title Screen Style Toggle */}
                <div className="p-4 rounded-xl bg-[#0E0E13] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-display font-bold text-white">
                      Title Screen Style
                    </h3>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Switch between the custom Sky Client layout and the vanilla Minecraft menu
                    </p>
                  </div>
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-black border border-white/15 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        playClickSfx(1.08);
                        setScreenStyle('skyclient');
                        setVanillaNotice(null);
                      }}
                      style={
                        screenStyle === 'skyclient'
                          ? { backgroundColor: theme.primaryBg, color: theme.primaryText }
                          : undefined
                      }
                      className={`h-8 px-3 rounded-md text-xs font-display font-bold cursor-pointer whitespace-nowrap ${
                        screenStyle === 'skyclient' ? '' : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Sky Client
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClickSfx(0.95);
                        setScreenStyle('vanilla');
                        setVanillaNotice(null);
                      }}
                      className={`h-8 px-3 rounded-md text-xs font-display font-bold cursor-pointer whitespace-nowrap ${
                        screenStyle === 'vanilla'
                          ? 'bg-[#E5E5E5] text-[#111111]'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Vanilla
                    </button>
                  </div>
                </div>

                {/* Theme Accent Swatches */}
                <div>
                  <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2.5 flex items-center gap-2">
                    <Palette className="w-3.5 h-3.5" />
                    Primary Button Accent
                  </h3>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(['yellow', 'red', 'white'] as AccentThemeId[]).map((id) => {
                      const info = ACCENT_THEMES[id];
                      const active = accentTheme === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            playClickSfx(1.1);
                            setAccentTheme(id);
                          }}
                          style={{
                            borderColor: active ? info.accentHex : 'rgba(255,255,255,0.12)',
                          }}
                          className="h-11 px-3 rounded-xl bg-[#0E0E13] border flex items-center justify-center gap-2.5 text-xs font-display font-bold text-white cursor-pointer whitespace-nowrap"
                        >
                          <span
                            style={{ backgroundColor: info.accentHex }}
                            className="w-3.5 h-3.5 rounded-sm border border-black/40"
                          />
                          {info.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Panorama Backdrop Picker */}
                <div>
                  <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2.5 flex items-center gap-2">
                    <Monitor className="w-3.5 h-3.5" />
                    Panorama Scene
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {PANORAMA_SCENES.map((scene, idx) => {
                      const active = idx === sceneIndex;
                      return (
                        <button
                          key={scene.id}
                          type="button"
                          onClick={() => {
                            playClickSfx(1.08);
                            setSceneIndex(idx);
                          }}
                          style={{
                            borderColor: active ? theme.accentHex : 'rgba(255,255,255,0.14)',
                          }}
                          className="relative h-20 rounded-xl overflow-hidden border group cursor-pointer text-left"
                        >
                          <img
                            src={scene.src}
                            alt={scene.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-black/55 p-2.5 flex flex-col justify-end">
                            <span className="font-display font-bold text-xs text-white leading-tight">
                              {scene.name}
                            </span>
                            <span className="text-[10px] text-zinc-300 leading-tight">
                              {scene.biome}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-white/12 bg-[#060608] flex items-center justify-between">
                <span className="text-xs text-zinc-500">
                  Changes apply immediately in preview
                </span>
                <button
                  type="button"
                  onClick={() => openScreen('title')}
                  style={{
                    backgroundColor: theme.primaryBg,
                    color: theme.primaryText,
                    borderColor: theme.primaryBorder,
                  }}
                  className="h-9 px-5 rounded-lg border font-display font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {/* 6. QUIT CONFIRMATION */}
          {activeScreen === 'quit' && (
            <div className="w-full max-w-sm bg-[#09090C] border border-white/15 rounded-2xl p-6 text-center shadow-2xl">
              <div className="w-12 h-12 rounded-xl bg-[#DC2626]/15 border border-[#DC2626]/40 flex items-center justify-center mx-auto mb-4">
                <Power className="w-5 h-5 text-[#EF4444]" />
              </div>
              <h2 className="font-display text-lg font-bold text-white">Quit Sky Client?</h2>
              <p className="mt-1.5 text-xs text-zinc-400">
                Close this Minecraft Title Screen preview session.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => openScreen('title')}
                  className="h-10 rounded-lg bg-[#14141A] border border-white/15 hover:border-white/35 text-xs font-display font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(0.75);
                    setClientExited(true);
                  }}
                  className="h-10 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] border border-[#B91C1C] text-xs font-display font-bold text-white cursor-pointer whitespace-nowrap"
                >
                  Quit Game
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          SIMULATED WORLD / SERVER LAUNCH LOADING SCREEN
         ===================================================================== */}
      {connectingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-30 bg-black/92 backdrop-blur-md flex items-center justify-center p-6"
        >
          <div className="w-full max-w-md bg-[#09090C] border border-white/15 rounded-2xl p-7 text-center shadow-2xl">
            <div className="w-14 h-14 rounded-xl bg-black border border-white/20 flex items-center justify-center mx-auto mb-5">
              <img src="/sky-crest.png" alt="" className="w-9 h-9 object-contain" />
            </div>

            <p className="font-mono text-[11px] uppercase tracking-widest text-zinc-400">
              {connectingTarget.kind === 'world' ? 'Launching Singleplayer' : 'Connecting to Server'}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-white">
              {connectingTarget.title}
            </h2>
            <p className="mt-1 font-mono text-xs text-zinc-400">{connectingTarget.subtitle}</p>

            {/* Progress Bar */}
            <div className="mt-6 w-full h-2.5 rounded-full bg-[#18181F] overflow-hidden border border-white/10">
              <div
                style={{
                  width: `${connectingTarget.progress}%`,
                  backgroundColor: theme.accentHex,
                  transition: 'width 180ms ease-out',
                }}
                className="h-full rounded-full"
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between text-xs font-mono text-zinc-400">
              <span className="truncate pr-2">{connectingTarget.stage}</span>
              <span className="tabular-nums text-white font-semibold">
                {connectingTarget.progress}%
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                playClickSfx(0.9);
                setConnectingTarget(null);
              }}
              className="mt-6 w-full h-10 rounded-lg bg-[#14141A] border border-white/15 hover:border-white/35 text-xs font-display font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              {connectingTarget.progress >= 100 ? 'Return to Title Screen' : 'Cancel'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
