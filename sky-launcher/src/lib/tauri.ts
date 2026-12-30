export interface MinecraftAccount {
  id: string;
  username: string;
  uuid: string;
  accessToken: string;
  refreshToken?: string | null;
  accountType: 'msa' | 'offline' | string;
  expiresAt?: number | null;
}

export interface InstanceProfile {
  id: string;
  name: string;
  mcVersion: string;
  loader: string;
  icon: string;
  pinned: boolean;
  includeSkyClient?: boolean;
  enabledMods: string[];
  createdAt: number;
}

export interface LauncherSettings {
  ramMb: number;
  javaPath: string;
  width: number;
  height: number;
  jvmArgs: string;
  closeOnLaunch: boolean;
  autoUpdateSkyClient: boolean;
  autoUpdateLauncher: boolean;
  autoFixCrashes: boolean;
  discordRpcEnabled: boolean;
}

export interface ProfileSkinInfo {
  id: string;
  state: string;
  url: string;
  variant: string;
}

export interface ProfileCapeInfo {
  id: string;
  state: string;
  url: string;
  alias: string;
}

export interface MinecraftProfileDetails {
  id: string;
  name: string;
  skins: ProfileSkinInfo[];
  capes: ProfileCapeInfo[];
}

export interface SkinPreset {
  id: string;
  name: string;
  variant: 'classic' | 'slim' | string;
  pngBase64: string;
  capeId?: string | null;
  capeAlias?: string | null;
  createdAt: number;
}

export interface ResolvedPlayerSkin {
  username: string;
  uuid?: string | null;
  textureHash?: string | null;
  skinUrl?: string | null;
  model: 'classic' | 'slim' | string;
  skinDataUrl?: string | null;
  headUrl?: string | null;
  bodyUrl?: string | null;
}

export interface ExportedProfileArchive {
  fileName: string;
  base64Data: string;
}

export interface ModConflictWarning {
  id: string;
  severity: 'error' | 'warning' | string;
  title: string;
  detail: string;
  fixAction: 'disable' | 'enable' | string | null;
  fixSlug: string | null;
}

export interface ScreenshotItem {
  fileName: string;
  sizeBytes: number;
  modifiedSecs: number;
  dataUrl: string;
}

export interface LauncherUpdateStatus {
  currentVersion: string;
  currentBuild: number;
  currentCommit?: string | null;
  latestVersion: string | null;
  latestBuild: number | null;
  updateAvailable: boolean;
  notes: string | null;
  canAutoInstall: boolean;
  stage: 'idle' | 'available' | 'downloading' | 'installing' | 'up-to-date' | 'error' | string;
  message: string | null;
  downloadedBytes?: number | null;
  totalBytes?: number | null;
  progressPercent?: number | null;
}

export type ContentType = 'mod' | 'resourcepack' | 'shader';

export interface LauncherContentItem {
  slug: string;
  name: string;
  summary: string;
  category: string;
  contentType: ContentType | string;
  iconUrl: string | null;
  pinned: boolean;
  enabled: boolean;
  installedVersion: string | null;
  fileName: string | null;
  modrinthUrl: string;
  modrinthSlug?: string | null;
}

export interface LauncherSnapshot {
  settings: LauncherSettings;
  accounts: MinecraftAccount[];
  activeAccountId: string | null;
  instances: InstanceProfile[];
  activeInstanceId: string;
  contentByInstance: Record<string, LauncherContentItem[]>;
  detectedJava: string | null;
  platform: string;
}

export interface DeviceCodeResponse {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  expiresIn: number;
  interval: number;
  message: string;
}

export interface AuthPollResult {
  status: 'pending' | 'slow_down' | 'authorized' | 'expired' | string;
  account: MinecraftAccount | null;
  message: string | null;
}

export interface ModrinthSearchResult {
  slug: string;
  title: string;
  description: string;
  author: string;
  downloads: number;
  iconUrl: string | null;
  projectType: ContentType | string;
}

export interface ModrinthSearchPage {
  hits: ModrinthSearchResult[];
  totalHits: number;
  offset: number;
}

export interface LaunchProgress {
  stage: string;
  message: string;
  current: number;
  total: number;
  percent: number;
}

export interface GameExitEvent {
  instanceId: string;
  exitCode: number;
}

export interface CrashReport {
  instanceId: string;
  instanceName: string;
  mcVersion: string;
  exitCode: number;
  category: string;
  title: string;
  summary: string;
  fixLabel: string | null;
  canAutoFix: boolean;
  requiredJava: number | null;
  targetModSlug: string | null;
  ramMbTarget: number | null;
  snippet: string;
  logPath: string | null;
}

export interface CrashFixResult {
  message: string;
  snapshot: LauncherSnapshot;
}

export const BUILTIN_MINECRAFT_VERSIONS: string[] = [
  '26.3',
  '26.2',
  '26.1',
  '1.21.11',
  '1.21.10',
  '1.21.9',
  '1.21.8',
  '1.21.7',
  '1.21.6',
  '1.21.5',
  '1.21.4',
  '1.21.3',
  '1.21.2',
  '1.21.1',
  '1.21',
  '1.20.6',
  '1.20.5',
  '1.20.4',
  '1.20.3',
  '1.20.2',
  '1.20.1',
  '1.20',
  '1.19.4',
  '1.19.3',
  '1.19.2',
  '1.19.1',
  '1.19',
  '1.18.2',
  '1.18.1',
  '1.18',
  '1.17.1',
  '1.17',
  '1.16.5',
  '1.16.4',
  '1.16.3',
  '1.16.2',
  '1.16.1',
  '1.16',
  '1.15.2',
  '1.15.1',
  '1.15',
  '1.14.4',
  '1.14.3',
  '1.14.2',
  '1.14.1',
  '1.14',
  '1.13.2',
  '1.13.1',
  '1.13',
  '1.12.2',
  '1.12.1',
  '1.12',
  '1.11.2',
  '1.10.2',
  '1.9.4',
  '1.8.9',
  '1.7.10',
];

