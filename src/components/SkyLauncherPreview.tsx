import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Compass,
  Download,
  FolderUp,
  Home,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Play,
  Plus,
  RotateCw,
  Search,
  Server,
  Settings,
  Shirt,
  SlidersHorizontal,
  Square,
  Trash2,
  User,
  X,
} from 'lucide-react';
import sceneryNight from '../assets/images/scenery_alpine_night_1798039861838.jpg';
import sceneryHorizon from '../assets/images/scenery_cloud_horizon_1798039862601.jpg';
import sceneryDusk from '../assets/images/scenery_voxel_dusk_1798039862026.jpg';
import bannerShaderDusk from '../assets/images/minecraft_shader_dusk_1798101130001.jpg';
import bannerShaderNight from '../assets/images/minecraft_shader_night_1798101128074.jpg';
import bannerValley from '../assets/images/minecraft_valley_clean_1798101446948.jpg';

type NavTab = 'home' | 'instances' | 'discover' | 'wardrobe' | 'settings';
type DiscoverFilter = 'mods' | 'resourcepacks' | 'shaders';
type LoaderFilter = 'All' | 'Fabric' | 'Vanilla';
type LaunchState = 'idle' | 'preparing' | 'running';

interface LauncherMod {
  id: string;
  name: string;
  author: string;
  category: DiscoverFilter;
  enabled: boolean;
  version: string;
  downloads: string;
  summary: string;
}

interface LauncherProfile {
  id: string;
  name: string;
  mcVersion: string;
  loader: 'Fabric' | 'Vanilla';
  ramMb: number;
  lastPlayed: string;
  includesSkyClient: boolean;
  banner: string;
  mods: LauncherMod[];
}

interface LauncherAccount {
  id: string;
  username: string;
  type: 'Microsoft' | 'Offline';
  shirtColor: string;
}

interface SkinPreset {
  id: string;
  name: string;
  model: 'Classic' | 'Slim';
  primary: string;
  trim: string;
  visor: string;
}

interface CapeOption {
  id: string;
  name: string;
  bg: string;
  crest: string;
}

interface FeaturedServer {
  id: string;
  name: string;
  address: string;
  versionHint: string;
  playersOnline: string;
  pingMs: number;
}

const BACKDROP_SCENES = [
  { id: 'night', label: 'Alpine Night', src: sceneryNight },
  { id: 'horizon', label: 'Cloud Horizon', src: sceneryHorizon },
  { id: 'dusk', label: 'Voxel Dusk', src: sceneryDusk },
] as const;

const DISCOVER_CATALOG: Omit<LauncherMod, 'enabled'>[] = [
  {
    id: 'fabric-api',
    name: 'Fabric API',
    author: 'modmuss50',
    category: 'mods',
    version: '0.114.0',
    downloads: '304.5M',
    summary: 'Core hooks and compatibility layer required by Fabric mods.',
  },
  {
    id: 'sodium',
    name: 'Sodium',
    author: 'jellysquid3',
    category: 'mods',
    version: '0.6.8',
    downloads: '267.0M',
    summary: 'Modern chunk renderer engineered for stable high frame rates.',
  },
  {
    id: 'lithium',
    name: 'Lithium',
    author: 'jellysquid3',
    category: 'mods',
    version: '0.14.2',
    downloads: '153.1M',
    summary: 'General-purpose physics and tick optimization without altering gameplay.',
  },
  {
    id: 'iris',
    name: 'Iris Shaders',
    author: 'coderbot',
    category: 'mods',
    version: '1.8.4',
    downloads: '203.9M',
    summary: 'High-speed shader pack loader fully compatible with Sodium.',
  },
  {
    id: 'entityculling',
    name: 'Entity Culling',
    author: 'tr7zw',
    category: 'mods',
    version: '1.7.2',
    downloads: '201.3M',
    summary: 'Skips rendering hidden block-entities and mobs behind walls.',
  },
  {
    id: 'ferritecore',
    name: 'FerriteCore',
    author: 'malte0811',
    category: 'mods',
    version: '7.1.0',
    downloads: '176.6M',
    summary: 'Reduces idle and world-load memory usage on 4GB RAM devices.',
  },
  {
    id: 'faithful-x32',
    name: 'Faithful 32x',
    author: 'FaithfulTeam',
    category: 'resourcepacks',
    version: '1.21.11',
    downloads: '94.2M',
    summary: 'Crisp double-resolution textures true to the vanilla silhouette.',
  },
  {
    id: 'arctic-ui',
    name: 'Nordic Slate HUD',
    author: 'SkyStudio',
    category: 'resourcepacks',
    version: '2.4.0',
    downloads: '2.1M',
    summary: 'Minimalist dark slate containers and translucent inventory overlays.',
  },
  {
    id: 'complementary-unbound',
    name: 'Complementary Unbound',
    author: 'EminGT',
    category: 'shaders',
    version: '5.4',
    downloads: '42.6M',
    summary: 'Balanced volumetric lighting and crisp water reflections.',
  },
  {
    id: 'bsl-shaders',
    name: 'BSL Shaders',
    author: 'Capttatsu',
    category: 'shaders',
    version: '8.4',
    downloads: '58.9M',
    summary: 'Warm atmospheric dusk tones tuned for lightweight GPUs.',
  },
];

const INITIAL_PROFILES: LauncherProfile[] = [
  {
    id: 'sky-client',
    name: 'Sky Client',
    mcVersion: '1.21.11',
    loader: 'Fabric',
    ramMb: 2048,
    lastPlayed: '2 hours ago',
    includesSkyClient: true,
    banner: bannerShaderNight,
    mods: [
      { ...DISCOVER_CATALOG[0], enabled: true },
      { ...DISCOVER_CATALOG[1], enabled: true },
      { ...DISCOVER_CATALOG[2], enabled: true },
      { ...DISCOVER_CATALOG[4], enabled: true },
      { ...DISCOVER_CATALOG[5], enabled: true },
    ],
  },
  {
    id: 'pvp-duels',
    name: 'Crystal PvP',
    mcVersion: '1.21.4',
    loader: 'Fabric',
    ramMb: 3072,
    lastPlayed: 'Yesterday',
    includesSkyClient: true,
    banner: bannerShaderDusk,
    mods: [
      { ...DISCOVER_CATALOG[0], enabled: true },
      { ...DISCOVER_CATALOG[1], enabled: true },
      { ...DISCOVER_CATALOG[5], enabled: true },
    ],
  },
  {
    id: 'vanilla-26',
    name: 'Vanilla 26.3',
    mcVersion: '26.3',
    loader: 'Vanilla',
    ramMb: 2048,
    lastPlayed: '3 days ago',
    includesSkyClient: false,
    banner: bannerValley,
    mods: [],
  },
];

const INITIAL_ACCOUNTS: LauncherAccount[] = [
  { id: 'acc-1', username: 'saktu', type: 'Microsoft', shirtColor: '#2563EB' },
  { id: 'acc-2', username: 'sky_tester', type: 'Offline', shirtColor: '#38BDF8' },
];

const SKIN_PRESETS: SkinPreset[] = [
  { id: 'sapphire', name: 'Sapphire Ranger', model: 'Classic', primary: '#2563EB', trim: '#0F172A', visor: '#38BDF8' },
  { id: 'glacier', name: 'Glacier Scout', model: 'Slim', primary: '#38BDF8', trim: '#1E293B', visor: '#F8FAFC' },
  { id: 'obsidian', name: 'Midnight Operative', model: 'Classic', primary: '#1E293B', trim: '#0F172A', visor: '#60A5FA' },
  { id: 'cobalt', name: 'Cobalt Vanguard', model: 'Slim', primary: '#F8FAFC', trim: '#1D4ED8', visor: '#0F172A' },
];

