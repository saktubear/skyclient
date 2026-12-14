import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Home,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  Minus,
  Package,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  Shield,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import {
  type AuthPollResult,
  BUILTIN_MINECRAFT_VERSIONS,
  closeWindow,
  type ContentType,
  type DeviceCodeResponse,
  fetchAllMinecraftVersions,
  type GameExitEvent,
  hydrateModrinthIcons,
  invokeCommand,
  isTauriRuntime,
  type LauncherContentItem,
  type LauncherSettings,
  type LauncherSnapshot,
  type LaunchProgress,
  listenEvent,
  minimizeWindow,
  type ModrinthSearchPage,
  type ModrinthSearchResult,
} from './lib/tauri';

type MainSection = 'home' | 'instances' | 'instance-detail' | 'discover' | 'settings';
type AuthModalTab = 'offline' | 'microsoft';

function getPreviewParams(): { initialSection: MainSection; isEmbed: boolean } {
  try {
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view');
    const isEmbed = params.get('embed') === '1';
    if (view === 'home' || view === 'instances' || view === 'discover' || view === 'settings') {
      return { initialSection: view, isEmbed };
    }
    return { initialSection: 'home', isEmbed };
  } catch {
    return { initialSection: 'home', isEmbed: false };
  }
}

const RESOLUTION_PRESETS = [
  { label: '720p', width: 1280, height: 720 },
  { label: '1080p', width: 1920, height: 1080 },
  { label: '1440p', width: 2560, height: 1440 },
];

const RAM_PRESETS = [2048, 4096, 6144, 8192];

type ShowcaseFilter = 'all' | 'launcher' | 'client';

interface ShowcaseItem {
  id: string;
  category: 'launcher' | 'client';
  kicker: string;
  title: string;
  caption: string;
  image: string;
  actionLabel?: string;
  actionTarget?: 'create-profile' | 'discover' | 'account';
}

const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'launcher-versions',
    category: 'launcher',
    kicker: 'Launcher · New',
    title: 'Minecraft 1.7.10 – 26.3 Support',
    caption: 'Create Sky Client or clean Vanilla profiles across every release up to 26.3.',
    image: '/assets/showcase/launcher_universal_versions_1797265661673.jpg',
    actionLabel: 'Create Profile',
    actionTarget: 'create-profile',
  },
  {
    id: 'launcher-modrinth',
    category: 'launcher',
    kicker: 'Launcher · New',
    title: 'Integrated Modrinth Browser',
    caption: 'Infinite-scroll catalog for Fabric mods, resource packs, and shader packs.',
    image: '/assets/showcase/launcher_modrinth_mods_1797265662495.jpg',
    actionLabel: 'Browse Modrinth',
    actionTarget: 'discover',
  },
  {
    id: 'launcher-skin',
    category: 'launcher',
    kicker: 'Launcher · New',
    title: 'Live Skin & Nametag Stage',
    caption: 'Posed player skin preview with instant Offline and Microsoft account switching.',
    image: '/assets/showcase/launcher_skin_profiles_1797265663881.jpg',
    actionLabel: 'Switch Account',
    actionTarget: 'account',
  },
  {
    id: 'client-menu',
    category: 'client',
    kicker: 'In-Game Client',
    title: 'Modular Client Menu',
    caption: 'Category filters, instant search, Default profile, and per-module settings.',
    image: '/assets/showcase/image_f30790e8_clean.png',
  },
  {
    id: 'client-hud',
    category: 'client',
    kicker: 'In-Game Client',
    title: 'Drag & Drop HUD Editor',
    caption: 'Snap-grid customization for Keystrokes, FPS, Ping, Potion Effects, and Armor.',
    image: '/assets/showcase/image_f309348d.png',
  },
  {
    id: 'client-hitboxes',
    category: 'client',
    kicker: 'In-Game Client',
    title: 'Clean Entity Hitboxes',
    caption: 'Crisp custom-colored Gizmo hitboxes with distracting eye lines off by default.',
    image: '/assets/showcase/image_8884be0d.png',
  },
];

function formatDownloads(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

function ModrinthLogo({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fillRule="evenodd"
      strokeLinejoin="round"
      strokeMiterlimit="2"
      clipRule="evenodd"
      viewBox="0 0 591 591"
      className={className}
      aria-hidden="true"
    >
      <g fill="currentColor">
        <path d="m29 424.4 188.2-112.95-17.15-45.48 53.75-55.21 67.93-14.64 19.67 24.21-31.32 31.72-27.3 8.6-19.52 20.05 9.56 26.6 19.4 20.6 27.36-7.28 19.47-21.38 42.51-13.47 12.67 28.5-43.87 53.78-73.5 23.27-32.97-36.7L55.06 467.94C46.1 456.41 35.67 440.08 29 424.4Zm543.03-230.25-149.5 40.32c8.24 21.92 10.95 34.8 13.23 49l149.23-40.26c-2.38-15.94-6.65-32.17-12.96-49.06Z" />
        <path d="M51.28 316.13c10.59 125 115.54 223.3 243.27 223.3 96.51 0 180.02-56.12 219.63-137.46l48.61 16.83c-46.78 101.34-149.35 171.75-268.24 171.75C138.6 590.55 10.71 469.38 0 316.13h51.28ZM.78 265.24C15.86 116.36 141.73 0 294.56 0c162.97 0 295.28 132.31 295.28 295.28 0 26.14-3.4 51.49-9.8 75.63l-48.48-16.78a244.28 244.28 0 0 0 7.15-58.85c0-134.75-109.4-244.15-244.15-244.15-124.58 0-227.49 93.5-242.32 214.11H.8Z" />
        <path d="M293.77 153.17c-78.49.07-142.2 63.83-142.2 142.34 0 78.56 63.79 142.34 142.35 142.34 3.98 0 7.93-.16 11.83-.49l14.22 49.76a194.65 194.65 0 0 1-26.05 1.74c-106.72 0-193.36-86.64-193.36-193.35 0-106.72 86.64-193.35 193.36-193.35 2.64 0 5.28.05 7.9.16l-8.05 50.85Zm58.2-42.13c78.39 24.67 135.3 97.98 135.3 184.47 0 80.07-48.77 148.83-118.2 178.18l-14.17-49.55c48.08-22.85 81.36-71.89 81.36-128.63 0-60.99-38.44-113.07-92.39-133.32l8.1-51.15Z" />
      </g>
    </svg>
  );
}

function ProjectIcon({
  iconUrl,
  name,
  contentType,
  size = 40,
}: {
  iconUrl: string | null;
  name: string;
  contentType?: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [iconUrl]);

  if (!iconUrl || failed) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-lg bg-[#232730] border border-white/[0.08] flex items-center justify-center text-[#1BD96A] shrink-0"
      >
        {contentType === 'resourcepack' ? (
          <ImageIcon className="w-4 h-4" />
        ) : contentType === 'shader' ? (
          <Sparkles className="w-4 h-4" />
        ) : (
          <Package className="w-4 h-4" />
        )}
      </div>
    );
  }

  return (
    <img
      src={iconUrl}
      alt={name}
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="rounded-lg object-cover bg-[#232730] border border-white/[0.08] shrink-0"
    />
  );
}

function PlayerAvatar({ username, size = 28, bust = false }: { username: string; size?: number; bust?: boolean }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [username]);

  if (failed) {
    return (
      <span
        style={{ width: size, height: size }}
        className="inline-flex items-center justify-center rounded-md bg-white/20 text-xs font-bold text-white shrink-0"
      >
        {username.slice(0, 1).toUpperCase()}
      </span>
    );
  }

  const url = bust
    ? `https://minotar.net/armor/bust/${encodeURIComponent(username)}/${size * 2}.png`
    : `https://minotar.net/helm/${encodeURIComponent(username)}/${size * 2}.png`;

  return (
    <img
      src={url}
      alt={username}
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="rounded shrink-0 object-cover"
    />
  );
}

function PlayerSkinModel({ username }: { username: string }) {
  const cleanName = username.trim() || 'Steve';
  const [stage, setStage] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    setStage(0);
  }, [cleanName]);

  const src =
    stage === 0
      ? `https://vzge.me/full/384/${encodeURIComponent(cleanName)}`
      : stage === 1
      ? 'https://visage.surgeplay.com/full/384/X-Steve'
      : 'https://mc-heads.net/body/MHF_Steve/240';

  return (
    <div className="relative flex flex-col items-center justify-end select-none sky-skin-float">
      {/* Minecraft-style floating nametag */}
      <div className="mb-1 px-2.5 py-0.5 rounded bg-black/70 backdrop-blur-sm border border-white/[0.1] text-[11px] font-semibold text-white tracking-wide shadow-md whitespace-nowrap">
        {cleanName}
      </div>
      <img
        src={src}
        alt={`${cleanName} Minecraft skin`}
        referrerPolicy="no-referrer"
        onError={() => {
          setStage((prev) => (prev < 2 ? ((prev + 1) as 0 | 1 | 2) : prev));
        }}
        className="h-[118px] sm:h-[132px] w-auto object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.68)]"
      />
    </div>
  );
}

