import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  disposeSharedNameMcRenderer,
  NameMcGlRenderer,
  renderNameMcSnapshot,
  type SkinPoseMode,
} from './lib/namemcRenderer';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Camera,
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
  Minimize2,
  Minus,
  Package,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  Shield,
  Shirt,
  Sparkles,
  Square,
  Trash2,
  Upload,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import {
  type AuthPollResult,
  BUILTIN_MINECRAFT_VERSIONS,
  closeWindow,
  type ContentType,
  type CrashFixResult,
  type CrashReport,
  type DeviceCodeResponse,
  type ExportedProfileArchive,
  fetchAllMinecraftVersions,
  type GameExitEvent,
  hydrateModrinthIcons,
  type InstanceProfile,
  invokeCommand,
  isTauriRuntime,
  type LauncherContentItem,
  type LauncherSettings,
  type LauncherSnapshot,
  type LauncherUpdateStatus,
  type LaunchProgress,
  isWindowMaximized,
  listenEvent,
  type MinecraftProfileDetails,
  minimizeWindow,
  toggleMaximizeWindow,
  type ModConflictWarning,
  type ModrinthSearchPage,
  type ModrinthSearchResult,
  type ResolvedPlayerSkin,
  type ScreenshotItem,
  type SkinPreset,
} from './lib/tauri';
import { getSkyRole, getSkyRoleBadgeClass, getSkyRoleLabel } from './lib/roles';

type MainSection = 'home' | 'instances' | 'instance-detail' | 'discover' | 'skins' | 'settings';
type ProfileDetailTab = ContentType | 'screenshots' | 'settings';
type AuthModalTab = 'offline' | 'microsoft';

function getPreviewParams(): { initialSection: MainSection; isEmbed: boolean } {
  try {
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view');
    const isEmbed = params.get('embed') === '1';
    if (
      view === 'home' ||
      view === 'instances' ||
      view === 'discover' ||
      view === 'skins' ||
      view === 'settings'
    ) {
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

interface ShowcaseItem {
  id: string;
  kicker: string;
  title: string;
  caption: string;
  image: string;
}

const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'client-menu',
    kicker: 'In-Game Client',
    title: 'Modular Client Menu',
    caption: 'Category filters, instant search, compact layout, and per-module settings.',
    image: '/assets/showcase/sky-client-module-menu.png',
  },
  {
    id: 'client-hud',
    kicker: 'In-Game Client',
    title: 'Drag & Drop HUD Editor',
    caption: 'Snap-grid customization for Media Player, Armor Status, Keystrokes, FPS, and CPS.',
    image: '/assets/showcase/sky-client-hud-editor.png',
  },
  {
    id: 'client-ingame',
    kicker: 'In-Game Client',
    title: 'Live In-Game HUD',
    caption: 'Clean armor durability bars, Spotify overlay, potion timers, and coordinates.',
    image: '/assets/showcase/sky-client-ingame-hud.png',
  },
  {
    id: 'client-shulker',
    kicker: 'Quality of Life',
    title: 'Shulker Box Previews',
    caption: 'Hover any Shulker Box to inspect its full 9×3 grid directly inside tooltips.',
    image: '/assets/showcase/sky-client-shulker-tooltips.png',
  },
  {
    id: 'client-nametags',
    kicker: 'Visuals',
    title: 'Nametags & Hitboxes',
    caption: 'Sky Client crest badges, clear nametags, and customizable entity hitboxes.',
    image: '/assets/showcase/sky-client-nametags.png',
  },
  {
    id: 'client-media',
    kicker: 'In-Game Client',
    title: 'Media Player Overlay',
    caption: 'Live album art, track info, and playback progress synced directly in-game.',
    image: '/assets/showcase/sky-client-spotify-overlay.png',
  },
];

function formatDownloads(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

function extractModrinthSlugFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const parts = url.split('?')[0].split('#')[0].split('/').filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1].toLowerCase() : null;
}

function normalizeJarBaseName(fileName: string | null | undefined): string {
  if (!fileName) return '';
  let stem = fileName
    .toLowerCase()
    .replace(/\.disabled$/i, '')
    .replace(/\.(jar|zip)$/i, '');
  // Strip common loader + version suffixes like "-fabric-0.6.13+mc1.21.11", "-1.21.11-2.3.4", "_v1.0"
  stem = stem.replace(/[-_+](?:fabric|quilt|neoforge|forge|mc|universal)(?:[-_+].*)?$/i, '');
  stem = stem.replace(/[-_+]v?\d+(?:\.\d+)*(?:[-_+a-z0-9.]*)?$/i, '');
  return stem.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function isModAlreadyInstalled(hit: ModrinthSearchResult, contentList: LauncherContentItem[]): boolean {
  const hitSlug = hit.slug.trim().toLowerCase();
  const hitTitle = hit.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
  return contentList.some((m) => {
    if (m.slug.trim().toLowerCase() === hitSlug) return true;
    if (m.modrinthSlug && m.modrinthSlug.trim().toLowerCase() === hitSlug) return true;
    const urlSlug = extractModrinthSlugFromUrl(m.modrinthUrl);
    if (urlSlug && urlSlug === hitSlug && !m.fileName?.toLowerCase().includes(m.slug.toLowerCase() + '.jar')) {
      return true;
    }
    if (urlSlug && urlSlug === hitSlug && m.modrinthSlug) return true;
    const mTitle = m.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (hitTitle.length >= 3 && mTitle === hitTitle) return true;
    if (m.fileName) {
      const jarBase = normalizeJarBaseName(m.fileName);
      if (jarBase && jarBase === hitSlug) return true;
      const jarBaseCompact = jarBase.replace(/-/g, '');
      const hitSlugCompact = hitSlug.replace(/-/g, '');
      if (hitSlugCompact.length >= 4 && jarBaseCompact === hitSlugCompact) return true;
    }
    return false;
  });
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
        className="rounded-lg bg-[#141414] border border-white/[0.14] flex items-center justify-center text-[#FFD400] shrink-0"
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
      className="rounded-lg object-cover bg-[#181818] border border-white/[0.12] shrink-0"
    />
  );
}

const liveSkinCache = new Map<string, ResolvedPlayerSkin>();
const liveSkinInflight = new Map<string, Promise<ResolvedPlayerSkin>>();

function skinCacheKey(username: string, uuid?: string): string {
  const cleanName = username.trim().toLowerCase();
  const cleanUuid = (uuid ?? '').replace(/-/g, '').trim().toLowerCase();
  return cleanUuid ? `uuid:${cleanUuid}` : `name:${cleanName}`;
}

function extractSkinHash(url: string | null | undefined): string | null {
  if (!url) return null;
  const clean = url.split('?')[0].split('#')[0];
  const seg = clean.split('/').pop()?.trim() ?? '';
  return /^[0-9a-f]{16,}$/i.test(seg) ? seg : null;
}

function primePlayerSkinCache(
  username: string,
  uuid: string | undefined,
  skinUrl: string,
  variant: string,
) {
  const httpsUrl = skinUrl.replace(/^http:\/\//i, 'https://');
  const hash = extractSkinHash(httpsUrl);
  if (!hash) return;
  const model: 'slim' | 'classic' = variant.toLowerCase() === 'slim' ? 'slim' : 'classic';
  const modelParam = model === 'slim' ? 'slim' : 'wide';
  const prev = liveSkinCache.get(skinCacheKey(username, uuid));
  const next: ResolvedPlayerSkin = {
    username,
    uuid: uuid ? uuid.replace(/-/g, '').toLowerCase() : prev?.uuid ?? null,
    textureHash: hash,
    skinUrl: httpsUrl,
    model,
    skinDataUrl: prev?.textureHash === hash ? prev.skinDataUrl : null,
    headUrl: `https://vzge.me/face/128/${hash}.png`,
    bodyUrl: `https://vzge.me/full/384/${hash}.png?${modelParam}`,
  };
  liveSkinCache.set(skinCacheKey(username, uuid), next);
  liveSkinCache.set(skinCacheKey(username), next);
}

function clearPlayerSkinCache(username?: string, uuid?: string) {
  if (!username && !uuid) {
    liveSkinCache.clear();
    liveSkinInflight.clear();
    return;
  }
  if (username) {
    const k = skinCacheKey(username);
    liveSkinCache.delete(k);
    liveSkinInflight.delete(k);
  }
  if (uuid) {
    const k = skinCacheKey(username ?? '', uuid);
    liveSkinCache.delete(k);
    liveSkinInflight.delete(k);
  }
}

function useLivePlayerSkin(username: string, uuid?: string, refreshNonce = 0) {
  const cleanName = username.trim() || 'Steve';
  const key = skinCacheKey(cleanName, uuid);
  const [skin, setSkin] = useState<ResolvedPlayerSkin | null>(() => liveSkinCache.get(key) ?? null);
  const [loading, setLoading] = useState<boolean>(() => !liveSkinCache.has(key));

  useEffect(() => {
    let active = true;
    const cached = liveSkinCache.get(key);
    setSkin(cached ?? null);
    if (cached && refreshNonce === 0) {
      setLoading(false);
      return;
    }

    setLoading(true);
    let pending = liveSkinInflight.get(key);
    if (!pending || refreshNonce > 0) {
      pending = invokeCommand<ResolvedPlayerSkin>('resolve_player_skin', {
        username: cleanName,
        uuid: uuid || undefined,
      }).then((resolved) => {
        liveSkinCache.set(key, resolved);
        if (cleanName) {
          liveSkinCache.set(skinCacheKey(cleanName), resolved);
        }
        return resolved;
      });
      liveSkinInflight.set(key, pending);
      pending.finally(() => {
        if (liveSkinInflight.get(key) === pending) {
          liveSkinInflight.delete(key);
        }
      });
    }

    pending
      .then((resolved) => {
        if (active) setSkin(resolved);
      })
      .catch(() => {
        if (active && !cached) setSkin(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cleanName, uuid, key, refreshNonce]);

  return { skin, loading };
}

function SkinHeadCanvas({ dataUrl, size, alt }: { dataUrl: string; size: number; alt: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      // Base face layer (8,8 -> 8x8)
      ctx.drawImage(img, 8, 8, 8, 8, 0, 0, canvas.width, canvas.height);
      // Outer hat layer (40,8 -> 8x8)
      ctx.drawImage(img, 40, 8, 8, 8, 0, 0, canvas.width, canvas.height);
    };
    img.onerror = () => setFailed(true);
    img.src = dataUrl;
  }, [dataUrl, size]);

  if (failed) return null;

  return (
    <canvas
      ref={canvasRef}
      width={64}
      height={64}
      aria-label={alt}
      style={{ width: size, height: size, imageRendering: 'pixelated' }}
      className="rounded shrink-0 block"
    />
  );
}

function SkinBodyCanvas({
  dataUrl,
  slim,
  alt,
  showBack = false,
  heightClass = 'h-[118px] sm:h-[132px]',
}: {
  dataUrl: string;
  slim: boolean;
  alt: string;
  showBack?: boolean;
  heightClass?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      const legacy = img.height < 64;
      const scale = 8;
      const armW = slim ? 3 : 4;
      const totalW = armW * 2 + 8;
      canvas.width = totalW * scale;
      canvas.height = 32 * scale;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;

      const blit = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number) => {
        ctx.drawImage(img, sx, sy, sw, sh, dx * scale, dy * scale, sw * scale, sh * scale);
      };

      const bodyX = armW;
      if (showBack) {
        // Head back + hat back
        blit(24, 8, 8, 8, bodyX, 0);
        blit(56, 8, 8, 8, bodyX, 0);
        // Torso back + jacket back
        blit(32, 20, 8, 12, bodyX, 8);
        if (!legacy) blit(32, 36, 8, 12, bodyX, 8);
        // Left arm back (viewer left) + sleeve
        if (!legacy) {
          blit(36 + armW + 4, 52, armW, 12, 0, 8);
          blit(52 + armW + 4, 52, armW, 12, 0, 8);
        } else {
          blit(44 + armW + 4, 20, armW, 12, 0, 8);
        }
        // Right arm back (viewer right) + sleeve
        blit(44 + armW + 4, 20, armW, 12, bodyX + 8, 8);
        if (!legacy) blit(44 + armW + 4, 36, armW, 12, bodyX + 8, 8);
        // Left leg back (viewer left) + pants
        if (!legacy) {
          blit(28, 52, 4, 12, bodyX, 20);
          blit(12, 52, 4, 12, bodyX, 20);
        } else {
          blit(12, 20, 4, 12, bodyX, 20);
        }
        // Right leg back (viewer right) + pants
        blit(12, 20, 4, 12, bodyX + 4, 20);
        if (!legacy) blit(12, 36, 4, 12, bodyX + 4, 20);
      } else {
        // Head + hat
        blit(8, 8, 8, 8, bodyX, 0);
        blit(40, 8, 8, 8, bodyX, 0);
        // Torso + jacket
        blit(20, 20, 8, 12, bodyX, 8);
        if (!legacy) blit(20, 36, 8, 12, bodyX, 8);
        // Right arm (viewer left) + sleeve
        blit(44, 20, armW, 12, 0, 8);
        if (!legacy) blit(44, 36, armW, 12, 0, 8);
        // Left arm (viewer right) + sleeve
        if (!legacy) {
          blit(36, 52, armW, 12, bodyX + 8, 8);
          blit(52, 52, armW, 12, bodyX + 8, 8);
        } else {
          blit(44, 20, armW, 12, bodyX + 8, 8);
        }
        // Right leg (viewer left) + pants
        blit(4, 20, 4, 12, bodyX, 20);
        if (!legacy) blit(4, 36, 4, 12, bodyX, 20);
        // Left leg (viewer right) + pants
        if (!legacy) {
          blit(20, 52, 4, 12, bodyX + 4, 20);
          blit(4, 52, 4, 12, bodyX + 4, 20);
        } else {
          blit(4, 20, 4, 12, bodyX + 4, 20);
        }
      }
    };
    img.src = dataUrl;
  }, [dataUrl, slim, showBack]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={alt}
      style={{ imageRendering: 'pixelated' }}
      className={`${heightClass} w-auto block`}
    />
  );
}

function PlayerAvatar({
  username,
  uuid,
  size = 28,
  refreshNonce = 0,
}: {
  username: string;
  uuid?: string;
  size?: number;
  bust?: boolean;
  refreshNonce?: number;
}) {
  const { skin } = useLivePlayerSkin(username, uuid, refreshNonce);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [username, uuid, skin?.headUrl, refreshNonce]);

  // 1. Prefer live Mojang skin PNG rendered crisply on canvas (0% stale cache, 0% CORS).
  if (skin?.skinDataUrl) {
    return <SkinHeadCanvas dataUrl={skin.skinDataUrl} size={size} alt={username} />;
  }

  // 2. Otherwise use immutable texture-hash face URL (never stale username cache).
  if (skin?.headUrl && !imgFailed) {
    return (
      <img
        src={skin.headUrl}
        alt={username}
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="rounded shrink-0 object-cover"
      />
    );
  }

  return (
    <span
      style={{ width: size, height: size }}
      className="inline-flex items-center justify-center rounded-md bg-white/20 text-xs font-bold text-white shrink-0"
    >
      {(username.trim() || 'S').slice(0, 1).toUpperCase()}
    </span>
  );
}

function DiscordLogo({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
    </svg>
  );
}