const CAPE_OPTIONS: CapeOption[] = [
  { id: 'none', name: 'No Cape', bg: '#1E293B', crest: '#475569' },
  { id: 'sky-cobalt', name: 'Sky Cobalt', bg: '#2563EB', crest: '#F8FAFC' },
  { id: 'glacier-ice', name: 'Glacier Crest', bg: '#0EA5E9', crest: '#0F172A' },
  { id: 'nocturne', name: 'Midnight Slate', bg: '#0F172A', crest: '#38BDF8' },
];

const FEATURED_SERVERS: FeaturedServer[] = [
  { id: 'hypixel', name: 'Hypixel Network', address: 'mc.hypixel.net', versionHint: '1.8 – 1.21', playersOnline: '41,280', pingMs: 28 },
  { id: 'minemen', name: 'Minemen Club', address: 'minemen.club', versionHint: '1.21.x', playersOnline: '3,940', pingMs: 19 },
  { id: 'pvplegacy', name: 'PvP Legacy', address: 'pvplegacy.net', versionHint: '1.21.4+', playersOnline: '2,615', pingMs: 24 },
];

const GALLERY_SHOTS = [
  {
    id: 'shot-hud',
    title: 'In-Game HUD',
    meta: '278 FPS · 4GB RAM',
    src: '/images/sky-client-ingame-hud.png',
  },
  {
    id: 'shot-menu',
    title: 'Client Module Menu',
    meta: '34 Built-in Modules',
    src: '/images/sky-client-module-menu.png?v=2',
  },
  {
    id: 'shot-editor',
    title: 'Snap-Grid HUD Layout',
    meta: 'Drag & Resize',
    src: '/images/sky-client-hud-editor.png',
  },
];

function PixelAvatar({
  username,
  primary,
  trim,
  visor,
  capeBg,
  viewBack = false,
  size = 'md',
}: {
  username: string;
  primary: string;
  trim: string;
  visor: string;
  capeBg?: string;
  viewBack?: boolean;
  size?: 'md' | 'lg';
}) {
  const scale = size === 'lg' ? 'scale-125' : 'scale-100';
  return (
    <div className={`relative flex flex-col items-center select-none ${scale}`}>
      {capeBg && capeBg !== '#1E293B' && (
        <div
          aria-hidden="true"
          className={`w-12 h-16 rounded-sm border border-white/25 transition-all ${
            viewBack
              ? 'relative z-20 -mb-14 translate-y-9 flex items-center justify-center shadow-lg'
              : 'absolute top-9 z-0 translate-y-0.5'
          }`}
          style={{ backgroundColor: capeBg }}
        >
          {viewBack && <span className="w-3 h-3 rounded-full bg-white/85" />}
        </div>
      )}

      {/* Head */}
      <div
        className="relative z-10 w-10 h-10 rounded-[4px] border border-white/20 flex flex-col items-center justify-center gap-1"
        style={{ backgroundColor: primary }}
      >
        {!viewBack && (
          <>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-[1px]" style={{ backgroundColor: visor }} />
              <span className="w-2 h-2 rounded-[1px]" style={{ backgroundColor: visor }} />
            </div>
            <span className="w-4 h-1 rounded-[1px]" style={{ backgroundColor: trim }} />
          </>
        )}
      </div>

      {/* Torso + Arms */}
      <div className="relative z-10 flex items-start gap-0.5 mt-0.5">
        <div className="w-3 h-11 rounded-[3px] border border-white/15" style={{ backgroundColor: primary }} />
        <div
          className="w-10 h-11 rounded-[3px] border border-white/20 flex items-center justify-center"
          style={{ backgroundColor: trim }}
        >
          <span className="w-3.5 h-3.5 rounded-[2px]" style={{ backgroundColor: primary }} />
        </div>
        <div className="w-3 h-11 rounded-[3px] border border-white/15" style={{ backgroundColor: primary }} />
      </div>

      {/* Legs */}
      <div className="relative z-10 flex items-center gap-0.5 mt-0.5">
        <div className="w-[19px] h-9 rounded-[3px] border border-white/15" style={{ backgroundColor: trim }} />
        <div className="w-[19px] h-9 rounded-[3px] border border-white/15" style={{ backgroundColor: trim }} />
      </div>

      <span className="mt-2 font-mono text-[11px] font-semibold text-slate-200">{username}</span>
    </div>
  );
}

