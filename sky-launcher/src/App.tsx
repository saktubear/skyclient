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

function getInitialSection(): MainSection {
  try {
    const view = new URLSearchParams(window.location.search).get('view');
    if (view === 'home' || view === 'instances' || view === 'discover' || view === 'settings') {
      return view;
    }
  } catch {
    // Ignore search param errors
  }
  return 'home';
}

const RESOLUTION_PRESETS = [
  { label: '720p', width: 1280, height: 720 },
  { label: '1080p', width: 1920, height: 1080 },
  { label: '1440p', width: 2560, height: 1440 },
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
        className="rounded-lg bg-[#161E22] border border-[#1BD96A]/25 flex items-center justify-center text-[#1BD96A] shrink-0"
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
      className="rounded-lg object-cover bg-[#181D24] border border-white/[0.1] shrink-0"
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
        className="inline-flex items-center justify-center rounded-md bg-sky-500/20 border border-sky-400/25 text-xs font-bold text-sky-200 shrink-0"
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

export default function App() {
  const [section, setSection] = useState<MainSection>(getInitialSection);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>('sky-client-1.21.11');
  const [profileContentTab, setProfileContentTab] = useState<ContentType>('mod');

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

  // Initial / filter reset fetch when opening Discover or switching type/query/version
  useEffect(() => {
    if (section !== 'discover') return;
    if (discoverScrollRef.current) {
      discoverScrollRef.current.scrollTop = 0;
    }
    fetchDiscoverPage(0, false);
  }, [section, discoverType, submittedQuery, filterByInstanceVersion, viewedInstance?.mcVersion, fetchDiscoverPage]);

  // Infinite scroll IntersectionObserver for Modrinth catalog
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

  const openDiscoverForProfile = (type: ContentType) => {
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

  const handleInstallContent = async (hit: ModrinthSearchResult) => {
    if (!viewedInstance) return;
    setInstallingSlug(hit.slug);
    setErrorMsg(null);
    try {
      const updated = await invokeCommand<LauncherSnapshot>('install_modrinth_content', {
        instanceId: viewedInstance.id,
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
      <div className="h-full w-full bg-[#080A0F] flex items-center justify-center text-slate-400 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-sky-400" />
      </div>
    );
  }

  const filteredProfileItems = viewedContent.filter((item) => item.contentType === profileContentTab);

  return (
    <div className="h-full w-full bg-[#080A0F] text-slate-100 flex border border-white/[0.08] overflow-hidden">
      {/* Left Navigation Rail */}
      <aside className="w-[64px] shrink-0 bg-[#0D1017] border-r border-white/[0.07] flex flex-col items-center justify-between py-3.5">
        <div className="flex flex-col items-center gap-4 w-full">
          <button
            type="button"
            onClick={() => setSection('home')}
            title="Sky Launcher"
            className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#171D29] to-[#10141D] hover:from-[#1D2535] hover:to-[#151A26] border border-white/[0.1] flex items-center justify-center transition-transform hover:scale-105 cursor-pointer shadow-lg shadow-black/40"
          >
            <img src="/icon.png" alt="Sky Client" className="w-6 h-6 rounded" />
          </button>

          <nav className="flex flex-col items-center gap-1.5 w-full px-2">
            {[
              { id: 'home' as MainSection, label: 'Home', icon: Home },
              { id: 'discover' as MainSection, label: 'Discover Modrinth', icon: Compass },
              { id: 'instances' as MainSection, label: 'Instances', icon: Layers },
            ].map((item) => {
              const Icon = item.icon;
              const active =
                section === item.id || (item.id === 'instances' && section === 'instance-detail');
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => setSection(item.id)}
                  className={`group relative w-10 h-10 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                    active
                      ? 'bg-[#192231] text-sky-300 border border-sky-400/25 shadow-inner'
                      : 'text-slate-500 hover:text-slate-200 hover:bg-white/[0.05]'
                  }`}
                >
                  {active && (
                    <span className="absolute -left-2 w-1 h-5 rounded-r-full bg-sky-400" />
                  )}
                  <Icon className="w-[18px] h-[18px]" />
                  <span className="pointer-events-none absolute left-12 px-2.5 py-1 rounded-md bg-[#161B26] border border-white/[0.1] text-[11px] font-medium text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity z-40 shadow-xl">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-2.5 w-full px-2">
          <button
            type="button"
            title="Settings"
            onClick={() => setSection('settings')}
            className={`group relative w-10 h-10 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
              section === 'settings'
                ? 'bg-[#192231] text-sky-300 border border-sky-400/25'
                : 'text-slate-500 hover:text-slate-200 hover:bg-white/[0.05]'
            }`}
          >
            {section === 'settings' && (
              <span className="absolute -left-2 w-1 h-5 rounded-r-full bg-sky-400" />
            )}
            <SettingsIcon className="w-[18px] h-[18px]" />
            <span className="pointer-events-none absolute left-12 px-2.5 py-1 rounded-md bg-[#161B26] border border-white/[0.1] text-[11px] font-medium text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity z-40 shadow-xl">
              Settings
            </span>
          </button>
          <span className="text-[10px] font-mono text-slate-600 tabular-nums">v1.0</span>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header
          data-tauri-drag-region
          className="h-14 shrink-0 px-5 bg-[#0E1118] border-b border-white/[0.07] flex items-center justify-between gap-4"
        >
          <div data-tauri-drag-region className="flex items-center gap-2.5 min-w-0">
            <span
              className="text-sm font-bold tracking-tight text-white whitespace-nowrap"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Sky Launcher
            </span>
            <span className="text-slate-700">/</span>
            <button
              type="button"
              onClick={() => openProfile(activeInstance.id)}
              className="px-2.5 py-1 rounded-md bg-[#141923] hover:bg-[#1B2230] border border-white/[0.07] text-xs font-medium text-slate-200 flex items-center gap-2 truncate cursor-pointer transition-colors"
            >
              <span className="truncate">{activeInstance.name}</span>
              <span className="text-sky-300/90 font-mono text-[11px] shrink-0">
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
              className="h-9 pl-2 pr-3 rounded-lg bg-gradient-to-r from-[#141B26] to-[#192334] hover:from-[#192230] hover:to-[#202D42] border border-white/[0.1] flex items-center gap-2.5 transition-all cursor-pointer whitespace-nowrap"
            >
              {activeAccount ? (
                <>
                  <PlayerAvatar username={activeAccount.username} size={24} bust />
                  <div className="text-left leading-tight">
                    <div className="text-[9px] font-semibold uppercase tracking-wider text-sky-300/80">
                      {activeAccount.accountType === 'msa' ? 'Microsoft' : 'Offline'}
                    </div>
                    <div className="text-xs font-bold text-white max-w-[115px] truncate">
                      {activeAccount.username}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <span className="w-6 h-6 rounded bg-sky-500/15 flex items-center justify-center text-sky-300">
                    <User className="w-3.5 h-3.5" />
                  </span>
                  <div className="text-left leading-tight">
                    <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                      Account
                    </div>
                    <div className="text-xs font-bold text-white">Offline / Sign In</div>
                  </div>
                </>
              )}
            </button>

            {isTauriRuntime() && (
              <>
                <button
                  type="button"
                  aria-label="Minimize window"
                  onClick={minimizeWindow}
                  className="w-8 h-8 rounded-lg bg-[#151922] hover:bg-white/[0.08] border border-white/[0.07] flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Close window"
                  onClick={closeWindow}
                  className="w-8 h-8 rounded-lg bg-[#151922] hover:bg-red-500/80 border border-white/[0.07] flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </header>

        {errorMsg && (
          <div className="mx-5 mt-3 px-3.5 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200 flex items-center justify-between gap-3 shrink-0">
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
          {/* HOME VIEW */}
          {section === 'home' && (
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Hero Banner */}
              <section className="relative h-[196px] rounded-2xl overflow-hidden border border-white/[0.1] bg-[#121620] flex items-center justify-between px-7 shadow-xl shadow-black/40">
                <img
                  src="/hero-banner.jpg"
                  alt="Sky Client"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#080A0F]/95 via-[#080A0F]/70 to-[#080A0F]/35" />

                <div className="relative z-10 max-w-md space-y-2">
                  <div className="text-[11px] font-semibold text-sky-300 tracking-wide">
                    Active Profile · Fabric {activeInstance.mcVersion}
                  </div>
                  <h1
                    className="text-3xl font-bold tracking-tight text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {activeInstance.name}
                  </h1>
                  <p className="text-xs text-slate-300">
                    {activeInstance.enabledMods.length} active packages ·{' '}
                    {activeAccount
                      ? `${activeAccount.accountType === 'msa' ? 'Microsoft' : 'Offline'}: ${activeAccount.username}`
                      : 'Choose an offline or Microsoft account'}
                  </p>
                </div>

                <div className="relative z-10 flex items-center gap-2.5">
                  {launchingInstanceId === activeInstance.id && progress ? (
                    <div className="w-72 rounded-xl bg-[#0F131C]/95 backdrop-blur border border-white/[0.12] p-3.5">
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="text-slate-100 font-medium truncate pr-2">
                          {progress.message}
                        </span>
                        <span className="font-mono text-sky-300 tabular-nums">
                          {progress.percent}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-sky-400 to-blue-500 transition-all duration-200"
                          style={{ width: `${Math.max(5, progress.percent)}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openProfile(activeInstance.id)}
                        className="h-11 px-4 rounded-xl bg-[#141923]/90 hover:bg-[#1C2332] border border-white/[0.14] text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Manage Profile
                      </button>
                      {runningInstanceIds.includes(activeInstance.id) ? (
                        <button
                          type="button"
                          disabled
                          className="h-11 px-7 rounded-xl bg-emerald-500/15 border border-emerald-400/45 text-emerald-300 text-sm font-bold flex items-center gap-2.5 cursor-default whitespace-nowrap"
                        >
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                          <span>Running</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={launchingInstanceId !== null}
                          onClick={() => handleLaunch(activeInstance.id)}
                          className="h-11 px-7 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-60 text-white text-sm font-bold flex items-center gap-2 shadow-[0_10px_30px_rgba(14,165,233,0.35)] transition-all cursor-pointer whitespace-nowrap"
                        >
                          {launchingInstanceId === activeInstance.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Play className="w-4 h-4 fill-current" />
                          )}
                          <span>
                            {launchingInstanceId === activeInstance.id ? 'Launching...' : 'Launch'}
                          </span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </section>

              {/* Jump Back In — Instances Strip */}
              <section className="space-y-3 rounded-2xl bg-[#0D1017] border border-white/[0.06] p-4">
                <div className="flex items-center justify-between">
                  <h2
                    className="text-sm font-bold text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Jump back in
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSection('instances')}
                    className="text-xs text-sky-300 hover:text-sky-200 flex items-center gap-1 cursor-pointer"
                  >
                    <span>All instances</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {snapshot.instances.map((inst) => {
                    const count = (snapshot.contentByInstance[inst.id] ?? []).length;
                    const isSelected = inst.id === activeInstance.id;
                    const isInstLaunching = launchingInstanceId === inst.id;
                    const isInstRunning = runningInstanceIds.includes(inst.id);
                    return (
                      <div
                        key={inst.id}
                        className={`group rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-all ${
                          isSelected
                            ? 'bg-[#141A26] border-sky-400/35'
                            : 'bg-[#12151E] border-white/[0.07] hover:border-white/[0.16]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => openProfile(inst.id)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <img
                            src={inst.icon}
                            alt={inst.name}
                            className="w-11 h-11 rounded-lg object-cover bg-[#1B1F27] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {inst.name}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                              Fabric {inst.mcVersion} · {count} items
                            </div>
                          </div>
                        </button>

                        {isInstRunning ? (
                          <span className="h-8 px-2.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold flex items-center gap-1.5 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            <span>Running</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={launchingInstanceId !== null}
                            aria-label={isInstLaunching ? `Launching ${inst.name}` : `Play ${inst.name}`}
                            onClick={() => handleLaunch(inst.id)}
                            className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-sky-500 disabled:opacity-60 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                          >
                            {isInstLaunching ? (
                              <Loader2 className="w-4 h-4 animate-spin text-sky-300" />
                            ) : (
                              <Play className="w-4 h-4 fill-current" />
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(true)}
                    className="rounded-xl bg-[#10131B] border border-dashed border-white/[0.14] hover:border-sky-400/40 p-3.5 flex items-center justify-center gap-2 text-xs font-medium text-slate-400 hover:text-sky-300 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create New Profile</span>
                  </button>
                </div>
              </section>

              {/* Modrinth Content Preview (Green accented strictly on Modrinth items) */}
              <section className="space-y-3 rounded-2xl bg-[#0D1114] border border-[#1BD96A]/15 p-4">
                <div className="flex items-center justify-between">
                  <h2
                    className="text-sm font-bold text-white flex items-center gap-2"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    <span className="text-[#1BD96A]">
                      <ModrinthLogo className="w-4 h-4" />
                    </span>
                    <span>Modrinth Stack in {activeInstance.name}</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => openDiscoverForProfile('mod')}
                    className="text-xs font-semibold text-[#1BD96A] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>Browse all Modrinth mods</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {(snapshot.contentByInstance[activeInstance.id] ?? [])
                    .slice(0, 6)
                    .map((item) => (
                      <button
                        key={item.slug}
                        type="button"
                        onClick={() => openProfile(activeInstance.id)}
                        className="p-2.5 rounded-xl bg-[#12171B] border border-[#1BD96A]/25 hover:border-[#1BD96A]/55 flex items-center gap-3 text-left transition-colors cursor-pointer"
                      >
                        <ProjectIcon
                          iconUrl={item.iconUrl ?? hydratedIcons[item.slug] ?? null}
                          name={item.name}
                          contentType={item.contentType}
                          size={36}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{item.name}</div>
                          <div className="text-[11px] text-[#1BD96A] truncate">
                            {item.category}
                          </div>
                        </div>
                      </button>
                    ))}
                </div>
              </section>
            </div>
          )}

          {/* INSTANCES SECTION */}
          {section === 'instances' && (
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.07]">
                <div>
                  <h2
                    className="text-base font-bold text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Instances
                  </h2>
                  <p className="text-xs text-slate-400">
                    Click any profile to add Mods, Resource Packs, and Shaders from Modrinth
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setCreateModalOpen(true)}
                  className="h-9 px-4 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shadow-lg shadow-sky-500/20"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Profile</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                {snapshot.instances.map((inst) => {
                  const list = snapshot.contentByInstance[inst.id] ?? [];
                  const modsCount = list.filter((i) => i.contentType === 'mod').length;
                  const packsCount = list.filter((i) => i.contentType === 'resourcepack').length;
                  const shadersCount = list.filter((i) => i.contentType === 'shader').length;
                  const isActive = inst.id === activeInstance.id;

                  return (
                    <div
                      key={inst.id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-all ${
                        isActive
                          ? 'bg-[#131925] border-sky-400/45 shadow-lg shadow-sky-500/5'
                          : 'bg-[#11141C] border-white/[0.08] hover:border-white/[0.18]'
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
                            className="w-14 h-14 rounded-xl object-cover bg-[#1B1F27] border border-white/[0.08] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-white truncate">
                                {inst.name}
                              </span>
                            </div>
                            <div className="text-xs text-sky-300/90 mt-0.5 tabular-nums font-medium">
                              Fabric · Minecraft {inst.mcVersion}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                              {modsCount} mods · {packsCount} resource packs · {shadersCount} shaders
                            </div>
                          </div>
                        </button>

                        {!inst.pinned && (
                          <button
                            type="button"
                            aria-label={`Delete ${inst.name}`}
                            onClick={() => handleDeleteInstance(inst.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-white/[0.05] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-3 border-t border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() => openProfile(inst.id)}
                          className="flex-1 h-8 rounded-lg bg-[#1A202C] hover:bg-[#232B3A] text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
                        >
                          Open Profile
                        </button>
                        {(() => {
                          const isInstLaunching = launchingInstanceId === inst.id;
                          const isInstRunning = runningInstanceIds.includes(inst.id);
                          if (isInstRunning) {
                            return (
                              <button
                                type="button"
                                disabled
                                className="h-8 px-4 rounded-lg bg-emerald-500/15 border border-emerald-400/45 text-emerald-300 text-xs font-bold flex items-center gap-2 cursor-default whitespace-nowrap"
                              >
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                <span>Running</span>
                              </button>
                            );
                          }
                          return (
                            <button
                              type="button"
                              disabled={launchingInstanceId !== null}
                              onClick={() => handleLaunch(inst.id)}
                              className="h-8 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-xs font-bold text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              {isInstLaunching ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Play className="w-3.5 h-3.5 fill-current" />
                              )}
                              <span>{isInstLaunching ? 'Launching...' : 'Play'}</span>
                            </button>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* INSTANCE PROFILE DETAIL VIEW */}
          {section === 'instance-detail' && (
            <div className="flex-1 flex flex-col min-h-0 p-5">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/[0.07] shrink-0">
                <div className="flex items-center gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSection('instances')}
                    className="w-8 h-8 rounded-lg bg-[#141822] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center text-slate-300 hover:text-white cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <img
                    src={viewedInstance.icon}
                    alt={viewedInstance.name}
                    className="w-11 h-11 rounded-xl object-cover bg-[#1B1F27] border border-white/[0.08] shrink-0"
                  />
                  <div className="min-w-0">
                    <h2
                      className="text-lg font-bold text-white truncate"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {viewedInstance.name}
                    </h2>
                    <div className="text-xs text-sky-300/90 tabular-nums font-medium">
                      Fabric Loader · Minecraft {viewedInstance.mcVersion}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      invokeCommand('open_instance_folder', { instanceId: viewedInstance.id }).catch(
                        () => {},
                      )
                    }
                    className="h-9 px-3 rounded-lg bg-[#141822] hover:bg-[#1C2230] border border-white/[0.08] text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Folder</span>
                  </button>

                  <button
                    type="button"
                    disabled={modSyncing}
                    onClick={() => handleSyncInstance(viewedInstance.id)}
                    className="h-9 px-3 rounded-lg bg-[#121916] hover:bg-[#1BD96A]/15 border border-[#1BD96A]/35 text-xs font-semibold text-[#1BD96A] flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${modSyncing ? 'animate-spin' : ''}`} />
                    <span>{modSyncing ? 'Syncing...' : 'Sync Modrinth'}</span>
                  </button>

                  {runningInstanceIds.includes(viewedInstance.id) ? (
                    <button
                      type="button"
                      disabled
                      className="h-9 px-4 rounded-lg bg-emerald-500/15 border border-emerald-400/45 text-xs font-bold text-emerald-300 flex items-center gap-2 cursor-default whitespace-nowrap"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>Running</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={launchingInstanceId !== null}
                      onClick={() => handleLaunch(viewedInstance.id)}
                      className="h-9 px-4 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-60 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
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

              <div className="mt-4 flex items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#12151E] border border-white/[0.07]">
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
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                          active
                            ? 'bg-white/[0.11] text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {sub.label} ({count})
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => openDiscoverForProfile(profileContentTab)}
                  className="h-8 px-3.5 rounded-lg bg-[#1BD96A] hover:bg-[#16C15D] text-black text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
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
                  <div className="rounded-xl bg-[#101518] border border-[#1BD96A]/25 p-8 text-center space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-[#1BD96A]/15 text-[#1BD96A] flex items-center justify-center mx-auto">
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
                      <p className="text-xs text-slate-400 mt-1">
                        Browse Modrinth to install directly into {viewedInstance.name}.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openDiscoverForProfile(profileContentTab)}
                      className="h-9 px-4 rounded-lg bg-[#1BD96A] hover:bg-[#16C15D] text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Browse Modrinth</span>
                    </button>
                  </div>
                ) : (
                  filteredProfileItems.map((item) => (
                    <div
                      key={item.slug}
                      className={`px-3.5 py-3 rounded-xl bg-[#111619] border flex items-center justify-between gap-4 transition-colors ${
                        item.enabled
                          ? 'border-[#1BD96A]/35 hover:border-[#1BD96A]/65'
                          : 'border-white/[0.07] opacity-75'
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
                            <span className="text-slate-600">·</span>
                            <span className="text-slate-400">{item.category}</span>
                            {item.installedVersion && (
                              <>
                                <span className="text-slate-600">·</span>
                                <span className="font-mono text-[11px] text-[#1BD96A] tabular-nums">
                                  {item.installedVersion}
                                </span>
                              </>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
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
                          className="text-slate-500 hover:text-[#1BD96A] transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>

                        {item.pinned ? (
                          <span className="text-[11px] font-bold text-[#1BD96A] whitespace-nowrap">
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
                                item.enabled ? 'bg-[#1BD96A]' : 'bg-white/[0.12]'
                              }`}
                            >
                              <span
                                className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full transition-transform ${
                                  item.enabled
                                    ? 'translate-x-4 bg-black'
                                    : 'translate-x-0 bg-white'
                                }`}
                              />
                            </button>

                            <button
                              type="button"
                              aria-label={`Remove ${item.name}`}
                              onClick={() => handleRemoveContent(viewedInstance.id, item.slug)}
                              className="p-1 text-slate-500 hover:text-red-400 transition-colors cursor-pointer"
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
          )}

          {/* DISCOVER MODRINTH SECTION WITH INFINITE SCROLL */}
          {section === 'discover' && (
            <div className="flex-1 flex flex-col min-h-0 p-5">
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/[0.07] shrink-0">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-lg bg-[#1BD96A]/15 border border-[#1BD96A]/35 flex items-center justify-center text-[#1BD96A]">
                    <ModrinthLogo className="w-5 h-5" />
                  </span>
                  <div>
                    <h2
                      className="text-base font-bold text-white flex items-center gap-2"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      <span>Discover Modrinth</span>
                      {totalHits > 0 && (
                        <span className="text-[11px] font-mono font-normal text-[#1BD96A] tabular-nums">
                          {searchResults.length.toLocaleString()} / {totalHits.toLocaleString()}
                        </span>
                      )}
                    </h2>
                    <p className="text-xs text-slate-400">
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
                    className={`h-8 px-3 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      filterByInstanceVersion
                        ? 'bg-[#1BD96A]/15 border-[#1BD96A]/45 text-[#1BD96A]'
                        : 'bg-[#13161C] border-white/[0.1] text-slate-300 hover:text-white'
                    }`}
                  >
                    {filterByInstanceVersion
                      ? `Version: ${viewedInstance.mcVersion}`
                      : 'Version: All'}
                  </button>

                  <select
                    value={viewedInstance.id}
                    onChange={(e) => setSelectedInstanceId(e.target.value)}
                    className="h-8 px-2.5 rounded-lg bg-[#13161C] border border-white/[0.1] text-xs font-medium text-white focus:outline-none focus:border-[#1BD96A]"
                  >
                    {snapshot.instances.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name} ({inst.mcVersion})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-3.5 flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#12161B] border border-white/[0.07]">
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
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        discoverType === t.id
                          ? 'bg-[#1BD96A] text-black'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleSearchModrinth} className="flex-1 flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={`Search all Modrinth ${discoverType === 'resourcepack' ? 'resource packs' : discoverType === 'shader' ? 'shaders' : 'Fabric mods'}...`}
                      className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#12161B] border border-white/[0.08] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#1BD96A]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searchingMods}
                    className="h-9 px-4 rounded-lg bg-[#1BD96A] hover:bg-[#16C15D] text-black text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {searchingMods ? 'Searching...' : 'Search'}
                  </button>
                </form>
              </div>

              {/* Infinite Scrollable Results Grid */}
              <div ref={discoverScrollRef} className="flex-1 overflow-y-auto mt-3.5 pr-1">
                {searchingMods && searchResults.length === 0 ? (
                  <div className="h-52 flex items-center justify-center text-xs text-slate-400 gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#1BD96A]" />
                    <span>Loading Modrinth catalog...</span>
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="h-52 flex flex-col items-center justify-center gap-3 text-xs text-slate-400">
                    <span>
                      No exact {viewedInstance.mcVersion} Modrinth listings matched.
                    </span>
                    {filterByInstanceVersion && (
                      <button
                        type="button"
                        onClick={() => setFilterByInstanceVersion(false)}
                        className="h-8 px-3.5 rounded-lg bg-[#1BD96A] hover:bg-[#16C15D] text-black font-bold cursor-pointer"
                      >
                        Show All Minecraft Versions
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      {searchResults.map((hit) => {
                        const alreadyInstalled = viewedContent.some((m) => m.slug === hit.slug);
                        return (
                          <div
                            key={hit.slug}
                            className="p-3.5 rounded-xl bg-[#101518] border border-[#1BD96A]/25 hover:border-[#1BD96A]/60 flex items-start justify-between gap-3 transition-colors"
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
                                <div className="text-[11px] text-[#1BD96A] tabular-nums mt-0.5">
                                  by {hit.author} · {formatDownloads(hit.downloads)} downloads
                                </div>
                                <p className="text-[11px] text-slate-400 line-clamp-2 mt-1">
                                  {hit.description}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={alreadyInstalled || installingSlug === hit.slug}
                              onClick={() => handleInstallContent(hit)}
                              className="h-8 px-3 rounded-lg bg-[#1BD96A] hover:bg-[#16C15D] disabled:bg-white/[0.06] disabled:text-[#1BD96A] text-black text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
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
                        <div className="flex items-center gap-2 text-xs text-[#1BD96A]">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Loading more from Modrinth...</span>
                        </div>
                      ) : hasMoreResults ? (
                        <button
                          type="button"
                          onClick={() => fetchDiscoverPage(searchResults.length, true)}
                          className="h-8 px-4 rounded-lg bg-[#101518] border border-[#1BD96A]/35 text-xs font-semibold text-[#1BD96A] hover:bg-[#1BD96A]/10 cursor-pointer"
                        >
                          Load more ({(totalHits - searchResults.length).toLocaleString()} remaining)
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          All {searchResults.length.toLocaleString()} Modrinth listings loaded
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* SETTINGS VIEW */}
          {section === 'settings' && (
            <div className="flex-1 flex flex-col min-h-0 p-5">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.07] shrink-0">
                <div>
                  <h2
                    className="text-base font-bold text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Launcher Settings
                  </h2>
                  <p className="text-xs text-slate-400">
                    JVM memory allocation, Java 21 runtime, and window defaults
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => applySettings(draftSettings, true)}
                  className="h-8 px-4 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-xs font-bold text-white flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  {savedNotice ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <SettingsIcon className="w-3.5 h-3.5" />
                  )}
                  <span>{savedNotice ? 'Saved' : 'Save Changes'}</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto mt-4 pr-1 space-y-3.5 text-xs">
                <div className="rounded-xl bg-[#11151E] border border-white/[0.07] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">Memory Allocation (RAM)</span>
                    <span className="font-mono text-sky-300 tabular-nums">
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
                    className="w-full accent-sky-500 cursor-pointer"
                  />
                  <div className="flex items-center gap-2">
                    {[2048, 4096, 6144, 8192].map((mb) => (
                      <button
                        key={mb}
                        type="button"
                        onClick={() => setDraftSettings({ ...draftSettings, ramMb: mb })}
                        className={`px-2.5 py-1 rounded text-[11px] font-mono tabular-nums cursor-pointer transition-colors ${
                          draftSettings.ramMb === mb
                            ? 'bg-sky-500/20 text-sky-300 border border-sky-400/35'
                            : 'bg-[#0C0E14] text-slate-400 hover:text-slate-200 border border-white/[0.07]'
                        }`}
                      >
                        {mb / 1024} GB
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-[#11151E] border border-white/[0.07] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-white">Java 21 Executable</label>
                    <span className="text-[11px] text-slate-400">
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
                    className="w-full h-9 px-3 rounded-lg bg-[#0B0E14] border border-white/[0.08] font-mono text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60"
                  />
                </div>

                <div className="rounded-xl bg-[#11151E] border border-white/[0.07] p-4 space-y-2.5">
                  <span className="font-semibold text-white block">Game Window Resolution</span>
                  <div className="flex items-center gap-2">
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
                      className="w-24 h-9 px-3 rounded-lg bg-[#0B0E14] border border-white/[0.08] font-mono text-slate-100 tabular-nums"
                    />
                    <span className="text-slate-500">×</span>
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
                      className="w-24 h-9 px-3 rounded-lg bg-[#0B0E14] border border-white/[0.08] font-mono text-slate-100 tabular-nums"
                    />
                    <div className="flex items-center gap-1.5 ml-2">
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
                          className="h-8 px-2.5 rounded-lg bg-[#0B0E14] border border-white/[0.07] text-[11px] text-slate-400 hover:text-white cursor-pointer"
                        >
                          {res.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-[#11151E] border border-white/[0.07] p-4 space-y-3">
                  <label className="flex items-center justify-between cursor-pointer">
                    <div>
                      <div className="font-semibold text-white">Auto-update Sky Client</div>
                      <div className="text-[11px] text-slate-400">
                        Fetch the newest Fabric build from Modrinth before launch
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
                      className="w-4 h-4 accent-sky-500 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer pt-2.5 border-t border-white/[0.06]">
                    <div>
                      <div className="font-semibold text-white">Minimize launcher on start</div>
                      <div className="text-[11px] text-slate-400">
                        Hide Sky Launcher while Minecraft is running and restore on exit
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={draftSettings.closeOnLaunch}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, closeOnLaunch: e.target.checked })
                      }
                      className="w-4 h-4 accent-sky-500 cursor-pointer"
                    />
                  </label>
                </div>

                <div className="rounded-xl bg-[#11151E] border border-white/[0.07] p-4 space-y-3">
                  <div>
                    <label className="font-semibold text-white block mb-1.5">JVM Arguments</label>
                    <input
                      type="text"
                      value={draftSettings.jvmArgs}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, jvmArgs: e.target.value })
                      }
                      className="w-full h-9 px-3 rounded-lg bg-[#0B0E14] border border-white/[0.08] font-mono text-[11px] text-slate-200 focus:outline-none focus:border-sky-400/60"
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
                      className="w-full h-9 px-3 rounded-lg bg-[#0B0E14] border border-white/[0.08] font-mono text-[11px] text-slate-200 focus:outline-none focus:border-sky-400/60"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Create New Profile Modal (Sky Client vs Vanilla + All Versions up to 26.3) */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateInstance}
            className="w-full max-w-md rounded-2xl bg-[#11151E] border border-white/[0.12] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3
                className="text-base font-bold text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Create New Profile
              </h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-300 mb-1.5">Profile Name</label>
                <input
                  type="text"
                  required
                  value={newInstanceName}
                  onChange={(e) => setNewInstanceName(e.target.value)}
                  placeholder="e.g. Survival 26.3"
                  className="w-full h-9 px-3 rounded-lg bg-[#0A0D12] border border-white/[0.08] text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-medium text-slate-300">
                  Add Sky Client or keep it Vanilla?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIncludeSkyClient(true)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      includeSkyClient
                        ? 'bg-sky-500/15 border-sky-400/50 text-white'
                        : 'bg-[#0A0D12] border-white/[0.08] text-slate-400 hover:border-white/[0.18]'
                    }`}
                  >
                    <div className="font-bold text-xs text-white">Add Sky Client</div>
                    <div className="text-[11px] text-slate-400 mt-1 leading-snug">
                      Sky Client + Sodium, Lithium, FerriteCore, ImmediatelyFast &amp; Fabric API
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIncludeSkyClient(false)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      !includeSkyClient
                        ? 'bg-sky-500/15 border-sky-400/50 text-white'
                        : 'bg-[#0A0D12] border-white/[0.08] text-slate-400 hover:border-white/[0.18]'
                    }`}
                  >
                    <div className="font-bold text-xs text-white">Keep Vanilla</div>
                    <div className="text-[11px] text-slate-400 mt-1 leading-snug">
                      Clean Fabric profile with only Sodium &amp; Fabric API
                    </div>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-medium text-slate-300">
                    Minecraft Version (1.7.10 – 26.3)
                  </label>
                  <span className="font-mono text-sky-300">{newInstanceVersion}</span>
                </div>
                <input
                  type="text"
                  value={versionFilter}
                  onChange={(e) => setVersionFilter(e.target.value)}
                  placeholder="Filter version (e.g. 26.3, 1.21, 1.8.9)..."
                  className="w-full h-8 px-3 rounded-lg bg-[#0A0D12] border border-white/[0.08] text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60"
                />
                <div className="max-h-36 overflow-y-auto rounded-lg bg-[#0A0D12] border border-white/[0.08] p-1.5 grid grid-cols-4 gap-1">
                  {filteredVersions.map((ver) => {
                    const selected = newInstanceVersion === ver;
                    return (
                      <button
                        key={ver}
                        type="button"
                        onClick={() => setNewInstanceVersion(ver)}
                        className={`h-7 rounded text-[11px] font-mono tabular-nums cursor-pointer transition-colors ${
                          selected
                            ? 'bg-sky-500 text-white font-bold'
                            : 'bg-[#131720] text-slate-300 hover:bg-[#1C2230]'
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
                className="h-9 px-4 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-xs font-bold text-white cursor-pointer"
              >
                Create Profile
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Account Switcher Modal — Offline Account & Microsoft Login */}
      {accountModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#11151E] border border-white/[0.12] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3
                className="text-base font-bold text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Minecraft Account
              </h3>
              <button
                type="button"
                onClick={() => {
                  stopPolling();
                  setDeviceCode(null);
                  setAuthLoading(false);
                  setAccountModalOpen(false);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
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
                      className={`px-3 py-2 rounded-lg border flex items-center justify-between ${
                        selected
                          ? 'bg-sky-500/12 border-sky-400/45'
                          : 'bg-[#0A0D12] border-white/[0.07]'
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
                          <div className="text-[11px] text-slate-400">
                            {acc.accountType === 'msa' ? 'Microsoft Account' : 'Offline Account'}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        aria-label={`Remove ${acc.username}`}
                        onClick={() => handleRemoveAccount(acc.id)}
                        className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Auth Mode Switcher: Offline Account vs Microsoft Account */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0A0D12] border border-white/[0.07]">
              <button
                type="button"
                onClick={() => setAuthTab('offline')}
                className={`flex-1 py-1.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  authTab === 'offline'
                    ? 'bg-[#192231] text-sky-300'
                    : 'text-slate-400 hover:text-white'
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
                    ? 'bg-[#192231] text-sky-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Microsoft Sign In</span>
              </button>
            </div>

            {authTab === 'offline' ? (
              <form onSubmit={handleAddOffline} className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300 block">
                    Play without signing in to Microsoft
                  </label>
                  <input
                    type="text"
                    required
                    value={offlineName}
                    onChange={(e) => setOfflineName(e.target.value)}
                    placeholder="Enter any Minecraft username (1–16 chars)"
                    maxLength={16}
                    className="w-full h-9 px-3 rounded-lg bg-[#0A0D12] border border-white/[0.08] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  >
                    Use Offline Account
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-2.5">
                {deviceCode ? (
                  <div className="p-3.5 rounded-lg bg-[#0A0D12] border border-white/[0.08] space-y-2.5">
                    <div className="text-xs text-slate-300">
                      Open{' '}
                      <a
                        href={deviceCode.verificationUri}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sky-300 underline"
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
                        className="h-8 px-3 rounded bg-white/[0.06] hover:bg-white/[0.1] text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedCode ? (
                          <Check className="w-3.5 h-3.5 text-sky-300" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <Loader2 className="w-3 h-3 animate-spin text-sky-400" />
                      <span>Waiting for Microsoft authorization...</span>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={handleStartMsLogin}
                    className="w-full h-9 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-xs font-bold text-white flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    {authLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Sign in with Microsoft</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