function cropSkinFace(img: HTMLImageElement, sx: number, sy: number, sw: number, sh: number, flipX = false): string {
  const scale = sw <= 20 ? 16 : 1;
  const cw = Math.max(1, Math.round(sw * scale));
  const ch = Math.max(1, Math.round(sh * scale));
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;
  if (flipX) {
    ctx.translate(cw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
  return c.toDataURL('image/png');
}

let cachedFallbackSteveDataUrl: string | null = null;
function getFallbackSteveDataUrl(): string {
  if (cachedFallbackSteveDataUrl) return cachedFallbackSteveDataUrl;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  // Head (classic Steve palette)
  r(0, 0, 32, 16, '#b58463');
  r(8, 0, 8, 8, '#3f2a1d'); // hair top
  r(0, 8, 32, 3, '#3f2a1d'); // hair fringe
  r(8, 10, 1, 2, '#3f2a1d');
  r(15, 10, 1, 2, '#3f2a1d');
  r(16, 8, 16, 5, '#3f2a1d'); // back hair
  r(9, 12, 2, 1, '#f4f4f4');
  r(10, 12, 1, 1, '#483fa8'); // left eye
  r(13, 12, 2, 1, '#f4f4f4');
  r(13, 12, 1, 1, '#483fa8'); // right eye
  r(11, 13, 2, 1, '#9d6a4c'); // nose
  r(10, 14, 4, 1, '#6f422b'); // mouth
  // Torso (cyan tee)
  r(16, 16, 24, 16, '#00a3ad');
  r(20, 20, 8, 2, '#008c95');
  r(22, 20, 4, 2, '#b58463'); // neck v
  // Right & Left Arms
  r(40, 16, 16, 16, '#b58463');
  r(40, 20, 16, 4, '#00a3ad');
  r(44, 16, 4, 4, '#00a3ad');
  r(32, 48, 16, 16, '#b58463');
  r(32, 52, 16, 4, '#00a3ad');
  r(36, 48, 4, 4, '#00a3ad');
  // Legs (indigo jeans + shoes)
  r(0, 16, 16, 16, '#3b4a9a');
  r(4, 29, 8, 3, '#52525b');
  r(0, 29, 4, 3, '#52525b');
  r(12, 29, 4, 3, '#52525b');
  r(16, 48, 16, 16, '#3b4a9a');
  r(16, 61, 16, 3, '#52525b');
  cachedFallbackSteveDataUrl = c.toDataURL('image/png');
  return cachedFallbackSteveDataUrl;
}

function normalizeTextureUrl(raw: string): string {
  if (raw.startsWith('http://textures.minecraft.net/')) {
    return 'https://' + raw.slice('http://'.length);
  }
  return raw;
}

function useExtractedCapeFaces(capeUrl: string | null | undefined) {
  const [faces, setFaces] = useState<{ front: string; back: string } | null>(null);

  useEffect(() => {
    if (!capeUrl) {
      setFaces(null);
      return;
    }
    const resolvedUrl = normalizeTextureUrl(capeUrl);
    let cancelled = false;
    const img = new Image();
    if (!resolvedUrl.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (cancelled) return;
      try {
        // Mojang cape UV layout (64x32 standard): outer back face at (1,1,10,16), inner front face at (12,1,10,16)
        const scale = img.width >= 64 ? img.width / 64 : 1;
        setFaces({
          front: cropSkinFace(img, 1 * scale, 1 * scale, 10 * scale, 16 * scale),
          back: cropSkinFace(img, 12 * scale, 1 * scale, 10 * scale, 16 * scale),
        });
      } catch {
        setFaces(null);
      }
    };
    img.onerror = () => {
      if (!cancelled) setFaces(null);
    };
    img.src = resolvedUrl;
    return () => {
      cancelled = true;
    };
  }, [capeUrl]);

  return faces;
}

function Cape3DCard({
  capeUrl,
  alias,
  unit = 7.2,
  interactive = true,
}: {
  capeUrl?: string | null;
  alias: string;
  unit?: number;
  interactive?: boolean;
}) {
  const faces = useExtractedCapeFaces(capeUrl);
  const [rot, setRot] = useState<{ x: number; y: number }>({ x: -10, y: 22 });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ px: number; py: number; rx: number; ry: number } | null>(null);
  const w = 10 * unit;
  const h = 16 * unit;
  const d = Math.max(2, unit * 0.9);

  return (
    <div
      role="img"
      aria-label={`${alias} 3D cape`}
      onPointerDown={
        interactive
          ? (e) => {
              (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
              dragRef.current = { px: e.clientX, py: e.clientY, rx: rot.x, ry: rot.y };
              setIsDragging(true);
            }
          : undefined
      }
      onPointerMove={
        interactive
          ? (e) => {
              if (!dragRef.current) return;
              const dx = e.clientX - dragRef.current.px;
              const dy = e.clientY - dragRef.current.py;
              setRot({
                x: Math.max(-40, Math.min(40, dragRef.current.rx - dy * 0.45)),
                y: dragRef.current.ry + dx * 0.7,
              });
            }
          : undefined
      }
      onPointerUp={
        interactive
          ? () => {
              dragRef.current = null;
              setIsDragging(false);
            }
          : undefined
      }
      onPointerCancel={
        interactive
          ? () => {
              dragRef.current = null;
              setIsDragging(false);
            }
          : undefined
      }
      className={`relative flex items-center justify-center select-none ${
        interactive ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
      style={{ width: w * 1.65, height: h * 1.28, perspective: 700 }}
    >
      <div
        style={{
          position: 'relative',
          width: w,
          height: h,
          transformStyle: 'preserve-3d',
          transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg)`,
          transition: isDragging ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translateZ(${d / 2}px)`,
            imageRendering: 'pixelated',
            backgroundSize: '100% 100%',
            backgroundImage: faces?.front ? `url(${faces.front})` : undefined,
            backgroundColor: faces?.front ? undefined : '#121318',
            border: faces?.front ? 'none' : '1px solid rgba(255,255,255,0.16)',
            boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `rotateY(180deg) translateZ(${d / 2}px)`,
            imageRendering: 'pixelated',
            backgroundSize: '100% 100%',
            backgroundImage: faces?.back ? `url(${faces.back})` : undefined,
            backgroundColor: faces?.back ? undefined : '#0d0e12',
            border: faces?.back ? 'none' : '1px solid rgba(255,255,255,0.12)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            width: d,
            height: h,
            left: -d / 2,
            background: '#18181b',
            transform: 'rotateY(-90deg)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            width: d,
            height: h,
            left: w - d / 2,
            background: '#18181b',
            transform: 'rotateY(90deg)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            width: w,
            height: d,
            top: -d / 2,
            background: '#27272a',
            transform: 'rotateX(90deg)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            width: w,
            height: d,
            top: h - d / 2,
            background: '#09090b',
            transform: 'rotateX(-90deg)',
          }}
        />
      </div>
    </div>
  );
}

function useLoadedTextureImage(url?: string | null) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!url) {
      setImg(null);
      return;
    }
    const resolvedUrl = normalizeTextureUrl(url);
    let cancelled = false;
    const image = new Image();
    if (!resolvedUrl.startsWith('data:')) {
      image.crossOrigin = 'anonymous';
    }
    image.onload = () => {
      if (!cancelled) setImg(image);
    };
    image.onerror = () => {
      if (!cancelled) setImg(null);
    };
    image.src = resolvedUrl;
    return () => {
      cancelled = true;
    };
  }, [url]);

  return img;
}

function Minecraft3DSkinRig({
  dataUrl,
  slim,
  pose = 'namemc',
  unit = 6.2,
  capeUrl,
  interactive = true,
  alt,
}: {
  dataUrl: string;
  slim: boolean;
  pose?: SkinPoseMode;
  unit?: number;
  capeUrl?: string | null;
  interactive?: boolean;
  alt: string;
}) {
  const skinImg = useLoadedTextureImage(dataUrl || getFallbackSteveDataUrl());
  const capeImg = useLoadedTextureImage(capeUrl);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<NameMcGlRenderer | null>(null);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const baseRot = pose === 'namemc' ? { x: 10, y: -24 } : pose === 'back' ? { x: 6, y: 158 } : { x: 2, y: 0 };
  const rotRef = useRef<{ x: number; y: number }>(baseRot);
  const dragRef = useRef<{ px: number; py: number; rx: number; ry: number } | null>(null);

  useEffect(() => {
    rotRef.current = { ...baseRot };
  }, [pose]);

  const boxW = Math.round(28 * unit);
  const boxH = Math.round(36 * unit);

  // Shared offscreen WebGL snapshot for non-interactive preset/lineup cards
  useEffect(() => {
    if (interactive || !skinImg) {
      setSnapshotUrl(null);
      return;
    }
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const shot = renderNameMcSnapshot(
      {
        skinImg,
        capeImg,
        slim,
        rotX: baseRot.x,
        rotY: baseRot.y,
        pose,
        animTime: 0,
      },
      Math.max(150, Math.round(boxW * dpr)),
      Math.max(200, Math.round(boxH * dpr)),
    );
    setSnapshotUrl(shot);
  }, [interactive, skinImg, capeImg, slim, pose, baseRot.x, baseRot.y, boxW, boxH]);

  // Live interactive WebGL NameMC viewer (pauses when hidden, 24fps idle / 60fps while dragging)
  useEffect(() => {
    if (!interactive || !canvasRef.current) return;
    let renderer: NameMcGlRenderer | null = null;
    try {
      renderer = new NameMcGlRenderer(canvasRef.current, false);
      rendererRef.current = renderer;
      setWebglFailed(false);
    } catch {
      setWebglFailed(true);
      return;
    }
    return () => {
      renderer?.dispose();
      rendererRef.current = null;
    };
  }, [interactive]);

  useEffect(() => {
    if (!interactive || webglFailed || !skinImg) return;
    let raf = 0;
    let lastDraw = 0;
    const startMs = performance.now();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const frame = (now: number) => {
      if (document.hidden) {
        raf = 0;
        return;
      }
      const interval = dragRef.current ? 0 : 40;
      if (now - lastDraw >= interval) {
        lastDraw = now;
        const r = rendererRef.current;
        if (r) {
          const dpr = Math.min(1.5, window.devicePixelRatio || 1);
          const pw = Math.max(150, Math.round(boxW * dpr));
          const ph = Math.max(190, Math.round(boxH * dpr));
          r.render(pw, ph, {
            skinImg,
            capeImg,
            slim,
            rotX: rotRef.current.x,
            rotY: rotRef.current.y,
            pose,
            animTime: (now - startMs) / 1000,
          });
        }
      }
      raf = requestAnimationFrame(frame);
    };

    const onVisibility = () => {
      if (!document.hidden && raf === 0) {
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    if (!document.hidden) {
      raf = requestAnimationFrame(frame);
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [interactive, webglFailed, skinImg, capeImg, slim, pose, boxW, boxH]);

  // Non-interactive preset cards render a razor-sharp 3D NameMC snapshot image
  if (!interactive) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="relative flex items-center justify-center select-none"
        style={{ width: boxW, height: boxH }}
      >
        {snapshotUrl ? (
          <img
            src={snapshotUrl}
            alt={alt}
            className="w-full h-full object-contain pointer-events-none"
            draggable={false}
          />
        ) : (
          <SkinBodyCanvas
            dataUrl={dataUrl || getFallbackSteveDataUrl()}
            slim={slim}
            showBack={pose === 'back'}
            heightClass="h-[112px]"
            alt={alt}
          />
        )}
      </div>
    );
  }

  // Fallback if WebGL context is unavailable
  if (webglFailed) {
    return (
      <div className="flex items-center justify-center" style={{ width: boxW, height: boxH }}>
        <SkinBodyCanvas
          dataUrl={dataUrl || getFallbackSteveDataUrl()}
          slim={slim}
          showBack={pose === 'back'}
          heightClass="h-[210px]"
          alt={alt}
        />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      onPointerDown={(e) => {
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        dragRef.current = {
          px: e.clientX,
          py: e.clientY,
          rx: rotRef.current.x,
          ry: rotRef.current.y,
        };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current) return;
        const dx = e.clientX - dragRef.current.px;
        const dy = e.clientY - dragRef.current.py;
        rotRef.current = {
          x: Math.max(-42, Math.min(48, dragRef.current.rx + dy * 0.45)),
          y: dragRef.current.ry + dx * 0.7,
        };
      }}
      onPointerUp={() => {
        dragRef.current = null;
      }}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
      className="relative flex items-center justify-center select-none cursor-grab active:cursor-grabbing"
      style={{ width: boxW, height: boxH }}
    >
      {/* Subtle NameMC grounded studio shadow under feet */}
      <div
        className="pointer-events-none absolute"
        style={{
          bottom: Math.round(boxH * 0.08),
          width: Math.round(boxW * 0.42),
          height: Math.round(boxW * 0.1),
          borderRadius: '9999px',
          backgroundColor: 'rgba(0,0,0,0.45)',
        }}
      />
      <canvas
        ref={canvasRef}
        style={{ width: boxW, height: boxH }}
        className="relative z-10 block"
      />
    </div>
  );
}

function PlayerSkinModel({
  username,
  uuid,
  refreshNonce = 0,
  pose = 'namemc',
  interactive3D = false,
  unit = 6.2,
  capeUrl,
}: {
  username: string;
  uuid?: string;
  refreshNonce?: number;
  pose?: SkinPoseMode;
  interactive3D?: boolean;
  unit?: number;
  capeUrl?: string | null;
}) {
  const cleanName = username.trim() || 'Steve';
  const { skin, loading } = useLivePlayerSkin(cleanName, uuid, refreshNonce);
  const [bodyFailed, setBodyFailed] = useState(false);

  useEffect(() => {
    setBodyFailed(false);
  }, [cleanName, uuid, skin?.bodyUrl, refreshNonce]);

  if (interactive3D) {
    return (
      <Minecraft3DSkinRig
        dataUrl={skin?.skinDataUrl || getFallbackSteveDataUrl()}
        slim={skin?.model === 'slim'}
        pose={pose}
        unit={unit}
        capeUrl={capeUrl}
        alt={`${cleanName} Minecraft skin`}
      />
    );
  }

  const use3dHashBody = Boolean(skin?.bodyUrl && !bodyFailed);
  const useCanvasBody = !use3dHashBody && Boolean(skin?.skinDataUrl);

  return (
    <div className="relative flex flex-col items-center justify-end select-none sky-skin-float">
      {!interactive3D && (
        <div className="mb-1 px-2.5 py-0.5 rounded bg-black/70 border border-white/[0.1] text-[11px] font-semibold text-white tracking-wide whitespace-nowrap">
          {cleanName}
        </div>
      )}
      {use3dHashBody ? (
        <img
          src={skin!.bodyUrl!}
          alt={`${cleanName} Minecraft skin`}
          referrerPolicy="no-referrer"
          onError={() => setBodyFailed(true)}
          className={`${interactive3D ? 'h-[200px]' : 'h-[118px] sm:h-[132px]'} w-auto object-contain`}
        />
      ) : useCanvasBody ? (
        <SkinBodyCanvas
          dataUrl={skin!.skinDataUrl!}
          slim={skin!.model === 'slim'}
          showBack={pose === 'back'}
          heightClass={interactive3D ? 'h-[190px]' : 'h-[118px] sm:h-[132px]'}
          alt={`${cleanName} Minecraft skin`}
        />
      ) : loading ? (
        <div className={`${interactive3D ? 'h-[190px] w-[108px]' : 'h-[118px] sm:h-[132px] w-[72px]'} rounded-lg bg-white/[0.04] animate-pulse`} />
      ) : (
        <img
          src="https://vzge.me/full/384/X-Steve.png"
          alt={`${cleanName} Minecraft skin`}
          referrerPolicy="no-referrer"
          className={`${interactive3D ? 'h-[200px]' : 'h-[118px] sm:h-[132px]'} w-auto object-contain`}
        />
      )}
    </div>
  );
}

export default function App() {
  const [{ initialSection, isEmbed }] = useState(getPreviewParams);
  const [section, setSection] = useState<MainSection>(initialSection);

  useEffect(() => {
    if (section !== 'skins') {
      disposeSharedNameMcRenderer();
    }
  }, [section]);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>('sky-client-1.21.11');
  const [profileContentTab, setProfileContentTab] = useState<ProfileDetailTab>('mod');
  const [lightboxItem, setLightboxItem] = useState<ShowcaseItem | null>(null);
  const [windowMaximized, setWindowMaximized] = useState(false);

  const [snapshot, setSnapshot] = useState<LauncherSnapshot | null>(null);
  const [draftSettings, setDraftSettings] = useState<LauncherSettings | null>(null);
  const [mcVersions, setMcVersions] = useState<string[]>(BUILTIN_MINECRAFT_VERSIONS);
  const [launchingInstanceId, setLaunchingInstanceId] = useState<string | null>(null);
  const [runningInstanceIds, setRunningInstanceIds] = useState<string[]>([]);
  const [progress, setProgress] = useState<LaunchProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Create Instance & Import .mrpack modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newInstanceName, setNewInstanceName] = useState('');
  const [newInstanceVersion, setNewInstanceVersion] = useState('26.3');
  const [includeSkyClient, setIncludeSkyClient] = useState(true);
  const [versionFilter, setVersionFilter] = useState('');
  const [importingPack, setImportingPack] = useState(false);
  const [importingPrism, setImportingPrism] = useState(false);
  const [exportingPack, setExportingPack] = useState(false);
  const [pendingImport, setPendingImport] = useState<{
    source: 'mrpack' | 'prism';
    file: File;
    name: string;
  } | null>(null);
  const mrpackInputRef = useRef<HTMLInputElement | null>(null);
  const prismInputRef = useRef<HTMLInputElement | null>(null);

  // Account, Skin & Cape modal
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<AuthModalTab>('offline');
  const [offlineName, setOfflineName] = useState('');
  const [deviceCode, setDeviceCode] = useState<DeviceCodeResponse | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profileDetails, setProfileDetails] = useState<MinecraftProfileDetails | null>(null);
  const [skinVariant, setSkinVariant] = useState<'classic' | 'slim'>('classic');
  const [skinFileBase64, setSkinFileBase64] = useState<string | null>(null);
  const [skinFileName, setSkinFileName] = useState<string>('');
  const [skinSaving, setSkinSaving] = useState(false);
  const [skinNotice, setSkinNotice] = useState<string | null>(null);
  const [skinRefreshNonce, setSkinRefreshNonce] = useState(0);
  const [skinStudioTab, setSkinStudioTab] = useState<'skins' | 'capes' | 'presets'>('skins');
  const [skinPoseMode, setSkinPoseMode] = useState<SkinPoseMode>('namemc');
  const [skinPresets, setSkinPresets] = useState<SkinPreset[]>([]);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [renamingPresetId, setRenamingPresetId] = useState<string | null>(null);
  const [renamingPresetName, setRenamingPresetName] = useState('');
  const [confirmDeletePresetId, setConfirmDeletePresetId] = useState<string | null>(null);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [pendingDeleteInstance, setPendingDeleteInstance] = useState<InstanceProfile | null>(null);
  const [iconRefreshingInstanceId, setIconRefreshingInstanceId] = useState<string | null>(null);
  const iconRefreshAttemptedRef = useRef<Set<string>>(new Set());
  const pollTimerRef = useRef<number | null>(null);
  const pollGenRef = useRef(0);

  // Profile Conflicts & Screenshots
  const [profileConflicts, setProfileConflicts] = useState<ModConflictWarning[]>([]);
  const [screenshots, setScreenshots] = useState<ScreenshotItem[]>([]);
  const [loadingScreenshots, setLoadingScreenshots] = useState(false);
  const [activeScreenshot, setActiveScreenshot] = useState<ScreenshotItem | null>(null);

  // Launcher Auto-Updater
  const [updateStatus, setUpdateStatus] = useState<LauncherUpdateStatus | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);

  // Crash Detection & Auto-Fix
  const [crashReport, setCrashReport] = useState<CrashReport | null>(null);
  const [fixingCrash, setFixingCrash] = useState(false);
  const [crashFixNotice, setCrashFixNotice] = useState<string | null>(null);
  const [crashFixError, setCrashFixError] = useState<string | null>(null);
  const [copiedCrashError, setCopiedCrashError] = useState(false);
  const autoFixAttemptedRef = useRef<Record<string, boolean>>({});
  const snapshotRef = useRef<LauncherSnapshot | null>(null);
  const handleLaunchRef = useRef<(targetInstanceId?: string) => Promise<void>>(async () => {});
  const applyCrashFixRef = useRef<(report: CrashReport, isAuto: boolean) => Promise<void>>(async () => {});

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
    let unlistenCrashed = () => {};
    let unlistenUpdate = () => {};

    listenEvent<LaunchProgress>('launch-progress', (payload) => {
      setProgress(payload);
    }).then((fn) => {
      unlistenProgress = fn;
    });

    listenEvent<LauncherUpdateStatus>('launcher-update-status', (payload) => {
      setUpdateStatus(payload);
      if (payload.stage === 'downloading' || payload.stage === 'installing') {
        setInstallingUpdate(true);
      } else if (payload.stage === 'error' || payload.stage === 'up-to-date' || payload.stage === 'available') {
        setInstallingUpdate(false);
      }
    }).then((fn) => {
      unlistenUpdate = fn;
    });

    if (isTauriRuntime()) {
      invokeCommand<LauncherUpdateStatus>('check_launcher_update')
        .then((status) => setUpdateStatus(status))
        .catch(() => {});
      void isWindowMaximized().then(setWindowMaximized).catch(() => {});
    }

    let unlistenResize: (() => void) | null = null;
    const tauriWin = window.__TAURI__?.window?.getCurrentWindow?.();
    if (tauriWin?.onResized) {
      tauriWin
        .onResized(() => {
          void isWindowMaximized().then(setWindowMaximized).catch(() => {});
        })
        .then((fn) => {
          unlistenResize = fn;
        })
        .catch(() => {});
    }
    const handleFsChange = () => {
      setWindowMaximized(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);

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

    listenEvent<CrashReport>('game-crashed', (report) => {
      setRunningInstanceIds((prev) => prev.filter((id) => id !== report.instanceId));
      setLaunchingInstanceId((curr) => (curr === report.instanceId ? null : curr));
      setProgress(null);
      setCrashReport(report);
      setCrashFixError(null);
      setCrashFixNotice(null);

      const attemptKey = `${report.instanceId}:${report.category}`;
      const autoFixEnabled = snapshotRef.current?.settings?.autoFixCrashes ?? true;
      if (autoFixEnabled && report.canAutoFix && !autoFixAttemptedRef.current[attemptKey]) {
        autoFixAttemptedRef.current[attemptKey] = true;
        window.setTimeout(() => {
          void applyCrashFixRef.current(report, true);
        }, 120);
      }
    }).then((fn) => {
      unlistenCrashed = fn;
    });

    return () => {
      unlistenProgress();
      unlistenUpdate();
      unlistenStarted();
      unlistenExit();
      unlistenCrashed();
      unlistenResize?.();
      document.removeEventListener('fullscreenchange', handleFsChange);
      pollGenRef.current += 1;
      if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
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
    pollGenRef.current += 1;
    if (pollTimerRef.current) {
      window.clearTimeout(pollTimerRef.current);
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

  const handleDeleteInstance = useCallback(async (instanceId: string) => {
    setErrorMsg(null);
    try {
      const updated = await invokeCommand<LauncherSnapshot>('delete_instance', { instanceId });
      setSnapshot(updated);
      setSelectedInstanceId(updated.activeInstanceId);
      setPendingDeleteInstance(null);
      if (section === 'instance-detail') {
        setProfileContentTab('mod');
        setSection('instances');
      }
    } catch (err) {
      setErrorMsg(String(err));
    }
  }, [section]);

  const handleRefreshModIcons = useCallback(async (instanceId: string) => {
    setIconRefreshingInstanceId(instanceId);
    setErrorMsg(null);
    try {
      const updated = await invokeCommand<LauncherSnapshot>('refresh_instance_mod_icons', {
        instanceId,
      });
      setSnapshot(updated);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setIconRefreshingInstanceId((curr) => (curr === instanceId ? null : curr));
    }
  }, []);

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
    setCrashFixError(null);
    setCrashFixNotice(null);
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

  const handleStop = async (targetInstanceId?: string) => {
    const instId = targetInstanceId ?? activeInstance?.id;
    if (!instId) return;
    setErrorMsg(null);
    try {
      await invokeCommand('stop_game', { instanceId: instId });
      setRunningInstanceIds((prev) => prev.filter((id) => id !== instId));
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleApplyCrashFix = async (report: CrashReport, isAuto = false) => {
    setFixingCrash(true);
    setCrashFixError(null);
    setCrashFixNotice(
      isAuto
        ? `Auto-fixing: ${report.fixLabel?.replace(' & Relaunch', '') ?? report.title}...`
        : `Applying fix: ${report.fixLabel?.replace(' & Relaunch', '') ?? report.title}...`,
    );
    try {
      const result = await invokeCommand<CrashFixResult>('apply_crash_fix', { report });
      setSnapshot(result.snapshot);
      setDraftSettings(result.snapshot.settings);
      setCrashFixNotice(`${result.message} Relaunching ${report.instanceName}...`);
      setFixingCrash(false);
      window.setTimeout(() => {
        setCrashReport(null);
        void handleLaunchRef.current(report.instanceId);
      }, 650);
    } catch (err) {
      setFixingCrash(false);
      setCrashFixNotice(null);
      setCrashFixError(String(err));
    }
  };

  snapshotRef.current = snapshot;
  handleLaunchRef.current = handleLaunch;
  applyCrashFixRef.current = handleApplyCrashFix;

  const handleCopyCrashError = () => {
    if (!crashReport) return;
    const text = `${crashReport.title} (${crashReport.instanceName} · ${crashReport.mcVersion})\n${crashReport.summary}\n\n${crashReport.snippet}`;
    navigator.clipboard?.writeText(text);
    setCopiedCrashError(true);
    window.setTimeout(() => setCopiedCrashError(false), 1600);
  };

  const handleStartMsLogin = async () => {
    stopPolling();
    setErrorMsg(null);
    setAuthError(null);
    setAuthLoading(true);
    const currentGen = pollGenRef.current;

    try {
      const dc = await invokeCommand<DeviceCodeResponse>('start_microsoft_login');
      if (pollGenRef.current !== currentGen) return;

      setDeviceCode(dc);
      let intervalMs = Math.max(dc.interval || 5, 3) * 1000;
      const deadline = Date.now() + Math.max(dc.expiresIn || 900, 60) * 1000;

      const scheduleNext = () => {
        if (pollGenRef.current !== currentGen) return;
        if (Date.now() >= deadline) {
          stopPolling();
          setDeviceCode(null);
          setAuthLoading(false);
          setAuthError('Microsoft login code expired. Please try again.');
          return;
        }
        pollTimerRef.current = window.setTimeout(async () => {
          if (pollGenRef.current !== currentGen) return;
          try {
            const poll = await invokeCommand<AuthPollResult>('poll_microsoft_login', {
              deviceCode: dc.deviceCode,
            });
            if (pollGenRef.current !== currentGen) return;

            if (poll.status === 'authorized') {
              stopPolling();
              setDeviceCode(null);
              setAuthLoading(false);
              setAuthError(null);
              const refreshed = await invokeCommand<LauncherSnapshot>('get_launcher_state');
              setSnapshot(refreshed);
              setAccountModalOpen(false);
            } else if (poll.status === 'expired') {
              stopPolling();
              setDeviceCode(null);
              setAuthLoading(false);
              setAuthError(poll.message || 'Microsoft login code expired. Please try again.');
            } else {
              if (poll.status === 'slow_down') {
                intervalMs = Math.min(intervalMs + 5000, 15000);
              }
              scheduleNext();
            }
          } catch (err) {
            if (pollGenRef.current !== currentGen) return;
            stopPolling();
            setDeviceCode(null);
            setAuthLoading(false);
            setAuthError(String(err));
          }
        }, intervalMs);
      };

      scheduleNext();
    } catch (err) {
      if (pollGenRef.current !== currentGen) return;
      setAuthLoading(false);
      setAuthError(String(err));
    }
  };

  const handleOpenMsLink = async (url: string) => {
    setAuthError(null);
    try {
      if (isTauriRuntime()) {
        await invokeCommand('open_external_url', { url });
      } else {
        const opened = window.open(url, '_blank', 'noopener,noreferrer');
        if (!opened) {
          setAuthError('Popup blocked. Use Copy Link and open it in your browser.');
        }
      }
    } catch (err) {
      setAuthError(`${String(err)} — You can use Copy Link and open it manually.`);
    }
  };

  const handleAddOffline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offlineName.trim()) return;
    setErrorMsg(null);
    setAuthError(null);
    try {
      const updated = await invokeCommand<LauncherSnapshot>('add_offline_account', {
        username: offlineName.trim(),
      });
      setSnapshot(updated);
      setOfflineName('');
      setAccountModalOpen(false);
    } catch (err) {
      setAuthError(String(err));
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

  const handleCopyLink = () => {
    if (!deviceCode) return;
    navigator.clipboard?.writeText(deviceCode.verificationUri);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1600);
  };

  useEffect(() => {
    if (section !== 'instance-detail' || !viewedInstance) return;
    invokeCommand<ModConflictWarning[]>('check_profile_conflicts', {
      instanceId: viewedInstance.id,
    })
      .then((list) => setProfileConflicts(list))
      .catch(() => setProfileConflicts([]));
  }, [section, viewedInstance?.id, snapshot?.contentByInstance]);

  useEffect(() => {
    if (section !== 'instance-detail' || profileContentTab !== 'screenshots' || !viewedInstance) return;
    setLoadingScreenshots(true);
    invokeCommand<ScreenshotItem[]>('get_instance_screenshots', {
      instanceId: viewedInstance.id,
    })
      .then((list) => setScreenshots(list))
      .catch(() => setScreenshots([]))
      .finally(() => setLoadingScreenshots(false));
  }, [section, profileContentTab, viewedInstance?.id]);

  useEffect(() => {
    if ((section !== 'instance-detail' && section !== 'discover') || !viewedInstance) return;
    if (iconRefreshAttemptedRef.current.has(viewedInstance.id)) return;
    const rawList = snapshot?.contentByInstance[viewedInstance.id] ?? [];
    const hasUnresolved = rawList.some(
      (item) => (!item.iconUrl || !item.modrinthSlug) && item.slug !== 'sky-client',
    );
    if (!hasUnresolved) {
      iconRefreshAttemptedRef.current.add(viewedInstance.id);
      return;
    }
    iconRefreshAttemptedRef.current.add(viewedInstance.id);
    invokeCommand<LauncherSnapshot>('refresh_instance_mod_icons', {
      instanceId: viewedInstance.id,
    })
      .then((updated) => {
        if (updated && updated.contentByInstance) {
          setSnapshot(updated);
        }
      })
      .catch(() => {});
  }, [section, viewedInstance?.id, snapshot?.contentByInstance]);

  useEffect(() => {
    if (section !== 'skins') return;
    invokeCommand<SkinPreset[]>('list_skin_presets')
      .then((list) => setSkinPresets(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, [section]);

  useEffect(() => {
    if ((!accountModalOpen && section !== 'skins') || !activeAccount || activeAccount.accountType !== 'msa') {
      setProfileDetails(null);
      return;
    }
    invokeCommand<MinecraftProfileDetails>('get_minecraft_profile_details', {
      accountId: activeAccount.id,
    })
      .then((details) => {
        setProfileDetails(details);
        const activeSkin = details.skins?.find((s) => s.state?.toUpperCase() === 'ACTIVE') ?? details.skins?.[0];
        if (activeSkin?.variant) {
          setSkinVariant(activeSkin.variant.toLowerCase() === 'slim' ? 'slim' : 'classic');
        }
        if (activeSkin?.url) {
          primePlayerSkinCache(details.name || activeAccount.username, details.id || activeAccount.uuid, activeSkin.url, activeSkin.variant);
          setSkinRefreshNonce((n) => n + 1);
        }
      })
      .catch(() => setProfileDetails(null));
  }, [accountModalOpen, section, activeAccount?.id, activeAccount?.accountType]);

  const handleImportMrpackFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setPendingImport({
      source: 'mrpack',
      file,
      name: file.name.replace(/\.(mrpack|zip)$/i, ''),
    });
  };

  const handleImportPrismFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setPendingImport({
      source: 'prism',
      file,
      name: file.name.replace(/\.zip$/i, ''),
    });
  };

  const handleConfirmPendingImport = async (withSkyClient: boolean) => {
    if (!pendingImport) return;
    const { source, file, name } = pendingImport;
    const finalName = name.trim() || (source === 'mrpack' ? 'Imported Modpack' : 'Prism Instance');
    setErrorMsg(null);

    if (source === 'mrpack') {
      setImportingPack(true);
      try {
        const buf = new Uint8Array(await file.arrayBuffer());
        let bin = '';
        for (let i = 0; i < buf.length; i++) {
          bin += String.fromCharCode(buf[i]);
        }
        const b64 = btoa(bin);
        const updated = await invokeCommand<LauncherSnapshot>('import_profile_mrpack', {
          name: finalName,
          mrpackBase64: b64,
          includeSkyClient: withSkyClient,
        });
        setSnapshot(updated);
        setSelectedInstanceId(updated.activeInstanceId);
        setPendingImport(null);
        setSection('instance-detail');
      } catch (err) {
        setErrorMsg(String(err));
        setPendingImport(null);
      } finally {
        setImportingPack(false);
      }
      return;
    }

    setImportingPrism(true);
    try {
      const b64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result ?? '');
          const comma = result.indexOf(',');
          resolve(comma >= 0 ? result.slice(comma + 1) : result);
        };
        reader.onerror = () => reject(new Error('Failed reading .zip file.'));
        reader.readAsDataURL(file);
      });
      const updated = await invokeCommand<LauncherSnapshot>('import_profile_prism', {
        name: finalName,
        zipBase64: b64,
        includeSkyClient: withSkyClient,
      });
      setSnapshot(updated);
      setSelectedInstanceId(updated.activeInstanceId);
      setPendingImport(null);
      setSection('instance-detail');
    } catch (err) {
      setErrorMsg(String(err));
      setPendingImport(null);
    } finally {
      setImportingPrism(false);
    }
  };

  const handleExportMrpack = async (instanceId: string) => {
    setExportingPack(true);
    setErrorMsg(null);
    try {
      const archive = await invokeCommand<ExportedProfileArchive>('export_profile_mrpack', {
        instanceId,
      });
      const bin = atob(archive.base64Data);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = archive.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setExportingPack(false);
    }
  };

  const handleDeleteScreenshot = async (instanceId: string, fileName: string) => {
    try {
      const next = await invokeCommand<ScreenshotItem[]>('remove_instance_screenshot', {
        instanceId,
        fileName,
      });
      setScreenshots(next);
      if (activeScreenshot?.fileName === fileName) {
        setActiveScreenshot(null);
      }
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleSelectSkinFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 256 * 1024) {
      setErrorMsg('Skin PNG must be 256 KB or smaller.');
      return;
    }
    const buf = new Uint8Array(await file.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i++) {
      bin += String.fromCharCode(buf[i]);
    }
    setSkinFileBase64(btoa(bin));
    setSkinFileName(file.name);
    setSkinNotice(null);
  };

  const handleUploadSkin = async () => {
    if (!activeAccount || activeAccount.accountType !== 'msa' || !skinFileBase64) return;
    setSkinSaving(true);
    setErrorMsg(null);
    setSkinNotice(null);
    try {
      const updated = await invokeCommand<MinecraftProfileDetails>('upload_minecraft_skin_file', {
        accountId: activeAccount.id,
        variant: skinVariant,
        pngBase64: skinFileBase64,
      });
      setProfileDetails(updated);
      const activeSkin = updated.skins?.find((s) => s.state?.toUpperCase() === 'ACTIVE') ?? updated.skins?.[0];
      clearPlayerSkinCache(activeAccount.username, activeAccount.uuid);
      if (activeSkin?.url) {
        primePlayerSkinCache(updated.name || activeAccount.username, updated.id || activeAccount.uuid, activeSkin.url, activeSkin.variant || skinVariant);
      }
      setSkinRefreshNonce((n) => n + 1);
      setSkinFileBase64(null);
      setSkinFileName('');
      setSkinNotice('Skin updated on Minecraft account.');
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setSkinSaving(false);
    }
  };

  const handleSetCape = async (capeId: string | null) => {
    if (!activeAccount || activeAccount.accountType !== 'msa') return;
    setSkinSaving(true);
    setErrorMsg(null);
    setSkinNotice(null);
    try {
      const updated = await invokeCommand<MinecraftProfileDetails>('set_minecraft_cape', {
        accountId: activeAccount.id,
        capeId,
      });
      setProfileDetails(updated);
      setSkinNotice(capeId ? 'Cape equipped.' : 'Cape hidden.');
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setSkinSaving(false);
    }
  };

  const handleSaveSkinPreset = async (overrideBase64?: string, overrideName?: string) => {
    const activeCape = profileDetails?.capes?.find((c) => c.state === 'ACTIVE');
    let pngBase64 = overrideBase64 ?? skinFileBase64;
    if (!pngBase64 && activeAccount) {
      const entry =
        liveSkinCache.get(
          skinCacheKey(
            activeAccount.username,
            activeAccount.accountType === 'msa' ? activeAccount.uuid : undefined,
          ),
        ) ?? liveSkinCache.get(skinCacheKey(activeAccount.username));
      if (entry?.skinDataUrl) {
        const comma = entry.skinDataUrl.indexOf(',');
        pngBase64 = comma >= 0 ? entry.skinDataUrl.slice(comma + 1) : entry.skinDataUrl;
      }
    }
    if (!pngBase64) {
      setSkinNotice('Choose a PNG skin file first to save as a preset.');
      return;
    }
    const cleanName =
      (overrideName ?? presetNameInput).trim() ||
      skinFileName.replace(/\.png$/i, '').trim() ||
      `${activeAccount?.username || 'Sky'} Skin ${skinPresets.length + 1}`;
    setSkinSaving(true);
    setErrorMsg(null);
    try {
      const next = await invokeCommand<SkinPreset[]>('save_skin_preset', {
        name: cleanName,
        variant: skinVariant,
        pngBase64,
        capeId: activeCape?.id ?? null,
        capeAlias: activeCape?.alias ?? null,
      });
      setSkinPresets(next);
      setPresetNameInput('');
      setSkinNotice(`Saved preset "${cleanName}".`);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setSkinSaving(false);
    }
  };

  const handleApplySkinPreset = async (preset: SkinPreset) => {
    setSelectedPresetId(preset.id);
    setSkinVariant(preset.variant === 'slim' ? 'slim' : 'classic');
    setSkinFileBase64(preset.pngBase64);
    setSkinFileName(`${preset.name}.png`);
    if (!activeAccount || activeAccount.accountType !== 'msa') {
      setSkinNotice(`Loaded "${preset.name}" into preview. Link a Microsoft account to apply in-game.`);
      return;
    }
    setSkinSaving(true);
    setErrorMsg(null);
    setSkinNotice(null);
    try {
      let updated = await invokeCommand<MinecraftProfileDetails>('upload_minecraft_skin_file', {
        accountId: activeAccount.id,
        variant: preset.variant === 'slim' ? 'slim' : 'classic',
        pngBase64: preset.pngBase64,
      });
      if (preset.capeId && updated.capes?.some((c) => c.id === preset.capeId)) {
        updated = await invokeCommand<MinecraftProfileDetails>('set_minecraft_cape', {
          accountId: activeAccount.id,
          capeId: preset.capeId,
        });
      }
      setProfileDetails(updated);
      const activeSkin = updated.skins?.find((s) => s.state?.toUpperCase() === 'ACTIVE') ?? updated.skins?.[0];
      clearPlayerSkinCache(activeAccount.username, activeAccount.uuid);
      if (activeSkin?.url) {
        primePlayerSkinCache(
          updated.name || activeAccount.username,
          updated.id || activeAccount.uuid,
          activeSkin.url,
          activeSkin.variant || preset.variant,
        );
      }
      setSkinRefreshNonce((n) => n + 1);
      setSkinNotice(`Applied preset "${preset.name}" to your Minecraft account.`);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setSkinSaving(false);
    }
  };

  const handleRenameSkinPreset = async (id: string) => {
    const clean = renamingPresetName.trim();
    if (!clean) {
      setRenamingPresetId(null);
      return;
    }
    try {
      const next = await invokeCommand<SkinPreset[]>('rename_skin_preset', { id, name: clean });
      setSkinPresets(next);
      setRenamingPresetId(null);
      setRenamingPresetName('');
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleDuplicateSkinPreset = async (preset: SkinPreset) => {
    try {
      const next = await invokeCommand<SkinPreset[]>('save_skin_preset', {
        name: `${preset.name} Copy`,
        variant: preset.variant === 'slim' ? 'slim' : 'classic',
        pngBase64: preset.pngBase64,
        capeId: preset.capeId ?? null,
        capeAlias: preset.capeAlias ?? null,
      });
      setSkinPresets(next);
      setSkinNotice(`Duplicated "${preset.name}".`);
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleDeleteSkinPreset = async (id: string) => {
    try {
      const next = await invokeCommand<SkinPreset[]>('delete_skin_preset', { id });
      setSkinPresets(next);
      setConfirmDeletePresetId(null);
      if (selectedPresetId === id) setSelectedPresetId(null);
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleCheckLauncherUpdate = async () => {
    setCheckingUpdate(true);
    try {
      const status = await invokeCommand<LauncherUpdateStatus>('check_launcher_update');
      setUpdateStatus(status);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleInstallLauncherUpdate = async () => {
    setInstallingUpdate(true);
    setErrorMsg(null);
    try {
      const status = await invokeCommand<LauncherUpdateStatus>('install_launcher_update');
      setUpdateStatus(status);
    } catch (err) {
      setErrorMsg(String(err));
      setInstallingUpdate(false);
    }
  };

  const profileTabCounts = useMemo(() => {
    let mod = 0;
    let resourcepack = 0;
    let shader = 0;
    for (const item of viewedContent) {
      if (item.contentType === 'mod') mod++;
      else if (item.contentType === 'resourcepack') resourcepack++;
      else if (item.contentType === 'shader') shader++;
    }
    return { mod, resourcepack, shader };
  }, [viewedContent]);

  const filteredProfileItems = useMemo(() => {
    if (profileContentTab === 'screenshots' || profileContentTab === 'settings') return [];
    return viewedContent.filter((item) => item.contentType === profileContentTab);
  }, [viewedContent, profileContentTab]);

  if (!snapshot || !draftSettings || !activeInstance || !viewedInstance) {
    return (
      <div className="h-full w-full sky-textured-canvas flex items-center justify-center text-zinc-400 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-white" />
      </div>
    );
  }

  const navItems: Array<{ id: MainSection; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'instances', label: 'Profiles', icon: Layers },
    { id: 'discover', label: 'Modrinth', icon: Compass },
    { id: 'skins', label: 'Skins', icon: Shirt },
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
      : section === 'skins'
      ? 'Skin & Cape'
      : 'Settings';

  const isActiveLaunching = launchingInstanceId === activeInstance.id;
  const isActiveRunning = runningInstanceIds.includes(activeInstance.id);

  return (
    <div className="h-full w-full sky-textured-canvas text-zinc-100 flex flex-col md:flex-row overflow-hidden">
      {/* Left Navigation Rail — Obsidian Glass */}
      <aside className="hidden md:flex w-[62px] shrink-0 sky-glass-shell border-r border-white/[0.11] flex-col items-center justify-between py-3.5 z-20">
        <div className="flex flex-col items-center gap-3.5 w-full">
          <button
            type="button"
            onClick={() => setSection('home')}
            title="Sky Launcher"
            className="w-10 h-10 rounded-xl bg-[#0D0D10] hover:bg-[#17171C] border border-white/[0.12] hover:border-[#FFD400]/55 flex items-center justify-center cursor-pointer transition-colors"
          >
            <img src="/sky-crest.png?v=3" alt="Sky Client" className="w-6 h-6 rounded" />
          </button>

          <nav className="flex flex-col items-center gap-2 w-full px-2" aria-label="Launcher navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                section === item.id || (item.id === 'instances' && section === 'instance-detail');
              return (
                <div key={item.id} className="group relative flex items-center justify-center">
                  <button
                    type="button"
                    title={item.label}
                    onClick={() => setSection(item.id)}
                    className={`sky-liquid-rail-btn w-10 h-10 flex items-center justify-center cursor-pointer ${
                      active ? 'sky-liquid-rail-btn-active' : ''
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] relative z-10" />
                  </button>
                  <span className="pointer-events-none absolute left-14 px-2.5 py-1 rounded-lg sky-glass-modal border border-white/[0.12] text-[11px] font-medium text-white whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-opacity duration-100 z-40">
                    {item.label}
                  </span>
                </div>
              );
            })}

            <div className="group relative flex items-center justify-center">
              <button
                type="button"
                title="Skin & Account"
                onClick={() => {
                  setAuthTab(activeAccount?.accountType === 'msa' ? 'microsoft' : 'offline');
                  setAccountModalOpen(true);
                }}
                className="sky-liquid-rail-btn w-10 h-10 flex items-center justify-center cursor-pointer"
              >
                <User className="w-[18px] h-[18px] relative z-10" />
              </button>
              <span className="pointer-events-none absolute left-14 px-2.5 py-1 rounded-lg sky-glass-modal border border-white/[0.12] text-[11px] font-medium text-white whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-opacity duration-100 z-40">
                Account &amp; Skin
              </span>
            </div>
          </nav>
        </div>

        <div className="flex flex-col items-center gap-2 w-full px-2">
          {!isTauriRuntime() && !isEmbed && (
            <div className="group relative flex items-center justify-center">
              <a
                href="/"
                title="Back to Website"
                className="sky-liquid-rail-btn w-10 h-10 flex items-center justify-center"
              >
                <ArrowLeft className="w-[18px] h-[18px] relative z-10" />
              </a>
              <span className="pointer-events-none absolute left-14 px-2.5 py-1 rounded-lg sky-glass-modal border border-white/[0.12] text-[11px] font-medium text-white whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-opacity duration-100 z-40">
                Back to Site
              </span>
            </div>
          )}

          <div className="group relative flex items-center justify-center">
            <button
              type="button"
              title="Settings"
              onClick={() => setSection('settings')}
              className={`sky-liquid-rail-btn w-10 h-10 flex items-center justify-center cursor-pointer ${
                section === 'settings' ? 'sky-liquid-rail-btn-active' : ''
              }`}
            >
              <SettingsIcon className="w-[18px] h-[18px] relative z-10" />
            </button>
            {updateStatus?.updateAvailable && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 right-1 w-2 h-2 rounded-full bg-[#D71921] border border-[#0A0A0A] z-20"
              />
            )}
            <span className="pointer-events-none absolute left-14 px-2.5 py-1 rounded-lg sky-glass-modal border border-white/[0.12] text-[11px] font-medium text-white whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-opacity duration-100 z-40">
              {updateStatus?.updateAvailable ? 'Settings · Update ready' : 'Settings'}
            </span>
          </div>

          <span className="text-[10px] text-zinc-600 tabular-nums pt-0.5">
            v{updateStatus?.currentVersion || '1.0'}
          </span>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Frosted Glass Top Bar */}
        <header
          data-tauri-drag-region
          onDoubleClick={(e) => {
            if ((e.target as HTMLElement).closest('button, a, input, select')) return;
            void toggleMaximizeWindow().then(setWindowMaximized).catch(() => {});
          }}
          className="h-14 shrink-0 px-3 sm:px-6 sky-glass-shell border-b border-white/[0.12] flex items-center justify-between gap-2 sm:gap-3 z-10"
        >
          <div data-tauri-drag-region className="flex items-center gap-2.5 min-w-0">
            <img src="/sky-crest.png?v=3" alt="Sky Client" className="w-5 h-5 rounded md:hidden shrink-0" />
            <span className="font-display text-sm font-extrabold tracking-tight text-white whitespace-nowrap inline-flex items-center gap-1.5">
              <span>Sky Launcher</span>
              <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#D71921] shrink-0" />
            </span>
            <span className="text-zinc-600 font-mono text-xs">/</span>
            <span className="font-mono text-[11px] font-semibold text-zinc-300 truncate">( {sectionLabel} )</span>
            <span className="text-zinc-600 text-xs hidden sm:inline">·</span>
            <button
              type="button"
              onClick={() => selectActiveInstance(activeInstance.id)}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer truncate"
            >
              <span className="truncate">{activeInstance.name}</span>
              <span className="font-mono text-[11px] font-semibold text-[#FFD400] tabular-nums">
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
              className="sky-btn h-8.5 pl-2 pr-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {activeAccount ? (
                <>
                  <PlayerAvatar
                    username={activeAccount.username}
                    uuid={activeAccount.accountType === 'msa' ? activeAccount.uuid : undefined}
                    size={20}
                    refreshNonce={skinRefreshNonce}
                  />
                  <span className="text-xs font-semibold text-white max-w-[110px] truncate">
                    {activeAccount.username}
                  </span>
                  {(() => {
                    const role = getSkyRole(activeAccount);
                    const label = getSkyRoleLabel(role, true);
                    return label ? (
                      <span
                        className={`px-1.5 py-0.5 rounded-[4px] text-[9px] font-bold tracking-wide leading-none ${getSkyRoleBadgeClass(role)}`}
                      >
                        {label}
                      </span>
                    ) : null;
                  })()}
                  <span className="text-[10px] text-zinc-400 hidden sm:inline">
                    · {activeAccount.accountType === 'msa' ? 'Microsoft' : 'Offline'}
                  </span>
                </>
              ) : (
                <>
                  <User className="w-3.5 h-3.5 text-zinc-300" />
                  <span className="text-xs font-medium text-white">Offline / Sign In</span>
                </>
              )}
            </button>

            {isTauriRuntime() && (
              <button
                type="button"
                aria-label="Minimize window"
                title="Minimize"
                onClick={minimizeWindow}
                className="sky-btn w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.12] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              aria-label={windowMaximized ? 'Restore window' : 'Maximize window'}
              title={windowMaximized ? 'Restore' : 'Maximize'}
              onClick={() => void toggleMaximizeWindow().then(setWindowMaximized).catch(() => {})}
              className="sky-btn w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.12] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
            >
              {windowMaximized ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
            {isTauriRuntime() && (
              <button
                type="button"
                aria-label="Close window"
                title="Close"
                onClick={closeWindow}
                className="sky-btn w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-[#D71921] border border-white/[0.12] hover:border-[#EF4444] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {updateStatus &&
          (updateStatus.updateAvailable ||
            updateStatus.stage === 'downloading' ||
            updateStatus.stage === 'installing') && (
            <div className="mx-4 sm:mx-6 mt-3 px-3.5 py-2.5 rounded-xl sky-glass-panel border border-[#D71921]/55 text-xs text-white space-y-2 shrink-0">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  {installingUpdate ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#EF4444] shrink-0" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />
                  )}
                  <span className="truncate">
                    {updateStatus.message ||
                      `Sky Launcher v${updateStatus.latestVersion ?? ''} available`}
                  </span>
                </div>
                {!installingUpdate && (
                  <button
                    type="button"
                    onClick={handleInstallLauncherUpdate}
                    className="sky-btn h-7 px-3 rounded-lg bg-white hover:bg-neutral-200 text-[11px] font-bold text-black cursor-pointer shrink-0"
                  >
                    {updateStatus.stage === 'error' ? 'Retry Update' : 'Update & Restart'}
                  </button>
                )}
              </div>
              {(updateStatus.stage === 'downloading' || updateStatus.stage === 'installing') && (
                <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full bg-[#D71921] transition-[width] duration-150"
                    style={{
                      width: `${
                        updateStatus.stage === 'installing'
                          ? 100
                          : Math.max(4, updateStatus.progressPercent ?? 0)
                      }%`,
                    }}
                  />
                </div>
              )}
            </div>
          )}

        {errorMsg && (
          <div className="mx-4 sm:mx-6 mt-3 px-3.5 py-2 rounded-xl sky-glass-panel border border-[#EF4444]/40 text-xs text-red-200 flex items-start justify-between gap-3 shrink-0">
            <span className="break-words leading-relaxed">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-[#EF4444] hover:text-white cursor-pointer shrink-0 pt-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active View Content */}
        <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {/* HOME VIEW — Hero Banner + Jump back in + Sky Client Showcase */}
          {section === 'home' && (
            <div key="view-home" className="flex-1 overflow-y-auto p-4 sm:p-6 sky-view-enter">
              <div className="max-w-5xl mx-auto space-y-5">
                {/* 1. Full-Width Active Profile Hero Banner */}
                <section className="group relative rounded-2xl border border-white/[0.11] overflow-hidden bg-[#0A0A0A] min-h-[188px] sm:min-h-[208px] flex flex-col sm:flex-row sm:items-center justify-between gap-5 px-5 py-6 sm:px-7">
                  <img
                    src="/hero-banner.jpg"
                    alt={activeInstance.name}
                    className="absolute inset-0 w-full h-full object-cover opacity-60 "
                  />
                  <div className="absolute inset-0 bg-black/65" />

                  {/* Left: Profile Metadata */}
                  <div className="relative z-10 min-w-0 max-w-md space-y-1.5">
                    <div className="font-mono text-[11px] font-semibold text-[#FFD400] tabular-nums flex items-center gap-2">
                      <span>( Active Profile )</span>
                      <span className="text-zinc-400">Fabric {activeInstance.mcVersion}</span>
                    </div>
                    <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.06] text-white truncate">
                      {activeInstance.name}
                      <span className="text-[#EF4444]">.</span>
                    </h1>
                    <p className="text-xs text-zinc-300/90 font-medium">
                      <span className="font-script text-[1.28em] font-bold text-[#FFD400] mr-1">Simple</span>
                      launch, clean frames<span className="text-[#EF4444]">.</span>
                    </p>
                    <div className="hidden sm:flex items-center gap-1.5 pt-1 pointer-events-none">
                      <span className="font-script text-base font-bold text-[#FFD400] -rotate-2">
                        ready to play
                      </span>
                      <RedDashedArrow className="w-16 h-6 rotate-180 text-[#E11D48]" />
                    </div>
                  </div>

                  {/* Right Group: Launch & Profile Actions (left of skin) + Posed Player Skin (far right) */}
                  <div className="relative z-10 flex flex-wrap sm:flex-nowrap items-center justify-end gap-4 sm:gap-5 shrink-0 sm:ml-auto">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => openProfile(activeInstance.id)}
                        className="sky-btn h-10 px-4 rounded-xl bg-white/[0.1] hover:bg-white/[0.17] border border-white/[0.16] text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                      >
                        Manage Profile
                      </button>

                      {isActiveLaunching && progress ? (
                        <div className="min-w-[210px] rounded-xl bg-[#0A0A0A]/90 border border-white/[0.12] px-3.5 py-2">
                          <div className="flex items-center justify-between text-[11px] mb-1.5 gap-3">
                            <span className="text-zinc-200 truncate">{progress.message}</span>
                            <span className="font-semibold text-[#FFD400] tabular-nums">
                              {progress.percent}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/[0.1] overflow-hidden">
                            <div
                              className="h-full bg-[#00AF5C] transition-[width]"
                              style={{ width: `${Math.max(6, progress.percent)}%` }}
                            />
                          </div>
                        </div>
                      ) : isActiveRunning ? (
                        <button
                          type="button"
                          onClick={() => handleStop(activeInstance.id)}
                          className="sky-btn h-10 px-5 rounded-xl bg-[#DC2626] hover:bg-[#EF4444] border border-[#B91C1C] font-display text-xs font-bold text-white flex items-center gap-2 cursor-pointer whitespace-nowrap"
                        >
                          <Square className="w-3.5 h-3.5 fill-current" />
                          <span>Stop</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={launchingInstanceId !== null}
                          onClick={() => handleLaunch(activeInstance.id)}
                          className="sky-btn sky-btn-launch h-10 px-5 rounded-xl bg-[#00AF5C] hover:bg-[#10C46B] disabled:opacity-55 text-[#041C0F] font-display text-xs font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>Launch</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      title="Open Skin & Cape changer"
                      onClick={() => setSection('skins')}
                      className="hidden md:flex flex-col items-center justify-end px-3 pt-2 pb-1 rounded-xl bg-black/85 hover:bg-black/90 border border-white/[0.12] hover:border-[#FFD400]/60 transition-colors cursor-pointer shrink-0"
                    >
                      <PlayerSkinModel
                        username={activeAccount?.username || 'Steve'}
                        uuid={activeAccount?.accountType === 'msa' ? activeAccount.uuid : undefined}
                        refreshNonce={skinRefreshNonce}
                      />
                    </button>
                  </div>
                </section>

                {/* 2. Jump back in */}
                <section className="sky-glass-panel rounded-2xl border border-white/[0.12] p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-end justify-between gap-3 pb-3 border-b border-dashed border-white/15">
                    <div className="space-y-0.5">
                      <p className="font-mono text-[10px] font-bold text-[#EF4444]">( 01 )</p>
                      <h2 className="font-display text-lg font-extrabold tracking-[-0.02em] leading-none text-white">
                        <span className="font-script text-[1.22em] font-bold text-[#FFD400] mr-1.5">
                          Jump
                        </span>
                        back in<span className="text-[#EF4444]">.</span>
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('instances')}
                      className="font-mono text-[11px] font-semibold text-zinc-400 hover:text-[#FFD400] flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <span>All Instances</span>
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
                              : 'border-white/[0.12]'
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
                              className="w-10 h-10 rounded-lg object-cover bg-[#0A0A0A] border border-white/[0.12] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-white truncate">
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
                              className="sky-btn w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.12] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                            >
                              <SettingsIcon className="w-3.5 h-3.5" />
                            </button>

                            {isInstRunning ? (
                              <button
                                type="button"
                                title={`Stop ${inst.name}`}
                                onClick={() => handleStop(inst.id)}
                                className="sky-btn h-8 px-2.5 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] border border-[#B91C1C] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <Square className="w-2.5 h-2.5 fill-current" />
                                <span>Stop</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={launchingInstanceId !== null}
                                title={`Play ${inst.name}`}
                                onClick={() => handleLaunch(inst.id)}
                                className="sky-btn sky-btn-launch w-8 h-8 rounded-lg bg-[#00AF5C] hover:bg-[#10C46B] disabled:opacity-55 text-[#041C0F] flex items-center justify-center cursor-pointer"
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
                      className="sky-btn rounded-xl border border-dashed border-white/[0.16] hover:border-white/[0.32] bg-white/[0.02] hover:bg-white/[0.06] p-3.5 flex items-center justify-center gap-2 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer min-h-[68px]"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Create New Profile</span>
                    </button>
                  </div>
                </section>

                {/* 3. Sky Client Showcase (3 In-Game Screenshots) */}
                <section className="sky-glass-panel rounded-2xl border border-white/[0.12] p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-end justify-between gap-3 pb-3 border-b border-dashed border-white/15">
                    <div className="space-y-0.5">
                      <p className="font-mono text-[10px] font-bold text-[#EF4444]">( 02 )</p>
                      <h2 className="font-display text-lg font-extrabold tracking-[-0.02em] leading-none text-white">
                        <span className="font-script text-[1.22em] font-bold text-[#FFD400] mr-1.5">
                          Visual
                        </span>
                        Showcase<span className="text-[#EF4444]">.</span>
                      </h2>
                    </div>
                    <p className="font-mono text-[11px] text-zinc-400 hidden sm:block">
                      In-game screenshots from Sky Client
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {SHOWCASE_ITEMS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setLightboxItem(item)}
                        className="sky-glass-card group rounded-xl border border-white/[0.12] hover:border-white/[0.18] overflow-hidden text-left flex flex-col cursor-pointer"
                      >
                        <div className="relative aspect-[16/9] w-full bg-[#0A0A0A] overflow-hidden">
                          <img
                            src={item.image}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover "
                          />
                          <div className="absolute inset-0 bg-black/15 group-hover:bg-black/25 transition-colors" />
                          <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-black/60 border border-white/[0.12] flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                            <Maximize2 className="w-3.5 h-3.5" />
                          </span>
                        </div>

                        <div className="p-3 space-y-1 flex-1">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#FFD400]">
                            {item.kicker}
                          </div>
                          <div className="text-xs font-bold text-white truncate">{item.title}</div>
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
                <div className="flex flex-wrap items-end justify-between gap-3 pb-3.5 border-b border-dashed border-white/15">
                  <div className="space-y-0.5">
                    <p className="font-mono text-[10px] font-bold text-[#EF4444]">( Profiles )</p>
                    <h2 className="font-display text-xl font-extrabold tracking-[-0.02em] leading-none text-white">
                      <span className="font-script text-[1.2em] font-bold text-[#FFD400] mr-1.5">
                        Your
                      </span>
                      Instances<span className="text-[#EF4444]">.</span>
                    </h2>
                    <p className="text-xs text-zinc-400 pt-1">
                      Click any profile to manage Mods, Resource Packs, and Shaders
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="hidden xl:flex items-center gap-1 mr-1 pointer-events-none">
                      <span className="font-script text-[15px] font-bold text-[#FFD400] leading-none -rotate-2">
                        mods &amp; packs
                      </span>
                      <RedDashedArrow className="w-12 h-4 rotate-180 text-[#E11D48]" />
                    </div>

                    <input
                      ref={prismInputRef}
                      type="file"
                      accept=".zip"
                      onChange={handleImportPrismFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={importingPrism}
                      onClick={() => prismInputRef.current?.click()}
                      title="Import a Prism Launcher exported .zip instance (mods, resourcepacks, shaderpacks, configs, saves)"
                      className="sky-btn h-9 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.12] hover:border-white/25 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {importingPrism ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                      ) : (
                        <Package className="w-3.5 h-3.5 text-[#EF4444]" />
                      )}
                      <span>{importingPrism ? 'Importing...' : 'Import Prism (.zip)'}</span>
                    </button>

                    <input
                      ref={mrpackInputRef}
                      type="file"
                      accept=".mrpack,.zip"
                      onChange={handleImportMrpackFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={importingPack}
                      onClick={() => mrpackInputRef.current?.click()}
                      className="sky-btn h-9 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {importingPack ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                      ) : (
                        <Upload className="w-3.5 h-3.5 text-[#FFD400]" />
                      )}
                      <span>{importingPack ? 'Importing...' : 'Import .mrpack'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCreateModalOpen(true)}
                      className="sky-btn h-9 px-3.5 rounded-xl bg-white hover:bg-neutral-200 border border-white text-black text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Create New Profile</span>
                    </button>
                  </div>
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
                        className={`sky-glass-card rounded-xl border p-4 flex flex-col justify-between gap-4 ${
                          isActive
                            ? 'border-white/[0.24]'
                            : 'border-white/[0.12]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => openProfile(inst.id)}
                            className="flex items-center gap-3 text-left flex-1 min-w-0 cursor-pointer"
                          >
                            <img
                              src={inst.icon}
                              alt={inst.name}
                              className="w-11 h-11 rounded-lg object-cover bg-[#0A0A0A] border border-white/[0.12] shrink-0"
                            />
                            <div className="min-w-0">
                              <span className="text-sm font-semibold text-white truncate block">
                                {inst.name}
                              </span>
                              <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                                Fabric · {inst.mcVersion}
                              </div>
                              <div className="text-[11px] text-zinc-500 mt-1 tabular-nums">
                                {modsCount} mods · {packsCount} packs · {shadersCount} shaders
                              </div>
                            </div>
                          </button>

                          {!inst.pinned && (
                            <button
                              type="button"
                              aria-label={`Delete ${inst.name}`}
                              onClick={() => setPendingDeleteInstance(inst)}
                              className="p-1.5 rounded-md text-zinc-500 hover:text-[#EF4444] hover:bg-white/[0.06] cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-2.5 border-t border-white/[0.12]">
                          <button
                            type="button"
                            onClick={() => openProfile(inst.id)}
                            className="sky-btn flex-1 h-8.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-zinc-200 cursor-pointer"
                          >
                            Open Profile
                          </button>
                          {isInstRunning ? (
                            <button
                              type="button"
                              onClick={() => handleStop(inst.id)}
                              className="sky-btn h-8.5 px-4 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] border border-[#B91C1C] font-display text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <Square className="w-3 h-3 fill-current" />
                              <span>Stop</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={launchingInstanceId !== null}
                              onClick={() => handleLaunch(inst.id)}
                              className="sky-btn sky-btn-launch h-8.5 px-4 rounded-lg bg-[#00AF5C] hover:bg-[#10C46B] disabled:opacity-60 font-display text-xs font-bold text-[#041C0F] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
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
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.12] shrink-0">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSection('instances')}
                      className="sky-btn w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <img
                      src={viewedInstance.icon}
                      alt={viewedInstance.name}
                      className="w-11 h-11 rounded-lg object-cover bg-[#0A0A0A] border border-white/[0.1] shrink-0"
                    />
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-white truncate">
                        {viewedInstance.name}
                      </h2>
                      <div className="text-xs text-zinc-400 tabular-nums">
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
                      className="sky-btn h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.12] text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Folder</span>
                    </button>

                    <button
                      type="button"
                      disabled={exportingPack}
                      onClick={() => handleExportMrpack(viewedInstance.id)}
                      className="sky-btn h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.12] text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {exportingPack ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-300" />
                      ) : (
                        <Download className="w-3.5 h-3.5 text-zinc-400" />
                      )}
                      <span>Export .mrpack</span>
                    </button>

                    <button
                      type="button"
                      disabled={modSyncing}
                      onClick={() => handleSyncInstance(viewedInstance.id)}
                      className="sky-btn h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.12] text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 text-white ${modSyncing ? 'animate-spin' : ''}`}
                      />
                      <span>{modSyncing ? 'Syncing...' : 'Sync Modrinth'}</span>
                    </button>

                    {runningInstanceIds.includes(viewedInstance.id) ? (
                      <button
                        type="button"
                        onClick={() => handleStop(viewedInstance.id)}
                        className="sky-btn h-9 px-4 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] border border-[#B91C1C] font-display text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span>Stop</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={launchingInstanceId !== null}
                        onClick={() => handleLaunch(viewedInstance.id)}
                        className="sky-btn sky-btn-launch h-9 px-4 rounded-lg bg-[#00AF5C] hover:bg-[#10C46B] disabled:opacity-60 font-display text-xs font-bold text-[#041C0F] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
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
                  <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0A0A0A] border border-white/[0.12]">
                    {(
                      [
                        { id: 'mod', label: 'Mods' },
                        { id: 'resourcepack', label: 'Resource Packs' },
                        { id: 'shader', label: 'Shaders' },
                        { id: 'screenshots', label: 'Screenshots' },
                        { id: 'settings', label: 'Settings' },
                      ] as Array<{ id: ProfileDetailTab; label: string }>
                    ).map((sub) => {
                      const count =
                        sub.id === 'screenshots'
                          ? screenshots.length
                          : sub.id === 'mod'
                          ? profileTabCounts.mod
                          : sub.id === 'resourcepack'
                          ? profileTabCounts.resourcepack
                          : sub.id === 'shader'
                          ? profileTabCounts.shader
                          : 0;
                      const active = profileContentTab === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setProfileContentTab(sub.id)}
                          className={`sky-btn px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                            active
                              ? 'bg-white/[0.12] text-white'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {sub.label}
                          {sub.id !== 'settings' && (sub.id !== 'screenshots' || screenshots.length > 0)
                            ? ` · ${count}`
                            : ''}
                        </button>
                      );
                    })}
                  </div>

                  {profileContentTab === 'screenshots' ? (
                    <button
                      type="button"
                      onClick={() =>
                        invokeCommand('open_instance_screenshots_folder', {
                          instanceId: viewedInstance.id,
                        }).catch(() => {})
                      }
                      className="sky-btn h-8 px-3.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Open Screenshots Folder</span>
                    </button>
                  ) : profileContentTab === 'settings' ? null : (
                    <button
                      type="button"
                      onClick={() => openDiscoverForProfile(profileContentTab, viewedInstance.id)}
                      className="sky-btn sky-btn-launch h-8 px-3.5 rounded-lg bg-white hover:bg-neutral-200 text-black text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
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
                  )}
                </div>

                {/* Mod Conflict Checker Banner */}
                {profileContentTab === 'mod' && profileConflicts.length > 0 && (
                  <div className="mt-3 space-y-2 shrink-0">
                    {profileConflicts.map((conflict) => (
                      <div
                        key={conflict.id}
                        className={`rounded-xl px-3.5 py-2.5 border flex flex-wrap items-center justify-between gap-3 text-xs ${
                          conflict.severity === 'error'
                            ? 'bg-red-500/10 border-[#EF4444]/40 text-red-200'
                            : 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="font-semibold text-white">{conflict.title}</div>
                            <div className="text-[11px] opacity-90">{conflict.detail}</div>
                          </div>
                        </div>
                        {conflict.fixAction && conflict.fixSlug && (
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleContent(
                                viewedInstance.id,
                                conflict.fixSlug!,
                                conflict.fixAction === 'enable',
                              )
                            }
                            className="sky-btn h-7 px-3 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold cursor-pointer shrink-0"
                          >
                            {conflict.fixAction === 'enable'
                              ? `Enable ${conflict.fixSlug}`
                              : `Disable ${conflict.fixSlug}`}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Modrinth Content List, Screenshots Gallery, or Instance Settings */}
                <div className="flex-1 overflow-y-auto mt-4 pr-1 space-y-2">
                  {profileContentTab === 'settings' ? (
                    <div className="space-y-4 max-w-2xl">
                      <div className="sky-glass-panel rounded-xl border border-white/[0.12] p-5 space-y-4">
                        <div>
                          <h3 className="text-sm font-bold text-white">Instance Overview</h3>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            Manage files, exports, and Modrinth icon matching for this profile.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div className="rounded-lg bg-[#0A0A0A] border border-white/[0.08] p-3">
                            <div className="text-[11px] text-zinc-500">Version</div>
                            <div className="font-semibold text-white mt-0.5 tabular-nums">
                              Minecraft {viewedInstance.mcVersion}
                            </div>
                          </div>
                          <div className="rounded-lg bg-[#0A0A0A] border border-white/[0.08] p-3">
                            <div className="text-[11px] text-zinc-500">Loader</div>
                            <div className="font-semibold text-white mt-0.5 capitalize">
                              {viewedInstance.loader || 'Fabric'}
                            </div>
                          </div>
                          <div className="rounded-lg bg-[#0A0A0A] border border-white/[0.08] p-3">
                            <div className="text-[11px] text-zinc-500">Installed Content</div>
                            <div className="font-semibold text-white mt-0.5 tabular-nums">
                              {profileTabCounts.mod} mods · {profileTabCounts.resourcepack} packs · {profileTabCounts.shader} shaders
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.08]">
                          <button
                            type="button"
                            onClick={() =>
                              invokeCommand('open_instance_folder', { instanceId: viewedInstance.id }).catch(
                                () => {},
                              )
                            }
                            className="sky-btn h-8.5 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <FolderOpen className="w-3.5 h-3.5 text-zinc-400" />
                            <span>Open Folder</span>
                          </button>

                          <button
                            type="button"
                            disabled={exportingPack}
                            onClick={() => handleExportMrpack(viewedInstance.id)}
                            className="sky-btn h-8.5 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-55"
                          >
                            {exportingPack ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-300" />
                            ) : (
                              <Download className="w-3.5 h-3.5 text-zinc-400" />
                            )}
                            <span>Export .mrpack</span>
                          </button>

                          <button
                            type="button"
                            disabled={iconRefreshingInstanceId === viewedInstance.id}
                            onClick={() => void handleRefreshModIcons(viewedInstance.id)}
                            className="sky-btn h-8.5 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-55"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 text-[#00AF5C] ${
                                iconRefreshingInstanceId === viewedInstance.id ? 'animate-spin' : ''
                              }`}
                            />
                            <span>
                              {iconRefreshingInstanceId === viewedInstance.id
                                ? 'Matching Icons...'
                                : 'Refresh Modrinth Icons'}
                            </span>
                          </button>
                        </div>
                      </div>

                      <div className="sky-glass-panel rounded-xl border border-[#EF4444]/30 p-5 flex flex-wrap items-center justify-between gap-4">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-white">Delete Instance</h3>
                          <p className="text-xs text-zinc-400 mt-1 max-w-md">
                            {viewedInstance.pinned
                              ? 'This is a default Sky Client profile and cannot be deleted.'
                              : `Permanently remove "${viewedInstance.name}" and its local configuration from Sky Launcher.`}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={viewedInstance.pinned}
                          onClick={() => setPendingDeleteInstance(viewedInstance)}
                          className="sky-btn h-9 px-4 rounded-lg bg-[#EF4444]/15 hover:bg-[#EF4444]/25 border border-[#EF4444]/45 text-xs font-semibold text-[#FCA5A5] hover:text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Instance</span>
                        </button>
                      </div>
                    </div>
                  ) : profileContentTab === 'screenshots' ? (
                    loadingScreenshots ? (
                      <div className="sky-glass-panel rounded-xl border border-white/[0.12] p-10 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 animate-spin text-white" />
                      </div>
                    ) : screenshots.length === 0 ? (
                      <div className="sky-glass-panel rounded-xl border border-white/[0.12] p-8 text-center space-y-3">
                        <div className="w-10 h-10 rounded-lg bg-white/[0.06] border border-white/[0.1] text-zinc-300 flex items-center justify-center mx-auto">
                          <Camera className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-white">
                            No screenshots yet
                          </div>
                          <p className="text-xs text-zinc-400 mt-1">
                            Press F2 in-game while playing {viewedInstance.name} and your captures will appear here automatically.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            invokeCommand('open_instance_screenshots_folder', {
                              instanceId: viewedInstance.id,
                            }).catch(() => {})
                          }
                          className="sky-btn h-8 px-3.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>Open Folder</span>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {screenshots.map((shot) => (
                          <div
                            key={shot.fileName}
                            className="sky-glass-card rounded-xl border border-white/[0.12] overflow-hidden flex flex-col"
                          >
                            <button
                              type="button"
                              onClick={() => setActiveScreenshot(shot)}
                              className="relative aspect-video bg-[#0A0A0A] overflow-hidden cursor-pointer group"
                            >
                              <img
                                src={shot.dataUrl}
                                alt={shot.fileName}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                              <span className="absolute bottom-2 right-2 w-7 h-7 rounded-lg bg-black/65 border border-white/[0.14] flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity">
                                <Maximize2 className="w-3.5 h-3.5" />
                              </span>
                            </button>
                            <div className="px-3 py-2 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[11px] font-medium text-white truncate">
                                  {shot.fileName}
                                </div>
                                <div className="text-[10px] text-zinc-400 tabular-nums">
                                  {(shot.sizeBytes / 1024).toFixed(0)} KB
                                </div>
                              </div>
                              <button
                                type="button"
                                aria-label={`Delete ${shot.fileName}`}
                                onClick={() =>
                                  handleDeleteScreenshot(viewedInstance.id, shot.fileName)
                                }
                                className="p-1.5 text-zinc-500 hover:text-[#EF4444] cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  ) : filteredProfileItems.length === 0 ? (
                    <div className="sky-glass-panel rounded-xl border border-white/[0.12] p-8 text-center space-y-3">
                      <div className="w-10 h-10 rounded-lg bg-[#111111] border border-white/[0.16] text-white flex items-center justify-center mx-auto">
                        <ModrinthLogo className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white">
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
                        className="sky-btn sky-btn-launch h-9 px-4 rounded-lg bg-white hover:bg-neutral-200 text-xs font-bold text-black inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Browse Modrinth</span>
                      </button>
                    </div>
                  ) : (
                    filteredProfileItems.map((item) => (
                      <div
                        key={item.slug}
                        className={`sky-glass-card px-3.5 py-3 rounded-xl border border-white/[0.12] flex items-center justify-between gap-4 ${
                          item.enabled ? '' : 'opacity-60'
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
                              <span className="font-semibold text-white truncate">{item.name}</span>
                              <span className="text-zinc-600">·</span>
                              <span className="text-zinc-400">{item.category}</span>
                              {item.installedVersion && (
                                <>
                                  <span className="text-zinc-600 hidden sm:inline">·</span>
                                  <span className="text-[11px] text-neutral-400 tabular-nums hidden sm:inline">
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
                            className="text-zinc-500 hover:text-zinc-200 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>

                          {item.pinned ? (
                            <span className="text-[11px] font-semibold text-[#FFD400] whitespace-nowrap">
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
                                  item.enabled ? 'bg-white' : 'bg-[#222222]'
                                }`}
                              >
                                <span
                                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full transition-transform ${
                                    item.enabled ? 'translate-x-4 bg-black' : 'translate-x-0 bg-white'
                                  }`}
                                />
                              </button>

                              <button
                                type="button"
                                aria-label={`Remove ${item.name}`}
                                onClick={() => handleRemoveContent(viewedInstance.id, item.slug)}
                                className="p-1 text-zinc-500 hover:text-[#EF4444] transition-colors cursor-pointer"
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
                <div className="flex flex-wrap items-center justify-between gap-4 pb-3.5 border-b border-dashed border-white/15 shrink-0">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-lg bg-[#09170F] border border-[#00AF5C]/40 flex items-center justify-center text-[#00AF5C]">
                      <ModrinthLogo className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="font-mono text-[10px] font-bold text-[#00AF5C] leading-none mb-1">( Modrinth )</p>
                      <h2 className="font-display text-lg font-extrabold tracking-[-0.02em] leading-none text-white flex items-center gap-2">
                        <span>
                          <span className="font-script text-[1.2em] font-bold text-[#FFD400] mr-1">
                            Discover
                          </span>
                          Modrinth<span className="text-[#EF4444]">.</span>
                        </span>
                        {totalHits > 0 && (
                          <span className="font-mono text-[11px] font-medium text-zinc-400 tabular-nums">
                            {searchResults.length.toLocaleString()} / {totalHits.toLocaleString()}
                          </span>
                        )}
                      </h2>
                      <p className="text-xs text-zinc-400">
                        Installing into{' '}
                        <span className="text-white font-medium">{viewedInstance.name}</span> (
                        {viewedInstance.mcVersion}) · Scroll to load more
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setFilterByInstanceVersion((v) => !v)}
                      className={`sky-btn h-8 px-3 rounded-lg border text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                        filterByInstanceVersion
                          ? 'bg-white border-white text-black font-semibold'
                          : 'bg-white/[0.05] border-white/[0.12] text-zinc-300'
                      }`}
                    >
                      {filterByInstanceVersion
                        ? `Version: ${viewedInstance.mcVersion}`
                        : 'Version: All'}
                    </button>

                    <select
                      value={viewedInstance.id}
                      onChange={(e) => setSelectedInstanceId(e.target.value)}
                      className="h-8 px-2.5 rounded-lg bg-black border border-white/[0.12] text-xs font-medium text-white focus:outline-none focus:border-white/[0.25]"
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
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0A0A0A] border border-white/[0.12]">
                    {(
                      [
                        { id: 'mod', label: 'Mods' },
                        { id: 'resourcepack', label: 'Resource Packs' },
                        { id: 'shader', label: 'Shaders' },
                      ] as Array<{ id: ContentType; label: string }>
                    ).map((t) => {
                      const active = discoverType === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setDiscoverType(t.id)}
                          className={`sky-btn flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-white/[0.12] text-white'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  <form onSubmit={handleSearchModrinth} className="flex-1 flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={`Search Modrinth ${discoverType === 'resourcepack' ? 'resource packs' : discoverType === 'shader' ? 'shaders' : 'Fabric mods'}...`}
                        className="w-full h-9 pl-8 pr-3 rounded-lg bg-black border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.25]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={searchingMods}
                      className="sky-btn h-9 px-4 rounded-lg bg-white hover:bg-neutral-200 border border-white text-xs font-bold text-black cursor-pointer whitespace-nowrap"
                    >
                      {searchingMods ? 'Searching...' : 'Search'}
                    </button>
                  </form>
                </div>

                {/* Infinite Scrollable Results Grid */}
                <div ref={discoverScrollRef} className="flex-1 overflow-y-auto mt-3.5 pr-1">
                  {searchingMods && searchResults.length === 0 ? (
                    <div className="h-52 flex items-center justify-center text-xs text-zinc-400 gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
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
                          className="sky-btn h-8 px-3.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] text-white font-medium cursor-pointer"
                        >
                          Show All Minecraft Versions
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {searchResults.map((hit) => {
                          const alreadyInstalled = isModAlreadyInstalled(hit, viewedContent);
                          return (
                            <div
                              key={hit.slug}
                              className="sky-glass-card p-3.5 rounded-xl border border-white/[0.12] flex items-start justify-between gap-3"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <ProjectIcon
                                  iconUrl={hit.iconUrl}
                                  name={hit.title}
                                  contentType={hit.projectType}
                                  size={44}
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white truncate">
                                    {hit.title}
                                  </div>
                                  <div className="text-[11px] text-zinc-400 tabular-nums mt-0.5">
                                    by {hit.author} · {formatDownloads(hit.downloads)} downloads
                                  </div>
                                  <p className="text-[11px] text-zinc-500 line-clamp-2 mt-1">
                                    {hit.description}
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={alreadyInstalled || installingSlug === hit.slug}
                                onClick={() => handleInstallContent(hit)}
                                className="sky-btn h-8 px-3 rounded-lg bg-white hover:bg-neutral-200 disabled:bg-[#111111] disabled:text-[#FFD400] text-black text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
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
                          <div className="flex items-center gap-2 text-xs text-zinc-400">
                            <Loader2 className="w-4 h-4 animate-spin text-white" />
                            <span>Loading more from Modrinth...</span>
                          </div>
                        ) : hasMoreResults ? (
                          <button
                            type="button"
                            onClick={() => fetchDiscoverPage(searchResults.length, true)}
                            className="sky-btn h-8 px-4 rounded-lg bg-white/[0.06] border border-white/[0.12] text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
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

          {/* FULL-PAGE SKINS, CAPES & PRESETS STUDIO */}
          {section === 'skins' && (() => {
            const activeCapeObj = profileDetails?.capes?.find((c) => c.state === 'ACTIVE') ?? null;
            const activeSkinDataUrl = (() => {
              if (skinFileBase64) return `data:image/png;base64,${skinFileBase64}`;
              if (activeAccount) {
                const entry =
                  liveSkinCache.get(
                    skinCacheKey(
                      activeAccount.username,
                      activeAccount.accountType === 'msa' ? activeAccount.uuid : undefined,
                    ),
                  ) ?? liveSkinCache.get(skinCacheKey(activeAccount.username));
                if (entry?.skinDataUrl) return entry.skinDataUrl;
              }
              return getFallbackSteveDataUrl();
            })();

            const resolveCapeUrlById = (capeId?: string | null) => {
              if (!capeId) return null;
              return profileDetails?.capes?.find((c) => c.id === capeId)?.url ?? null;
            };

            return (
              <div key="view-skins" className="sky-view-enter flex-1 flex flex-col overflow-y-auto p-5 sm:p-6">
                <div className="w-full flex-1 flex flex-col gap-5">
                  {/* Top Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.12]">
                    <div className="flex items-center gap-3">
                      <span className="w-9 h-9 rounded-lg bg-[#111111] border border-white/[0.16] flex items-center justify-center text-[#00AF5C]">
                        <Shirt className="w-4 h-4" />
                      </span>
                      <div>
                        <h2 className="font-display text-xl font-extrabold tracking-[-0.02em] leading-none text-white">
                          Skins &amp; Capes Studio
                        </h2>
                        <p className="text-xs text-zinc-400 mt-1">
                          Full-page 3D showcase for skins, capes, and reusable presets
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0A0A0A] border border-white/[0.12]">
                        {(
                          [
                            { id: 'skins', label: 'Skins' },
                            { id: 'capes', label: `Capes · ${profileDetails?.capes?.length ?? 0}` },
                            { id: 'presets', label: `Presets · ${skinPresets.length}` },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setSkinStudioTab(tab.id)}
                            className={`sky-btn py-1.5 px-4 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap tabular-nums ${
                              skinStudioTab === tab.id
                                ? 'bg-white text-black'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      {activeAccount?.accountType === 'msa' ? (
                        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-zinc-300 font-medium whitespace-nowrap">
                          <span>{activeAccount.username}</span>
                          {(() => {
                            const role = getSkyRole(activeAccount);
                            const label = getSkyRoleLabel(role, false);
                            return label ? (
                              <span
                                className={`px-1.5 py-0.5 rounded-[4px] text-[10px] font-bold leading-none ${getSkyRoleBadgeClass(role)}`}
                              >
                                {label}
                              </span>
                            ) : null;
                          })()}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setAuthTab('microsoft');
                            setAuthError(null);
                            setAccountModalOpen(true);
                          }}
                          className="sky-btn h-8.5 px-3.5 rounded-lg bg-white hover:bg-neutral-200 border border-white text-xs font-bold text-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          <span>Sign in</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {skinNotice && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-[#0A0A0A] border border-[#00AF5C]/40 text-xs text-emerald-300 font-medium flex items-center justify-between gap-3">
                      <span>{skinNotice}</span>
                      <button
                        type="button"
                        aria-label="Dismiss notice"
                        onClick={() => setSkinNotice(null)}
                        className="text-zinc-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* SECTION 1: SKINS */}
                  {skinStudioTab === 'skins' && (
                    <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
                      {/* Large 3D NameMC Skin Stage */}
                      <div className="xl:col-span-6 sky-glass-panel rounded-2xl border border-white/[0.12] p-6 flex flex-col gap-4 min-h-[440px]">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-white">
                              {selectedPresetId
                                ? skinPresets.find((p) => p.id === selectedPresetId)?.name || activeAccount?.username || 'Steve'
                                : activeAccount?.username || 'Steve'}
                            </div>
                            <div className="text-[11px] text-zinc-400 capitalize mt-0.5">
                              {skinVariant} model{activeCapeObj ? ` · ${activeCapeObj.alias}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            {(
                              [
                                { id: 'namemc', label: 'NameMC' },
                                { id: 'front', label: 'Front' },
                                { id: 'back', label: 'Back' },
                              ] as const
                            ).map((pm) => (
                              <button
                                key={pm.id}
                                type="button"
                                onClick={() => setSkinPoseMode(pm.id)}
                                className={`sky-btn h-7 px-2.5 rounded-md text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                                  skinPoseMode === pm.id
                                    ? 'bg-white/[0.14] text-white'
                                    : 'text-zinc-400 hover:text-zinc-200'
                                }`}
                              >
                                {pm.label}
                              </button>
                            ))}
                            <button
                              type="button"
                              title="Refresh live skin"
                              onClick={() => {
                                if (activeAccount) {
                                  clearPlayerSkinCache(
                                    activeAccount.username,
                                    activeAccount.accountType === 'msa' ? activeAccount.uuid : undefined,
                                  );
                                } else {
                                  clearPlayerSkinCache();
                                }
                                setSkinFileBase64(null);
                                setSkinFileName('');
                                setSelectedPresetId(null);
                                setSkinRefreshNonce((n) => n + 1);
                                setSkinNotice('Refreshed latest skin.');
                              }}
                              className="sky-btn h-7 w-7 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="relative flex-1 rounded-xl bg-[#060608] border border-white/[0.08] flex flex-col items-center justify-center p-6 overflow-hidden">
                          <div className="relative z-10 flex flex-col items-center gap-2">
                            {skinFileBase64 ? (
                              <Minecraft3DSkinRig
                                dataUrl={`data:image/png;base64,${skinFileBase64}`}
                                slim={skinVariant === 'slim'}
                                pose={skinPoseMode}
                                capeUrl={activeCapeObj?.url ?? null}
                                unit={7.6}
                                alt="Active skin 3D preview"
                              />
                            ) : (
                              <PlayerSkinModel
                                username={activeAccount?.username || 'Steve'}
                                uuid={activeAccount?.accountType === 'msa' ? activeAccount.uuid : undefined}
                                refreshNonce={skinRefreshNonce}
                                pose={skinPoseMode}
                                capeUrl={activeCapeObj?.url ?? null}
                                interactive3D
                                unit={7.6}
                              />
                            )}
                            <span className="text-[11px] text-zinc-500">Drag to rotate in 3D</span>
                          </div>
                        </div>
                      </div>

                      {/* Upload & 3D Skin Library */}
                      <div className="xl:col-span-6 flex flex-col gap-5">
                        <div className="sky-glass-panel rounded-2xl border border-white/[0.12] p-5 space-y-4">
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-white">Upload &amp; Configure</h3>
                            <div className="flex items-center gap-1 p-1 rounded-lg bg-black border border-white/[0.1]">
                              {(['classic', 'slim'] as const).map((variant) => (
                                <button
                                  key={variant}
                                  type="button"
                                  onClick={() => setSkinVariant(variant)}
                                  className={`px-3 py-1 rounded text-[11px] font-semibold capitalize cursor-pointer transition-colors ${
                                    skinVariant === variant
                                      ? 'bg-white text-black'
                                      : 'text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  {variant}
                                </button>
                              ))}
                            </div>
                          </div>

                          <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/[0.2] hover:border-[#00AF5C]/60 bg-[#0A0A0A] px-5 py-6 cursor-pointer transition-colors">
                            <Upload className="w-5 h-5 text-[#00AF5C]" />
                            <div className="text-xs font-semibold text-white">
                              {skinFileName || 'Drop or click to choose a 64×64 PNG skin'}
                            </div>
                            <div className="text-[11px] text-zinc-500">PNG format · max 256 KB</div>
                            <input
                              type="file"
                              accept="image/png"
                              onChange={handleSelectSkinFile}
                              className="hidden"
                            />
                          </label>

                          <div className="flex flex-wrap items-center gap-2">
                            {skinFileBase64 && (
                              <button
                                type="button"
                                disabled={skinSaving || activeAccount?.accountType !== 'msa'}
                                onClick={handleUploadSkin}
                                className="sky-btn flex-1 h-9 px-4 rounded-lg bg-[#00AF5C] hover:bg-[#10C46B] disabled:opacity-45 text-xs font-bold text-[#041C0F] cursor-pointer whitespace-nowrap"
                              >
                                {skinSaving ? 'Applying...' : 'Apply to Minecraft'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={skinSaving}
                              onClick={() => void handleSaveSkinPreset()}
                              className="sky-btn h-9 px-4 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              <Bookmark className="w-3.5 h-3.5 text-[#00AF5C]" />
                              <span>Save to Presets</span>
                            </button>
                            {skinFileBase64 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSkinFileBase64(null);
                                  setSkinFileName('');
                                  setSelectedPresetId(null);
                                }}
                                className="sky-btn h-9 px-3 rounded-lg text-xs text-zinc-400 hover:text-white cursor-pointer"
                              >
                                Reset
                              </button>
                            )}
                          </div>
                        </div>

                        {/* 3D Skins Quick Grid */}
                        <div className="sky-glass-panel rounded-2xl border border-white/[0.12] p-5 flex-1 flex flex-col gap-3">
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-white">3D Skins Lineup</h3>
                            <button
                              type="button"
                              onClick={() => setSkinStudioTab('presets')}
                              className="text-[11px] font-medium text-[#00AF5C] hover:text-emerald-300 cursor-pointer"
                            >
                              Open Presets →
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setSkinFileBase64(null);
                                setSkinFileName('');
                                setSelectedPresetId(null);
                              }}
                              className={`rounded-xl p-3 bg-[#070709] border flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                                !selectedPresetId && !skinFileBase64
                                  ? 'border-[#00AF5C]/65'
                                  : 'border-white/[0.1] hover:border-white/[0.22]'
                              }`}
                            >
                              <div className="h-[116px] flex items-center justify-center overflow-hidden">
                                <PlayerSkinModel
                                  username={activeAccount?.username || 'Steve'}
                                  uuid={activeAccount?.accountType === 'msa' ? activeAccount.uuid : undefined}
                                  refreshNonce={skinRefreshNonce}
                                  pose="namemc"
                                  capeUrl={activeCapeObj?.url ?? null}
                                  interactive3D={false}
                                  unit={3.1}
                                />
                              </div>
                              <div className="text-[11px] font-semibold text-white truncate max-w-full">
                                Current
                              </div>
                            </button>

                            {skinPresets.slice(0, 5).map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => {
                                  setSelectedPresetId(preset.id);
                                  setSkinVariant(preset.variant === 'slim' ? 'slim' : 'classic');
                                  setSkinFileBase64(preset.pngBase64);
                                  setSkinFileName(`${preset.name}.png`);
                                }}
                                className={`rounded-xl p-3 bg-[#070709] border flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                                  selectedPresetId === preset.id
                                    ? 'border-[#00AF5C]/65'
                                    : 'border-white/[0.1] hover:border-white/[0.22]'
                                }`}
                              >
                                <div className="h-[116px] flex items-center justify-center overflow-hidden">
                                  <Minecraft3DSkinRig
                                    dataUrl={
                                      preset.pngBase64.startsWith('data:')
                                        ? preset.pngBase64
                                        : `data:image/png;base64,${preset.pngBase64}`
                                    }
                                    slim={preset.variant === 'slim'}
                                    pose="namemc"
                                    capeUrl={resolveCapeUrlById(preset.capeId)}
                                    unit={3.1}
                                    interactive={false}
                                    alt={preset.name}
                                  />
                                </div>
                                <div className="text-[11px] font-semibold text-white truncate max-w-full">
                                  {preset.name}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SECTION 2: CAPES (Full-page 3D Cape Showcase) */}
                  {skinStudioTab === 'capes' && (
                    <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
                      {/* Large 3D Back View Wearing Cape */}
                      <div className="xl:col-span-4 sky-glass-panel rounded-2xl border border-white/[0.12] p-6 flex flex-col gap-4 min-h-[420px]">
                        <div>
                          <h3 className="text-sm font-bold text-white">Equipped Cape Preview</h3>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            {activeCapeObj?.alias || 'No cape currently equipped'}
                          </p>
                        </div>
                        <div className="flex-1 rounded-xl bg-[#060608] border border-white/[0.08] flex flex-col items-center justify-center p-5 overflow-hidden">
                          <Minecraft3DSkinRig
                            dataUrl={activeSkinDataUrl}
                            slim={skinVariant === 'slim'}
                            pose="back"
                            capeUrl={activeCapeObj?.url ?? null}
                            unit={6.8}
                            alt="3D cape preview on player"
                          />
                          <span className="text-[11px] text-zinc-500 mt-1">Drag to rotate</span>
                        </div>
                      </div>

                      {/* Full-width 3D Capes Grid */}
                      <div className="xl:col-span-8 sky-glass-panel rounded-2xl border border-white/[0.12] p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-bold text-white">3D Cape Collection</h3>
                          <span className="text-xs text-zinc-400 tabular-nums">
                            {profileDetails?.capes?.length ?? 0} available
                          </span>
                        </div>

                        {activeAccount?.accountType === 'msa' ? (
                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                            <button
                              type="button"
                              disabled={skinSaving}
                              onClick={() => handleSetCape(null)}
                              className={`rounded-2xl p-4 bg-[#070709] border flex flex-col items-center gap-3 cursor-pointer transition-colors ${
                                !activeCapeObj
                                  ? 'border-[#00AF5C]/65'
                                  : 'border-white/[0.1] hover:border-white/[0.22]'
                              }`}
                            >
                              <div className="h-[138px] flex items-center justify-center">
                                <Cape3DCard alias="No Cape" capeUrl={null} unit={6.6} interactive={false} />
                              </div>
                              <div className="w-full flex items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-white">No Cape</span>
                                {!activeCapeObj && <Check className="w-3.5 h-3.5 text-[#00AF5C]" />}
                              </div>
                            </button>

                            {(profileDetails?.capes ?? []).map((cape) => {
                              const isActive = cape.state === 'ACTIVE';
                              return (
                                <button
                                  key={cape.id}
                                  type="button"
                                  disabled={skinSaving}
                                  onClick={() => handleSetCape(cape.id)}
                                  className={`rounded-2xl p-4 bg-[#070709] border flex flex-col items-center gap-3 cursor-pointer transition-colors ${
                                    isActive
                                      ? 'border-[#00AF5C]/65'
                                      : 'border-white/[0.1] hover:border-white/[0.22]'
                                  }`}
                                >
                                  <div className="h-[138px] flex items-center justify-center">
                                    <Cape3DCard
                                      alias={cape.alias || 'Minecraft Cape'}
                                      capeUrl={cape.url}
                                      unit={6.6}
                                    />
                                  </div>
                                  <div className="w-full flex items-center justify-between gap-2 text-xs">
                                    <span className="font-semibold text-white truncate">
                                      {cape.alias || 'Cape'}
                                    </span>
                                    {isActive && <Check className="w-3.5 h-3.5 text-[#00AF5C] shrink-0" />}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="rounded-xl bg-[#070709] border border-white/[0.08] p-8 flex flex-col items-center text-center gap-3">
                            <Cape3DCard alias="Official Cape" capeUrl={null} unit={6.8} />
                            <div className="text-sm font-bold text-white mt-2">
                              Sign in with Microsoft for official capes
                            </div>
                            <p className="text-xs text-zinc-400 max-w-sm">
                              Connect your Microsoft account to browse, preview, and equip your owned capes in 3D.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setAuthTab('microsoft');
                                setAuthError(null);
                                setAccountModalOpen(true);
                              }}
                              className="sky-btn h-9 px-4 rounded-lg bg-white hover:bg-neutral-200 text-xs font-bold text-black flex items-center gap-1.5 cursor-pointer"
                            >
                              <Shield className="w-3.5 h-3.5" />
                              <span>Connect Microsoft Account</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* SECTION 3: PRESETS (Full-page 3D Skins + Capes Order) */}
                  {skinStudioTab === 'presets' && (
                    <div className="flex-1 flex flex-col gap-4">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <input
                          type="text"
                          value={presetNameInput}
                          onChange={(e) => setPresetNameInput(e.target.value)}
                          placeholder="Name a new preset from your active skin & cape..."
                          className="flex-1 min-w-[220px] h-9 px-3.5 rounded-lg bg-[#0A0A0A] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.25]"
                        />
                        <button
                          type="button"
                          disabled={skinSaving}
                          onClick={() => void handleSaveSkinPreset()}
                          className="sky-btn h-9 px-4 rounded-lg bg-[#00AF5C] hover:bg-[#10C46B] text-xs font-bold text-[#041C0F] flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-55"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Save Current Preset</span>
                        </button>
                      </div>

                      {skinPresets.length === 0 ? (
                        <div className="flex-1 sky-glass-panel rounded-2xl border border-white/[0.12] p-12 flex flex-col items-center justify-center text-center gap-3">
                          <div className="text-sm font-bold text-white">No saved presets yet</div>
                          <p className="text-xs text-zinc-400 max-w-sm">
                            Save your current skin and cape pairing or upload a PNG in the Skins tab to build a 3D wardrobe.
                          </p>
                          <button
                            type="button"
                            onClick={() => setSkinStudioTab('skins')}
                            className="sky-btn h-8.5 px-4 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-xs font-semibold text-white cursor-pointer"
                          >
                            Go to Skins
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                          {skinPresets.map((preset) => {
                            const isSelected = selectedPresetId === preset.id;
                            const isRenaming = renamingPresetId === preset.id;
                            const isConfirmingDelete = confirmDeletePresetId === preset.id;
                            const linkedCapeUrl = resolveCapeUrlById(preset.capeId);
                            const presetDataUrl = preset.pngBase64.startsWith('data:')
                              ? preset.pngBase64
                              : `data:image/png;base64,${preset.pngBase64}`;

                            return (
                              <div
                                key={preset.id}
                                className={`sky-glass-panel rounded-2xl p-4 border flex flex-col gap-3 transition-colors ${
                                  isSelected
                                    ? 'border-[#00AF5C]/65'
                                    : 'border-white/[0.12] hover:border-white/[0.22]'
                                }`}
                              >
                                <div className="relative h-[186px] rounded-xl bg-[#060608] border border-white/[0.08] flex items-center justify-center overflow-hidden">
                                  <Minecraft3DSkinRig
                                    dataUrl={presetDataUrl}
                                    slim={preset.variant === 'slim'}
                                    pose="namemc"
                                    capeUrl={linkedCapeUrl}
                                    unit={4.9}
                                    interactive={false}
                                    alt={preset.name}
                                  />
                                  {preset.capeAlias && (
                                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/75 border border-white/[0.12] text-[10px] font-medium text-zinc-200 max-w-[120px] truncate">
                                      {preset.capeAlias}
                                    </span>
                                  )}
                                </div>

                                <div className="min-w-0">
                                  {isRenaming ? (
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        autoFocus
                                        value={renamingPresetName}
                                        onChange={(e) => setRenamingPresetName(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') void handleRenameSkinPreset(preset.id);
                                          if (e.key === 'Escape') setRenamingPresetId(null);
                                        }}
                                        className="w-full h-7 px-2 rounded bg-black border border-white/[0.2] text-xs text-white focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => void handleRenameSkinPreset(preset.id)}
                                        className="p-1 text-[#00AF5C] hover:text-emerald-300 cursor-pointer"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <>
                                      <div className="text-xs font-bold text-white truncate">
                                        {preset.name}
                                      </div>
                                      <div className="text-[11px] text-zinc-400 capitalize mt-0.5 truncate">
                                        {preset.variant} · {preset.capeAlias || 'No cape'}
                                      </div>
                                    </>
                                  )}
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-white/[0.08]">
                                  <button
                                    type="button"
                                    disabled={skinSaving}
                                    onClick={() => void handleApplySkinPreset(preset)}
                                    className="sky-btn h-7.5 px-3 rounded-lg bg-white hover:bg-neutral-200 text-[11px] font-bold text-black cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                  >
                                    {activeAccount?.accountType === 'msa' ? 'Equip' : 'Preview'}
                                  </button>

                                  {isConfirmingDelete ? (
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteSkinPreset(preset.id)}
                                        className="h-7 px-2.5 rounded-lg bg-[#EF4444]/20 border border-[#EF4444]/50 text-[11px] font-semibold text-[#FCA5A5] cursor-pointer"
                                      >
                                        Delete
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeletePresetId(null)}
                                        className="h-7 px-2 rounded-lg text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        title="Rename preset"
                                        onClick={() => {
                                          setRenamingPresetId(preset.id);
                                          setRenamingPresetName(preset.name);
                                        }}
                                        className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        title="Duplicate preset"
                                        onClick={() => void handleDuplicateSkinPreset(preset)}
                                        className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                                      >
                                        <Copy className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        title="Delete preset"
                                        onClick={() => setConfirmDeletePresetId(preset.id)}
                                        className="p-1.5 rounded-md text-zinc-400 hover:text-[#EF4444] hover:bg-white/[0.06] cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* SETTINGS VIEW */}
          {section === 'settings' && (
            <div className="sky-view-enter flex-1 overflow-y-auto p-4 sm:p-5">
              <div className="max-w-3xl mx-auto space-y-4">
                <div className="flex items-end justify-between pb-3.5 border-b border-dashed border-white/15">
                  <div className="space-y-0.5">
                    <p className="font-mono text-[10px] font-bold text-[#EF4444]">( Preferences )</p>
                    <h2 className="font-display text-xl font-extrabold tracking-[-0.02em] leading-none text-white">
                      <span className="font-script text-[1.2em] font-bold text-[#FFD400] mr-1.5">
                        Launcher
                      </span>
                      Settings<span className="text-[#EF4444]">.</span>
                    </h2>
                    <p className="text-xs text-zinc-400 pt-1">
                      Java runtime, memory allocation, Discord Rich Presence, and window behavior
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => applySettings(draftSettings, true)}
                    className="sky-btn h-8.5 px-3.5 rounded-lg bg-white hover:bg-neutral-200 border border-white text-xs font-bold text-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {savedNotice ? (
                      <Check className="w-3.5 h-3.5 text-[#FFD400]" />
                    ) : (
                      <SettingsIcon className="w-3.5 h-3.5" />
                    )}
                    <span>{savedNotice ? 'Saved' : 'Save Changes'}</span>
                  </button>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div className="sky-glass-panel rounded-xl border border-white/[0.12] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">Memory Allocation (RAM)</span>
                      <span className="font-semibold text-[#FFD400] tabular-nums">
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
                      className="w-full accent-[#FFD400] cursor-pointer"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {RAM_PRESETS.map((mb) => (
                        <button
                          key={mb}
                          type="button"
                          onClick={() => setDraftSettings({ ...draftSettings, ramMb: mb })}
                          className={`sky-btn px-2.5 py-1 rounded text-[11px] font-medium tabular-nums cursor-pointer ${
                            draftSettings.ramMb === mb
                              ? 'bg-white text-black font-bold'
                              : 'bg-white/[0.06] text-zinc-400 hover:text-white border border-white/[0.12]'
                          }`}
                        >
                          {mb / 1024} GB
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="sky-glass-panel rounded-xl border border-white/[0.12] p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="font-semibold text-white">Java Runtime Executable</label>
                      <span className="text-[11px] text-zinc-400">
                        {snapshot.detectedJava
                          ? `Detected: ${snapshot.detectedJava}`
                          : 'Auto-downloads Java 21 / 25+ as required'}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={draftSettings.javaPath}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, javaPath: e.target.value })
                      }
                      placeholder="Leave empty for automatic version-matched Java (recommended)"
                      className="w-full h-9 px-3 rounded-lg bg-black border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.25]"
                    />
                  </div>

                  <div className="sky-glass-panel rounded-xl border border-white/[0.12] p-4 space-y-2.5">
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
                        className="w-24 h-9 px-3 rounded-lg bg-black border border-white/[0.12] text-white tabular-nums focus:outline-none focus:border-white/[0.25]"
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
                        className="w-24 h-9 px-3 rounded-lg bg-black border border-white/[0.12] text-white tabular-nums focus:outline-none focus:border-white/[0.25]"
                      />
                      <div className="flex items-center gap-1.5 sm:ml-2">
                        {RESOLUTION_PRESETS.map((res) => {
                          const isCurrent =
                            draftSettings.width === res.width && draftSettings.height === res.height;
                          return (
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
                              className={`sky-btn h-8 px-2.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                                isCurrent
                                  ? 'bg-white border-white text-black font-bold'
                                  : 'bg-white/[0.05] border-white/[0.12] text-zinc-400 hover:text-white'
                              }`}
                            >
                              {res.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="sky-glass-panel rounded-xl border border-white/[0.12] p-4 space-y-3">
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
                        className="w-4 h-4 accent-[#FFD400] cursor-pointer shrink-0"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-4 cursor-pointer pt-2.5 border-t border-white/[0.12]">
                      <div>
                        <div className="font-semibold text-white">Auto-update Sky Launcher</div>
                        <div className="text-[11px] text-zinc-400">
                          Automatically install new Sky Launcher builds whenever updates are pushed
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={draftSettings.autoUpdateLauncher}
                        onChange={(e) =>
                          setDraftSettings({
                            ...draftSettings,
                            autoUpdateLauncher: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-[#FFD400] cursor-pointer shrink-0"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-4 cursor-pointer pt-2.5 border-t border-white/[0.12]">
                      <div>
                        <div className="font-semibold text-white">Auto-fix crashes automatically</div>
                        <div className="text-[11px] text-zinc-400">
                          Detect Java mismatches (e.g. Java 25+), missing dependencies, mod conflicts, or RAM limits and repair them automatically
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={draftSettings.autoFixCrashes}
                        onChange={(e) =>
                          setDraftSettings({
                            ...draftSettings,
                            autoFixCrashes: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-[#FFD400] cursor-pointer shrink-0"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-4 cursor-pointer pt-2.5 border-t border-white/[0.12]">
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
                        className="w-4 h-4 accent-[#FFD400] cursor-pointer shrink-0"
                      />
                    </label>

                    <div className="pt-2.5 border-t border-white/[0.12] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-white">Launcher Updates</span>
                            {updateStatus && (
                              <span className="text-[10px] font-mono text-zinc-400 tabular-nums">
                                v{updateStatus.currentVersion}
                                {updateStatus.currentBuild > 0
                                  ? ` · #${updateStatus.currentBuild}`
                                  : ''}
                                {updateStatus.currentCommit
                                  ? ` (${updateStatus.currentCommit})`
                                  : ''}
                              </span>
                            )}
                          </div>
                          <div
                            className={`text-[11px] ${
                              updateStatus?.stage === 'error'
                                ? 'text-[#EF4444]'
                                : updateStatus?.updateAvailable
                                ? 'text-[#FFD400]'
                                : 'text-zinc-400'
                            }`}
                          >
                            {updateStatus?.message ?? 'Checks automatically on launch & every 15m'}
                          </div>
                          {updateStatus?.updateAvailable && updateStatus.notes && (
                            <div className="text-[11px] text-zinc-400 mt-1 truncate max-w-md">
                              {updateStatus.notes.split('\n')[0]}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {updateStatus?.updateAvailable && (
                            <button
                              type="button"
                              disabled={installingUpdate}
                              onClick={handleInstallLauncherUpdate}
                              className="sky-btn h-8 px-3 rounded-lg bg-white hover:bg-neutral-200 text-xs font-bold text-black cursor-pointer disabled:opacity-60"
                            >
                              {installingUpdate
                                ? 'Updating...'
                                : updateStatus.stage === 'error'
                                ? 'Retry Update'
                                : 'Update & Restart'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={checkingUpdate || installingUpdate}
                            onClick={handleCheckLauncherUpdate}
                            className="sky-btn h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.12] text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 text-white ${checkingUpdate ? 'animate-spin' : ''}`}
                            />
                            <span>{checkingUpdate ? 'Checking...' : 'Check for Updates'}</span>
                          </button>
                        </div>
                      </div>
                      {(updateStatus?.stage === 'downloading' ||
                        updateStatus?.stage === 'installing') && (
                        <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                          <div
                            className="h-full bg-[#D71921] transition-[width] duration-150"
                            style={{
                              width: `${
                                updateStatus.stage === 'installing'
                                  ? 100
                                  : Math.max(4, updateStatus.progressPercent ?? 0)
                              }%`,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="sky-glass-panel rounded-xl border border-white/[0.12] p-4 flex items-center justify-between gap-4">
                    <div className="flex items-start gap-2.5">
                      <DiscordLogo className="w-4 h-4 text-zinc-300 mt-0.5 shrink-0" />
                      <div>
                        <div className="font-semibold text-white">Discord Rich Presence</div>
                        <div className="text-[11px] text-zinc-400">
                          Shows Sky Client and your active instance name on Discord
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-label="Toggle Discord Rich Presence"
                      aria-checked={draftSettings.discordRpcEnabled}
                      onClick={() =>
                        setDraftSettings({
                          ...draftSettings,
                          discordRpcEnabled: !draftSettings.discordRpcEnabled,
                        })
                      }
                      className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                        draftSettings.discordRpcEnabled ? 'bg-white' : 'bg-[#222222]'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full transition-transform ${
                          draftSettings.discordRpcEnabled ? 'translate-x-4 bg-black' : 'translate-x-0 bg-white'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="sky-glass-panel rounded-xl border border-white/[0.12] p-4 space-y-3">
                    <div>
                      <label className="font-semibold text-white block mb-1.5">JVM Arguments</label>
                      <input
                        type="text"
                        value={draftSettings.jvmArgs}
                        onChange={(e) =>
                          setDraftSettings({ ...draftSettings, jvmArgs: e.target.value })
                        }
                        className="w-full h-9 px-3 rounded-lg bg-black border border-white/[0.12] font-mono text-[11px] text-zinc-200 focus:outline-none focus:border-white/[0.25]"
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
          className="md:hidden h-15 px-2 shrink-0 sky-glass-shell border-t border-white/[0.12] grid grid-cols-5 items-center gap-1 z-20"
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
                className={`sky-liquid-rail-btn h-11 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                  active ? 'sky-liquid-rail-btn-active' : ''
                }`}
              >
                <Icon className="w-4 h-4 relative z-10" />
                <span className="truncate max-w-full px-0.5 relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Create New Profile Modal (Sky Client vs Vanilla + All Versions up to 26.3) */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateInstance}
            className="sky-glass-modal sky-modal-enter w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-white/[0.12] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Create New Profile</h3>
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
                  className="w-full h-9 px-3 rounded-lg bg-black border border-white/[0.12] text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.25]"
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
                        ? 'bg-white/[0.1] border-white/[0.28] text-white'
                        : 'bg-[#0A0A0A] border-white/[0.12] text-zinc-400 hover:border-white/[0.18]'
                    }`}
                  >
                    <div className="font-semibold text-xs text-white">Add Sky Client</div>
                    <div className="text-[11px] text-zinc-400 mt-1 leading-snug">
                      Sky Client + Sodium, Lithium, FerriteCore, ImmediatelyFast &amp; Fabric API
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIncludeSkyClient(false)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      !includeSkyClient
                        ? 'bg-white/[0.1] border-white/[0.28] text-white'
                        : 'bg-[#0A0A0A] border-white/[0.12] text-zinc-400 hover:border-white/[0.18]'
                    }`}
                  >
                    <div className="font-semibold text-xs text-white">Keep Vanilla</div>
                    <div className="text-[11px] text-zinc-400 mt-1 leading-snug">
                      Clean Fabric profile with only Sodium &amp; Fabric API
                    </div>
                  </button>
                </div>
                {includeSkyClient && /^(\d+)\./.test(newInstanceVersion) && Number(newInstanceVersion.split('.')[0]) >= 26 && (
                  <p className="text-[11px] text-[#FFD400]/90 bg-[#FFD400]/[0.06] border border-[#FFD400]/20 rounded-lg px-2.5 py-1.5 leading-snug">
                    Minecraft {newInstanceVersion} automatically fetches the native <span className="font-semibold">Sky Client 26.x</span> build (never the 1.21.x jar) and launches cleanly with Fabric and performance mods.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-medium text-zinc-300">
                    Minecraft Version (1.7.10 – 26.3)
                  </label>
                  <span className="font-semibold text-[#FFD400]">{newInstanceVersion}</span>
                </div>
                <input
                  type="text"
                  value={versionFilter}
                  onChange={(e) => setVersionFilter(e.target.value)}
                  placeholder="Filter version (e.g. 26.3, 1.21, 1.8.9)..."
                  className="w-full h-8 px-3 rounded-lg bg-black border border-white/[0.12] text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.25]"
                />
                <div className="max-h-36 overflow-y-auto rounded-lg bg-[#0A0A0A] border border-white/[0.12] p-1.5 grid grid-cols-4 gap-1">
                  {filteredVersions.map((ver) => {
                    const selected = newInstanceVersion === ver;
                    return (
                      <button
                        key={ver}
                        type="button"
                        onClick={() => setNewInstanceVersion(ver)}
                        className={`h-7 rounded text-[11px] font-medium tabular-nums cursor-pointer transition-colors ${
                          selected
                            ? 'bg-white text-black font-bold'
                            : 'bg-white/[0.05] text-zinc-300 hover:bg-white/[0.12]'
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
                className="sky-btn h-9 px-4 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="sky-btn h-9 px-4 rounded-lg bg-white hover:bg-neutral-200 border border-white text-xs font-bold text-black cursor-pointer"
              >
                Create Profile
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Account Switcher Modal — Offline Account & Microsoft Login */}
      {accountModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4">
          <div className="sky-glass-modal sky-modal-enter w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-white/[0.12] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Minecraft Account</h3>
              <button
                type="button"
                onClick={() => {
                  stopPolling();
                  setDeviceCode(null);
                  setAuthLoading(false);
                  setAuthError(null);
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
                          ? 'bg-white/[0.1] border-white/[0.25]'
                          : 'bg-[#0A0A0A] border-white/[0.12]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectAccount(acc.id)}
                        className="flex items-center gap-2.5 flex-1 text-left cursor-pointer min-w-0"
                      >
                        <PlayerAvatar
                          username={acc.username}
                          uuid={acc.accountType === 'msa' ? acc.uuid : undefined}
                          size={24}
                          refreshNonce={skinRefreshNonce}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-semibold text-white truncate">
                              {acc.username}
                            </span>
                            {(() => {
                              const role = getSkyRole(acc);
                              const label = getSkyRoleLabel(role, false);
                              return label ? (
                                <span
                                  className={`px-1.5 py-0.5 rounded-[4px] text-[10px] font-bold leading-none shrink-0 ${getSkyRoleBadgeClass(role)}`}
                                >
                                  {label}
                                </span>
                              ) : null;
                            })()}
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
                        className="p-1.5 text-zinc-500 hover:text-[#EF4444] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Auth Mode Switcher: Offline Account vs Microsoft Account */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-black border border-white/[0.12]">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('offline');
                  setAuthError(null);
                }}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  authTab === 'offline'
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Offline Account</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('microsoft');
                  setAuthError(null);
                }}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  authTab === 'microsoft'
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Microsoft Sign In</span>
              </button>
            </div>

            {authError && (
              <div className="px-3 py-2.5 rounded-lg bg-[#EF4444]/12 border border-[#EF4444]/40 text-xs text-red-200 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-[#D71921] shrink-0 mt-0.5" />
                <span className="break-words leading-relaxed flex-1">{authError}</span>
                <button
                  type="button"
                  onClick={() => setAuthError(null)}
                  className="text-[#EF4444] hover:text-white cursor-pointer shrink-0"
                  aria-label="Dismiss error"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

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
                    className="w-full h-9 px-3 rounded-lg bg-black border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.25]"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="sky-btn h-9 px-4 rounded-lg bg-white hover:bg-neutral-200 border border-white text-xs font-bold text-black cursor-pointer whitespace-nowrap"
                  >
                    Use Offline Account
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-2.5">
                {deviceCode ? (
                  <div className="p-3.5 rounded-lg bg-black border border-white/[0.12] space-y-3">
                    <div className="text-xs text-zinc-300 leading-relaxed">
                      Open{' '}
                      {isTauriRuntime() ? (
                        <button
                          type="button"
                          onClick={() => handleOpenMsLink(deviceCode.verificationUri)}
                          className="text-white underline cursor-pointer break-all"
                        >
                          {deviceCode.verificationUri}
                        </button>
                      ) : (
                        <a
                          href={deviceCode.verificationUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-white underline break-all"
                        >
                          {deviceCode.verificationUri}
                        </a>
                      )}{' '}
                      and enter this code:
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-lg font-bold tracking-widest text-white select-all">
                        {deviceCode.userCode}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleCopyCode}
                          className="sky-btn h-8 px-2.5 rounded-md bg-[#181818] hover:bg-[#222222] border border-white/[0.14] text-xs text-zinc-200 flex items-center gap-1 cursor-pointer"
                        >
                          {copiedCode ? (
                            <Check className="w-3.5 h-3.5 text-[#FFD400]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedCode ? 'Copied' : 'Code'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyLink}
                          className="sky-btn h-8 px-2.5 rounded-md bg-[#181818] hover:bg-[#222222] border border-white/[0.14] text-xs text-zinc-200 flex items-center gap-1 cursor-pointer"
                        >
                          {copiedLink ? (
                            <Check className="w-3.5 h-3.5 text-[#FFD400]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedLink ? 'Copied' : 'Link'}</span>
                        </button>
                        {isTauriRuntime() ? (
                          <button
                            type="button"
                            onClick={() => handleOpenMsLink(deviceCode.verificationUri)}
                            className="sky-btn h-8 px-2.5 rounded-md bg-white hover:bg-neutral-200 border border-white text-xs font-bold text-black flex items-center gap-1 cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Open</span>
                          </button>
                        ) : (
                          <a
                            href={deviceCode.verificationUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="sky-btn h-8 px-2.5 rounded-md bg-white hover:bg-neutral-200 border border-white text-xs font-bold text-black flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Open</span>
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                      <span className="flex items-center gap-2">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Waiting for Microsoft authorization...</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          stopPolling();
                          setDeviceCode(null);
                          setAuthLoading(false);
                        }}
                        className="text-zinc-400 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={handleStartMsLogin}
                    className="sky-btn w-full h-9 rounded-lg bg-white hover:bg-neutral-200 border border-white text-xs font-bold text-black flex items-center justify-center gap-2 cursor-pointer"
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

            {/* Shortcut to dedicated Skin & Cape section */}
            <button
              type="button"
              onClick={() => {
                setAccountModalOpen(false);
                setSection('skins');
              }}
              className="sky-btn w-full px-3.5 py-2.5 rounded-xl bg-[#111111] hover:bg-[#181818] border border-white/[0.12] hover:border-[#FFD400]/60 flex items-center justify-between gap-2 text-xs cursor-pointer"
            >
              <span className="flex items-center gap-2 font-semibold text-white">
                <Shirt className="w-3.5 h-3.5 text-[#FFD400]" />
                <span>Manage Skins &amp; Capes</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
            </button>
          </div>
        </div>
      )}

      {/* Profile Screenshot Lightbox Modal */}
      {activeScreenshot && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
          onClick={() => setActiveScreenshot(null)}
        >
          <div
            className="sky-glass-modal sky-modal-enter w-full max-w-4xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/[0.14]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-black">
              <img
                src={activeScreenshot.dataUrl}
                alt={activeScreenshot.fileName}
                className="w-full max-h-[70vh] object-contain mx-auto"
              />
              <button
                type="button"
                aria-label="Close screenshot"
                onClick={() => setActiveScreenshot(null)}
                className="sky-btn absolute top-3 right-3 w-8 h-8 rounded-lg bg-black/65 border border-white/[0.14] flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-3 border-t border-white/[0.12] text-xs">
              <span className="font-medium text-zinc-200 truncate">{activeScreenshot.fileName}</span>
              <button
                type="button"
                onClick={() => handleDeleteScreenshot(viewedInstance.id, activeScreenshot.fileName)}
                className="sky-btn h-8 px-3 rounded-lg bg-red-500/20 hover:bg-red-500/35 border border-[#EF4444]/40 text-red-200 font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Showcase Screenshot Lightbox Modal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="sky-glass-modal sky-modal-enter w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/[0.14]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-black">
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
                className="sky-btn absolute top-3 right-3 w-8 h-8 rounded-lg bg-black/65 border border-white/[0.14] flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.12]">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#FFD400]">
                  {lightboxItem.kicker}
                </div>
                <h3 className="text-base font-bold text-white mt-0.5">{lightboxItem.title}</h3>
                <p className="text-xs text-zinc-400 mt-1">{lightboxItem.caption}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  className="sky-btn h-9 px-4 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] text-xs font-medium text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Crash Report & Auto-Fix Modal */}
      {crashReport && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
          onClick={() => {
            if (!fixingCrash) setCrashReport(null);
          }}
        >
          <div
            className="sky-glass-modal sky-modal-enter w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/[0.14]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/[0.12] flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#D71921]/20 border border-[#D71921]/40 flex items-center justify-center text-[#EF4444] shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono text-zinc-400">
                    {crashReport.instanceName} · MC {crashReport.mcVersion} · exit {crashReport.exitCode}
                  </div>
                  <h3 className="text-base font-bold text-white mt-0.5 truncate">
                    {crashReport.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close crash report"
                disabled={fixingCrash}
                onClick={() => setCrashReport(null)}
                className="sky-btn w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] flex items-center justify-center text-zinc-300 cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <p className="text-zinc-300 leading-relaxed">{crashReport.summary}</p>

              {crashFixNotice && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#10B981]/12 border border-[#10B981]/35 text-[#6EE7B7] flex items-center gap-2">
                  {fixingCrash ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <Check className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{crashFixNotice}</span>
                </div>
              )}

              {crashFixError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#D71921]/15 border border-[#EF4444]/40 text-red-200">
                  Auto-fix failed: {crashFixError}
                </div>
              )}

              <pre className="p-3.5 rounded-xl bg-black border border-white/[0.12] text-[11px] font-mono text-zinc-300 whitespace-pre-wrap break-words max-h-56 overflow-y-auto leading-relaxed">
                {crashReport.snippet}
              </pre>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCrashError}
                    className="sky-btn h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedCrashError ? (
                      <Check className="w-3.5 h-3.5 text-[#FFD400]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedCrashError ? 'Copied' : 'Copy Error'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void invokeCommand('open_instance_folder', {
                        instanceId: crashReport.instanceId,
                      });
                    }}
                    className="sky-btn h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Open Folder</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={fixingCrash}
                    onClick={() => setCrashReport(null)}
                    className="sky-btn h-9 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-zinc-200 cursor-pointer disabled:opacity-50"
                  >
                    Close
                  </button>
                  {crashReport.canAutoFix && (
                    <button
                      type="button"
                      disabled={fixingCrash}
                      onClick={() => {
                        void handleApplyCrashFix(crashReport, false);
                      }}
                      className="sky-btn h-9 px-4 rounded-lg bg-[#00C853] hover:bg-[#00E676] text-xs font-bold text-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {fixingCrash ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Shield className="w-3.5 h-3.5" />
                      )}
                      <span>{crashReport.fixLabel || 'Fix & Relaunch'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Import Modpack — Ask whether to include Sky Client */}
      {pendingImport && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
          onClick={() => {
            if (!importingPack && !importingPrism) setPendingImport(null);
          }}
        >
          <div
            className="sky-glass-modal sky-modal-enter w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/[0.14]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/[0.12] flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <img
                  src="/sky-crest.png?v=3"
                  alt="Sky Client"
                  className="w-9 h-9 rounded-xl bg-black border border-white/[0.12] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-mono text-[#FFD400]">
                    {pendingImport.source === 'mrpack' ? 'Modrinth .mrpack' : 'Prism Launcher .zip'}
                  </div>
                  <h3 className="text-base font-bold text-white mt-0.5">
                    Use Sky Client with this modpack?
                  </h3>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cancel import"
                disabled={importingPack || importingPrism}
                onClick={() => setPendingImport(null)}
                className="sky-btn w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] flex items-center justify-center text-zinc-300 cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-medium text-zinc-400">
                  Instance Name
                </label>
                <input
                  type="text"
                  value={pendingImport.name}
                  disabled={importingPack || importingPrism}
                  onChange={(e) =>
                    setPendingImport({ ...pendingImport, name: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-black border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.25] disabled:opacity-60"
                />
                <div className="text-[11px] text-zinc-500 truncate">
                  File: {pendingImport.file.name}
                </div>
              </div>

              <p className="text-zinc-300 leading-relaxed">
                Choose whether to add <span className="font-semibold text-white">Sky Client</span>{' '}
                (HUD modules, Keystrokes, Freelook, Zoom &amp; clean tweaks) to this imported
                profile, or keep only the modpack&apos;s own mods.
              </p>

              {(importingPack || importingPrism) && (
                <div className="px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-zinc-200 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>Importing modpack archive...</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={importingPack || importingPrism}
                  onClick={() => void handleConfirmPendingImport(false)}
                  className="sky-btn h-9 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-zinc-100 cursor-pointer disabled:opacity-50"
                >
                  No, modpack only
                </button>
                <button
                  type="button"
                  disabled={importingPack || importingPrism}
                  onClick={() => void handleConfirmPendingImport(true)}
                  className="sky-btn h-9 px-4 rounded-lg bg-[#00C853] hover:bg-[#00E676] text-xs font-bold text-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {importingPack || importingPrism ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>Yes, use Sky Client</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {pendingDeleteInstance && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
          onClick={() => setPendingDeleteInstance(null)}
        >
          <div
            className="sky-glass-modal w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/[0.14] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/[0.1] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 flex items-center justify-center text-[#EF4444]">
                  <Trash2 className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-bold text-white">Delete Instance</h3>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPendingDeleteInstance(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-zinc-300 leading-relaxed">
                Are you sure you want to delete{' '}
                <span className="font-semibold text-white">{pendingDeleteInstance.name}</span>{' '}
                (Minecraft {pendingDeleteInstance.mcVersion})? This will remove the instance and its local files.
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingDeleteInstance(null)}
                  className="sky-btn h-9 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-zinc-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteInstance(pendingDeleteInstance.id)}
                  className="sky-btn h-9 px-4 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Instance</span>
                </button>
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