export default function SkyLauncherPreview() {
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [profiles, setProfiles] = useState<LauncherProfile[]>(INITIAL_PROFILES);
  const [activeProfileId, setActiveProfileId] = useState<string>(INITIAL_PROFILES[0].id);
  const [inspectedProfileId, setInspectedProfileId] = useState<string | null>(null);
  const [launchMenuOpen, setLaunchMenuOpen] = useState<boolean>(false);

  const [accounts, setAccounts] = useState<LauncherAccount[]>(INITIAL_ACCOUNTS);
  const [activeAccountId, setActiveAccountId] = useState<string>(INITIAL_ACCOUNTS[0].id);

  const [launchState, setLaunchState] = useState<LaunchState>('idle');
  const [runningProfileId, setRunningProfileId] = useState<string | null>(null);
  const [activeServerLabel, setActiveServerLabel] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState<number>(0);

  const [instanceQuery, setInstanceQuery] = useState<string>('');
  const [loaderFilter, setLoaderFilter] = useState<LoaderFilter>('All');

  const [discoverFilter, setDiscoverFilter] = useState<DiscoverFilter>('mods');
  const [discoverQuery, setDiscoverQuery] = useState<string>('');
  const [targetProfileId, setTargetProfileId] = useState<string>(INITIAL_PROFILES[0].id);

  const [selectedSkinId, setSelectedSkinId] = useState<string>(SKIN_PRESETS[0].id);
  const [selectedCapeId, setSelectedCapeId] = useState<string>(CAPE_OPTIONS[1].id);
  const [skinModel, setSkinModel] = useState<'Classic' | 'Slim'>('Classic');
  const [avatarBackView, setAvatarBackView] = useState<boolean>(false);

  const [backdropId, setBackdropId] = useState<(typeof BACKDROP_SCENES)[number]['id']>('night');
  const [discordRpc, setDiscordRpc] = useState<boolean>(true);
  const [minimizeOnLaunch, setMinimizeOnLaunch] = useState<boolean>(false);
  const [defaultRam, setDefaultRam] = useState<number>(2048);

  const [maximized, setMaximized] = useState<boolean>(false);
  const [windowClosed, setWindowClosed] = useState<boolean>(false);
  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [addAccountOpen, setAddAccountOpen] = useState<boolean>(false);
  const [lightboxShot, setLightboxShot] = useState<(typeof GALLERY_SHOTS)[number] | null>(null);

  const [newProfileName, setNewProfileName] = useState<string>('');
  const [newProfileVersion, setNewProfileVersion] = useState<string>('1.21.11');
  const [newProfileLoader, setNewProfileLoader] = useState<'Fabric' | 'Vanilla'>('Fabric');
  const [newProfileSkyClient, setNewProfileSkyClient] = useState<boolean>(true);

  const [importName, setImportName] = useState<string>('Sky PvP Pack');
  const [importType, setImportType] = useState<'Modrinth .mrpack' | 'Prism .zip'>('Modrinth .mrpack');
  const [importIncludeSky, setImportIncludeSky] = useState<boolean>(true);

  const [newAccountName, setNewAccountName] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? profiles[0],
    [profiles, activeProfileId],
  );
  const inspectedProfile = useMemo(
    () => profiles.find((p) => p.id === inspectedProfileId) ?? null,
    [profiles, inspectedProfileId],
  );
  const targetProfile = useMemo(
    () => profiles.find((p) => p.id === targetProfileId) ?? activeProfile,
    [profiles, targetProfileId, activeProfile],
  );
  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeAccountId) ?? accounts[0],
    [accounts, activeAccountId],
  );
  const activeSkin = useMemo(
    () => SKIN_PRESETS.find((s) => s.id === selectedSkinId) ?? SKIN_PRESETS[0],
    [selectedSkinId],
  );
  const activeCape = useMemo(
    () => CAPE_OPTIONS.find((c) => c.id === selectedCapeId) ?? CAPE_OPTIONS[0],
    [selectedCapeId],
  );
  const currentBackdrop = useMemo(
    () => BACKDROP_SCENES.find((s) => s.id === backdropId) ?? BACKDROP_SCENES[0],
    [backdropId],
  );

  const notify = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (launchState !== 'running') {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [launchState]);

  const handleLaunchProfile = (profileId: string, serverName?: string) => {
    setLaunchMenuOpen(false);
    if (launchState === 'running' && runningProfileId === profileId && !serverName) {
      setLaunchState('idle');
      setRunningProfileId(null);
      setActiveServerLabel(null);
      notify('Stopped Minecraft session');
      return;
    }
    const target = profiles.find((p) => p.id === profileId) ?? activeProfile;
    setActiveProfileId(target.id);
    setRunningProfileId(target.id);
    setActiveServerLabel(serverName ?? null);
    setLaunchState('preparing');
    notify(serverName ? `Launching ${target.name} into ${serverName}...` : `Preparing ${target.name} (${target.mcVersion})...`);
    window.setTimeout(() => {
      setLaunchState((prev) => (prev === 'preparing' ? 'running' : prev));
      setToast(serverName ? `Connected to ${serverName}` : `${target.name} is now running`);
    }, 850);
  };

  const handleToggleMaximize = async () => {
    const next = !maximized;
    setMaximized(next);
    try {
      if (next && !document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if (!next && document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Safe fallback inside embedded preview iframe
    }
  };

  const handleCreateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newProfileName.trim() || `Profile ${profiles.length + 1}`;
    const created: LauncherProfile = {
      id: `prof-${Date.now()}`,
      name: clean,
      mcVersion: newProfileVersion,
      loader: newProfileLoader,
      ramMb: defaultRam,
      lastPlayed: 'Just created',
      includesSkyClient: newProfileLoader === 'Fabric' && newProfileSkyClient,
      banner: bannerValley,
      mods:
        newProfileLoader === 'Fabric'
          ? [
              { ...DISCOVER_CATALOG[0], enabled: true },
              { ...DISCOVER_CATALOG[1], enabled: true },
            ]
          : [],
    };
    setProfiles((prev) => [...prev, created]);
    setActiveProfileId(created.id);
    setTargetProfileId(created.id);
    setCreateModalOpen(false);
    setNewProfileName('');
    notify(`Created instance "${created.name}"`);
  };

  const handleImportPack = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = importName.trim() || 'Imported Modpack';
    const imported: LauncherProfile = {
      id: `imp-${Date.now()}`,
      name: clean,
      mcVersion: '1.21.11',
      loader: 'Fabric',
      ramMb: defaultRam,
      lastPlayed: 'Imported now',
      includesSkyClient: importIncludeSky,
      banner: bannerShaderDusk,
      mods: [
        { ...DISCOVER_CATALOG[0], enabled: true },
        { ...DISCOVER_CATALOG[1], enabled: true },
        { ...DISCOVER_CATALOG[2], enabled: true },
        { ...DISCOVER_CATALOG[5], enabled: true },
      ],
    };
    setProfiles((prev) => [...prev, imported]);
    setActiveProfileId(imported.id);
    setTargetProfileId(imported.id);
    setImportModalOpen(false);
    setActiveTab('instances');
    setInspectedProfileId(imported.id);
    notify(`Imported ${importType} as "${imported.name}"`);
  };

  const handleToggleInstallMod = (item: Omit<LauncherMod, 'enabled'>) => {
    const installed = targetProfile.mods.some((m) => m.id === item.id);
    setProfiles((prev) =>
      prev.map((p) => {
        if (p.id !== targetProfile.id) return p;
        return {
          ...p,
          mods: installed
            ? p.mods.filter((m) => m.id !== item.id)
            : [...p.mods, { ...item, enabled: true }],
        };
      }),
    );
    notify(
      installed
        ? `Removed ${item.name} from ${targetProfile.name}`
        : `Installed ${item.name} into ${targetProfile.name}`,
    );
  };

  const handleToggleProfileMod = (profileId: string, modId: string) => {
    setProfiles((prev) =>
      prev.map((p) =>
        p.id === profileId
          ? {
              ...p,
              mods: p.mods.map((m) => (m.id === modId ? { ...m, enabled: !m.enabled } : m)),
            }
          : p,
      ),
    );
  };

  const handleRemoveProfileMod = (profileId: string, modId: string) => {
    setProfiles((prev) =>
      prev.map((p) =>
        p.id === profileId ? { ...p, mods: p.mods.filter((m) => m.id !== modId) } : p,
      ),
    );
    notify('Removed mod from instance');
  };

  const handleDeleteProfile = (profileId: string) => {
    if (profiles.length <= 1) {
      notify('Keep at least one instance available');
      return;
    }
    const next = profiles.filter((p) => p.id !== profileId);
    setProfiles(next);
    if (activeProfileId === profileId) setActiveProfileId(next[0].id);
    if (targetProfileId === profileId) setTargetProfileId(next[0].id);
    if (inspectedProfileId === profileId) setInspectedProfileId(null);
    notify('Deleted instance');
  };

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newAccountName.trim();
    if (!clean) return;
    const created: LauncherAccount = {
      id: `acc-${Date.now()}`,
      username: clean,
      type: 'Offline',
      shirtColor: '#38BDF8',
    };
    setAccounts((prev) => [...prev, created]);
    setActiveAccountId(created.id);
    setNewAccountName('');
    setAddAccountOpen(false);
    notify(`Switched account to ${created.username}`);
  };

  const filteredInstances = useMemo(() => {
    const q = instanceQuery.trim().toLowerCase();
    return profiles.filter((prof) => {
      if (loaderFilter !== 'All' && prof.loader !== loaderFilter) return false;
      if (!q) return true;
      return prof.name.toLowerCase().includes(q) || prof.mcVersion.toLowerCase().includes(q);
    });
  }, [profiles, instanceQuery, loaderFilter]);

  const filteredDiscover = useMemo(() => {
    const q = discoverQuery.trim().toLowerCase();
    return DISCOVER_CATALOG.filter((item) => {
      if (item.category !== discoverFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [discoverFilter, discoverQuery]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const navItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'instances', label: 'Instances', icon: Layers },
    { id: 'discover', label: 'Mods & Packs', icon: Compass },
    { id: 'wardrobe', label: 'Wardrobe', icon: Shirt },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const isRunningActive = launchState === 'running' && runningProfileId === activeProfile.id;

  return (
    <div className="relative w-screen h-screen bg-[#07090e] text-slate-100 overflow-hidden select-none flex items-center justify-center">
      {windowClosed ? (
        <div className="sky-launcher-frame rounded-2xl p-7 max-w-sm w-[90%] text-center space-y-4">
          <img
            src="/sky-crest.png?v=3"
            alt="Sky Client"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-xl mx-auto border border-white/15 bg-[#121824] p-1.5"
          />
          <div className="space-y-1">
            <h1 className="font-display text-lg font-bold text-white">Sky Client Launcher</h1>
            <p className="text-xs text-slate-400">Launcher window minimized. Reopen to continue.</p>
          </div>
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setWindowClosed(false)}
              className="sky-btn-primary h-10 px-5 rounded-xl text-xs"
            >
              Reopen Launcher
            </button>
            <a href="/" className="sky-btn-secondary h-10 px-4 rounded-xl text-xs">
              Back to Site
            </a>
          </div>
        </div>
      ) : (
        <div
          className={`sky-launcher-frame flex flex-col overflow-hidden transition-[width,height,border-radius] duration-200 ${
            maximized
              ? 'w-full h-full rounded-none'
              : 'w-full h-full sm:w-[96vw] sm:h-[93vh] sm:max-w-[1280px] sm:max-h-[820px] sm:rounded-2xl'
          }`}
        >
          {/* Top Bar Contract: Brand Wordmark — 5 Horizontal Navigation Tabs — Account & Window Controls */}
          <header className="h-15 shrink-0 px-4 sm:px-6 border-b border-white/[0.08] bg-[#0a0d14] flex items-center justify-between gap-8">
            {/* Zone 1: Brand Wordmark */}
            <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
              <img
                src="/sky-crest.png?v=3"
                alt="Sky Client"
                referrerPolicy="no-referrer"
                className="w-6 h-6 object-contain"
              />
              <span className="font-display text-base font-extrabold tracking-tight text-white">
                Sky Client
              </span>
            </div>

            {/* Zone 2: Horizontal Tab Navigation (Desktop) */}
            <nav aria-label="Launcher navigation" className="hidden md:flex items-center gap-7 h-full">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      if (item.id !== 'instances') setInspectedProfileId(null);
                    }}
                    className={`relative h-full inline-flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active ? 'text-white font-semibold' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    <span>{item.label}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#38BDF8] rounded-t-full"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Primary Account Action + Window Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('wardrobe')}
                className="sky-btn-secondary h-8.5 px-3 rounded-lg text-xs"
              >
                <span
                  className="w-3.5 h-3.5 rounded-[3px] border border-white/25 shrink-0"
                  style={{ backgroundColor: activeAccount.shirtColor }}
                />
                <span className="max-w-[96px] truncate">{activeAccount.username}</span>
              </button>

              <button
                type="button"
                onClick={() => setWindowClosed(true)}
                aria-label="Minimize launcher"
                className="sky-btn-secondary w-8.5 h-8.5 rounded-lg hidden sm:inline-flex"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleToggleMaximize}
                aria-label={maximized ? 'Restore launcher size' : 'Maximize launcher'}
                className="sky-btn-secondary w-8.5 h-8.5 rounded-lg"
              >
                {maximized ? <Minimize2 className="w-3.5 h-3.5 text-[#38BDF8]" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setWindowClosed(true)}
                aria-label="Close launcher preview"
                className="sky-btn-secondary hover:!bg-red-600 hover:!border-red-500 hover:!text-white w-8.5 h-8.5 rounded-lg"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </header>

          {/* Main Workspace Viewport */}
          <main className="flex-1 min-h-0 overflow-y-auto pb-20 md:pb-8">
            {activeTab === 'home' && (
              <div className="space-y-7">
                {/* Panoramic Shader Stage (Lunar / NoRisk / LabyMod 4 Launchpad Hero) */}
                <section className="relative w-full min-h-[340px] sm:min-h-[370px] border-b border-white/[0.08] overflow-hidden flex items-center">
                  <img
                    src={currentBackdrop.src}
                    alt={`${currentBackdrop.label} shader landscape`}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-r from-[#0d1119] via-[#0d1119]/82 to-[#0d1119]/35"
                  />

                  <div className="relative z-10 w-full px-5 sm:px-8 py-8 flex flex-col md:flex-row md:items-center justify-between gap-8">
                    {/* Left Launchpad Focal Anchor */}
                    <div className="space-y-4 max-w-xl">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-300 tabular-nums">
                        <span className="text-[#38BDF8] font-semibold">
                          {isRunningActive ? 'Session active' : 'Ready to launch'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{activeProfile.loader} {activeProfile.mcVersion}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeProfile.mods.filter((m) => m.enabled).length} enabled mods</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeProfile.ramMb} MB</span>
                      </div>

                      <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-white text-balance">
                        {activeProfile.name}
                      </h1>

                      <p className="text-sm text-slate-300 max-w-md leading-relaxed">
                        {activeServerLabel && isRunningActive
                          ? `Connected directly to ${activeServerLabel} using ${activeAccount.username}.`
                          : 'Lightweight Fabric runtime tuned for clean PvP performance, low memory overhead, and instant multiplayer launches.'}
                      </p>

                      {/* Split Launch Action Bar + Quick Instance Picker */}
                      <div className="pt-2 flex flex-wrap items-center gap-3">
                        <div className="relative inline-flex items-stretch">
                          {isRunningActive ? (
                            <button
                              type="button"
                              onClick={() => handleLaunchProfile(activeProfile.id)}
                              className="sky-btn-danger h-12 px-6 rounded-l-xl text-sm tabular-nums"
                            >
                              <Square className="w-3.5 h-3.5 fill-current" />
                              <span>Stop Session · {formatTimer(elapsedSec)}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={launchState === 'preparing'}
                              onClick={() => handleLaunchProfile(activeProfile.id)}
                              className="sky-btn-primary h-12 px-7 rounded-l-xl text-sm disabled:opacity-75"
                            >
                              <Play className="w-4 h-4 fill-current" />
                              <span>
                                {launchState === 'preparing'
                                  ? 'Preparing Runtime...'
                                  : `Launch ${activeProfile.mcVersion}`}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setLaunchMenuOpen((v) => !v)}
                            aria-label="Switch launch instance"
                            className={`h-12 px-3 rounded-r-xl border-l border-white/20 flex items-center justify-center cursor-pointer transition-colors ${
                              isRunningActive
                                ? 'bg-red-700 hover:bg-red-600 text-white'
                                : 'bg-[#1d4ed8] hover:bg-[#1e40af] text-white'
                            }`}
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>

                          {launchMenuOpen && (
                            <div className="absolute left-0 top-14 z-30 w-64 rounded-xl bg-[#111723] border border-white/15 shadow-2xl py-1.5">
                              {profiles.map((prof) => {
                                const selected = prof.id === activeProfile.id;
                                return (
                                  <button
                                    key={prof.id}
                                    type="button"
                                    onClick={() => {
                                      setActiveProfileId(prof.id);
                                      setTargetProfileId(prof.id);
                                      setLaunchMenuOpen(false);
                                      notify(`Switched launch target to ${prof.name}`);
                                    }}
                                    className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-white/[0.06] cursor-pointer"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-white truncate">{prof.name}</div>
                                      <div className="text-[11px] font-mono text-slate-400">
                                        {prof.loader} {prof.mcVersion}
                                      </div>
                                    </div>
                                    {selected && <Check className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('instances');
                            setInspectedProfileId(activeProfile.id);
                          }}
                          className="sky-btn-secondary h-12 px-4 rounded-xl text-xs"
                        >
                          <SlidersHorizontal className="w-4 h-4" />
                          <span>Configure</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setImportModalOpen(true)}
                          className="sky-btn-secondary h-12 px-4 rounded-xl text-xs"
                        >
                          <FolderUp className="w-4 h-4 text-[#38BDF8]" />
                          <span>Import Pack</span>
                        </button>
                      </div>
                    </div>

                    {/* Right Horizon Character Showcase (Unboxed) */}
                    <div className="hidden md:flex flex-col items-center gap-3 pr-4 shrink-0">
                      <PixelAvatar
                        username={activeAccount.username}
                        primary={activeSkin.primary}
                        trim={activeSkin.trim}
                        visor={activeSkin.visor}
                        capeBg={activeCape.bg}
                        size="lg"
                      />
                      <button
                        type="button"
                        onClick={() => setActiveTab('wardrobe')}
                        className="mt-4 sky-btn-secondary h-8 px-3.5 rounded-lg text-[11px]"
                      >
                        Customize Skin
                      </button>
                    </div>
                  </div>
                </section>

                {/* Lower Two-Column Workspace */}
                <div className="px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-7">
                  {/* Left 7 Columns: Quick-Join Servers + Client Captures */}
                  <div className="lg:col-span-7 space-y-7">
                    {/* Direct Server Launch */}
                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="font-display text-base font-bold text-white">Direct Server Join</h2>
                          <p className="text-xs text-slate-400">Launch your active instance straight into a multiplayer network.</p>
                        </div>
                      </div>

                      <div className="sky-surface-panel rounded-xl divide-y divide-white/[0.06] overflow-hidden">
                        {FEATURED_SERVERS.map((srv) => (
                          <div
                            key={srv.id}
                            className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-lg bg-[#0b0f17] border border-white/[0.08] flex items-center justify-center shrink-0">
                                <Server className="w-4 h-4 text-[#38BDF8]" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-white truncate">{srv.name}</div>
                                <div className="text-xs font-mono text-slate-400 truncate">
                                  {srv.address} · {srv.versionHint}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-4 shrink-0">
                              <div className="hidden sm:block text-right font-mono text-xs tabular-nums">
                                <div className="text-slate-200">{srv.playersOnline} online</div>
                                <div className="text-[11px] text-slate-500">{srv.pingMs} ms</div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleLaunchProfile(activeProfile.id, srv.name)}
                                className="sky-btn-secondary h-8.5 px-3.5 rounded-lg text-xs hover:!bg-[#2563EB] hover:!text-white hover:!border-[#3B82F6]"
                              >
                                Join
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* Client Captures */}
                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="font-display text-base font-bold text-white">Client Captures</h2>
                          <p className="text-xs text-slate-400">Inspect in-game overlays and HUD layout screenshots.</p>
                        </div>
                        <a href="/client" className="text-xs font-medium text-[#38BDF8] hover:underline">
                          Open Client Preview
                        </a>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {GALLERY_SHOTS.map((shot) => (
                          <button
                            key={shot.id}
                            type="button"
                            onClick={() => setLightboxShot(shot)}
                            className="sky-surface-card group rounded-xl overflow-hidden text-left cursor-pointer"
                          >
                            <div className="aspect-[16/9] bg-[#090d14] overflow-hidden">
                              <img
                                src={shot.src}
                                alt={shot.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                              />
                            </div>
                            <div className="p-3">
                              <div className="font-display text-xs font-semibold text-white truncate">{shot.title}</div>
                              <div className="text-[11px] font-mono text-slate-400 mt-0.5">{shot.meta}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  </div>

                  {/* Right 5 Columns: Quick Mod Toggles + Accounts Drawer */}
                  <div className="lg:col-span-5 space-y-7">
                    {/* Active Mods Switcher */}
                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="font-display text-base font-bold text-white">Active Profile Mods</h2>
                          <p className="text-xs text-slate-400">Toggle modules for {activeProfile.name}.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setTargetProfileId(activeProfile.id);
                            setActiveTab('discover');
                          }}
                          className="text-xs font-medium text-[#38BDF8] hover:underline cursor-pointer"
                        >
                          Add Mods
                        </button>
                      </div>

                      <div className="sky-surface-panel rounded-xl divide-y divide-white/[0.06] overflow-hidden">
                        {activeProfile.mods.length === 0 ? (
                          <div className="p-5 text-center space-y-2">
                            <p className="text-xs text-slate-400">
                              {activeProfile.loader === 'Vanilla'
                                ? 'Vanilla instance has no mods installed.'
                                : 'No mods installed in this instance yet.'}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setTargetProfileId(activeProfile.id);
                                setActiveTab('discover');
                              }}
                              className="sky-btn-secondary h-8 px-3.5 rounded-lg text-xs"
                            >
                              Browse Catalog
                            </button>
                          </div>
                        ) : (
                          activeProfile.mods.slice(0, 5).map((mod) => (
                            <div key={mod.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white truncate">{mod.name}</div>
                                <div className="text-[11px] font-mono text-slate-400">v{mod.version}</div>
                              </div>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={mod.enabled}
                                aria-label={`Toggle ${mod.name}`}
                                onClick={() => handleToggleProfileMod(activeProfile.id, mod.id)}
                                className={`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                                  mod.enabled ? 'bg-[#2563EB]' : 'bg-slate-700'
                                }`}
                              >
                                <span
                                  className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                                    mod.enabled ? 'translate-x-4' : 'translate-x-0'
                                  }`}
                                />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </section>

                    {/* Accounts Quick Switcher */}
                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="font-display text-base font-bold text-white">Accounts</h2>
                          <p className="text-xs text-slate-400">Switch active player identity.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAddAccountOpen(true)}
                          className="sky-btn-secondary h-7.5 px-2.5 rounded-lg text-[11px]"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add</span>
                        </button>
                      </div>

                      <div className="sky-surface-panel rounded-xl divide-y divide-white/[0.06] overflow-hidden">
                        {accounts.map((acc) => {
                          const active = acc.id === activeAccount.id;
                          return (
                            <div key={acc.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveAccountId(acc.id);
                                  notify(`Switched account to ${acc.username}`);
                                }}
                                className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <span
                                  className="w-8 h-8 rounded-lg border border-white/20 flex items-center justify-center shrink-0"
                                  style={{ backgroundColor: acc.shirtColor }}
                                >
                                  <User className="w-4 h-4 text-white" />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white truncate">{acc.username}</div>
                                  <div className="text-[11px] font-mono text-slate-400">{acc.type}</div>
                                </div>
                              </button>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {active ? (
                                  <span className="text-[11px] font-mono font-semibold text-[#38BDF8]">Selected</span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveAccountId(acc.id);
                                      notify(`Switched account to ${acc.username}`);
                                    }}
                                    className="sky-btn-secondary h-7 px-2.5 rounded-md text-[11px]"
                                  >
                                    Use
                                  </button>
                                )}
                                {acc.type === 'Offline' && accounts.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = accounts.filter((a) => a.id !== acc.id);
                                      setAccounts(next);
                                      if (activeAccountId === acc.id) setActiveAccountId(next[0].id);
                                      notify(`Removed ${acc.username}`);
                                    }}
                                    aria-label={`Remove ${acc.username}`}
                                    className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-red-400 hover:bg-white/[0.05] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'instances' && (
              <div className="px-5 sm:px-8 pt-6 space-y-6">
                {inspectedProfile ? (
                  <div className="space-y-6 max-w-4xl">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setInspectedProfileId(null)}
                          className="sky-btn-secondary h-9 px-3.5 rounded-lg text-xs"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>All Instances</span>
                        </button>
                        <div>
                          <h1 className="font-display text-xl font-bold text-white">{inspectedProfile.name}</h1>
                          <p className="text-xs font-mono text-slate-400 tabular-nums">
                            {inspectedProfile.loader} {inspectedProfile.mcVersion} · {inspectedProfile.ramMb} MB RAM
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDeleteProfile(inspectedProfile.id)}
                          className="sky-btn-danger h-9 px-3.5 rounded-lg text-xs"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLaunchProfile(inspectedProfile.id)}
                          className="sky-btn-primary h-9 px-4 rounded-lg text-xs"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Launch</span>
                        </button>
                      </div>
                    </div>

                    <div className="sky-surface-panel rounded-xl p-5 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] pb-4">
                        <div>
                          <div className="font-display text-sm font-semibold text-white">JVM Memory Allocation</div>
                          <div className="text-xs text-slate-400">Heap ceiling assigned to this isolated directory.</div>
                        </div>
                        <div className="flex items-center gap-3">
                          <input
                            type="range"
                            min={1024}
                            max={8192}
                            step={512}
                            value={inspectedProfile.ramMb}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setProfiles((prev) =>
                                prev.map((p) => (p.id === inspectedProfile.id ? { ...p, ramMb: val } : p)),
                              );
                            }}
                            className="w-36 accent-[#38BDF8] cursor-pointer"
                          />
                          <span className="font-mono text-xs font-semibold text-[#38BDF8] tabular-nums w-16 text-right">
                            {inspectedProfile.ramMb} MB
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <h2 className="font-display text-sm font-semibold text-white">
                          Installed Mods ({inspectedProfile.mods.length})
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            setTargetProfileId(inspectedProfile.id);
                            setActiveTab('discover');
                          }}
                          className="sky-btn-primary h-8.5 px-3.5 rounded-lg text-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Mods</span>
                        </button>
                      </div>

                      {inspectedProfile.mods.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-white/15 p-8 text-center space-y-2.5">
                          <p className="text-xs text-slate-400">No mods installed in this instance yet.</p>
                          <button
                            type="button"
                            onClick={() => {
                              setTargetProfileId(inspectedProfile.id);
                              setActiveTab('discover');
                            }}
                            className="sky-btn-secondary h-8.5 px-4 rounded-lg text-xs"
                          >
                            Browse Mods &amp; Packs
                          </button>
                        </div>
                      ) : (
                        <div className="divide-y divide-white/[0.06] border border-white/[0.07] rounded-xl overflow-hidden bg-[#0e131d]">
                          {inspectedProfile.mods.map((mod) => (
                            <div key={mod.id} className="px-4 py-3 flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-white truncate">{mod.name}</div>
                                <div className="text-xs font-mono text-slate-400">
                                  {mod.author} · v{mod.version}
                                </div>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleToggleProfileMod(inspectedProfile.id, mod.id)}
                                  className={`h-8 px-3 rounded-lg text-xs ${
                                    mod.enabled ? 'sky-btn-primary' : 'sky-btn-secondary'
                                  }`}
                                >
                                  {mod.enabled ? 'Enabled' : 'Disabled'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveProfileMod(inspectedProfile.id, mod.id)}
                                  aria-label={`Remove ${mod.name}`}
                                  className="sky-btn-secondary hover:!bg-red-600 hover:!border-red-500 hover:!text-white w-8 h-8 rounded-lg"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h1 className="font-display text-2xl font-bold text-white">Instances</h1>
                        <p className="text-xs text-slate-400">
                          Isolated Minecraft versions, mod loaders, and memory configurations.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setImportModalOpen(true)}
                          className="sky-btn-secondary h-9.5 px-4 rounded-xl text-xs"
                        >
                          <FolderUp className="w-3.5 h-3.5 text-[#38BDF8]" />
                          <span>Import .mrpack / .zip</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreateModalOpen(true)}
                          className="sky-btn-primary h-9.5 px-4 rounded-xl text-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>New Instance</span>
                        </button>
                      </div>
                    </div>

                    {/* Filter & Search Bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="inline-flex items-center p-1 rounded-lg bg-[#121824] border border-white/[0.08] w-fit">
                        {(['All', 'Fabric', 'Vanilla'] as LoaderFilter[]).map((lf) => (
                          <button
                            key={lf}
                            type="button"
                            onClick={() => setLoaderFilter(lf)}
                            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                              loaderFilter === lf ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {lf}
                          </button>
                        ))}
                      </div>

                      <div className="sm:w-72 h-9.5 px-3 rounded-xl bg-[#121824] border border-white/[0.09] focus-within:border-[#38BDF8] flex items-center gap-2">
                        <Search className="w-4 h-4 text-slate-400 shrink-0" />
                        <input
                          type="text"
                          value={instanceQuery}
                          onChange={(e) => setInstanceQuery(e.target.value)}
                          placeholder="Search instances..."
                          className="w-full bg-transparent text-xs text-white placeholder-slate-500 outline-none"
                        />
                      </div>
                    </div>

                    {filteredInstances.length === 0 ? (
                      <div className="sky-surface-panel rounded-xl p-10 text-center space-y-2">
                        <p className="text-sm font-semibold text-white">No instances match your filter</p>
                        <p className="text-xs text-slate-400">Clear the search query or create a fresh instance.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filteredInstances.map((prof) => {
                          const selected = prof.id === activeProfile.id;
                          const isProfRunning = launchState === 'running' && runningProfileId === prof.id;
                          return (
                            <div
                              key={prof.id}
                              className={`sky-surface-card rounded-xl overflow-hidden flex flex-col justify-between ${
                                selected ? 'ring-1 ring-[#38BDF8]/70' : ''
                              }`}
                            >
                              <div>
                                <div className="relative h-28 bg-[#0b0f17] overflow-hidden">
                                  <img
                                    src={prof.banner}
                                    alt={prof.name}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover opacity-80"
                                  />
                                  <div
                                    aria-hidden="true"
                                    className="absolute inset-0 bg-gradient-to-t from-[#141b29] via-transparent to-transparent"
                                  />
                                </div>
                                <div className="p-4 space-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <h2 className="font-display text-base font-bold text-white truncate">
                                      {prof.name}
                                    </h2>
                                    <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                                      {prof.ramMb} MB
                                    </span>
                                  </div>
                                  <p className="text-xs font-mono text-slate-400 tabular-nums">
                                    {prof.loader} {prof.mcVersion} · {prof.mods.length} items · {prof.lastPlayed}
                                  </p>
                                </div>
                              </div>

                              <div className="px-4 pb-4 pt-1 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleLaunchProfile(prof.id)}
                                  className={`flex-1 h-9 rounded-lg text-xs ${
                                    isProfRunning ? 'sky-btn-danger' : 'sky-btn-primary'
                                  }`}
                                >
                                  {isProfRunning ? (
                                    <>
                                      <Square className="w-3.5 h-3.5 fill-current" />
                                      <span>Stop</span>
                                    </>
                                  ) : (
                                    <>
                                      <Play className="w-3.5 h-3.5 fill-current" />
                                      <span>Launch</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setInspectedProfileId(prof.id)}
                                  className="sky-btn-secondary h-9 px-3.5 rounded-lg text-xs"
                                >
                                  Manage
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'discover' && (
              <div className="px-5 sm:px-8 pt-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-white">Mods &amp; Packs</h1>
                    <p className="text-xs text-slate-400">
                      Installing into <span className="text-[#38BDF8] font-semibold">{targetProfile.name}</span> ({targetProfile.mcVersion}).
                    </p>
                  </div>

                  <select
                    aria-label="Target instance"
                    value={targetProfile.id}
                    onChange={(e) => setTargetProfileId(e.target.value)}
                    className="h-9.5 px-3 rounded-xl bg-[#121824] border border-white/[0.12] text-xs font-medium text-white outline-none focus:border-[#38BDF8] cursor-pointer"
                  >
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.mcVersion})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="inline-flex items-center p-1 rounded-lg bg-[#121824] border border-white/[0.08] w-fit">
                    {(
                      [
                        { id: 'mods', label: 'Mods' },
                        { id: 'resourcepacks', label: 'Resource Packs' },
                        { id: 'shaders', label: 'Shaders' },
                      ] as { id: DiscoverFilter; label: string }[]
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setDiscoverFilter(cat.id)}
                        className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                          discoverFilter === cat.id ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <div className="sm:w-72 h-9.5 px-3 rounded-xl bg-[#121824] border border-white/[0.09] focus-within:border-[#38BDF8] flex items-center gap-2">
                    <Search className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={discoverQuery}
                      onChange={(e) => setDiscoverQuery(e.target.value)}
                      placeholder={`Search ${discoverFilter}...`}
                      className="w-full bg-transparent text-xs text-white placeholder-slate-500 outline-none"
                    />
                  </div>
                </div>

                {filteredDiscover.length === 0 ? (
                  <div className="sky-surface-panel rounded-xl p-10 text-center space-y-2">
                    <p className="text-sm font-semibold text-white">No matching items found</p>
                    <p className="text-xs text-slate-400">Try clearing the search query or switching categories.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {filteredDiscover.map((item) => {
                      const isInstalled = targetProfile.mods.some((m) => m.id === item.id);
                      return (
                        <div
                          key={item.id}
                          className="sky-surface-card rounded-xl p-4 flex items-center justify-between gap-4"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2">
                              <h2 className="font-display text-sm font-bold text-white truncate">{item.name}</h2>
                              <span className="font-mono text-[11px] text-slate-400">v{item.version}</span>
                            </div>
                            <p className="text-xs text-slate-300 line-clamp-1">{item.summary}</p>
                            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                              by {item.author} · {item.downloads} downloads
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleInstallMod(item)}
                            className={`h-9 px-3.5 rounded-lg text-xs shrink-0 ${
                              isInstalled ? 'sky-btn-secondary !border-[#38BDF8]/50 !text-[#38BDF8]' : 'sky-btn-primary'
                            }`}
                          >
                            {isInstalled ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Installed</span>
                              </>
                            ) : (
                              <>
                                <Download className="w-3.5 h-3.5" />
                                <span>Install</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'wardrobe' && (
              <div className="px-5 sm:px-8 pt-6 space-y-5">
                <div>
                  <h1 className="font-display text-2xl font-bold text-white">Wardrobe</h1>
                  <p className="text-xs text-slate-400">
                    Customize player skin geometry, inspect your cape from behind, and apply changes to {activeAccount.username}.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Interactive Stage */}
                  <div className="lg:col-span-5 sky-surface-panel rounded-xl p-6 flex flex-col items-center justify-between gap-6">
                    <div className="w-full flex items-center justify-between text-xs font-mono text-slate-300">
                      <span>{activeSkin.name} · {skinModel}</span>
                      <button
                        type="button"
                        onClick={() => setAvatarBackView((v) => !v)}
                        className="sky-btn-secondary h-7.5 px-2.5 rounded-lg text-[11px]"
                      >
                        <RotateCw className="w-3 h-3 text-[#38BDF8]" />
                        <span>{avatarBackView ? 'Front View' : 'Inspect Cape'}</span>
                      </button>
                    </div>

                    <div className="py-8">
                      <PixelAvatar
                        username={activeAccount.username}
                        primary={activeSkin.primary}
                        trim={activeSkin.trim}
                        visor={activeSkin.visor}
                        capeBg={activeCape.bg}
                        viewBack={avatarBackView}
                        size="lg"
                      />
                    </div>

                    <div className="w-full flex items-center gap-2">
                      {(['Classic', 'Slim'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setSkinModel(m)}
                          className={`flex-1 h-9 rounded-lg text-xs ${
                            skinModel === m ? 'sky-btn-primary' : 'sky-btn-secondary'
                          }`}
                        >
                          {m} Arms
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Presets & Capes */}
                  <div className="lg:col-span-7 space-y-5">
                    <div className="sky-surface-panel rounded-xl p-5 space-y-3">
                      <h2 className="font-display text-sm font-semibold text-white">Skin Presets</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {SKIN_PRESETS.map((skin) => (
                          <button
                            key={skin.id}
                            type="button"
                            onClick={() => {
                              setSelectedSkinId(skin.id);
                              setSkinModel(skin.model);
                              notify(`Equipped ${skin.name}`);
                            }}
                            className={`sky-surface-card rounded-xl p-3 flex items-center gap-3 text-left cursor-pointer ${
                              selectedSkinId === skin.id ? 'ring-1 ring-[#38BDF8]' : ''
                            }`}
                          >
                            <span
                              className="w-8 h-8 rounded-lg border border-white/20 shrink-0"
                              style={{ backgroundColor: skin.primary }}
                            />
                            <div>
                              <div className="text-xs font-semibold text-white">{skin.name}</div>
                              <div className="text-[11px] font-mono text-slate-400">{skin.model}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="sky-surface-panel rounded-xl p-5 space-y-3">
                      <h2 className="font-display text-sm font-semibold text-white">Equipped Cape</h2>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {CAPE_OPTIONS.map((cape) => (
                          <button
                            key={cape.id}
                            type="button"
                            onClick={() => {
                              setSelectedCapeId(cape.id);
                              notify(`Cape set to ${cape.name}`);
                            }}
                            className={`sky-surface-card rounded-xl p-3 flex flex-col items-center gap-2 cursor-pointer ${
                              selectedCapeId === cape.id ? 'ring-1 ring-[#38BDF8]' : ''
                            }`}
                          >
                            <span
                              className="w-7 h-10 rounded-[4px] border border-white/20 flex items-center justify-center"
                              style={{ backgroundColor: cape.bg }}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: cape.crest }}
                              />
                            </span>
                            <span className="text-[11px] font-medium text-slate-200 text-center">{cape.name}</span>
                          </button>
                        ))}
                      </div>

                      <div className="pt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => notify(`Applied ${activeSkin.name} to ${activeAccount.username}`)}
                          className="sky-btn-primary h-9.5 px-5 rounded-lg text-xs"
                        >
                          Apply to {activeAccount.username}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="px-5 sm:px-8 pt-6 space-y-5 max-w-3xl">
                <div>
                  <h1 className="font-display text-2xl font-bold text-white">Settings</h1>
                  <p className="text-xs text-slate-400">
                    Configure launch stage artwork, JVM defaults, and launcher integrations.
                  </p>
                </div>

                <div className="sky-surface-panel rounded-xl divide-y divide-white/[0.07] overflow-hidden">
                  <div className="p-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-white">Home Stage Landscape</div>
                      <div className="text-xs text-slate-400">Shader artwork showcased behind the launch controls.</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {BACKDROP_SCENES.map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => setBackdropId(sc.id)}
                          className={`h-8.5 px-3 rounded-lg text-xs ${
                            backdropId === sc.id ? 'sky-btn-primary' : 'sky-btn-secondary'
                          }`}
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-white">Discord Rich Presence</div>
                      <div className="text-xs text-slate-400">Show active version and server status locally via Discord IPC.</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDiscordRpc((v) => !v)}
                      className={`h-8.5 px-4 rounded-lg text-xs ${
                        discordRpc ? 'sky-btn-primary' : 'sky-btn-secondary'
                      }`}
                    >
                      {discordRpc ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>

                  <div className="p-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-white">Minimize Window on Launch</div>
                      <div className="text-xs text-slate-400">Hide the launcher frame automatically once Minecraft boots.</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMinimizeOnLaunch((v) => !v)}
                      className={`h-8.5 px-4 rounded-lg text-xs ${
                        minimizeOnLaunch ? 'sky-btn-primary' : 'sky-btn-secondary'
                      }`}
                    >
                      {minimizeOnLaunch ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>

                  <div className="p-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-white">Default JVM Memory</div>
                      <div className="text-xs text-slate-400">Memory assigned when creating or importing instances.</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={1024}
                        max={8192}
                        step={512}
                        value={defaultRam}
                        onChange={(e) => setDefaultRam(Number(e.target.value))}
                        className="w-36 accent-[#38BDF8] cursor-pointer"
                      />
                      <span className="font-mono text-xs font-semibold text-[#38BDF8] tabular-nums w-16 text-right">
                        {defaultRam} MB
                      </span>
                    </div>
                  </div>

                  <div className="p-5 flex flex-wrap items-center justify-end gap-2 bg-[#0f141e]">
                    <button
                      type="button"
                      onClick={() => {
                        setProfiles(INITIAL_PROFILES);
                        setActiveProfileId(INITIAL_PROFILES[0].id);
                        setTargetProfileId(INITIAL_PROFILES[0].id);
                        setBackdropId('night');
                        setDiscordRpc(true);
                        setMinimizeOnLaunch(false);
                        notify('Preview state reset');
                      }}
                      className="sky-btn-danger h-9 px-4 rounded-lg text-xs"
                    >
                      Reset Preview
                    </button>
                  </div>
                </div>
              </div>
            )}
          </main>

          {/* Compact Mobile Bottom Dock */}
          <nav
            aria-label="Mobile navigation"
            className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-white/[0.09] bg-[#0a0d14] px-2 flex items-center justify-around gap-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id !== 'instances') setInspectedProfileId(null);
                  }}
                  className={`h-10 px-3 rounded-lg text-[11px] flex items-center gap-1.5 cursor-pointer ${
                    active ? 'bg-[#2563EB] text-white font-semibold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden xs:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {toast && (
            <div className="fixed bottom-16 md:bottom-5 right-4 sm:right-6 z-40 rounded-xl bg-[#111723] border border-[#38BDF8]/40 px-4 py-2.5 text-xs font-medium text-white flex items-center gap-2.5 shadow-2xl">
              <Check className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
              <span>{toast}</span>
            </div>
          )}
        </div>
      )}

      {/* Create Instance Modal */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setCreateModalOpen(false)}
        >
          <form
            onSubmit={handleCreateProfile}
            onClick={(e) => e.stopPropagation()}
            className="sky-launcher-frame w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
              <h2 className="font-display text-lg font-bold text-white">Create Instance</h2>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                aria-label="Close modal"
                className="sky-btn-secondary w-8 h-8 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Instance Name</span>
                <input
                  autoFocus
                  type="text"
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  placeholder="e.g. Bedwars 1.21"
                  className="w-full h-10 px-3 rounded-xl bg-[#121824] border border-white/15 text-xs text-white placeholder-slate-500 outline-none focus:border-[#38BDF8]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Minecraft Version</span>
                  <select
                    value={newProfileVersion}
                    onChange={(e) => setNewProfileVersion(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#121824] border border-white/15 text-xs text-white outline-none focus:border-[#38BDF8]"
                  >
                    <option value="1.21.11">1.21.11</option>
                    <option value="1.21.4">1.21.4</option>
                    <option value="26.3">26.3</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Loader</span>
                  <select
                    value={newProfileLoader}
                    onChange={(e) => setNewProfileLoader(e.target.value as 'Fabric' | 'Vanilla')}
                    className="w-full h-10 px-3 rounded-xl bg-[#121824] border border-white/15 text-xs text-white outline-none focus:border-[#38BDF8]"
                  >
                    <option value="Fabric">Fabric</option>
                    <option value="Vanilla">Vanilla</option>
                  </select>
                </label>
              </div>

              {newProfileLoader === 'Fabric' && (
                <button
                  type="button"
                  onClick={() => setNewProfileSkyClient((v) => !v)}
                  className="w-full sky-surface-card rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs cursor-pointer"
                >
                  <span className="font-medium text-white">Include Sky Client Built-in Mods</span>
                  <span className={`font-mono font-semibold ${newProfileSkyClient ? 'text-[#38BDF8]' : 'text-slate-400'}`}>
                    {newProfileSkyClient ? 'Yes' : 'No'}
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="sky-btn-secondary h-9.5 px-4 rounded-xl text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="sky-btn-primary h-9.5 px-5 rounded-xl text-xs">
                Create Instance
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Import Modpack Modal */}
      {importModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setImportModalOpen(false)}
        >
          <form
            onSubmit={handleImportPack}
            onClick={(e) => e.stopPropagation()}
            className="sky-launcher-frame w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
              <h2 className="font-display text-lg font-bold text-white">Import Modpack</h2>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                aria-label="Close modal"
                className="sky-btn-secondary w-8 h-8 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {(['Modrinth .mrpack', 'Prism .zip'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setImportType(fmt)}
                    className={`h-9.5 rounded-xl text-xs ${
                      importType === fmt ? 'sky-btn-primary' : 'sky-btn-secondary'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Imported Instance Name</span>
                <input
                  type="text"
                  value={importName}
                  onChange={(e) => setImportName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#121824] border border-white/15 text-xs text-white outline-none focus:border-[#38BDF8]"
                />
              </label>

              <button
                type="button"
                onClick={() => setImportIncludeSky((v) => !v)}
                className="w-full sky-surface-card rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs cursor-pointer"
              >
                <span className="font-medium text-white">Bundle Sky Client with Modpack</span>
                <span className={`font-mono font-semibold ${importIncludeSky ? 'text-[#38BDF8]' : 'text-slate-400'}`}>
                  {importIncludeSky ? 'Included' : 'Pack Only'}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="sky-btn-secondary h-9.5 px-4 rounded-xl text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="sky-btn-primary h-9.5 px-5 rounded-xl text-xs">
                Import Pack
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Account Modal */}
      {addAccountOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setAddAccountOpen(false)}
        >
          <form
            onSubmit={handleAddAccount}
            onClick={(e) => e.stopPropagation()}
            className="sky-launcher-frame w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
              <h2 className="font-display text-lg font-bold text-white">Add Offline Account</h2>
              <button
                type="button"
                onClick={() => setAddAccountOpen(false)}
                aria-label="Close modal"
                className="sky-btn-secondary w-8 h-8 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Minecraft Username</span>
              <input
                autoFocus
                type="text"
                maxLength={16}
                value={newAccountName}
                onChange={(e) => setNewAccountName(e.target.value)}
                placeholder="PlayerName"
                className="w-full h-10 px-3 rounded-xl bg-[#121824] border border-white/15 text-xs text-white placeholder-slate-500 outline-none focus:border-[#38BDF8]"
              />
            </label>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddAccountOpen(false)}
                className="sky-btn-secondary h-9 px-4 rounded-xl text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="sky-btn-primary h-9 px-4 rounded-xl text-xs">
                Save Account
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lightbox Screenshot Preview */}
      {lightboxShot && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxShot(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sky-launcher-frame w-full max-w-4xl rounded-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
              <div>
                <div className="font-display text-sm font-bold text-white">{lightboxShot.title}</div>
                <div className="text-[11px] font-mono text-slate-400">{lightboxShot.meta}</div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxShot(null)}
                aria-label="Close capture"
                className="sky-btn-secondary w-8 h-8 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightboxShot.src}
              alt={lightboxShot.title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[76vh] object-contain bg-[#090d14]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