interface TauriGlobal {
  core: {
    invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  };
  event: {
    listen: <T>(event: string, handler: (event: { payload: T }) => void) => Promise<() => void>;
  };
  window: {
    getCurrentWindow: () => {
      minimize: () => Promise<void>;
      maximize: () => Promise<void>;
      unmaximize: () => Promise<void>;
      toggleMaximize: () => Promise<void>;
      isMaximized: () => Promise<boolean>;
      close: () => Promise<void>;
      startDragging: () => Promise<void>;
      onResized?: (handler: () => void) => Promise<() => void>;
    };
  };
}

declare global {
  interface Window {
    __TAURI__?: TauriGlobal;
  }
}

export const isTauriRuntime = (): boolean => Boolean(window.__TAURI__?.core?.invoke);

const STORAGE_KEY = 'sky_launcher_modrinth_state_v2';

const DEFAULT_SKY_MODS: LauncherContentItem[] = [
  {
    slug: 'sky-client',
    name: 'Sky Client',
    summary: 'Core PvP HUD, Keystrokes, Freelook, Zoom, Crosshair Studio & clean performance tweaks.',
    category: 'Client',
    contentType: 'mod',
    iconUrl: '/sky-crest.png?v=3',
    pinned: true,
    enabled: true,
    installedVersion: '1.21.11',
    fileName: null,
    modrinthUrl: 'https://modrinth.com/mod/sky-client',
  },
  {
    slug: 'fabric-api',
    name: 'Fabric API',
    summary: 'Lightweight hooks library required by Sky Client and Fabric mods.',
    category: 'Core',
    contentType: 'mod',
    iconUrl: null,
    pinned: false,
    enabled: true,
    installedVersion: null,
    fileName: null,
    modrinthUrl: 'https://modrinth.com/mod/fabric-api',
  },
  {
    slug: 'sodium',
    name: 'Sodium',
    summary: 'Modern OpenGL rendering engine replacement for higher FPS.',
    category: 'Performance',
    contentType: 'mod',
    iconUrl: null,
    pinned: false,
    enabled: true,
    installedVersion: null,
    fileName: null,
    modrinthUrl: 'https://modrinth.com/mod/sodium',
  },
  {
    slug: 'lithium',
    name: 'Lithium',
    summary: 'General-purpose physics, AI, and chunk ticking optimizer.',
    category: 'Performance',
    contentType: 'mod',
    iconUrl: null,
    pinned: false,
    enabled: true,
    installedVersion: null,
    fileName: null,
    modrinthUrl: 'https://modrinth.com/mod/lithium',
  },
  {
    slug: 'ferrite-core',
    name: 'FerriteCore',
    summary: 'Reduces Minecraft JVM memory usage across client and world state.',
    category: 'Memory',
    contentType: 'mod',
    iconUrl: null,
    pinned: false,
    enabled: true,
    installedVersion: null,
    fileName: null,
    modrinthUrl: 'https://modrinth.com/mod/ferrite-core',
  },
  {
    slug: 'immediatelyfast',
    name: 'ImmediatelyFast',
    summary: 'Speeds up HUD, font, container, and immediate-mode rendering.',
    category: 'Performance',
    contentType: 'mod',
    iconUrl: null,
    pinned: false,
    enabled: true,
    installedVersion: null,
    fileName: null,
    modrinthUrl: 'https://modrinth.com/mod/immediatelyfast',
  },
];

const DEFAULT_PREVIEW_STATE: LauncherSnapshot = {
  settings: {
    ramMb: 4096,
    javaPath: '',
    width: 1280,
    height: 720,
    jvmArgs:
      '-XX:+UseG1GC -XX:+UnlockExperimentalVMOptions -XX:G1NewSizePercent=20 -XX:G1ReservePercent=20 -XX:MaxGCPauseMillis=50 -XX:G1HeapRegionSize=32M',
    closeOnLaunch: false,
    autoUpdateSkyClient: true,
    autoUpdateLauncher: true,
    autoFixCrashes: true,
    discordRpcEnabled: true,
  },
  accounts: [],
  activeAccountId: null,
  instances: [
    {
      id: 'sky-client-1.21.11',
      name: 'Sky Client',
      mcVersion: '1.21.11',
      loader: 'fabric',
      icon: '/sky-crest.png?v=3',
      pinned: true,
      enabledMods: ['sky-client', 'fabric-api', 'sodium', 'lithium', 'ferrite-core', 'immediatelyfast'],
      createdAt: 0,
    },
  ],
  activeInstanceId: 'sky-client-1.21.11',
  contentByInstance: {
    'sky-client-1.21.11': DEFAULT_SKY_MODS,
  },
  detectedJava: null,
  platform: 'windows',
};

function readPreviewState(): LauncherSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PREVIEW_STATE);
    const parsed = JSON.parse(raw) as LauncherSnapshot;
    if (!parsed.instances?.length) return structuredClone(DEFAULT_PREVIEW_STATE);
    const mergedSettings = {
      ...DEFAULT_PREVIEW_STATE.settings,
      ...(parsed.settings ?? {}),
    };
    const normalizedInstances = parsed.instances.map((inst) =>
      inst.icon === '/icon.png' ? { ...inst, icon: '/sky-crest.png?v=3' } : inst,
    );
    const normalizedContent: Record<string, LauncherContentItem[]> = {};
    for (const [key, list] of Object.entries(parsed.contentByInstance ?? {})) {
      normalizedContent[key] = list.map((item) =>
        item.iconUrl === '/icon.png' ? { ...item, iconUrl: '/sky-crest.png?v=3' } : item,
      );
    }
    return {
      ...parsed,
      instances: normalizedInstances,
      contentByInstance: normalizedContent,
      settings: mergedSettings,
    };
  } catch {
    return structuredClone(DEFAULT_PREVIEW_STATE);
  }
}

