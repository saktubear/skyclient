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
  msClientId: string;
  autoUpdateSkyClient: boolean;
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
  status: 'pending' | 'authorized' | 'expired' | string;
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
      close: () => Promise<void>;
      startDragging: () => Promise<void>;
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
    iconUrl: '/icon.png',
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
  {
    slug: 'iris',
    name: 'Iris Shaders',
    summary: 'Optional modern shaderpack loader built for Sodium.',
    category: 'Visuals',
    contentType: 'mod',
    iconUrl: null,
    pinned: false,
    enabled: false,
    installedVersion: null,
    fileName: null,
    modrinthUrl: 'https://modrinth.com/mod/iris',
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
    msClientId: '00000000402b5328',
    autoUpdateSkyClient: true,
  },
  accounts: [],
  activeAccountId: null,
  instances: [
    {
      id: 'sky-client-1.21.11',
      name: 'Sky Client',
      mcVersion: '1.21.11',
      loader: 'fabric',
      icon: '/icon.png',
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
    return parsed;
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

function emitPreviewEvent<T>(event: string, payload: T) {
  previewListeners.get(event)?.forEach((fn) => fn(payload));
}

export async function hydrateModrinthIcons(
  items: LauncherContentItem[],
): Promise<Record<string, { iconUrl: string | null; title?: string; description?: string }>> {
  const missing = items.filter((i) => !i.iconUrl && i.slug !== 'sky-client').map((i) => i.slug);
  if (missing.length === 0) return {};
  try {
    const idsParam = encodeURIComponent(JSON.stringify(missing));
    const res = await fetch(`https://api.modrinth.com/v2/projects?ids=${idsParam}`);
    if (!res.ok) return {};
    const list = (await res.json()) as Array<{
      slug: string;
      title: string;
      description: string;
      icon_url: string | null;
    }>;
    const out: Record<string, { iconUrl: string | null; title?: string; description?: string }> = {};
    for (const p of list) {
      out[p.slug] = {
        iconUrl: p.icon_url,
        title: p.title,
        description: p.description,
      };
    }
    return out;
  } catch {
    return {};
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
        icon: '/icon.png',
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
        await new Promise((r) => setTimeout(r, 380));
      }
      throw new Error(
        'Browser UI preview only — run "npm run tauri build" inside sky-launcher/ on Windows or Linux to launch Minecraft.',
      );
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

export async function closeWindow(): Promise<void> {
  await window.__TAURI__?.window?.getCurrentWindow()?.close();
}