export default function App() {
  const [{ initialSection, isEmbed }] = useState(getPreviewParams);
  const [section, setSection] = useState<MainSection>(initialSection);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>('sky-client-1.21.11');
  const [profileContentTab, setProfileContentTab] = useState<ContentType>('mod');
  const [showcaseFilter, setShowcaseFilter] = useState<ShowcaseFilter>('all');
  const [lightboxItem, setLightboxItem] = useState<ShowcaseItem | null>(null);

  const [snapshot, setSnapshot] = useState<LauncherSnapshot | null>(null);
  const [draftSettings, setDraftSettings] = useState<LauncherSettings | null>(null);
  const [mcVersions, setMcVersions] = useState<string[]>(BUILTIN_MINECRAFT_VERSIONS);
  const [launchingInstanceId, setLaunchingInstanceId] = useState<string | null>(null);
  const [runningInstanceIds, setRunningInstanceIds] = useState<string[]>([]);
  const [progress, setProgress] = useState<LaunchProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Create Instance modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newInstanceName, setNewInstanceName] = useState('');
  const [newInstanceVersion, setNewInstanceVersion] = useState('26.3');
  const [includeSkyClient, setIncludeSkyClient] = useState(true);
  const [versionFilter, setVersionFilter] = useState('');

  // Account modal (Offline & Microsoft)
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<AuthModalTab>('offline');
  const [offlineName, setOfflineName] = useState('');
  const [deviceCode, setDeviceCode] = useState<DeviceCodeResponse | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const pollTimerRef = useRef<number | null>(null);

  // Modrinth Discover Infinite Scroll state
  const [discoverType, setDiscoverType] = useState<ContentType>('mod');
  const [searchQuery, setSearchQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [filterByInstanceVersion, setFilterByInstanceVersion] = useState(true);
  const [searchingMods, setSearchingMods] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchResults, setSearchResults] = useState<ModrinthSearchResult[]>([]);
  const [totalHits, setTotalHits] = useState(0);
  const [installingSlug, setInstallingSlug] = useState<string | null>(null);
  const [modSyncing, setModSyncing] = useState(false);
  const [hydratedIcons, setHydratedIcons] = useState<Record<string, string>>({});

  const discoverScrollRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    invokeCommand<LauncherSnapshot>('get_launcher_state')
      .then(async (data) => {
        setSnapshot(data);
        setDraftSettings(data.settings);
        setSelectedInstanceId(data.activeInstanceId);

        const allItems = Object.values(data.contentByInstance).flat();
        const extra = await hydrateModrinthIcons(allItems);
        const iconMap: Record<string, string> = {};
        for (const [slug, meta] of Object.entries(extra)) {
          if (meta.iconUrl) iconMap[slug] = meta.iconUrl;
        }
        if (Object.keys(iconMap).length > 0) {
          setHydratedIcons((prev) => ({ ...prev, ...iconMap }));
        }
      })
      .catch((err) => setErrorMsg(String(err)));

    fetchAllMinecraftVersions().then((vers) => setMcVersions(vers));

    let unlistenProgress = () => {};
    let unlistenStarted = () => {};
    let unlistenExit = () => {};

    listenEvent<LaunchProgress>('launch-progress', (payload) => {
      setProgress(payload);
    }).then((fn) => {
      unlistenProgress = fn;
    });

    listenEvent<string>('game-started', (startedId) => {
      if (startedId) {
        setLaunchingInstanceId((curr) => (curr === startedId ? null : curr));
        setRunningInstanceIds((prev) => (prev.includes(startedId) ? prev : [...prev, startedId]));
      }
      setProgress(null);
    }).then((fn) => {
      unlistenStarted = fn;
    });

    listenEvent<GameExitEvent | number>('game-exited', (payload) => {
      if (typeof payload === 'object' && payload !== null && 'instanceId' in payload) {
        const exitedId = payload.instanceId;
        setRunningInstanceIds((prev) => prev.filter((id) => id !== exitedId));
        setLaunchingInstanceId((curr) => (curr === exitedId ? null : curr));
      } else {
        setRunningInstanceIds([]);
        setLaunchingInstanceId(null);
      }
      setProgress(null);
    }).then((fn) => {
      unlistenExit = fn;
    });

    return () => {
      unlistenProgress();
      unlistenStarted();
      unlistenExit();
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    };
  }, []);

  const activeAccount = useMemo(() => {
    if (!snapshot) return null;
    return snapshot.accounts.find((a) => a.id === snapshot.activeAccountId) ?? null;
  }, [snapshot]);

  const activeInstance = useMemo(() => {
    if (!snapshot) return null;
    return (
      snapshot.instances.find((i) => i.id === snapshot.activeInstanceId) ??
      snapshot.instances[0] ??
      null
    );
  }, [snapshot]);

  const viewedInstance = useMemo(() => {
    if (!snapshot) return null;
    return snapshot.instances.find((i) => i.id === selectedInstanceId) ?? activeInstance;
  }, [snapshot, selectedInstanceId, activeInstance]);

  const viewedContent = useMemo<LauncherContentItem[]>(() => {
    if (!snapshot || !viewedInstance) return [];
    return (snapshot.contentByInstance[viewedInstance.id] ?? []).map((item) => ({
      ...item,
      iconUrl: item.iconUrl ?? hydratedIcons[item.slug] ?? null,
    }));
  }, [snapshot, viewedInstance, hydratedIcons]);

  const filteredVersions = useMemo(() => {
    const q = versionFilter.trim().toLowerCase();
    if (!q) return mcVersions;
    return mcVersions.filter((v) => v.toLowerCase().includes(q));
  }, [mcVersions, versionFilter]);

  const hasMoreResults = searchResults.length < totalHits;

  const fetchDiscoverPage = useCallback(
    async (offset: number, append: boolean) => {
      if (!viewedInstance) return;
      if (append) {
        setLoadingMore(true);
      } else {
        setSearchingMods(true);
      }

      try {
        const page = await invokeCommand<ModrinthSearchPage>('search_modrinth_content', {
          query: submittedQuery,
          projectType: discoverType,
          mcVersion: viewedInstance.mcVersion,
          offset,
          filterVersion: filterByInstanceVersion,
        });

        setTotalHits(page.totalHits);
        setSearchResults((prev) => {
          if (!append) return page.hits;
          const seen = new Set(prev.map((p) => p.slug));
          const uniqueNew = page.hits.filter((h) => !seen.has(h.slug));
          return [...prev, ...uniqueNew];
        });
      } catch (err) {
        if (!append) {
          setSearchResults([]);
          setTotalHits(0);
        }
        setErrorMsg(String(err));
      } finally {
        setSearchingMods(false);
        setLoadingMore(false);
      }
    },
    [viewedInstance, submittedQuery, discoverType, filterByInstanceVersion],
  );

  useEffect(() => {
    if (section !== 'discover') return;
    if (discoverScrollRef.current) {
      discoverScrollRef.current.scrollTop = 0;
    }
    fetchDiscoverPage(0, false);
  }, [section, discoverType, submittedQuery, filterByInstanceVersion, viewedInstance?.mcVersion, fetchDiscoverPage]);

  useEffect(() => {
    if (section !== 'discover') return;
    const sentinel = sentinelRef.current;
    const root = discoverScrollRef.current;
    if (!sentinel || !root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting && !searchingMods && !loadingMore && hasMoreResults) {
          fetchDiscoverPage(searchResults.length, true);
        }
      },
      { root, rootMargin: '220px', threshold: 0.05 },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [section, searchingMods, loadingMore, hasMoreResults, searchResults.length, fetchDiscoverPage]);

  const stopPolling = () => {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const applySettings = async (next: LauncherSettings, showSaved = false) => {
    setDraftSettings(next);
    try {
      const updated = await invokeCommand<LauncherSnapshot>('save_launcher_settings', {
        settings: next,
      });
      setSnapshot(updated);
      setDraftSettings(updated.settings);
      if (showSaved) {
        setSavedNotice(true);
        window.setTimeout(() => setSavedNotice(false), 1800);
      }
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const selectActiveInstance = async (instanceId: string) => {
    setSelectedInstanceId(instanceId);
    try {
      const updated = await invokeCommand<LauncherSnapshot>('select_instance', { instanceId });
      setSnapshot(updated);
    } catch {
      // Keep UI responsive
    }
  };

  const openProfile = async (instanceId: string) => {
    setSelectedInstanceId(instanceId);
    setProfileContentTab('mod');
    setSection('instance-detail');
    try {
      const updated = await invokeCommand<LauncherSnapshot>('select_instance', { instanceId });
      setSnapshot(updated);
    } catch {
      // Keep UI responsive
    }
  };

  const openDiscoverForProfile = (type: ContentType, targetId?: string) => {
    if (targetId) setSelectedInstanceId(targetId);
    setDiscoverType(type);
    setSearchQuery('');
    setSubmittedQuery('');
    setSection('discover');
  };

  const handleCreateInstance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInstanceName.trim()) return;
    setErrorMsg(null);
    try {
      const updated = await invokeCommand<LauncherSnapshot>('create_instance', {
        name: newInstanceName.trim(),
        mcVersion: newInstanceVersion,
        includeSkyClient,
      });
      setSnapshot(updated);
      setSelectedInstanceId(updated.activeInstanceId);
      setNewInstanceName('');
      setVersionFilter('');
      setCreateModalOpen(false);
      setSection('instance-detail');
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleDeleteInstance = async (instanceId: string) => {
    setErrorMsg(null);
    try {
      const updated = await invokeCommand<LauncherSnapshot>('delete_instance', { instanceId });
      setSnapshot(updated);
      setSelectedInstanceId(updated.activeInstanceId);
      if (section === 'instance-detail') {
        setSection('instances');
      }
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleLaunch = async (targetInstanceId?: string) => {
    const instId = targetInstanceId ?? activeInstance?.id;
    if (!instId) return;
    if (launchingInstanceId !== null || runningInstanceIds.includes(instId)) return;
    if (!activeAccount) {
      setAuthTab('offline');
      setAccountModalOpen(true);
      return;
    }
    setErrorMsg(null);
    setLaunchingInstanceId(instId);
    setProgress({
      stage: 'init',
      message: 'Preparing launch...',
      current: 0,
      total: 1,
      percent: 4,
    });
    try {
      await invokeCommand('launch_game', { instanceId: instId });
      setLaunchingInstanceId((curr) => (curr === instId ? null : curr));
      setRunningInstanceIds((prev) => (prev.includes(instId) ? prev : [...prev, instId]));
      setProgress(null);
    } catch (err) {
      setLaunchingInstanceId((curr) => (curr === instId ? null : curr));
      setRunningInstanceIds((prev) => prev.filter((id) => id !== instId));
      setProgress(null);
      setErrorMsg(String(err));
    }
  };

  const handleStartMsLogin = async () => {
    stopPolling();
    setErrorMsg(null);
    setAuthLoading(true);
    try {
      const dc = await invokeCommand<DeviceCodeResponse>('start_microsoft_login');
      setDeviceCode(dc);
      const intervalMs = Math.max(dc.interval || 5, 3) * 1000;
      pollTimerRef.current = window.setInterval(async () => {
        try {
          const poll = await invokeCommand<AuthPollResult>('poll_microsoft_login', {
            deviceCode: dc.deviceCode,
          });
          if (poll.status === 'authorized') {
            stopPolling();
            setDeviceCode(null);
            setAuthLoading(false);
            const refreshed = await invokeCommand<LauncherSnapshot>('get_launcher_state');
            setSnapshot(refreshed);
            setAccountModalOpen(false);
          } else if (poll.status === 'expired') {
            stopPolling();
            setDeviceCode(null);
            setAuthLoading(false);
            setErrorMsg(poll.message || 'Microsoft login code expired. Try again.');
          }
        } catch (err) {
          stopPolling();
          setDeviceCode(null);
          setAuthLoading(false);
          setErrorMsg(String(err));
        }
      }, intervalMs);
    } catch (err) {
      setAuthLoading(false);
      setErrorMsg(String(err));
    }
  };

  const handleAddOffline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offlineName.trim()) return;
    setErrorMsg(null);
    try {
      const updated = await invokeCommand<LauncherSnapshot>('add_offline_account', {
        username: offlineName.trim(),
      });
      setSnapshot(updated);
      setOfflineName('');
      setAccountModalOpen(false);
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleSelectAccount = async (accountId: string) => {
    const updated = await invokeCommand<LauncherSnapshot>('select_account', { accountId });
    setSnapshot(updated);
    setAccountModalOpen(false);
  };

  const handleRemoveAccount = async (accountId: string) => {
    const updated = await invokeCommand<LauncherSnapshot>('remove_account', { accountId });
    setSnapshot(updated);
  };

  const handleToggleContent = async (instanceId: string, slug: string, enabled: boolean) => {
    try {
      const updated = await invokeCommand<LauncherSnapshot>('toggle_instance_content', {
        instanceId,
        slug,
        enabled,
      });
      setSnapshot(updated);
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleRemoveContent = async (instanceId: string, slug: string) => {
    try {
      const updated = await invokeCommand<LauncherSnapshot>('remove_instance_content', {
        instanceId,
        slug,
      });
      setSnapshot(updated);
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleSyncInstance = async (instanceId: string) => {
    setModSyncing(true);
    setErrorMsg(null);
    try {
      const updated = await invokeCommand<LauncherSnapshot>('sync_instance_content', {
        instanceId,
      });
      setSnapshot(updated);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setModSyncing(false);
    }
  };

  const handleSearchModrinth = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedQuery(searchQuery);
  };

  const handleInstallContent = async (hit: ModrinthSearchResult, targetId?: string) => {
    const instanceId = targetId ?? viewedInstance?.id;
    if (!instanceId) return;
    setInstallingSlug(hit.slug);
    setErrorMsg(null);
    try {
      const updated = await invokeCommand<LauncherSnapshot>('install_modrinth_content', {
        instanceId,
        slug: hit.slug,
        title: hit.title,
        summary: hit.description,
        projectType: hit.projectType || discoverType,
        iconUrl: hit.iconUrl,
      });
      setSnapshot(updated);
      if (hit.iconUrl) {
        setHydratedIcons((prev) => ({ ...prev, [hit.slug]: hit.iconUrl! }));
      }
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setInstallingSlug(null);
    }
  };

  const handleCopyCode = () => {
    if (!deviceCode) return;
    navigator.clipboard?.writeText(deviceCode.userCode);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  };

  if (!snapshot || !draftSettings || !activeInstance || !viewedInstance) {
    return (
      <div className="h-full w-full sky-textured-canvas flex items-center justify-center text-zinc-400 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-[#16B85C]" />
      </div>
    );
  }

  const filteredProfileItems = viewedContent.filter((item) => item.contentType === profileContentTab);
  const filteredShowcase =
    showcaseFilter === 'all'
      ? SHOWCASE_ITEMS
      : SHOWCASE_ITEMS.filter((item) => item.category === showcaseFilter);

  const navItems: Array<{ id: MainSection; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'instances', label: 'Profiles', icon: Layers },
    { id: 'discover', label: 'Modrinth', icon: Compass },
  ];

  const sectionLabel =
    section === 'home'
      ? 'Overview'
      : section === 'instances'
      ? 'Profiles'
      : section === 'instance-detail'
      ? viewedInstance.name
      : section === 'discover'
      ? 'Discover Modrinth'
      : 'Settings';

  const isActiveLaunching = launchingInstanceId === activeInstance.id;
  const isActiveRunning = runningInstanceIds.includes(activeInstance.id);

  const runShowcaseAction = (target?: ShowcaseItem['actionTarget']) => {
    setLightboxItem(null);
    if (target === 'create-profile') {
      setCreateModalOpen(true);
    } else if (target === 'discover') {
      openDiscoverForProfile('mod', activeInstance.id);
    } else if (target === 'account') {
      setAuthTab(activeAccount?.accountType === 'msa' ? 'microsoft' : 'offline');
      setAccountModalOpen(true);
    }
  };

  return (
    <div className="h-full w-full sky-textured-canvas text-zinc-100 flex flex-col md:flex-row overflow-hidden">
      {/* Left Navigation Rail — Deep Obsidian Glass */}
      <aside className="hidden md:flex w-[64px] shrink-0 sky-glass-shell border-r border-white/[0.08] flex-col items-center justify-between py-3.5 z-20">
        <div className="flex flex-col items-center gap-4 w-full">
          <button
            type="button"
            onClick={() => setSection('home')}
            title="Sky Launcher"
            className="sky-btn w-10 h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] shadow-[0_6px_16px_rgba(0,0,0,0.4)] flex items-center justify-center cursor-pointer"
          >
            <img src="/icon.png" alt="Sky Client" className="w-6 h-6 rounded" />
          </button>

          <nav className="flex flex-col items-center gap-1.5 w-full px-2" aria-label="Launcher navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                section === item.id || (item.id === 'instances' && section === 'instance-detail');
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => setSection(item.id)}
                  className={`sky-btn group relative w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer ${
                    active
                      ? 'bg-white/[0.11] text-white border border-white/[0.14] shadow-[0_6px_18px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)]'
                      : 'text-zinc-500 hover:text-zinc-100 hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                  <span className="pointer-events-none absolute left-14 px-2.5 py-1 rounded-lg sky-glass-modal border border-white/[0.12] text-[11px] font-medium text-white whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-40">
                    {item.label}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              title="Skin & Account"
              onClick={() => {
                setAuthTab(activeAccount?.accountType === 'msa' ? 'microsoft' : 'offline');
                setAccountModalOpen(true);
              }}
              className="sky-btn group relative w-10 h-10 rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-100 hover:bg-white/[0.06] cursor-pointer"
            >
              <User className="w-[18px] h-[18px]" />
              <span className="pointer-events-none absolute left-14 px-2.5 py-1 rounded-lg sky-glass-modal border border-white/[0.12] text-[11px] font-medium text-white whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-40">
                Account &amp; Skin
              </span>
            </button>
          </nav>
        </div>

        <div className="flex flex-col items-center gap-2 w-full px-2">
          {!isTauriRuntime() && !isEmbed && (
            <a
              href="/"
              title="Back to Website"
              className="sky-btn group relative w-10 h-10 rounded-xl flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/[0.06]"
            >
              <ArrowLeft className="w-[18px] h-[18px]" />
              <span className="pointer-events-none absolute left-14 px-2.5 py-1 rounded-lg sky-glass-modal border border-white/[0.12] text-[11px] font-medium text-white whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-40">
                Back to Site
              </span>
            </a>
          )}

          <button
            type="button"
            title="Settings"
            onClick={() => setSection('settings')}
            className={`sky-btn group relative w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer ${
              section === 'settings'
                ? 'bg-white/[0.11] text-white border border-white/[0.14] shadow-[0_6px_18px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)]'
                : 'text-zinc-500 hover:text-zinc-100 hover:bg-white/[0.06]'
            }`}
          >
            <SettingsIcon className="w-[18px] h-[18px]" />
            <span className="pointer-events-none absolute left-14 px-2.5 py-1 rounded-lg sky-glass-modal border border-white/[0.12] text-[11px] font-medium text-white whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-40">
              Settings
            </span>
          </button>

          <span className="text-[10px] font-mono text-zinc-600 tabular-nums pt-0.5">v1.0</span>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Obsidian Glass Top Bar */}
        <header
          data-tauri-drag-region
          className="h-14 shrink-0 px-4 sm:px-6 sky-glass-shell border-b border-white/[0.08] flex items-center justify-between gap-3 z-10"
        >
          <div data-tauri-drag-region className="flex items-center gap-2.5 min-w-0">
            <img src="/icon.png" alt="Sky Client" className="w-5 h-5 rounded md:hidden shrink-0" />
            <span className="text-sm font-bold text-white whitespace-nowrap">
              Sky Launcher
            </span>
            <span className="text-zinc-600 text-xs">/</span>
            <span className="text-xs font-medium text-zinc-300 truncate">
              {sectionLabel}
            </span>
            <span className="text-zinc-600 text-xs hidden sm:inline">·</span>
            <button
              type="button"
              onClick={() => selectActiveInstance(activeInstance.id)}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer truncate"
            >
              <span className="truncate">{activeInstance.name}</span>
              <span className="font-mono text-[11px] text-[#34D399] tabular-nums">
                {activeInstance.mcVersion}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAuthTab(activeAccount?.accountType === 'msa' ? 'microsoft' : 'offline');
                setAccountModalOpen(true);
              }}
              className="sky-btn h-8.5 pl-2 pr-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] backdrop-blur-md border border-white/[0.1] shadow-[0_4px_14px_rgba(0,0,0,0.3)] flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {activeAccount ? (
                <>
                  <PlayerAvatar username={activeAccount.username} size={20} />
                  <span className="text-xs font-semibold text-white max-w-[110px] truncate">
                    {activeAccount.username}
                  </span>
                  <span className="text-[10px] text-zinc-400 hidden sm:inline">
                    · {activeAccount.accountType === 'msa' ? 'Microsoft' : 'Offline'}
                  </span>
                </>
              ) : (
                <>
                  <User className="w-3.5 h-3.5 text-zinc-300" />
                  <span className="text-xs font-semibold text-white">Offline / Sign In</span>
                </>
              )}
            </button>

            {isTauriRuntime() && (
              <>
                <button
                  type="button"
                  aria-label="Minimize window"
                  onClick={minimizeWindow}
                  className="sky-btn w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Close window"
                  onClick={closeWindow}
                  className="sky-btn w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-red-600 border border-white/[0.09] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </header>

        {errorMsg && (
          <div className="mx-4 sm:mx-6 mt-3 px-3.5 py-2 rounded-xl sky-glass-panel border border-red-500/35 text-xs text-red-200 flex items-center justify-between gap-3 shrink-0">
            <span className="truncate">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-red-300 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active View Content */}
        <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {/* HOME VIEW — Full-Width Hero Banner + Jump back in + Launcher & Client Image Showcase */}
          {section === 'home' && (
            <div key="view-home" className="flex-1 overflow-y-auto p-4 sm:p-6 sky-view-enter">
              <div className="max-w-5xl mx-auto space-y-5">
                {/* 1. Full-Width Active Profile Hero Banner */}
                <section className="group relative rounded-2xl border border-white/[0.11] overflow-hidden bg-[#1D2027] shadow-[0_22px_50px_-14px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(255,255,255,0.08)] min-h-[188px] sm:min-h-[208px] flex flex-col sm:flex-row sm:items-center justify-between gap-5 px-5 py-6 sm:px-7">
                  <img
                    src="/hero-banner.jpg"
                    alt={activeInstance.name}
                    className="absolute inset-0 w-full h-full object-cover opacity-60 transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#0F1116]/95 via-[#0F1116]/75 to-[#0F1116]/45" />

                  {/* Left: Profile Metadata & Title */}
                  <div className="relative z-10 min-w-0 max-w-md space-y-1.5">
                    <div className="text-xs font-medium text-zinc-300 tabular-nums">
                      Active Profile · Fabric {activeInstance.mcVersion}
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white truncate">
                      {activeInstance.name}
                    </h1>
                    <p className="text-xs text-zinc-300/90 tabular-nums truncate">
                      {activeInstance.enabledMods.length} active packages ·{' '}
                      {(draftSettings.ramMb / 1024).toFixed(1)} GB RAM ·{' '}
                      {activeAccount
                        ? `${activeAccount.accountType === 'msa' ? 'Microsoft' : 'Offline'}: ${activeAccount.username}`
                        : 'Choose an offline or Microsoft account'}
                    </p>
                  </div>

                  {/* Right Group: Posed Player Skin + Nametag & Launch Actions */}
                  <div className="relative z-10 flex flex-wrap sm:flex-nowrap items-center gap-4 sm:gap-5 shrink-0">
                    <button
                      type="button"
                      title="Click to switch account or change skin"
                      onClick={() => {
                        setAuthTab(activeAccount?.accountType === 'msa' ? 'microsoft' : 'offline');
                        setAccountModalOpen(true);
                      }}
                      className="hidden md:flex flex-col items-center justify-end px-3 pt-2 pb-1 rounded-xl bg-black/25 hover:bg-black/40 backdrop-blur-md border border-white/[0.09] hover:border-white/[0.18] transition-all duration-200 cursor-pointer shadow-[0_12px_28px_rgba(0,0,0,0.45)]"
                    >
                      <PlayerSkinModel username={activeAccount?.username || 'Steve'} />
                    </button>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => openProfile(activeInstance.id)}
                        className="sky-btn h-10 px-4 rounded-xl bg-white/[0.1] hover:bg-white/[0.17] backdrop-blur-md border border-white/[0.16] text-xs font-semibold text-white shadow-[0_8px_20px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.14)] cursor-pointer whitespace-nowrap"
                      >
                        Manage Profile
                      </button>

                      {isActiveLaunching && progress ? (
                        <div className="min-w-[210px] rounded-xl bg-[#111318]/90 backdrop-blur-md border border-white/[0.12] px-3.5 py-2 shadow-lg">
                          <div className="flex items-center justify-between text-[11px] mb-1.5 gap-3">
                            <span className="text-zinc-200 truncate">{progress.message}</span>
                            <span className="font-mono font-bold text-[#34D399] tabular-nums">
                              {progress.percent}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/[0.1] overflow-hidden">
                            <div
                              className="h-full bg-[#16B85C] transition-all"
                              style={{ width: `${Math.max(6, progress.percent)}%` }}
                            />
                          </div>
                        </div>
                      ) : isActiveRunning ? (
                        <button
                          type="button"
                          disabled
                          className="h-10 px-5 rounded-xl bg-[#162B22]/90 backdrop-blur-md border border-[#16B85C]/45 text-[#34D399] text-xs font-bold flex items-center gap-2 cursor-default whitespace-nowrap shadow-[0_8px_22px_rgba(22,184,92,0.2)]"
                        >
                          <Check className="w-4 h-4" />
                          <span>Running</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={launchingInstanceId !== null}
                          onClick={() => handleLaunch(activeInstance.id)}
                          className="sky-btn sky-btn-launch h-10 px-5 rounded-xl bg-[#16B85C] hover:bg-[#1AC966] disabled:opacity-55 text-white text-xs font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>Launch</span>
                        </button>
                      )}
                    </div>
                  </div>
                </section>

                {/* 2. Jump back in */}
                <section className="sky-glass-panel rounded-2xl border border-white/[0.08] p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-sm font-bold text-white">Jump back in</h2>
                    <button
                      type="button"
                      onClick={() => setSection('instances')}
                      className="text-xs font-medium text-zinc-300 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <span>All instances</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {snapshot.instances.map((inst) => {
                      const count = (snapshot.contentByInstance[inst.id] ?? []).length;
                      const isSelected = inst.id === activeInstance.id;
                      const isInstLaunching = launchingInstanceId === inst.id;
                      const isInstRunning = runningInstanceIds.includes(inst.id);

                      return (
                        <div
                          key={inst.id}
                          className={`sky-glass-card rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                            isSelected || isInstRunning
                              ? 'border-white/[0.24]'
                              : 'border-white/[0.08]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => selectActiveInstance(inst.id)}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <img
                              src={inst.icon}
                              alt={inst.name}
                              className="w-10 h-10 rounded-lg object-cover bg-[#111318] border border-white/[0.1] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white truncate">
                                {inst.name}
                              </div>
                              <div className="text-[11px] text-zinc-400 tabular-nums truncate">
                                Fabric {inst.mcVersion} · {count} items
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              title={`Manage ${inst.name}`}
                              onClick={() => openProfile(inst.id)}
                              className="sky-btn w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                            >
                              <SettingsIcon className="w-3.5 h-3.5" />
                            </button>

                            {isInstRunning ? (
                              <button
                                type="button"
                                disabled
                                title={`${inst.name} is running`}
                                className="h-8 px-2.5 rounded-lg bg-[#162B22] border border-[#16B85C]/40 text-[#34D399] text-[11px] font-bold flex items-center gap-1 cursor-default"
                              >
                                <Check className="w-3 h-3" />
                                <span>Running</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={launchingInstanceId !== null}
                                title={`Play ${inst.name}`}
                                onClick={() => handleLaunch(inst.id)}
                                className="sky-btn w-8 h-8 rounded-lg bg-[#16B85C] hover:bg-[#1AC966] disabled:opacity-55 text-white flex items-center justify-center cursor-pointer shadow-[0_6px_14px_rgba(22,184,92,0.32)]"
                              >
                                {isInstLaunching ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setCreateModalOpen(true)}
                      className="sky-btn rounded-xl border border-dashed border-white/[0.16] hover:border-white/[0.32] bg-white/[0.02] hover:bg-white/[0.06] p-3.5 flex items-center justify-center gap-2 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer min-h-[68px]"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Create New Profile</span>
                    </button>
                  </div>
                </section>

                {/* 3. Launcher & Client Visual Showcase (Screenshots + New Feature Highlights) */}
                <section className="sky-glass-panel rounded-2xl border border-white/[0.08] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-bold text-white">
                        Launcher &amp; Client Showcase
                      </h2>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Screenshots and new additions built into Sky Launcher &amp; Sky Client
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111318]/85 border border-white/[0.08]">
                        {(
                          [
                            { id: 'all', label: 'All' },
                            { id: 'launcher', label: 'Launcher' },
                            { id: 'client', label: 'In-Game' },
                          ] as Array<{ id: ShowcaseFilter; label: string }>
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setShowcaseFilter(tab.id)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              showcaseFilter === tab.id
                                ? 'bg-white/[0.12] text-white'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => openDiscoverForProfile('mod', activeInstance.id)}
                        className="hidden sm:flex items-center gap-1 text-xs font-medium text-[#34D399] hover:text-[#6EE7B7] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Browse Modrinth</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {filteredShowcase.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setLightboxItem(item)}
                        className="sky-glass-card group rounded-xl border border-white/[0.08] hover:border-white/[0.18] overflow-hidden text-left flex flex-col cursor-pointer"
                      >
                        <div className="relative aspect-[16/9] w-full bg-[#111318] overflow-hidden">
                          <img
                            src={item.image}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#111215]/75 via-transparent to-transparent" />
                          <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-black/55 backdrop-blur-md border border-white/[0.12] flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                            <Maximize2 className="w-3.5 h-3.5" />
                          </span>
                        </div>

                        <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="text-[11px] font-medium text-[#34D399]">
                              {item.kicker}
                            </div>
                            <div className="text-xs font-bold text-white mt-0.5 truncate">
                              {item.title}
                            </div>
                          </div>
                          <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">
                            {item.caption}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* INSTANCES SECTION */}
          {section === 'instances' && (
            <div key="view-instances" className="flex-1 overflow-y-auto p-4 sm:p-5 sky-view-enter">
              <div className="max-w-5xl mx-auto space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
                  <div>
                    <h2 className="text-base font-bold text-white">Profiles</h2>
                    <p className="text-xs text-zinc-400">
                      Click any profile to manage Mods, Resource Packs, and Shaders
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(true)}
                    className="sky-btn h-9 px-4 rounded-xl bg-[#F4F4F5] hover:bg-white text-[#111215] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create New Profile</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {snapshot.instances.map((inst) => {
                    const list = snapshot.contentByInstance[inst.id] ?? [];
                    const modsCount = list.filter((i) => i.contentType === 'mod').length;
                    const packsCount = list.filter((i) => i.contentType === 'resourcepack').length;
                    const shadersCount = list.filter((i) => i.contentType === 'shader').length;
                    const isActive = inst.id === activeInstance.id;
                    const isInstLaunching = launchingInstanceId === inst.id;
                    const isInstRunning = runningInstanceIds.includes(inst.id);

                    return (
                      <div
                        key={inst.id}
                        className={`sky-glass-card rounded-2xl border p-4 flex flex-col justify-between gap-4 ${
                          isActive
                            ? 'border-white/[0.24]'
                            : 'border-white/[0.08]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => openProfile(inst.id)}
                            className="flex items-center gap-3.5 text-left flex-1 min-w-0 cursor-pointer"
                          >
                            <img
                              src={inst.icon}
                              alt={inst.name}
                              className="w-12 h-12 rounded-xl object-cover bg-[#111318] border border-white/[0.08] shrink-0"
                            />
                            <div className="min-w-0">
                              <span className="text-sm font-bold text-white truncate block">
                                {inst.name}
                              </span>
                              <div className="text-xs text-zinc-300 mt-0.5 tabular-nums font-medium">
                                Fabric · Minecraft {inst.mcVersion}
                              </div>
                              <div className="text-[11px] text-zinc-400 mt-1 tabular-nums">
                                {modsCount} mods · {packsCount} packs · {shadersCount} shaders
                              </div>
                            </div>
                          </button>

                          {!inst.pinned && (
                            <button
                              type="button"
                              aria-label={`Delete ${inst.name}`}
                              onClick={() => handleDeleteInstance(inst.id)}
                              className="p-1.5 rounded-md text-zinc-500 hover:text-red-400 hover:bg-white/[0.06] cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-3 border-t border-white/[0.07]">
                          <button
                            type="button"
                            onClick={() => openProfile(inst.id)}
                            className="sky-btn flex-1 h-8.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-semibold text-zinc-200 cursor-pointer"
                          >
                            Open Profile
                          </button>
                          {isInstRunning ? (
                            <button
                              type="button"
                              disabled
                              className="h-8.5 px-4 rounded-lg bg-[#162B22] border border-[#16B85C]/40 text-[#34D399] text-xs font-bold flex items-center gap-1.5 cursor-default whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Running</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={launchingInstanceId !== null}
                              onClick={() => handleLaunch(inst.id)}
                              className="sky-btn sky-btn-launch h-8.5 px-4 rounded-lg bg-[#16B85C] hover:bg-[#1AC966] disabled:opacity-60 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              {isInstLaunching ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Play className="w-3.5 h-3.5 fill-current" />
                              )}
                              <span>{isInstLaunching ? 'Launching...' : 'Play'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* INSTANCE PROFILE DETAIL VIEW */}
          {section === 'instance-detail' && (
            <div className="sky-view-enter flex-1 flex flex-col min-h-0 p-4 sm:p-5">
              <div className="max-w-5xl w-full mx-auto flex-1 flex flex-col min-h-0">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.08] shrink-0">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSection('instances')}
                      className="sky-btn w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <img
                      src={viewedInstance.icon}
                      alt={viewedInstance.name}
                      className="w-11 h-11 rounded-lg object-cover bg-[#111318] border border-white/[0.1] shrink-0 shadow-md"
                    />
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold text-white truncate">
                        {viewedInstance.name}
                      </h2>
                      <div className="text-xs text-zinc-400 tabular-nums font-medium">
                        Fabric Loader · Minecraft {viewedInstance.mcVersion}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        invokeCommand('open_instance_folder', { instanceId: viewedInstance.id }).catch(
                          () => {},
                        )
                      }
                      className="sky-btn h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Folder</span>
                    </button>

                    <button
                      type="button"
                      disabled={modSyncing}
                      onClick={() => handleSyncInstance(viewedInstance.id)}
                      className="sky-btn h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-xs font-semibold text-[#34D399] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${modSyncing ? 'animate-spin' : ''}`} />
                      <span>{modSyncing ? 'Syncing...' : 'Sync Modrinth'}</span>
                    </button>

                    {runningInstanceIds.includes(viewedInstance.id) ? (
                      <button
                        type="button"
                        disabled
                        className="h-9 px-4 rounded-lg bg-[#162B22] border border-[#16B85C]/40 text-xs font-bold text-[#34D399] flex items-center gap-1.5 cursor-default whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Running</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={launchingInstanceId !== null}
                        onClick={() => handleLaunch(viewedInstance.id)}
                        className="sky-btn sky-btn-launch h-9 px-4 rounded-lg bg-[#16B85C] hover:bg-[#1AC966] disabled:opacity-60 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        {launchingInstanceId === viewedInstance.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                        <span>
                          {launchingInstanceId === viewedInstance.id ? 'Launching...' : 'Play'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-black/30 border border-white/[0.08] backdrop-blur-sm">
                    {(
                      [
                        { id: 'mod', label: 'Mods' },
                        { id: 'resourcepack', label: 'Resource Packs' },
                        { id: 'shader', label: 'Shaders' },
                      ] as Array<{ id: ContentType; label: string }>
                    ).map((sub) => {
                      const count = viewedContent.filter((i) => i.contentType === sub.id).length;
                      const active = profileContentTab === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setProfileContentTab(sub.id)}
                          className={`sky-btn px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap tabular-nums ${
                            active
                              ? 'bg-white/[0.12] text-white shadow-sm'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {sub.label} ({count})
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => openDiscoverForProfile(profileContentTab, viewedInstance.id)}
                    className="sky-btn sky-btn-launch h-8 px-3.5 rounded-lg bg-[#16B85C] hover:bg-[#1AC966] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      Add{' '}
                      {profileContentTab === 'mod'
                        ? 'Mods'
                        : profileContentTab === 'resourcepack'
                        ? 'Resource Packs'
                        : 'Shaders'}{' '}
                      from Modrinth
                    </span>
                  </button>
                </div>

                {/* Modrinth Content List for Profile */}
                <div className="flex-1 overflow-y-auto mt-4 pr-1 space-y-2">
                  {filteredProfileItems.length === 0 ? (
                    <div className="sky-glass-panel rounded-xl p-8 text-center space-y-3">
                      <div className="w-10 h-10 rounded-lg bg-[#162B22] text-[#34D399] flex items-center justify-center mx-auto">
                        <ModrinthLogo className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white">
                          No{' '}
                          {profileContentTab === 'mod'
                            ? 'mods'
                            : profileContentTab === 'resourcepack'
                            ? 'resource packs'
                            : 'shader packs'}{' '}
                          installed yet
                        </div>
                        <p className="text-xs text-zinc-400 mt-1">
                          Browse Modrinth to install directly into {viewedInstance.name}.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openDiscoverForProfile(profileContentTab, viewedInstance.id)}
                        className="sky-btn sky-btn-launch h-9 px-4 rounded-lg bg-[#16B85C] hover:bg-[#1AC966] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Browse Modrinth</span>
                      </button>
                    </div>
                  ) : (
                    filteredProfileItems.map((item) => (
                      <div
                        key={item.slug}
                        className={`sky-glass-card px-3.5 py-3 rounded-xl flex items-center justify-between gap-4 ${
                          item.enabled ? '' : 'opacity-65'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ProjectIcon
                            iconUrl={item.iconUrl}
                            name={item.name}
                            contentType={item.contentType}
                            size={40}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-bold text-white truncate">{item.name}</span>
                              <span className="text-zinc-600">·</span>
                              <span className="text-zinc-400">{item.category}</span>
                              {item.installedVersion && (
                                <>
                                  <span className="text-zinc-600 hidden sm:inline">·</span>
                                  <span className="font-mono text-[11px] text-[#34D399] tabular-nums hidden sm:inline">
                                    {item.installedVersion}
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                              {item.summary}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <a
                            href={item.modrinthUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="Open on Modrinth"
                            className="text-zinc-500 hover:text-[#34D399] transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>

                          {item.pinned ? (
                            <span className="text-[11px] font-bold text-[#34D399] whitespace-nowrap">
                              Core
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={item.enabled}
                                onClick={() =>
                                  handleToggleContent(viewedInstance.id, item.slug, !item.enabled)
                                }
                                className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${
                                  item.enabled ? 'bg-[#16B85C]' : 'bg-white/[0.12]'
                                }`}
                              >
                                <span
                                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                                    item.enabled ? 'translate-x-4' : 'translate-x-0'
                                  }`}
                                />
                              </button>

                              <button
                                type="button"
                                aria-label={`Remove ${item.name}`}
                                onClick={() => handleRemoveContent(viewedInstance.id, item.slug)}
                                className="p-1 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* DISCOVER MODRINTH SECTION WITH INFINITE SCROLL */}
          {section === 'discover' && (
            <div className="sky-view-enter flex-1 flex flex-col min-h-0 p-4 sm:p-5">
              <div className="max-w-5xl w-full mx-auto flex-1 flex flex-col min-h-0">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-white/[0.08] shrink-0">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-lg bg-[#162B22] border border-[#16B85C]/30 flex items-center justify-center text-[#34D399] shadow-sm">
                      <ModrinthLogo className="w-5 h-5" />
                    </span>
                    <div>
                      <h2 className="text-base font-bold text-white flex items-center gap-2">
                        <span>Discover Modrinth</span>
                        {totalHits > 0 && (
                          <span className="text-[11px] font-mono font-normal text-[#34D399] tabular-nums">
                            {searchResults.length.toLocaleString()} / {totalHits.toLocaleString()}
                          </span>
                        )}
                      </h2>
                      <p className="text-xs text-zinc-400">
                        Installing into{' '}
                        <span className="text-white font-semibold">{viewedInstance.name}</span> (
                        {viewedInstance.mcVersion}) · Scroll to load more
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setFilterByInstanceVersion((v) => !v)}
                      className={`sky-btn h-8 px-3 rounded-lg border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                        filterByInstanceVersion
                          ? 'bg-[#162B22] border-[#16B85C]/45 text-[#34D399]'
                          : 'bg-white/[0.06] border-white/[0.09] text-zinc-300 hover:text-white'
                      }`}
                    >
                      {filterByInstanceVersion
                        ? `Version: ${viewedInstance.mcVersion}`
                        : 'Version: All'}
                    </button>

                    <select
                      value={viewedInstance.id}
                      onChange={(e) => setSelectedInstanceId(e.target.value)}
                      className="h-8 px-2.5 rounded-lg bg-[#111318] border border-white/[0.1] text-xs font-medium text-white focus:outline-none focus:border-white/[0.25]"
                    >
                      {snapshot.instances.map((inst) => (
                        <option key={inst.id} value={inst.id}>
                          {inst.name} ({inst.mcVersion})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-black/30 border border-white/[0.08] backdrop-blur-sm">
                    {(
                      [
                        { id: 'mod', label: 'Mods' },
                        { id: 'resourcepack', label: 'Resource Packs' },
                        { id: 'shader', label: 'Shaders' },
                      ] as Array<{ id: ContentType; label: string }>
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setDiscoverType(t.id)}
                        className={`sky-btn flex-1 sm:flex-none px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          discoverType === t.id
                            ? 'bg-white/[0.12] text-white shadow-sm'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleSearchModrinth} className="flex-1 flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={`Search Modrinth ${discoverType === 'resourcepack' ? 'resource packs' : discoverType === 'shader' ? 'shaders' : 'Fabric mods'}...`}
                        className="w-full h-9 pl-8 pr-3 rounded-lg bg-black/35 border border-white/[0.09] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.25]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={searchingMods}
                      className="sky-btn h-9 px-4 rounded-lg bg-[#F4F4F5] hover:bg-white text-[#111215] text-xs font-bold cursor-pointer whitespace-nowrap shadow-sm"
                    >
                      {searchingMods ? 'Searching...' : 'Search'}
                    </button>
                  </form>
                </div>

                {/* Infinite Scrollable Results Grid */}
                <div ref={discoverScrollRef} className="flex-1 overflow-y-auto mt-3.5 pr-1">
                  {searchingMods && searchResults.length === 0 ? (
                    <div className="h-52 flex items-center justify-center text-xs text-zinc-400 gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#34D399]" />
                      <span>Loading Modrinth catalog...</span>
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="h-52 flex flex-col items-center justify-center gap-3 text-xs text-zinc-400">
                      <span>
                        No exact {viewedInstance.mcVersion} Modrinth listings matched.
                      </span>
                      {filterByInstanceVersion && (
                        <button
                          type="button"
                          onClick={() => setFilterByInstanceVersion(false)}
                          className="sky-btn h-8 px-3.5 rounded-lg bg-[#F4F4F5] hover:bg-white text-[#111215] font-bold cursor-pointer"
                        >
                          Show All Minecraft Versions
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {searchResults.map((hit) => {
                          const alreadyInstalled = viewedContent.some((m) => m.slug === hit.slug);
                          return (
                            <div
                              key={hit.slug}
                              className="sky-glass-card p-3.5 rounded-xl flex items-start justify-between gap-3"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <ProjectIcon
                                  iconUrl={hit.iconUrl}
                                  name={hit.title}
                                  contentType={hit.projectType}
                                  size={44}
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-white truncate">
                                    {hit.title}
                                  </div>
                                  <div className="text-[11px] text-[#34D399] tabular-nums mt-0.5">
                                    by {hit.author} · {formatDownloads(hit.downloads)} downloads
                                  </div>
                                  <p className="text-[11px] text-zinc-400 line-clamp-2 mt-1">
                                    {hit.description}
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={alreadyInstalled || installingSlug === hit.slug}
                                onClick={() => handleInstallContent(hit)}
                                className="sky-btn sky-btn-launch h-8 px-3 rounded-lg bg-[#16B85C] hover:bg-[#1AC966] disabled:bg-white/[0.06] disabled:text-[#34D399] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                              >
                                {installingSlug === hit.slug ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : alreadyInstalled ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  <Download className="w-3.5 h-3.5" />
                                )}
                                <span>{alreadyInstalled ? 'Installed' : 'Install'}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      {/* Infinite Scroll Sentinel */}
                      <div ref={sentinelRef} className="py-5 flex items-center justify-center">
                        {loadingMore ? (
                          <div className="flex items-center gap-2 text-xs text-[#34D399]">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Loading more from Modrinth...</span>
                          </div>
                        ) : hasMoreResults ? (
                          <button
                            type="button"
                            onClick={() => fetchDiscoverPage(searchResults.length, true)}
                            className="sky-btn h-8 px-4 rounded-lg bg-white/[0.06] border border-white/[0.1] text-xs font-semibold text-[#34D399] hover:bg-white/[0.12] cursor-pointer"
                          >
                            Load more ({(totalHits - searchResults.length).toLocaleString()} remaining)
                          </button>
                        ) : (
                          <span className="text-[11px] text-zinc-500">
                            All {searchResults.length.toLocaleString()} Modrinth listings loaded
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SETTINGS VIEW */}
          {section === 'settings' && (
            <div className="sky-view-enter flex-1 overflow-y-auto p-4 sm:p-5">
              <div className="max-w-3xl mx-auto space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
                  <div>
                    <h2 className="text-base font-bold text-white">Launcher Settings</h2>
                    <p className="text-xs text-zinc-400">
                      JVM memory allocation, Java 21 runtime, and window defaults
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => applySettings(draftSettings, true)}
                    className="sky-btn h-8 px-4 rounded-lg bg-[#F4F4F5] hover:bg-white text-xs font-bold text-[#111215] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                  >
                    {savedNotice ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <SettingsIcon className="w-3.5 h-3.5" />
                    )}
                    <span>{savedNotice ? 'Saved' : 'Save Changes'}</span>
                  </button>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div className="sky-glass-panel rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">Memory Allocation (RAM)</span>
                      <span className="font-mono text-zinc-200 tabular-nums">
                        {(draftSettings.ramMb / 1024).toFixed(1)} GB ({draftSettings.ramMb} MB)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2048}
                      max={16384}
                      step={512}
                      value={draftSettings.ramMb}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, ramMb: Number(e.target.value) })
                      }
                      className="w-full accent-[#F4F4F5] cursor-pointer"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {RAM_PRESETS.map((mb) => (
                        <button
                          key={mb}
                          type="button"
                          onClick={() => setDraftSettings({ ...draftSettings, ramMb: mb })}
                          className={`sky-btn px-2.5 py-1 rounded text-[11px] font-mono tabular-nums cursor-pointer ${
                            draftSettings.ramMb === mb
                              ? 'bg-[#F4F4F5] text-[#111215] font-bold'
                              : 'bg-black/35 text-zinc-400 hover:text-zinc-200 border border-white/[0.08]'
                          }`}
                        >
                          {mb / 1024} GB
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="sky-glass-panel rounded-xl p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="font-semibold text-white">Java 21 Executable</label>
                      <span className="text-[11px] text-zinc-400">
                        {snapshot.detectedJava
                          ? `Detected: ${snapshot.detectedJava}`
                          : 'Auto-downloads Adoptium JRE 21 if missing'}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={draftSettings.javaPath}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, javaPath: e.target.value })
                      }
                      placeholder="Leave empty for automatic Java 21 detection"
                      className="w-full h-9 px-3 rounded-lg bg-black/35 border border-white/[0.09] font-mono text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.25]"
                    />
                  </div>

                  <div className="sky-glass-panel rounded-xl p-4 space-y-2.5">
                    <span className="font-semibold text-white block">Game Window Resolution</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={854}
                        value={draftSettings.width}
                        onChange={(e) =>
                          setDraftSettings({
                            ...draftSettings,
                            width: Math.max(854, Number(e.target.value) || 1280),
                          })
                        }
                        className="w-24 h-9 px-3 rounded-lg bg-black/35 border border-white/[0.09] font-mono text-zinc-100 tabular-nums"
                      />
                      <span className="text-zinc-500">×</span>
                      <input
                        type="number"
                        min={480}
                        value={draftSettings.height}
                        onChange={(e) =>
                          setDraftSettings({
                            ...draftSettings,
                            height: Math.max(480, Number(e.target.value) || 720),
                          })
                        }
                        className="w-24 h-9 px-3 rounded-lg bg-black/35 border border-white/[0.09] font-mono text-zinc-100 tabular-nums"
                      />
                      <div className="flex items-center gap-1.5 sm:ml-2">
                        {RESOLUTION_PRESETS.map((res) => (
                          <button
                            key={res.label}
                            type="button"
                            onClick={() =>
                              setDraftSettings({
                                ...draftSettings,
                                width: res.width,
                                height: res.height,
                              })
                            }
                            className="sky-btn h-8 px-2.5 rounded-lg bg-black/35 border border-white/[0.08] text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                          >
                            {res.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="sky-glass-panel rounded-xl p-4 space-y-3">
                    <label className="flex items-center justify-between gap-4 cursor-pointer">
                      <div>
                        <div className="font-semibold text-white">Auto-update Sky Client</div>
                        <div className="text-[11px] text-zinc-400">
                          Fetch the newest compatible build from Modrinth before launch
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={draftSettings.autoUpdateSkyClient}
                        onChange={(e) =>
                          setDraftSettings({
                            ...draftSettings,
                            autoUpdateSkyClient: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-[#16B85C] cursor-pointer shrink-0"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-4 cursor-pointer pt-2.5 border-t border-white/[0.07]">
                      <div>
                        <div className="font-semibold text-white">Minimize launcher on start</div>
                        <div className="text-[11px] text-zinc-400">
                          Hide Sky Launcher while Minecraft is running and restore on exit
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={draftSettings.closeOnLaunch}
                        onChange={(e) =>
                          setDraftSettings({ ...draftSettings, closeOnLaunch: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#16B85C] cursor-pointer shrink-0"
                      />
                    </label>
                  </div>

                  <div className="sky-glass-panel rounded-xl p-4 space-y-3">
                    <div>
                      <label className="font-semibold text-white block mb-1.5">JVM Arguments</label>
                      <input
                        type="text"
                        value={draftSettings.jvmArgs}
                        onChange={(e) =>
                          setDraftSettings({ ...draftSettings, jvmArgs: e.target.value })
                        }
                        className="w-full h-9 px-3 rounded-lg bg-black/35 border border-white/[0.09] font-mono text-[11px] text-zinc-200 focus:outline-none focus:border-white/[0.25]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-white block mb-1.5">
                        Microsoft Azure Client ID
                      </label>
                      <input
                        type="text"
                        value={draftSettings.msClientId}
                        onChange={(e) =>
                          setDraftSettings({ ...draftSettings, msClientId: e.target.value })
                        }
                        className="w-full h-9 px-3 rounded-lg bg-black/35 border border-white/[0.09] font-mono text-[11px] text-zinc-200 focus:outline-none focus:border-white/[0.25]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Mobile Bottom Navigation (< md) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden h-14 shrink-0 sky-glass-shell border-t border-white/[0.08] grid grid-cols-4"
        >
          {[
            ...navItems,
            { id: 'settings' as MainSection, label: 'Settings', icon: SettingsIcon },
          ].map((item) => {
            const Icon = item.icon;
            const active =
              section === item.id || (item.id === 'instances' && section === 'instance-detail');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer transition-colors ${
                  active ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Create New Profile Modal (Sky Client vs Vanilla + All Versions up to 26.3) */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateInstance}
            className="sky-glass-modal sky-modal-enter w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-white/[0.12] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Create New Profile</h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-zinc-300 mb-1.5">Profile Name</label>
                <input
                  type="text"
                  required
                  value={newInstanceName}
                  onChange={(e) => setNewInstanceName(e.target.value)}
                  placeholder="e.g. Survival 26.3"
                  className="w-full h-9 px-3 rounded-lg bg-[#111318] border border-white/[0.08] text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.25]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-medium text-zinc-300">
                  Add Sky Client or keep it Vanilla?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIncludeSkyClient(true)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      includeSkyClient
                        ? 'bg-[#252933] border-white/[0.32] text-white'
                        : 'bg-[#111318] border-white/[0.07] text-zinc-400 hover:border-white/[0.16]'
                    }`}
                  >
                    <div className="font-bold text-xs text-white">Add Sky Client</div>
                    <div className="text-[11px] text-zinc-400 mt-1 leading-snug">
                      Sky Client + Sodium, Lithium, FerriteCore, ImmediatelyFast &amp; Fabric API
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIncludeSkyClient(false)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      !includeSkyClient
                        ? 'bg-[#252933] border-white/[0.32] text-white'
                        : 'bg-[#111318] border-white/[0.07] text-zinc-400 hover:border-white/[0.16]'
                    }`}
                  >
                    <div className="font-bold text-xs text-white">Keep Vanilla</div>
                    <div className="text-[11px] text-zinc-400 mt-1 leading-snug">
                      Clean Fabric profile with only Sodium &amp; Fabric API
                    </div>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-medium text-zinc-300">
                    Minecraft Version (1.7.10 – 26.3)
                  </label>
                  <span className="font-mono text-zinc-200">{newInstanceVersion}</span>
                </div>
                <input
                  type="text"
                  value={versionFilter}
                  onChange={(e) => setVersionFilter(e.target.value)}
                  placeholder="Filter version (e.g. 26.3, 1.21, 1.8.9)..."
                  className="w-full h-8 px-3 rounded-lg bg-[#111318] border border-white/[0.08] text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.25]"
                />
                <div className="max-h-36 overflow-y-auto rounded-lg bg-[#111318] border border-white/[0.07] p-1.5 grid grid-cols-4 gap-1">
                  {filteredVersions.map((ver) => {
                    const selected = newInstanceVersion === ver;
                    return (
                      <button
                        key={ver}
                        type="button"
                        onClick={() => setNewInstanceVersion(ver)}
                        className={`h-7 rounded text-[11px] font-mono tabular-nums cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#F4F4F5] text-[#111215] font-bold'
                            : 'bg-[#1D2027] text-zinc-300 hover:bg-[#252933]'
                        }`}
                      >
                        {ver}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="sky-btn h-9 px-4 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="sky-btn sky-btn-launch h-9 px-4 rounded-lg bg-[#16B85C] hover:bg-[#1AC966] text-xs font-bold text-white cursor-pointer"
              >
                Create Profile
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Account Switcher Modal — Offline Account & Microsoft Login */}
      {accountModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="sky-glass-modal sky-modal-enter w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-white/[0.12] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Minecraft Account</h3>
              <button
                type="button"
                onClick={() => {
                  stopPolling();
                  setDeviceCode(null);
                  setAuthLoading(false);
                  setAccountModalOpen(false);
                }}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Saved Accounts */}
            {snapshot.accounts.length > 0 && (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {snapshot.accounts.map((acc) => {
                  const selected = acc.id === snapshot.activeAccountId;
                  return (
                    <div
                      key={acc.id}
                      className={`px-3 py-2 rounded-lg border flex items-center justify-between transition-colors ${
                        selected
                          ? 'bg-[#252933] border-white/[0.28]'
                          : 'bg-[#111318] border-white/[0.07]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectAccount(acc.id)}
                        className="flex items-center gap-2.5 flex-1 text-left cursor-pointer min-w-0"
                      >
                        <PlayerAvatar username={acc.username} size={24} />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {acc.username}
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            {acc.accountType === 'msa' ? 'Microsoft Account' : 'Offline Account'}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        aria-label={`Remove ${acc.username}`}
                        onClick={() => handleRemoveAccount(acc.id)}
                        className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Auth Mode Switcher: Offline Account vs Microsoft Account */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111318] border border-white/[0.07]">
              <button
                type="button"
                onClick={() => setAuthTab('offline')}
                className={`flex-1 py-1.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  authTab === 'offline'
                    ? 'bg-[#252933] text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Offline Account</span>
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('microsoft')}
                className={`flex-1 py-1.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  authTab === 'microsoft'
                    ? 'bg-[#252933] text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Microsoft Sign In</span>
              </button>
            </div>

            {authTab === 'offline' ? (
              <form onSubmit={handleAddOffline} className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300 block">
                    Play without signing in to Microsoft
                  </label>
                  <input
                    type="text"
                    required
                    value={offlineName}
                    onChange={(e) => setOfflineName(e.target.value)}
                    placeholder="Enter any Minecraft username (1–16 chars)"
                    maxLength={16}
                    className="w-full h-9 px-3 rounded-lg bg-[#111318] border border-white/[0.08] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.25]"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="sky-btn h-9 px-4 rounded-lg bg-[#F4F4F5] hover:bg-white text-xs font-bold text-[#111215] cursor-pointer whitespace-nowrap"
                  >
                    Use Offline Account
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-2.5">
                {deviceCode ? (
                  <div className="p-3.5 rounded-lg bg-[#111318] border border-white/[0.08] space-y-2.5">
                    <div className="text-xs text-zinc-300">
                      Open{' '}
                      <a
                        href={deviceCode.verificationUri}
                        target="_blank"
                        rel="noreferrer"
                        className="text-white underline"
                      >
                        {deviceCode.verificationUri}
                      </a>{' '}
                      and enter this code:
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-lg font-bold tracking-widest text-white">
                        {deviceCode.userCode}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        className="sky-btn h-8 px-3 rounded-md bg-white/[0.07] hover:bg-white/[0.12] text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedCode ? (
                          <Check className="w-3.5 h-3.5 text-[#34D399]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                      <Loader2 className="w-3 h-3 animate-spin text-zinc-200" />
                      <span>Waiting for Microsoft authorization...</span>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={handleStartMsLogin}
                    className="sky-btn w-full h-9 rounded-lg bg-[#F4F4F5] hover:bg-white text-xs font-bold text-[#111215] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {authLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Shield className="w-3.5 h-3.5" />
                    )}
                    <span>Sign in with Microsoft</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Showcase Screenshot Lightbox Modal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="sky-glass-modal sky-modal-enter w-full max-w-3xl rounded-2xl border border-white/[0.14] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-[#0F1115]">
              <img
                src={lightboxItem.image}
                alt={lightboxItem.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[60vh] object-contain mx-auto"
              />
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setLightboxItem(null)}
                className="sky-btn absolute top-3 right-3 w-8 h-8 rounded-lg bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/[0.14] flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08]">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#34D399]">
                  {lightboxItem.kicker}
                </div>
                <h3 className="text-base font-bold text-white mt-0.5">{lightboxItem.title}</h3>
                <p className="text-xs text-zinc-400 mt-1">{lightboxItem.caption}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {lightboxItem.actionLabel && lightboxItem.actionTarget && (
                  <button
                    type="button"
                    onClick={() => runShowcaseAction(lightboxItem.actionTarget)}
                    className="sky-btn sky-btn-launch h-9 px-4 rounded-lg bg-[#16B85C] hover:bg-[#1AC966] text-xs font-bold text-white cursor-pointer"
                  >
                    {lightboxItem.actionLabel}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  className="sky-btn h-9 px-4 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