function writePreviewState(next: LauncherSnapshot): LauncherSnapshot {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota issues in browser preview
  }
  return next;
}

const previewListeners = new Map<string, Set<(payload: unknown) => void>>();
const previewGameTimers = new Map<string, number>();

function emitPreviewEvent<T>(event: string, payload: T) {
  previewListeners.get(event)?.forEach((fn) => fn(payload));
}

const SKIN_PRESETS_KEY = 'sky-launcher-skin-presets-v1';

function readPreviewSkinPresets(): SkinPreset[] {
  try {
    const raw = localStorage.getItem(SKIN_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SkinPreset[]) : [];
  } catch {
    return [];
  }
}

function writePreviewSkinPresets(presets: SkinPreset[]): SkinPreset[] {
  try {
    localStorage.setItem(SKIN_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota errors in preview mode.
  }
  return presets;
}

const resolvedModrinthMetaCache = new Map<
  string,
  { iconUrl: string | null; title?: string; description?: string }
>();
const missingModrinthSlugCache = new Set<string>();

export async function hydrateModrinthIcons(
  items: LauncherContentItem[],
): Promise<Record<string, { iconUrl: string | null; title?: string; description?: string }>> {
  const out: Record<string, { iconUrl: string | null; title?: string; description?: string }> = {};
  const toFetch: string[] = [];

  for (const item of items) {
    if (item.iconUrl || item.slug === 'sky-client') continue;
    const cached = resolvedModrinthMetaCache.get(item.slug);
    if (cached) {
      out[item.slug] = cached;
      continue;
    }
    if (missingModrinthSlugCache.has(item.slug)) continue;
    if (!toFetch.includes(item.slug)) {
      toFetch.push(item.slug);
    }
  }

  if (toFetch.length === 0) return out;

  try {
    for (let i = 0; i < toFetch.length; i += 100) {
      const chunk = toFetch.slice(i, i + 100);
      const idsParam = encodeURIComponent(JSON.stringify(chunk));
      const res = await fetch(`https://api.modrinth.com/v2/projects?ids=${idsParam}`);
      if (!res.ok) continue;
      const list = (await res.json()) as Array<{
        slug: string;
        title: string;
        description: string;
        icon_url: string | null;
      }>;
      const foundSlugs = new Set<string>();
      for (const p of list) {
        const entry = {
          iconUrl: p.icon_url,
          title: p.title,
          description: p.description,
        };
        resolvedModrinthMetaCache.set(p.slug, entry);
        out[p.slug] = entry;
        foundSlugs.add(p.slug);
      }
      for (const slug of chunk) {
        if (!foundSlugs.has(slug)) {
          missingModrinthSlugCache.add(slug);
        }
      }
    }
    return out;
  } catch {
    return out;
  }
}

export async function fetchAllMinecraftVersions(): Promise<string[]> {
  try {
    const res = await fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
    if (!res.ok) return BUILTIN_MINECRAFT_VERSIONS;
    const data = (await res.json()) as {
      versions: Array<{ id: string; type: string }>;
    };
    const releases = data.versions.filter((v) => v.type === 'release').map((v) => v.id);
    const merged: string[] = [];
    for (const ver of ['26.3', '26.2', '26.1', ...releases, ...BUILTIN_MINECRAFT_VERSIONS]) {
      if (!merged.includes(ver)) merged.push(ver);
    }
    return merged;
  } catch {
    return BUILTIN_MINECRAFT_VERSIONS;
  }
}

export async function invokeCommand<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (window.__TAURI__?.core?.invoke) {
    return window.__TAURI__.core.invoke<T>(cmd, args);
  }

  const state = readPreviewState();
  switch (cmd) {
    case 'get_launcher_state': {
      const allItems = Object.values(state.contentByInstance).flat();
      const hydrated = await hydrateModrinthIcons(allItems);
      if (Object.keys(hydrated).length > 0) {
        const nextMap: Record<string, LauncherContentItem[]> = {};
        for (const [instId, list] of Object.entries(state.contentByInstance)) {
          nextMap[instId] = list.map((item) => {
            const meta = hydrated[item.slug];
            return meta
              ? {
                  ...item,
                  iconUrl: item.iconUrl ?? meta.iconUrl,
                  name: meta.title || item.name,
                }
              : item;
          });
        }
        return writePreviewState({ ...state, contentByInstance: nextMap }) as T;
      }
      return state as T;
    }
    case 'save_launcher_settings': {
      const settings = args?.settings as LauncherSettings;
      return writePreviewState({ ...state, settings }) as T;
    }
    case 'create_instance': {
      const name = String(args?.name ?? '').trim();
      const mcVersion = String(args?.mcVersion ?? '1.21.11').trim();
      const includeSkyClient = Boolean(args?.includeSkyClient);
      if (!name) throw new Error('Instance name cannot be empty.');
      const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const id = `${slugBase || 'instance'}-${Date.now()}`;

      const seedSlugs = includeSkyClient
        ? ['sky-client', 'fabric-api', 'sodium', 'lithium', 'ferrite-core', 'immediatelyfast']
        : ['fabric-api', 'sodium'];

      const baseTemplates = DEFAULT_SKY_MODS.filter((m) => seedSlugs.includes(m.slug)).map((m) => ({
        ...m,
        pinned: includeSkyClient && m.slug === 'sky-client',
        enabled: true,
        installedVersion: mcVersion,
      }));

      const metaMap = await hydrateModrinthIcons(baseTemplates);
      const seededItems = baseTemplates.map((item) => {
        const meta = metaMap[item.slug];
        return meta
          ? {
              ...item,
              iconUrl: item.iconUrl ?? meta.iconUrl,
              name: meta.title || item.name,
            }
          : item;
      });

      const newInst: InstanceProfile = {
        id,
        name,
        mcVersion,
        loader: 'fabric',
        icon: '/sky-crest.png?v=3',
        pinned: false,
        includeSkyClient,
        enabledMods: seedSlugs,
        createdAt: Math.floor(Date.now() / 1000),
      };

      return writePreviewState({
        ...state,
        instances: [...state.instances, newInst],
        activeInstanceId: id,
        contentByInstance: {
          ...state.contentByInstance,
          [id]: seededItems,
        },
      }) as T;
    }
    case 'select_instance': {
      const instanceId = String(args?.instanceId ?? '');
      if (state.instances.some((i) => i.id === instanceId)) {
        return writePreviewState({ ...state, activeInstanceId: instanceId }) as T;
      }
      return state as T;
    }
    case 'delete_instance': {
      const instanceId = String(args?.instanceId ?? '');
      const target = state.instances.find((i) => i.id === instanceId);
      if (target?.pinned) throw new Error('Default Sky Client profile cannot be deleted.');
      const instances = state.instances.filter((i) => i.id !== instanceId);
      const nextContent = { ...state.contentByInstance };
      delete nextContent[instanceId];
      const activeInstanceId =
        state.activeInstanceId === instanceId ? instances[0].id : state.activeInstanceId;
      return writePreviewState({
        ...state,
        instances,
        activeInstanceId,
        contentByInstance: nextContent,
      }) as T;
    }
    case 'start_microsoft_login':
      throw new Error(
        'Microsoft OAuth runs in the native Windows/Linux desktop app. Switch to the Offline tab to play without signing in.',
      );
    case 'add_offline_account': {
      const username = String(args?.username ?? '').trim();
      if (!username || !/^[a-zA-Z0-9_]{1,16}$/.test(username)) {
        throw new Error('Username must be 1–16 letters, numbers, or underscores.');
      }
      const id = `offline-${username.toLowerCase()}`;
      const account: MinecraftAccount = {
        id,
        username,
        uuid: '00000000000000000000000000000000',
        accessToken: '0',
        accountType: 'offline',
      };
      const accounts = state.accounts.filter((a) => a.id !== id).concat(account);
      return writePreviewState({ ...state, accounts, activeAccountId: id }) as T;
    }
    case 'select_account': {
      const accountId = String(args?.accountId ?? '');
      return writePreviewState({ ...state, activeAccountId: accountId }) as T;
    }
    case 'remove_account': {
      const accountId = String(args?.accountId ?? '');
      const accounts = state.accounts.filter((a) => a.id !== accountId);
      const activeAccountId =
        state.activeAccountId === accountId ? accounts[0]?.id ?? null : state.activeAccountId;
      return writePreviewState({ ...state, accounts, activeAccountId }) as T;
    }
    case 'toggle_instance_content': {
      const instanceId = String(args?.instanceId ?? state.activeInstanceId);
      const slug = String(args?.slug ?? '');
      const enabled = Boolean(args?.enabled);
      const instances = state.instances.map((inst) => {
        if (inst.id !== instanceId) return inst;
        if (inst.pinned && slug === 'sky-client') return inst;
        const enabledMods = enabled
          ? Array.from(new Set([...inst.enabledMods, slug]))
          : inst.enabledMods.filter((s) => s !== slug);
        return { ...inst, enabledMods };
      });
      const list = (state.contentByInstance[instanceId] ?? []).map((item) =>
        item.slug === slug ? { ...item, enabled } : item,
      );
      return writePreviewState({
        ...state,
        instances,
        contentByInstance: { ...state.contentByInstance, [instanceId]: list },
      }) as T;
    }
    case 'remove_instance_content': {
      const instanceId = String(args?.instanceId ?? state.activeInstanceId);
      const slug = String(args?.slug ?? '');
      const inst = state.instances.find((i) => i.id === instanceId);
      if (inst?.pinned && slug === 'sky-client') {
        throw new Error('Core Sky Client cannot be removed from the default profile.');
      }
      const instances = state.instances.map((i) =>
        i.id === instanceId
          ? { ...i, enabledMods: i.enabledMods.filter((s) => s !== slug) }
          : i,
      );
      const list = (state.contentByInstance[instanceId] ?? []).filter((item) => item.slug !== slug);
      return writePreviewState({
        ...state,
        instances,
        contentByInstance: { ...state.contentByInstance, [instanceId]: list },
      }) as T;
    }
    case 'sync_instance_content': {
      const instanceId = String(args?.instanceId ?? state.activeInstanceId);
      const inst = state.instances.find((i) => i.id === instanceId);
      const mcVer = inst?.mcVersion ?? '1.21.11';
      const existing = state.contentByInstance[instanceId] ?? [];
      const hydrated = await hydrateModrinthIcons(existing);
      const updatedList = await Promise.all(
        existing.map(async (item) => {
          const meta = hydrated[item.slug];
          let nextVer = item.installedVersion;
          try {
            const url =
              item.contentType === 'resourcepack'
                ? `https://api.modrinth.com/v2/project/${encodeURIComponent(item.slug)}/version?game_versions=%5B%22${encodeURIComponent(mcVer)}%22%5D`
                : `https://api.modrinth.com/v2/project/${encodeURIComponent(item.slug)}/version?loaders=%5B%22fabric%22%5D&game_versions=%5B%22${encodeURIComponent(mcVer)}%22%5D`;
            const res = await fetch(url);
            if (res.ok) {
              const list = (await res.json()) as Array<{ version_number: string }>;
              if (list[0]?.version_number) nextVer = list[0].version_number;
            }
          } catch {
            // Keep existing version if offline
          }
          return {
            ...item,
            iconUrl: item.iconUrl ?? meta?.iconUrl ?? null,
            name: meta?.title || item.name,
            installedVersion: nextVer,
          };
        }),
      );
      return writePreviewState({
        ...state,
        contentByInstance: { ...state.contentByInstance, [instanceId]: updatedList },
      }) as T;
    }
    case 'search_modrinth_content': {
      const query = String(args?.query ?? '').trim();
      const projectType = String(args?.projectType ?? 'mod');
      const mcVersion = String(args?.mcVersion ?? '1.21.11');
      const offset = Number(args?.offset ?? 0);
      const filterVersion = args?.filterVersion !== false;
      const facets =
        projectType === 'resourcepack'
          ? filterVersion
            ? `[["project_type:resourcepack"],["versions:${mcVersion}"]]`
            : `[["project_type:resourcepack"]]`
          : projectType === 'shader'
          ? filterVersion
            ? `[["project_type:shader"],["versions:${mcVersion}"]]`
            : `[["project_type:shader"]]`
          : filterVersion
          ? `[["categories:fabric"],["versions:${mcVersion}"],["project_type:mod"]]`
          : `[["categories:fabric"],["project_type:mod"]]`;
      const url = `https://api.modrinth.com/v2/search?query=${encodeURIComponent(query)}&facets=${encodeURIComponent(facets)}&limit=20&offset=${offset}&index=downloads`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Modrinth search failed');
      const data = (await res.json()) as {
        total_hits: number;
        hits: Array<{
          slug: string;
          title: string;
          description: string;
          author?: string;
          downloads: number;
          icon_url: string | null;
          project_type?: string;
        }>;
      };
      return {
        hits: data.hits.map((h) => ({
          slug: h.slug,
          title: h.title,
          description: h.description,
          author: h.author ?? 'Modrinth',
          downloads: h.downloads,
          iconUrl: h.icon_url,
          projectType: h.project_type ?? projectType,
        })),
        totalHits: data.total_hits,
        offset,
      } as T;
    }
    case 'install_modrinth_content': {
      const instanceId = String(args?.instanceId ?? state.activeInstanceId);
      const slug = String(args?.slug ?? '');
      const title = String(args?.title ?? slug);
      const summary = String(args?.summary ?? 'Installed from Modrinth');
      const projectType = String(args?.projectType ?? 'mod');
      const iconUrl = (args?.iconUrl as string | null | undefined) ?? null;
      const inst = state.instances.find((i) => i.id === instanceId);
      const existing = state.contentByInstance[instanceId] ?? [];
      const already = existing.some((item) => item.slug === slug);
      const urlSeg =
        projectType === 'resourcepack'
          ? 'resourcepack'
          : projectType === 'shader'
          ? 'shader'
          : 'mod';
      const cat =
        projectType === 'resourcepack'
          ? 'Resource Pack'
          : projectType === 'shader'
          ? 'Shader Pack'
          : 'Mod';
      const nextList = already
        ? existing
        : [
            ...existing,
            {
              slug,
              name: title,
              summary,
              category: cat,
              contentType: projectType,
              iconUrl,
              pinned: false,
              enabled: true,
              installedVersion: inst?.mcVersion ?? '1.21.11',
              fileName: null,
              modrinthUrl: `https://modrinth.com/${urlSeg}/${slug}`,
            },
          ];
      const instances = state.instances.map((i) =>
        i.id === instanceId
          ? { ...i, enabledMods: Array.from(new Set([...i.enabledMods, slug])) }
          : i,
      );
      return writePreviewState({
        ...state,
        instances,
        contentByInstance: { ...state.contentByInstance, [instanceId]: nextList },
      }) as T;
    }
    case 'check_profile_conflicts': {
      const instanceId = String(args?.instanceId ?? state.activeInstanceId);
      const inst = state.instances.find((i) => i.id === instanceId);
      const items = state.contentByInstance[instanceId] ?? [];
      const activeMods = items.filter((i) => i.contentType === 'mod' && i.enabled);
      const hasMod = (slug: string) =>
        activeMods.some((m) => m.slug.toLowerCase() === slug.toLowerCase());
      const warnings: ModConflictWarning[] = [];

      if (hasMod('sodium') && (hasMod('optifabric') || hasMod('optifine'))) {
        const bad = hasMod('optifabric') ? 'optifabric' : 'optifine';
        warnings.push({
          id: 'sodium-optifine',
          severity: 'error',
          title: 'Sodium conflicts with OptiFabric / OptiFine',
          detail:
            'Sodium and OptiFine both replace rendering and will crash on launch if active together.',
          fixAction: 'disable',
          fixSlug: bad,
        });
      }
      if (hasMod('iris') && !hasMod('sodium')) {
        warnings.push({
          id: 'iris-needs-sodium',
          severity: 'error',
          title: 'Iris Shaders requires Sodium',
          detail: 'Iris cannot initialize shaders without Sodium enabled in this profile.',
          fixAction: items.some((m) => m.slug === 'sodium') ? 'enable' : null,
          fixSlug: 'sodium',
        });
      }
      if (hasMod('iris') && (hasMod('canvas') || hasMod('canvas-renderer'))) {
        const bad = hasMod('canvas') ? 'canvas' : 'canvas-renderer';
        warnings.push({
          id: 'iris-canvas',
          severity: 'error',
          title: 'Multiple shader renderers active',
          detail: 'Iris Shaders and Canvas Renderer cannot run together.',
          fixAction: 'disable',
          fixSlug: bad,
        });
      }
      if (activeMods.length > 0 && !hasMod('fabric-api')) {
        if (activeMods.some((m) => m.slug !== 'fabric-api')) {
          warnings.push({
            id: 'missing-fabric-api',
            severity: 'warning',
            title: 'Fabric API is disabled or missing',
            detail: 'Most Fabric mods including Sky Client require Fabric API to boot cleanly.',
            fixAction: items.some((m) => m.slug === 'fabric-api') ? 'enable' : null,
            fixSlug: 'fabric-api',
          });
        }
      }
      if (hasMod('sodium-extra') && !hasMod('sodium')) {
        warnings.push({
          id: 'sodium-extra-needs-sodium',
          severity: 'warning',
          title: 'Sodium Extra requires Sodium',
          detail: 'Enable Sodium or disable Sodium Extra to prevent startup errors.',
          fixAction: 'disable',
          fixSlug: 'sodium-extra',
        });
      }
      if (
        (inst?.mcVersion.startsWith('1.20.') ||
          inst?.mcVersion.startsWith('1.21') ||
          inst?.mcVersion.startsWith('26.')) &&
        hasMod('starlight')
      ) {
        warnings.push({
          id: 'starlight-obsolete',
          severity: 'warning',
          title: 'Starlight is redundant on Minecraft 1.20+',
          detail: 'Modern Minecraft includes the lighting engine optimization natively.',
          fixAction: 'disable',
          fixSlug: 'starlight',
        });
      }
      return warnings as T;
    }
    case 'get_instance_screenshots': {
      return [] as T;
    }
    case 'remove_instance_screenshot': {
      return [] as T;
    }
    case 'open_instance_screenshots_folder': {
      return undefined as T;
    }
    case 'import_profile_mrpack': {
      const customName = String(args?.name ?? '').trim() || 'Imported Modpack';
      const includeSkyClient = Boolean(args?.includeSkyClient);
      const id = `${customName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'modpack'}-${Date.now()}`;
      const slugs = includeSkyClient
        ? ['sky-client', 'fabric-api', 'sodium']
        : ['fabric-api', 'sodium'];
      const newProfile: InstanceProfile = {
        id,
        name: customName,
        mcVersion: '1.21.11',
        loader: 'fabric',
        icon: '/sky-crest.png?v=3',
        pinned: false,
        includeSkyClient,
        enabledMods: slugs,
        createdAt: Math.floor(Date.now() / 1000),
      };
      const baseMods = DEFAULT_SKY_MODS.filter((m) => slugs.includes(m.slug)).map((m) => ({
        ...m,
        pinned: false,
        enabled: true,
      }));
      return writePreviewState({
        ...state,
        instances: [...state.instances, newProfile],
        activeInstanceId: id,
        contentByInstance: { ...state.contentByInstance, [id]: baseMods },
      }) as T;
    }
    case 'import_profile_prism': {
      const customName = String(args?.name ?? '').trim() || 'Prism Instance';
      const includeSkyClient = Boolean(args?.includeSkyClient);
      const id = `${customName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'prism'}-${Date.now()}`;
      const slugs = includeSkyClient
        ? ['sky-client', 'fabric-api', 'sodium', 'lithium']
        : ['fabric-api', 'sodium', 'lithium'];
      const newProfile: InstanceProfile = {
        id,
        name: customName,
        mcVersion: '1.21.11',
        loader: 'fabric',
        icon: '/sky-crest.png?v=3',
        pinned: false,
        includeSkyClient,
        enabledMods: slugs,
        createdAt: Math.floor(Date.now() / 1000),
      };
      const baseMods = DEFAULT_SKY_MODS.filter((m) => slugs.includes(m.slug)).map((m) => ({
        ...m,
        pinned: false,
        enabled: true,
        summary:
          m.slug === 'sky-client'
            ? m.summary
            : 'Imported from Prism Launcher (.zip preview)',
      }));
      return writePreviewState({
        ...state,
        instances: [...state.instances, newProfile],
        activeInstanceId: id,
        contentByInstance: { ...state.contentByInstance, [id]: baseMods },
      }) as T;
    }
    case 'export_profile_mrpack': {
      const instanceId = String(args?.instanceId ?? state.activeInstanceId);
      const inst = state.instances.find((i) => i.id === instanceId);
      const indexObj = {
        formatVersion: 1,
        game: 'minecraft',
        versionId: `sky-${inst?.mcVersion ?? '1.21.11'}`,
        name: inst?.name ?? 'Sky Profile',
        dependencies: {
          minecraft: inst?.mcVersion ?? '1.21.11',
          'fabric-loader': '0.16.14',
        },
        files: [],
      };
      const base64Data = btoa(JSON.stringify(indexObj, null, 2));
      const safeName = (inst?.name ?? 'sky-profile')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      return {
        fileName: `${safeName}-${inst?.mcVersion ?? '1.21.11'}.mrpack.json`,
        base64Data,
      } as T;
    }
    case 'get_minecraft_profile_details': {
      const activeAcc = state.accounts.find((a) => a.id === state.activeAccountId);
      if (!activeAcc || activeAcc.accountType !== 'msa') {
        throw new Error('Sign in with Microsoft to manage official skins and capes.');
      }
      return {
        id: activeAcc.uuid,
        name: activeAcc.username,
        skins: [],
        capes: [],
      } as T;
    }
    case 'resolve_player_skin': {
      const username = String(args?.username ?? '').trim();
      if (!username) {
        return {
          username: 'Steve',
          uuid: null,
          textureHash: null,
          skinUrl: null,
          model: 'classic',
          skinDataUrl: null,
          headUrl: null,
          bodyUrl: null,
        } satisfies ResolvedPlayerSkin as T;
      }

      const extractHash = (url: string | null | undefined): string | null => {
        if (!url) return null;
        const clean = url.split('?')[0].split('#')[0];
        const seg = clean.split('/').pop()?.trim() ?? '';
        return /^[0-9a-f]{16,}$/i.test(seg) ? seg : null;
      };
      const toHttps = (url: string) => url.replace(/^http:\/\//i, 'https://');

      try {
        const res = await fetch(
          `https://api.ashcon.app/mojang/v2/user/${encodeURIComponent(username)}?_=${Date.now()}`,
          { cache: 'no-store' },
        );
        if (res.ok) {
          const data = await res.json();
          const rawUrl: string | undefined = data?.textures?.skin?.url;
          const skinUrl = rawUrl ? toHttps(rawUrl) : null;
          const textureHash = extractHash(skinUrl);
          const model: 'classic' | 'slim' = data?.textures?.slim ? 'slim' : 'classic';
          const rawData: string | undefined = data?.textures?.skin?.data;
          const skinDataUrl = rawData ? `data:image/png;base64,${rawData}` : null;
          const modelParam = model === 'slim' ? 'slim' : 'wide';
          return {
            username: data?.username || username,
            uuid: typeof data?.uuid === 'string' ? data.uuid.replace(/-/g, '') : null,
            textureHash,
            skinUrl,
            model,
            skinDataUrl,
            headUrl: textureHash ? `https://vzge.me/face/128/${textureHash}.png` : null,
            bodyUrl: textureHash ? `https://vzge.me/full/384/${textureHash}.png?${modelParam}` : null,
          } satisfies ResolvedPlayerSkin as T;
        }
      } catch {
        // Fallback below
      }

      try {
        const res = await fetch(
          `https://playerdb.co/api/player/minecraft/${encodeURIComponent(username)}?_=${Date.now()}`,
          { cache: 'no-store' },
        );
        if (res.ok) {
          const json = await res.json();
          const player = json?.data?.player;
          const prop = Array.isArray(player?.properties)
            ? player.properties.find((p: { name?: string }) => p.name === 'textures')
            : null;
          let skinUrl: string | null = null;
          let model: 'classic' | 'slim' = 'classic';
          if (prop?.value) {
            const decoded = JSON.parse(atob(prop.value));
            const rawUrl: string | undefined = decoded?.textures?.SKIN?.url;
            if (rawUrl) skinUrl = toHttps(rawUrl);
            if (decoded?.textures?.SKIN?.metadata?.model === 'slim') model = 'slim';
          }
          const textureHash = extractHash(skinUrl);
          const modelParam = model === 'slim' ? 'slim' : 'wide';
          return {
            username: player?.username || username,
            uuid: typeof player?.id === 'string' ? player.id.replace(/-/g, '') : null,
            textureHash,
            skinUrl,
            model,
            skinDataUrl: null,
            headUrl: textureHash ? `https://vzge.me/face/128/${textureHash}.png` : null,
            bodyUrl: textureHash ? `https://vzge.me/full/384/${textureHash}.png?${modelParam}` : null,
          } satisfies ResolvedPlayerSkin as T;
        }
      } catch {
        // Return empty skin below
      }

      return {
        username,
        uuid: null,
        textureHash: null,
        skinUrl: null,
        model: 'classic',
        skinDataUrl: null,
        headUrl: null,
        bodyUrl: null,
      } satisfies ResolvedPlayerSkin as T;
    }
    case 'upload_minecraft_skin_file': {
      throw new Error('Skin uploads require the desktop Sky Launcher with a signed-in Microsoft account.');
    }
    case 'set_minecraft_cape': {
      throw new Error('Cape updates require the desktop Sky Launcher with a signed-in Microsoft account.');
    }
    case 'check_launcher_update': {
      return {
        currentVersion: '1.0.0',
        currentBuild: 0,
        currentCommit: null,
        latestVersion: '1.0.0',
        latestBuild: 0,
        updateAvailable: false,
        notes: null,
        canAutoInstall: false,
        stage: 'up-to-date',
        message: 'Up to date (v1.0.0)',
        downloadedBytes: null,
        totalBytes: null,
        progressPercent: null,
      } satisfies LauncherUpdateStatus as T;
    }
    case 'install_launcher_update': {
      return {
        currentVersion: '1.0.0',
        currentBuild: 0,
        currentCommit: null,
        latestVersion: '1.0.0',
        latestBuild: 0,
        updateAvailable: false,
        notes: null,
        canAutoInstall: false,
        stage: 'up-to-date',
        message: 'Auto-updates run automatically in the desktop launcher.',
        downloadedBytes: null,
        totalBytes: null,
        progressPercent: null,
      } satisfies LauncherUpdateStatus as T;
    }
    case 'apply_crash_fix': {
      const report = args?.report as CrashReport | undefined;
      if (!report) throw new Error('Missing crash report payload.');
      let message = 'Applied automatic crash repair.';
      let nextState = state;
      if (report.category === 'java-version') {
        const needed = report.requiredJava ?? 25;
        nextState = writePreviewState({
          ...state,
          settings: { ...state.settings, javaPath: '' },
          detectedJava: `Managed Java ${needed} (preview)`,
        });
        message = `Cleared outdated Java path and configured Java ${needed}+ runtime.`;
      } else if (report.category === 'out-of-memory') {
        const target = report.ramMbTarget ?? Math.min(8192, Math.max(4096, state.settings.ramMb + 1024));
        nextState = writePreviewState({
          ...state,
          settings: { ...state.settings, ramMb: target },
        });
        message = `Increased memory allocation to ${target / 1024} GB.`;
      } else if (report.category === 'mod-conflict' && report.targetModSlug) {
        const slug = report.targetModSlug;
        const instances = state.instances.map((i) =>
          i.id === report.instanceId
            ? { ...i, enabledMods: i.enabledMods.filter((s) => s !== slug) }
            : i,
        );
        const list = (state.contentByInstance[report.instanceId] ?? []).map((item) =>
          item.slug === slug ? { ...item, enabled: false } : item,
        );
        nextState = writePreviewState({
          ...state,
          instances,
          contentByInstance: { ...state.contentByInstance, [report.instanceId]: list },
        });
        message = `Disabled conflicting mod '${slug}' in this profile.`;
      }
      return { message, snapshot: nextState } satisfies CrashFixResult as T;
    }
    case 'launch_game': {
      const instanceId = String(args?.instanceId ?? state.activeInstanceId);
      const inst = state.instances.find((i) => i.id === instanceId);
      const stages: LaunchProgress[] = [
        { stage: 'auth', message: 'Verifying account...', current: 1, total: 5, percent: 15 },
        {
          stage: 'manifest',
          message: `Fetching Minecraft ${inst?.mcVersion ?? '1.21.11'} Fabric metadata...`,
          current: 2,
          total: 5,
          percent: 38,
        },
        { stage: 'libraries', message: 'Verifying libraries & natives...', current: 3, total: 5, percent: 68 },
        {
          stage: 'mods',
          message: `Syncing ${inst?.name ?? 'Sky Client'} content from Modrinth...`,
          current: 4,
          total: 5,
          percent: 92,
        },
        { stage: 'starting', message: 'Ready to launch JVM...', current: 5, total: 5, percent: 100 },
      ];
      for (const s of stages) {
        emitPreviewEvent('launch-progress', s);
        await new Promise((r) => setTimeout(r, 320));
      }
      emitPreviewEvent('game-started', instanceId);
      const prevTimer = previewGameTimers.get(instanceId);
      if (prevTimer) window.clearTimeout(prevTimer);
      const timer = window.setTimeout(() => {
        previewGameTimers.delete(instanceId);
        emitPreviewEvent<GameExitEvent>('game-exited', { instanceId, exitCode: 0 });
      }, 15000);
      previewGameTimers.set(instanceId, timer);
      return undefined as T;
    }
    case 'stop_game': {
      const instanceId = String(args?.instanceId ?? state.activeInstanceId);
      const timer = previewGameTimers.get(instanceId);
      if (timer) {
        window.clearTimeout(timer);
        previewGameTimers.delete(instanceId);
      }
      emitPreviewEvent<GameExitEvent>('game-exited', { instanceId, exitCode: 0 });
      return undefined as T;
    }
    case 'refresh_instance_mod_icons': {
      const instanceId = String(args?.instanceId ?? state.activeInstanceId);
      const list = state.contentByInstance[instanceId] ?? [];
      const hydrated = await hydrateModrinthIcons(list);
      if (Object.keys(hydrated).length === 0) return state as T;
      const nextList = list.map((item) => {
        const meta = hydrated[item.slug];
        if (!meta) return item;
        return {
          ...item,
          iconUrl: item.iconUrl || meta.iconUrl,
        };
      });
      const nextState = writePreviewState({
        ...state,
        contentByInstance: {
          ...state.contentByInstance,
          [instanceId]: nextList,
        },
      });
      return nextState as T;
    }
    case 'list_skin_presets': {
      return readPreviewSkinPresets() as T;
    }
    case 'save_skin_preset': {
      const name = String(args?.name ?? 'Untitled Preset').trim() || 'Untitled Preset';
      const variant = args?.variant === 'slim' ? 'slim' : 'classic';
      const pngBase64 = String(args?.pngBase64 ?? '');
      const capeId = args?.capeId ? String(args.capeId) : null;
      const capeAlias = args?.capeAlias ? String(args.capeAlias) : null;
      if (!pngBase64) throw new Error('Missing skin image data.');
      const next: SkinPreset = {
        id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name,
        variant,
        pngBase64,
        capeId,
        capeAlias,
        createdAt: Math.floor(Date.now() / 1000),
      };
      return writePreviewSkinPresets([next, ...readPreviewSkinPresets()]) as T;
    }
    case 'rename_skin_preset': {
      const id = String(args?.id ?? '');
      const name = String(args?.name ?? '').trim();
      if (!name) return readPreviewSkinPresets() as T;
      const next = readPreviewSkinPresets().map((p) => (p.id === id ? { ...p, name } : p));
      return writePreviewSkinPresets(next) as T;
    }
    case 'delete_skin_preset': {
      const id = String(args?.id ?? '');
      const next = readPreviewSkinPresets().filter((p) => p.id !== id);
      return writePreviewSkinPresets(next) as T;
    }
    default:
      return state as T;
  }
}

export async function listenEvent<T>(
  event: string,
  handler: (payload: T) => void,
): Promise<() => void> {
  if (window.__TAURI__?.event?.listen) {
    return window.__TAURI__.event.listen<T>(event, (ev) => handler(ev.payload));
  }
  const set = previewListeners.get(event) ?? new Set();
  const wrapped = (payload: unknown) => handler(payload as T);
  set.add(wrapped);
  previewListeners.set(event, set);
  return () => {
    set.delete(wrapped);
  };
}

export async function minimizeWindow(): Promise<void> {
  await window.__TAURI__?.window?.getCurrentWindow()?.minimize();
}

export async function isWindowMaximized(): Promise<boolean> {
  const win = window.__TAURI__?.window?.getCurrentWindow();
  if (win?.isMaximized) {
    return await win.isMaximized();
  }
  return Boolean(typeof document !== 'undefined' && document.fullscreenElement);
}

export async function toggleMaximizeWindow(): Promise<boolean> {
  const win = window.__TAURI__?.window?.getCurrentWindow();
  if (win?.toggleMaximize) {
    await win.toggleMaximize();
    if (win.isMaximized) {
      return await win.isMaximized();
    }
    return false;
  }
  if (typeof document !== 'undefined') {
    if (document.fullscreenElement) {
      await document.exitFullscreen?.().catch(() => {});
      return false;
    }
    await document.documentElement.requestFullscreen?.().catch(() => {});
    return Boolean(document.fullscreenElement);
  }
  return false;
}

export async function closeWindow(): Promise<void> {
  await window.__TAURI__?.window?.getCurrentWindow()?.close();
}
