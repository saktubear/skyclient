import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Maximize2,
  Menu,
  Monitor,
  Package,
  Plus,
  Search,
  Terminal,
  X,
} from 'lucide-react';
import { ArchitecturalFooter } from './components/ArchitecturalFooter';
import { RevealSection } from './components/RevealSection';
import { smoothScrollToId } from './utils/smoothScroll';
import {
  EMBEDDED_JAR_BASE64,
  EMBEDDED_JAR_FILENAME,
  EMBEDDED_JAR_SIZE,
} from './data/embeddedModJar';
import { INITIAL_MODULES, ModuleCategory } from './data/skyClientData';

const GITHUB_REPO = 'saktubear/skyclient';
const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases/latest`;
const GITHUB_ACTIONS_URL = `https://github.com/${GITHUB_REPO}/actions/workflows/build-launcher.yml`;
const MODRINTH_MOD_URL = 'https://modrinth.com/mod/sky-client';

type DetectedOS = 'windows' | 'linux' | 'other';

function detectClientOS(): DetectedOS {
  if (typeof navigator === 'undefined') return 'other';
  const navWithUAData = navigator as Navigator & {
    userAgentData?: { platform?: string };
  };
  const platform = (
    navWithUAData.userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent ||
    ''
  ).toLowerCase();
  if (platform.includes('win')) return 'windows';
  if (!platform.includes('android') && (platform.includes('linux') || platform.includes('x11'))) {
    return 'linux';
  }
  return 'other';
}

function ModrinthIcon({ className = 'w-4 h-4' }: { className?: string }) {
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

function isValidZipBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 22) return false;
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
    return false;
  }
  const searchStart = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= searchStart; i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
      return true;
    }
  }
  return false;
}

function decodeEmbeddedJar(): Uint8Array {
  const bin = atob(EMBEDDED_JAR_BASE64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function downloadVerifiedJar() {
  let bytes: Uint8Array | null = null;
  try {
    const res = await fetch('/downloads/' + EMBEDDED_JAR_FILENAME, { cache: 'no-store' });
    if (res.ok) {
      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.length === EMBEDDED_JAR_SIZE && isValidZipBytes(buf)) {
        bytes = buf;
      }
    }
  } catch {
    // Fallback to verified embedded bytes
  }
  if (!bytes) {
    bytes = decodeEmbeddedJar();
  }
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/java-archive' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = EMBEDDED_JAR_FILENAME;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

type PreviewCategory = 'launcher' | 'ingame';

interface PreviewItem {
  id: string;
  index: string;
  category: PreviewCategory;
  title: string;
  tag: string;
  src: string;
}

const PREVIEW_ITEMS: PreviewItem[] = [
  {
    id: 'launcher-home',
    index: '01',
    category: 'launcher',
    src: '/assets/aistudio/Screenshot_from_2026-12-15_22-08-11_eb479516.png',
    title: 'Launcher Home',
    tag: '3D Skin & Launch',
  },
  {
    id: 'launcher-profiles',
    index: '02',
    category: 'launcher',
    src: '/assets/aistudio/Screensshot_from_2026-12-15_22-06-05_3f164484.png',
    title: 'Profiles',
    tag: 'Fabric & .mrpack',
  },
  {
    id: 'launcher-discover',
    index: '03',
    category: 'launcher',
    src: '/assets/aistudio/Screenshot_from_2026-12-15_22-06-23_2b68db68.png',
    title: 'Discover Modrinth',
    tag: 'Mods & Shaders',
  },
  {
    id: 'ingame-menu',
    index: '04',
    category: 'ingame',
    src: '/assets/aistudio/image_f30790e8_clean.png',
    title: 'Client Menu',
    tag: 'Module Search',
  },
  {
    id: 'ingame-hud-editor',
    index: '05',
    category: 'ingame',
    src: '/assets/aistudio/image_f309348d.png',
    title: 'HUD Layout',
    tag: 'Snap-Grid Drag',
  },
  {
    id: 'ingame-hitboxes',
    index: '06',
    category: 'ingame',
    src: '/assets/aistudio/image_8884be0d.png',
    title: 'Entity Hitboxes',
    tag: 'Custom Outlines',
  },
];

const COMPACT_SUMMARY: Record<string, string> = {
  fps: '250ms cached FPS',
  cps: 'LMB & RMB CPS',
  ping: 'Server latency ms',
  coordinates: 'XYZ & Nether coords',
  armor: 'Armor durability',
  potions: 'Active buff timers',
  keystrokes: 'Live WASD & Sprint',
  compass: 'Cardinal heading tape',
  reach: 'Melee hit distance',
  combo: 'Hit streak counter',
  health: 'Numeric HP & absorption',
  hunger: 'Saturation indicator',
  clock: '12h / 24h & world time',
  memory: 'JVM heap readout',
  biome: 'Current biome tag',
  freelook: '360° camera orbit',
  zoom: 'Scroll optical zoom',
  toggle_sprint: 'Auto-sprint toggle',
  toggle_sneak: 'Crouch toggle',
  crosshair: 'Custom shapes & spread',
  fullbright: 'Lightmap boost',
  hitboxes: 'Custom entity boxes',
  damage_tint: 'Screen tilt & vignette',
  low_health: 'Low-HP edge warning',
  potion_alert: 'Expiring buff alerts',
  performance_mode: 'Trim shadows & FX',
  unfocused_fps: 'Background FPS cap',
  scoreboard_pos: 'Move or hide sidebar',
  chat_pos: 'Chat offset & scale',
  time_changer: 'Visual time & weather',
  screenshot: 'In-chat [Copy] PNG',
  client_theme: 'Menu key & grid snap',
};

interface ReleaseAssets {
  tagName: string | null;
  windowsExe: string | null;
  windowsMsi: string | null;
  linuxAppImage: string | null;
  linuxDeb: string | null;
}

const FAQS = [
  {
    q: 'What does Sky Launcher include?',
    a: 'Microsoft/offline login, isolated Fabric profiles across versions, .mrpack import, and built-in Modrinth installs.',
  },
  {
    q: 'Is Sky Client server-safe?',
    a: 'Yes — purely client-side HUD, visual, and QoL modules with zero combat or packet tweaks.',
  },
  {
    q: 'Does it work with Sodium & Iris?',
    a: 'Yes, runs alongside Sodium, Lithium, FerriteCore, ImmediatelyFast, and Iris Shaders.',
  },
  {
    q: 'How do I open the client menu or copy screenshots?',
    a: 'Press Right Shift in-game for the menu, and click [Copy] in chat after pressing F2.',
  },
];

const NAV_LINKS = [
  { id: 'overview', label: 'Overview' },
  { id: 'gallery', label: 'Showcase' },
  { id: 'modules', label: 'Modules' },
  { id: 'install', label: 'Install' },
];

const INSTALL_METHODS = [
  {
    id: 'launcher' as const,
    step: '01',
    label: 'Sky Launcher',
    summary: 'Desktop app',
    steps: [
      'Download .exe / .msi (Windows) or .AppImage / .deb (Linux).',
      'Sign in and pick any Minecraft version.',
      'Click Launch — Fabric and Sky Client load automatically.',
    ],
  },
  {
    id: 'modrinth' as const,
    step: '02',
    label: 'Modrinth App',
    summary: 'One-click install',
    steps: [
      'Open or create a Fabric profile in Modrinth App.',
      'Install Sky Client from the Modrinth page.',
      'Press Right Shift in-game to customize.',
    ],
  },
  {
    id: 'prism' as const,
    step: '03',
    label: 'Prism Launcher',
    summary: 'Drop-in JAR',
    steps: [
      'Select a Fabric Loader instance in Prism.',
      'Edit Instance > Mods > Add Sky Client JAR.',
      'Launch and press Right Shift in-game.',
    ],
  },
  {
    id: 'vanilla' as const,
    step: '04',
    label: 'Manual Mods',
    summary: 'Standard Fabric',
    steps: [
      'Install Fabric Loader from fabricmc.net.',
      'Open your .minecraft/mods folder.',
      'Drop Sky Client JAR next to fabric-api.jar.',
    ],
  },
];

export default function App() {
  const [previewFilter, setPreviewFilter] = useState<'all' | PreviewCategory>('all');
  const [activeShotIndex, setActiveShotIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('overview');
  const [isScrolled, setIsScrolled] = useState(false);
  const [releaseAssets, setReleaseAssets] = useState<ReleaseAssets>({
    tagName: '1.0.15',
    windowsExe:
      'https://github.com/saktubear/skyclient/releases/download/latest/Sky.Launcher_1.0.15_x64-setup.exe',
    windowsMsi: null,
    linuxAppImage:
      'https://github.com/saktubear/skyclient/releases/download/latest/Sky.Launcher_1.0.15_amd64.AppImage',
    linuxDeb:
      'https://github.com/saktubear/skyclient/releases/download/latest/Sky.Launcher_1.0.15_amd64.deb',
  });
  const [tableFilter, setTableFilter] = useState<'ALL' | ModuleCategory>('ALL');
  const [defaultOnly, setDefaultOnly] = useState(false);
  const [tableQuery, setTableQuery] = useState('');
  const [activeInstallTab, setActiveInstallTab] = useState<'launcher' | 'modrinth' | 'prism' | 'vanilla'>('launcher');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [copiedPath, setCopiedPath] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [detectedOS] = useState<DetectedOS>(() => detectClientOS());
  const [osMenuOpen, setOsMenuOpen] = useState(false);

  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const osMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let rafId: number | null = null;
    let prevScrolled = window.scrollY > 18;
    let prevShowTop = window.scrollY > 360;
    setIsScrolled(prevScrolled);
    setShowScrollTop(prevShowTop);

    const updateFrame = () => {
      rafId = null;
      const y = window.scrollY;
      const totalScroll = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = totalScroll > 0 ? Math.min(1, Math.max(0, y / totalScroll)) : 0;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }

      const nextScrolled = y > 18;
      if (nextScrolled !== prevScrolled) {
        prevScrolled = nextScrolled;
        setIsScrolled(nextScrolled);
      }

      const nextShowTop = y > 360;
      if (nextShowTop !== prevShowTop) {
        prevShowTop = nextShowTop;
        setShowScrollTop(nextShowTop);
      }
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(updateFrame);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    updateFrame();

    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    const sectionIds = NAV_LINKS.map((n) => n.id);
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: '-28% 0px -56% 0px', threshold: 0.02 }
    );

    for (const el of elements) {
      observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadInstallers = async () => {
      let localManifest: Partial<ReleaseAssets> | null = null;
      try {
        const localRes = await fetch('/downloads/installers.json', { cache: 'no-store' });
        if (localRes.ok && localRes.headers.get('content-type')?.includes('application/json')) {
          localManifest = (await localRes.json()) as Partial<ReleaseAssets>;
        }
      } catch {
        // Optional local manifest not configured
      }

      let ghAssets: ReleaseAssets | null = null;
      try {
        const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`);
        if (res.ok) {
          const data = (await res.json()) as {
            tag_name?: string;
            name?: string;
            assets?: Array<{ name: string; browser_download_url: string }>;
          };
          const assets = data.assets ?? [];
          const verMatch = data.name?.match(/(\d+\.\d+\.\d+)/)?.[1];
          ghAssets = {
            tagName: verMatch ?? data.tag_name ?? null,
            windowsExe: assets.find((a) => a.name.endsWith('.exe'))?.browser_download_url ?? null,
            windowsMsi: assets.find((a) => a.name.endsWith('.msi'))?.browser_download_url ?? null,
            linuxAppImage: assets.find((a) => a.name.endsWith('.AppImage'))?.browser_download_url ?? null,
            linuxDeb: assets.find((a) => a.name.endsWith('.deb'))?.browser_download_url ?? null,
          };
        }
      } catch {
        // Ignore network errors and keep verified fallback URLs
      }

      if (!cancelled) {
        setReleaseAssets((prev) => ({
          tagName: localManifest?.tagName ?? ghAssets?.tagName ?? prev.tagName,
          windowsExe: localManifest?.windowsExe ?? ghAssets?.windowsExe ?? prev.windowsExe,
          windowsMsi: localManifest?.windowsMsi ?? ghAssets?.windowsMsi ?? prev.windowsMsi,
          linuxAppImage: localManifest?.linuxAppImage ?? ghAssets?.linuxAppImage ?? prev.linuxAppImage,
          linuxDeb: localManifest?.linuxDeb ?? ghAssets?.linuxDeb ?? prev.linuxDeb,
        }));
      }
    };

    void loadInstallers();
    return () => {
      cancelled = true;
    };
  }, []);

  const visiblePreviews = useMemo(() => {
    if (previewFilter === 'all') return PREVIEW_ITEMS;
    return PREVIEW_ITEMS.filter((item) => item.category === previewFilter);
  }, [previewFilter]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      else if (e.key === 'ArrowRight') setActiveShotIndex((i) => (i + 1) % PREVIEW_ITEMS.length);
      else if (e.key === 'ArrowLeft') setActiveShotIndex((i) => (i - 1 + PREVIEW_ITEMS.length) % PREVIEW_ITEMS.length);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  useEffect(() => {
    if (!downloadModalOpen && !mobileMenuOpen && !osMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDownloadModalOpen(false);
        setMobileMenuOpen(false);
        setOsMenuOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (osMenuOpen && osMenuRef.current && !osMenuRef.current.contains(e.target as Node)) {
        setOsMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onMouseDown);
    };
  }, [downloadModalOpen, mobileMenuOpen, osMenuOpen]);

  const scrollTo = (id: string) => {
    setMobileMenuOpen(false);
    smoothScrollToId(id);
  };

  const filteredCatalog = useMemo(() => {
    const q = tableQuery.trim().toLowerCase();
    return INITIAL_MODULES.filter((m) => {
      if (tableFilter !== 'ALL' && m.category !== tableFilter) return false;
      if (defaultOnly && !m.enabled) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        (COMPACT_SUMMARY[m.id] ?? m.description).toLowerCase().includes(q)
      );
    });
  }, [tableFilter, defaultOnly, tableQuery]);

  const copyModsPath = () => {
    const pathText = detectedOS === 'windows' ? '%appdata%\\.minecraft\\mods' : '~/.minecraft/mods';
    navigator.clipboard?.writeText(pathText).catch(() => {});
    setCopiedPath(true);
    setTimeout(() => setCopiedPath(false), 1800);
  };

  const activeShot = PREVIEW_ITEMS[activeShotIndex];
  const fallbackReleaseOrActions = releaseAssets?.tagName ? GITHUB_RELEASES_URL : GITHUB_ACTIONS_URL;
  const currentInstallMethod =
    INSTALL_METHODS.find((m) => m.id === activeInstallTab) ?? INSTALL_METHODS[0];

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Top Reading Progress Line */}
      <div
        ref={progressBarRef}
        className="fixed top-0 left-0 right-0 h-[2px] origin-left bg-[#FACC15] z-50 pointer-events-none"
        style={{ transform: 'scaleX(0)' }}
        aria-hidden="true"
      />

      {/* Centered Parenthesis Top Bar */}
      <header
        className={`sticky top-0 z-40 oled-topbar ${
          isScrolled ? 'oled-topbar-scrolled' : ''
        }`}
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark & Crest */}
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              scrollTo('overview');
            }}
            className="inline-flex items-center gap-2.5 font-display text-[19px] font-extrabold tracking-[-0.03em] text-white whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] rounded-md"
          >
            <span className="p-0.5 rounded-full border border-[#FACC15]/80 bg-black shrink-0">
              <img
                src="/sky-crest.png?v=2"
                alt=""
                aria-hidden="true"
                className="w-6 h-6 rounded-full object-cover"
              />
            </span>
            <span>
              Sky Client<span className="text-[#EF4444]">.</span>
            </span>
          </a>

          {/* Zone 2: Centered Nav with ( Active ) Parentheses */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollTo(item.id);
                  }}
                  className={`py-2 text-[13.5px] tracking-[-0.01em] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FACC15] ${
                    isActive
                      ? 'text-[#FACC15] font-semibold'
                      : 'text-zinc-400 font-medium hover:text-white'
                  }`}
                >
                  {isActive ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="text-[#EF4444] font-normal">(</span>
                      <span>{item.label}</span>
                      <span className="text-[#EF4444] font-normal">)</span>
                    </span>
                  ) : (
                    item.label
                  )}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDownloadModalOpen(true)}
              className="btn-red !min-h-[38px] !px-4 !text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
              title="Download Sky Launcher for Windows & Linux"
            >
              <span>Download</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-10 h-10 rounded-lg bg-[#09090C] border border-white/15 flex items-center justify-center text-white hover:bg-[#14141A] transition-colors duration-150 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-dashed border-white/12 bg-[#09090C] px-4 py-3 grid grid-cols-2 gap-2"
          >
            {NAV_LINKS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollTo(item.id);
                  }}
                  className={`px-3 py-2.5 rounded-lg text-xs font-medium text-center border transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#FACC15] text-black border-[#EAB308] font-bold'
                      : 'bg-[#121217] text-zinc-300 border-white/10 hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        )}
      </header>

      {/* Main Content Container */}
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-24 space-y-24">
        {/* EXPRESSIVE 3-COLUMN CENTERPIECE HERO (#overview) */}
        <section id="overview" className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center pt-2 sm:pt-6">
          {/* Left Column: Headline, Dashed Arrow, CTAs & Big Stat */}
          <div className="lg:col-span-4 space-y-6">
            <div className="space-y-1">
              <p className="font-script text-3xl sm:text-4xl text-[#FACC15] leading-none">
                Meet
              </p>
              <h1 className="font-display text-[clamp(2.9rem,5vw,4.25rem)] font-extrabold tracking-[-0.035em] leading-[1.02] text-white text-balance">
                Sky Client<span className="text-[#EF4444]">.</span>
              </h1>
            </div>

            {/* Sweeping Dashed Arrow Toward Center Emblem */}
            <div className="hidden lg:block py-1" aria-hidden="true">
              <svg
                width="210"
                height="62"
                viewBox="0 0 210 62"
                fill="none"
                className="text-[#EF4444]"
              >
                <path
                  d="M196 14C144 -6 112 52 54 52C26 52 16 32 16 14"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                />
                <path
                  d="M9 21L16 12L23 21"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* Primary CTA Row */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* OS Auto-Detected Split Primary CTA + Arrow Menu */}
              <div ref={osMenuRef} className="relative inline-flex">
                <div className="btn-yellow-split">
                  {detectedOS === 'windows' ? (
                    <a
                      href={releaseAssets.windowsExe ?? fallbackReleaseOrActions}
                      target={releaseAssets.windowsExe?.startsWith('/') ? undefined : '_blank'}
                      rel={releaseAssets.windowsExe?.startsWith('/') ? undefined : 'noopener noreferrer'}
                      download={releaseAssets.windowsExe?.startsWith('/') ? true : undefined}
                      className="inline-flex items-center gap-2 px-4 font-display text-[13px] font-bold tracking-[-0.015em] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-black"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>Download (.exe)</span>
                    </a>
                  ) : detectedOS === 'linux' ? (
                    <a
                      href={releaseAssets.linuxAppImage ?? fallbackReleaseOrActions}
                      target={releaseAssets.linuxAppImage?.startsWith('/') ? undefined : '_blank'}
                      rel={releaseAssets.linuxAppImage?.startsWith('/') ? undefined : 'noopener noreferrer'}
                      download={releaseAssets.linuxAppImage?.startsWith('/') ? true : undefined}
                      className="inline-flex items-center gap-2 px-4 font-display text-[13px] font-bold tracking-[-0.015em] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-black"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>Download (.AppImage)</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDownloadModalOpen(true)}
                      className="inline-flex items-center gap-2 px-4 font-display text-[13px] font-bold tracking-[-0.015em] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-black"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>Download</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setOsMenuOpen((open) => !open)}
                    aria-label="Choose other OS versions and installer formats"
                    aria-expanded={osMenuOpen}
                    aria-haspopup="menu"
                    title="Other OS versions (.exe, .msi, .AppImage, .deb, .jar)"
                    className="inline-flex items-center justify-center px-2.5 border-l border-black/20 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-black"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-150 ${
                        osMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {osMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Other OS versions and formats"
                    className="absolute left-0 top-[calc(100%+8px)] z-30 w-72 rounded-2xl bg-[#09090C] border border-white/20 p-2 space-y-1"
                  >
                    <div className="px-2.5 py-1.5 flex items-center justify-between text-[11px] font-mono text-zinc-500 border-b border-dashed border-white/12">
                      <span>Windows</span>
                      {detectedOS === 'windows' && (
                        <span className="text-[#FACC15] font-semibold">Detected</span>
                      )}
                    </div>
                    <a
                      role="menuitem"
                      href={releaseAssets.windowsExe ?? fallbackReleaseOrActions}
                      target={releaseAssets.windowsExe?.startsWith('/') ? undefined : '_blank'}
                      rel={releaseAssets.windowsExe?.startsWith('/') ? undefined : 'noopener noreferrer'}
                      download={releaseAssets.windowsExe?.startsWith('/') ? true : undefined}
                      onClick={() => setOsMenuOpen(false)}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-zinc-100 hover:bg-[#14141A] transition-colors duration-150"
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <Monitor className="w-3.5 h-3.5 text-[#FACC15]" />
                        Windows Installer
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400">.exe</span>
                    </a>
                    <a
                      role="menuitem"
                      href={releaseAssets.windowsMsi ?? fallbackReleaseOrActions}
                      target={releaseAssets.windowsMsi?.startsWith('/') ? undefined : '_blank'}
                      rel={releaseAssets.windowsMsi?.startsWith('/') ? undefined : 'noopener noreferrer'}
                      download={releaseAssets.windowsMsi?.startsWith('/') ? true : undefined}
                      onClick={() => setOsMenuOpen(false)}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-zinc-100 hover:bg-[#14141A] transition-colors duration-150"
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <Monitor className="w-3.5 h-3.5 text-[#FACC15]" />
                        Windows Enterprise MSI
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400">.msi</span>
                    </a>

                    <div className="px-2.5 pt-2 pb-1.5 flex items-center justify-between text-[11px] font-mono text-zinc-500 border-b border-dashed border-white/12">
                      <span>Linux</span>
                      {detectedOS === 'linux' && (
                        <span className="text-[#00AF5C] font-semibold">Detected</span>
                      )}
                    </div>
                    <a
                      role="menuitem"
                      href={releaseAssets.linuxAppImage ?? fallbackReleaseOrActions}
                      target={releaseAssets.linuxAppImage?.startsWith('/') ? undefined : '_blank'}
                      rel={releaseAssets.linuxAppImage?.startsWith('/') ? undefined : 'noopener noreferrer'}
                      download={releaseAssets.linuxAppImage?.startsWith('/') ? true : undefined}
                      onClick={() => setOsMenuOpen(false)}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-zinc-100 hover:bg-[#14141A] transition-colors duration-150"
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <Terminal className="w-3.5 h-3.5 text-[#00AF5C]" />
                        Linux Portable
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400">.AppImage</span>
                    </a>
                    <a
                      role="menuitem"
                      href={releaseAssets.linuxDeb ?? fallbackReleaseOrActions}
                      target={releaseAssets.linuxDeb?.startsWith('/') ? undefined : '_blank'}
                      rel={releaseAssets.linuxDeb?.startsWith('/') ? undefined : 'noopener noreferrer'}
                      download={releaseAssets.linuxDeb?.startsWith('/') ? true : undefined}
                      onClick={() => setOsMenuOpen(false)}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-zinc-100 hover:bg-[#14141A] transition-colors duration-150"
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <Terminal className="w-3.5 h-3.5 text-[#00AF5C]" />
                        Debian / Ubuntu
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400">.deb</span>
                    </a>

                    <div className="pt-1 border-t border-dashed border-white/12">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOsMenuOpen(false);
                          void downloadVerifiedJar();
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-zinc-100 hover:bg-[#14141A] transition-colors duration-150 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 font-medium">
                          <Package className="w-3.5 h-3.5 text-[#EF4444]" />
                          Fabric Mod Only
                        </span>
                        <span className="font-mono text-[11px] text-zinc-400">.jar</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <a
                href={MODRINTH_MOD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-modrinth-crisp !px-4 !text-[13px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00AF5C]"
              >
                <ModrinthIcon className="w-4 h-4" />
                <span>Modrinth</span>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-80" />
              </a>
            </div>

            {/* Bottom-Left Big Stat Lockup */}
            <div className="pt-4 flex items-center gap-8">
              <div className="flex items-center gap-3">
                <span className="font-display text-4xl font-extrabold text-[#FACC15] tabular-nums tracking-[-0.03em]">
                  {INITIAL_MODULES.length}
                </span>
                <div className="font-mono text-[11px] text-zinc-400 leading-tight">
                  <p className="text-white font-semibold">Client</p>
                  <p>Modules</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="font-display text-4xl font-extrabold text-[#EF4444] tabular-nums tracking-[-0.03em]">
                  All
                </span>
                <div className="font-mono text-[11px] text-zinc-400 leading-tight">
                  <p className="text-white font-semibold">Fabric</p>
                  <p>Versions</p>
                </div>
              </div>
            </div>
          </div>

          {/* Center Column: Iconic Yellow-Ringed Circular Focal Stage */}
          <div className="lg:col-span-4 flex items-center justify-center py-4 lg:py-0">
            <div className="relative">
              {/* Offset Red Accent Ring */}
              <div
                className="absolute -inset-3 rounded-full border border-[#EF4444]/65 pointer-events-none translate-x-2 -translate-y-2"
                aria-hidden="true"
              />
              {/* Main Yellow-Ringed Circular Frame */}
              <button
                type="button"
                onClick={() => {
                  setActiveShotIndex(0);
                  setLightboxOpen(true);
                }}
                aria-label="Inspect Sky Client launcher preview"
                className="relative w-64 h-64 sm:w-76 sm:h-76 rounded-full border-[3px] border-[#FACC15] bg-black overflow-hidden flex items-center justify-center group cursor-pointer transition-transform duration-200 hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FACC15]"
              >
                <img
                  src="/sky-crest.png?v=2"
                  alt="Sky Client emblem"
                  decoding="async"
                  className="w-full h-full rounded-full object-contain p-3.5 sm:p-4 group-hover:scale-105 transition-transform duration-300"
                />
              </button>
              {/* Small Accent Nodes on Ring */}
              <span
                className="absolute top-5 right-5 w-3.5 h-3.5 rounded-full bg-[#EF4444] border-2 border-black pointer-events-none"
                aria-hidden="true"
              />
              <span
                className="absolute bottom-7 left-4 w-3 h-3 rounded-full bg-[#FACC15] border-2 border-black pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Right Column: Clean Typographic Section Index & Signature Sign-Off */}
          <div className="lg:col-span-4 flex flex-col justify-between gap-10 items-start lg:items-end">
            <div className="w-full max-w-[232px] space-y-2">
              <p className="font-mono text-[11px] font-semibold text-[#FACC15] lg:text-right pb-1">
                ( Explore )
              </p>
              <nav aria-label="Quick section jump" className="divide-y divide-dashed divide-white/12 border-y border-dashed border-white/12">
                {[
                  { num: '01', label: 'Visual Showcase', target: 'gallery' },
                  { num: '02', label: 'Client Modules', target: 'modules' },
                  { num: '03', label: 'Quick Install', target: 'install' },
                ].map((entry) => (
                  <button
                    key={entry.target}
                    type="button"
                    onClick={() => scrollTo(entry.target)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-[11px] font-bold text-[#EF4444] tabular-nums">
                        {entry.num}
                      </span>
                      <span className="font-display text-[13.5px] font-semibold text-zinc-200 group-hover:text-[#FACC15] transition-colors duration-150 truncate">
                        {entry.label}
                      </span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-[#FACC15] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-150 shrink-0" />
                  </button>
                ))}
              </nav>
            </div>

            <div className="lg:text-right leading-none pt-1">
              <p className="font-script text-3xl sm:text-4xl text-white">
                Simple
              </p>
              <p className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#EF4444] -mt-1">
                Fast<span className="text-[#FACC15]">.</span>
              </p>
            </div>
          </div>
        </section>

        {/* UNIFORM SHOWCASE GALLERY (#gallery) */}
        <RevealSection id="gallery" className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-dashed border-white/15 pb-5">
            <div className="space-y-1">
              <p className="font-mono text-xs font-bold text-[#EF4444]">
                ( 01 )
              </p>
              <h2 className="font-display text-[clamp(1.85rem,3.2vw,2.6rem)] font-extrabold tracking-[-0.03em] leading-[1.08] text-white">
                <span className="font-script text-[1.15em] font-bold text-[#FACC15] mr-2.5">
                  Visual
                </span>
                Showcase<span className="text-[#EF4444]">.</span>
              </h2>
            </div>

            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#09090C] border border-white/12 self-start sm:self-auto">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'launcher', label: 'Launcher' },
                  { id: 'ingame', label: 'In-Game' },
                ] as const
              ).map((tab) => {
                const active = previewFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPreviewFilter(tab.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold tracking-tight transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#FACC15] text-black'
                        : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    {active ? `( ${tab.label} )` : tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Uniform Equal-Size Screenshot Grid (Home Page Motif, Zero Colored Outlines) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visiblePreviews.map((shot) => {
              const globalIndex = PREVIEW_ITEMS.findIndex((item) => item.id === shot.id);
              return (
                <button
                  key={shot.id}
                  type="button"
                  onClick={() => {
                    setActiveShotIndex(globalIndex);
                    setLightboxOpen(true);
                  }}
                  className="oled-card oled-card-interactive overflow-hidden text-left group cursor-pointer flex flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
                >
                  <div className="p-2.5 pb-0">
                    <div className="relative aspect-[16/10] bg-black rounded-xl overflow-hidden border border-white/10">
                      <img
                        src={shot.src}
                        alt={shot.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-black/85 text-white group-hover:bg-[#FACC15] group-hover:text-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-150">
                        <Maximize2 className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>

                  <div className="px-4 py-3.5 mt-2 border-t border-dashed border-white/12 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display text-[15px] font-bold tracking-[-0.015em] text-white truncate">
                        {shot.title}
                        <span className="text-[#EF4444]">.</span>
                      </h3>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        {shot.tag}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#FACC15] shrink-0">
                      ( {shot.index} )
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </RevealSection>

        {/* MODULE DIRECTORY (#modules) */}
        <RevealSection id="modules" className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-dashed border-white/15 pb-5">
            <div className="space-y-1">
              <p className="font-mono text-xs font-bold text-[#FACC15]">
                ( 02 )
              </p>
              <h2 className="font-display text-[clamp(1.85rem,3.2vw,2.6rem)] font-extrabold tracking-[-0.03em] leading-[1.08] text-white">
                <span className="font-script text-[1.15em] font-bold text-[#EF4444] mr-2.5">
                  Client
                </span>
                Modules<span className="text-[#FACC15]">.</span>
              </h2>
            </div>

            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="text-[#FACC15] font-bold tabular-nums">{filteredCatalog.length}</span>
              <span className="text-zinc-500">/</span>
              <span className="text-zinc-400 tabular-nums">{INITIAL_MODULES.length}</span>
            </div>
          </div>

          {/* Filter Rail, Default Toggle & Search Input */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#09090C] border border-white/12">
                {(['ALL', 'HUD', 'PVP', 'VISUALS', 'PERF', 'GENERAL'] as const).map((cat) => {
                  const active = tableFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTableFilter(cat)}
                      className={`px-3 py-1.5 rounded-lg font-mono text-[11.5px] font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#FACC15] text-black'
                          : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
                      }`}
                    >
                      {active ? `( ${cat} )` : cat}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setDefaultOnly((prev) => !prev)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  defaultOnly
                    ? 'bg-[#DC2626] border-[#B91C1C] text-white'
                    : 'bg-[#09090C] border-white/15 text-zinc-400 hover:border-white/35 hover:text-white'
                }`}
              >
                {defaultOnly ? '( Default On )' : 'Default On'}
              </button>
            </div>

            <div className="relative flex-1 md:max-w-xs">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
              <input
                type="text"
                placeholder="Search modules..."
                value={tableQuery}
                onChange={(e) => setTableQuery(e.target.value)}
                className="w-full min-h-[40px] pl-10 pr-3 py-2 rounded-xl bg-[#09090C] border border-white/15 hover:border-white/30 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/50 transition-colors duration-150"
              />
            </div>
          </div>

          {/* 3-Column Compact Module Cards (Home Page Motif, Zero Colored Outlines) */}
          {filteredCatalog.length === 0 ? (
            <div className="oled-card p-8 text-center space-y-2">
              <p className="font-display text-sm font-bold text-white">
                No modules match &ldquo;{tableQuery}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setTableFilter('ALL');
                  setDefaultOnly(false);
                  setTableQuery('');
                }}
                className="btn-oled !min-h-[36px] !text-xs"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredCatalog.map((m, idx) => {
                const keybindOpt = m.options.find(
                  (o) => o.type === 'keybind' && typeof o.value === 'string' && o.value !== 'NONE'
                );
                const keybindValue =
                  typeof keybindOpt?.value === 'string' ? keybindOpt.value : null;
                const shortLine = COMPACT_SUMMARY[m.id] ?? m.description;
                const accentPeriodColor = idx % 2 === 0 ? 'text-[#FACC15]' : 'text-[#EF4444]';

                return (
                  <article
                    key={m.id}
                    className="oled-card oled-card-interactive px-4 py-3.5 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashed border-white/10">
                      <h3 className="font-display text-[15px] font-bold tracking-[-0.015em] text-white truncate">
                        {m.name}
                        <span className={accentPeriodColor}>.</span>
                      </h3>

                      {keybindValue && (
                        <span className="keycap-chip shrink-0" title="Default keybind">
                          {keybindValue}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-zinc-400 truncate">
                      {shortLine}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </RevealSection>

        {/* SPLIT INTERACTIVE SETUP (#install) */}
        <RevealSection id="install" className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-dashed border-white/15 pb-5">
            <div className="space-y-1">
              <p className="font-mono text-xs font-bold text-[#EF4444]">
                ( 03 )
              </p>
              <h2 className="font-display text-[clamp(1.85rem,3.2vw,2.6rem)] font-extrabold tracking-[-0.03em] leading-[1.08] text-white">
                <span className="font-script text-[1.15em] font-bold text-[#FACC15] mr-2.5">
                  Quick
                </span>
                Install<span className="text-[#EF4444]">.</span>
              </h2>
            </div>
            <span className="font-mono text-xs text-zinc-400">
              Click steps to check off
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Method Selector Column */}
            <div className="lg:col-span-4 flex flex-col gap-2.5">
              {INSTALL_METHODS.map((method) => {
                const active = activeInstallTab === method.id;
                return (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => setActiveInstallTab(method.id)}
                    className={`p-4 rounded-2xl text-left border transition-all duration-150 hover:-translate-y-0.5 cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] ${
                      active
                        ? 'bg-[#121217] border-white/35'
                        : 'bg-[#09090C] border-white/12 hover:bg-[#0E0E13] hover:border-white/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className={`font-mono text-[11px] font-bold ${active ? 'text-[#FACC15]' : 'text-zinc-500'}`}>
                        {active ? `( ${method.step} )` : method.step}
                      </p>
                      <p className="font-display text-sm font-bold tracking-[-0.015em] text-white mt-0.5">
                        {method.label}
                        <span className="text-[#EF4444]">.</span>
                      </p>
                      <p className="text-xs text-zinc-400 truncate">
                        {method.summary}
                      </p>
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                        active ? 'text-[#EF4444] translate-x-0.5' : 'text-zinc-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Active Instruction Checklist */}
            <div className="lg:col-span-8 oled-card p-6 sm:p-7 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-white/15 pb-3.5">
                  <div>
                    <p className="font-mono text-[11px] font-bold text-[#EF4444]">
                      ( Method {currentInstallMethod.step} )
                    </p>
                    <h3 className="font-display text-xl font-extrabold tracking-[-0.02em] text-white mt-0.5">
                      {currentInstallMethod.label}
                      <span className="text-[#FACC15]">.</span>
                    </h3>
                  </div>
                  <span className="text-xs font-medium text-zinc-400">
                    {currentInstallMethod.summary}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {currentInstallMethod.steps.map((stepText, idx) => {
                    const key = `${currentInstallMethod.id}-${idx}`;
                    const done = Boolean(checkedSteps[key]);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }))
                        }
                        className={`w-full text-left p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-colors duration-150 cursor-pointer ${
                          done
                            ? 'bg-[#14141A] border-white/30'
                            : 'bg-black border-white/10 hover:border-white/25'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-md font-mono text-xs font-bold flex items-center justify-center shrink-0 transition-colors duration-150 ${
                              done
                                ? 'bg-[#FACC15] text-black'
                                : 'bg-[#16161C] text-zinc-200'
                            }`}
                          >
                            {done ? <Check className="w-3.5 h-3.5" /> : `0${idx + 1}`}
                          </span>
                          <span
                            className={`text-sm leading-snug ${
                              done
                                ? 'line-through text-zinc-500'
                                : 'text-zinc-200'
                            }`}
                          >
                            {stepText}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeInstallTab === 'vanilla' && (
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-black border border-dashed border-white/15 text-xs">
                    <code className="text-zinc-400 truncate">
                      {detectedOS === 'windows' ? '%appdata%\\.minecraft\\mods' : '~/.minecraft/mods'}
                    </code>
                    <button
                      type="button"
                      onClick={copyModsPath}
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#FACC15] hover:underline cursor-pointer shrink-0"
                    >
                      {copiedPath ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedPath ? 'Copied' : 'Copy Path'}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-dashed border-white/15 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDownloadModalOpen(true)}
                  className="btn-yellow !min-h-[40px] !text-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Launcher</span>
                </button>
                <a
                  href={MODRINTH_MOD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-modrinth-crisp !min-h-[40px] !text-xs"
                >
                  <ModrinthIcon className="w-3.5 h-3.5" />
                  <span>Sky Client Mod</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={downloadVerifiedJar}
                  className="btn-oled !min-h-[40px] !text-xs"
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Direct Mod JAR</span>
                </button>
              </div>
            </div>
          </div>
        </RevealSection>

        {/* COMPACT INTERACTIVE FAQ (#faq) */}
        <RevealSection id="faq" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 space-y-1">
            <p className="font-mono text-xs font-bold text-[#FACC15]">
              ( 04 )
            </p>
            <h2 className="font-display text-[clamp(1.85rem,3vw,2.4rem)] font-extrabold tracking-[-0.03em] leading-[1.08] text-white">
              <span className="font-script text-[1.15em] font-bold text-[#EF4444] mr-2.5">
                Common
              </span>
              Questions<span className="text-[#FACC15]">.</span>
            </h2>
          </div>

          <div className="lg:col-span-8 oled-card divide-y divide-dashed divide-white/12 overflow-hidden">
            {FAQS.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-white/[0.03] transition-colors duration-150"
                  >
                    <span className="font-display text-sm sm:text-[15px] font-bold tracking-[-0.015em] text-white">
                      {faq.q}
                    </span>
                    <Plus
                      className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                        isOpen
                          ? 'rotate-45 text-[#EF4444]'
                          : 'text-[#FACC15]'
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-zinc-400 leading-relaxed">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </RevealSection>
      </main>

      {/* OLED Footer */}
      <ArchitecturalFooter
        onNavigate={scrollTo}
        onOpenDownload={() => setDownloadModalOpen(true)}
        modrinthUrl={MODRINTH_MOD_URL}
        releasesUrl={GITHUB_RELEASES_URL}
      />

      {/* Download Sky Launcher Modal (Windows & Linux) */}
      {downloadModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setDownloadModalOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-[#09090C] border border-white/18 p-6 sm:p-7 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-dashed border-white/15 pb-4">
              <div className="space-y-1">
                <p className="font-mono text-xs font-bold text-[#EF4444]">
                  ( Sky Launcher {releaseAssets.tagName ? `· v${releaseAssets.tagName}` : ''} )
                </p>
                <h3 className="font-display text-xl font-extrabold tracking-[-0.02em] text-white">
                  Download Installer<span className="text-[#FACC15]">.</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDownloadModalOpen(false)}
                aria-label="Close download modal"
                className="w-9 h-9 rounded-lg bg-[#14141A] hover:bg-[#1E1E26] border border-white/15 flex items-center justify-center text-white cursor-pointer transition-colors duration-150"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Windows Card */}
              <div className="rounded-xl bg-black border border-white/12 p-4 space-y-4 flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-white font-display font-bold text-sm">
                    <Monitor className="w-4 h-4 text-[#FACC15]" />
                    <span>Windows</span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Windows 10 / 11 (x64)
                  </p>
                </div>
                <div className="space-y-2">
                  <a
                    href={releaseAssets.windowsExe ?? fallbackReleaseOrActions}
                    target={releaseAssets.windowsExe?.startsWith('/') ? undefined : '_blank'}
                    rel={releaseAssets.windowsExe?.startsWith('/') ? undefined : 'noopener noreferrer'}
                    download={releaseAssets.windowsExe?.startsWith('/') ? true : undefined}
                    className="btn-yellow w-full !min-h-[40px] !text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .exe</span>
                  </a>
                  {releaseAssets.windowsMsi && (
                    <a
                      href={releaseAssets.windowsMsi}
                      target={releaseAssets.windowsMsi.startsWith('/') ? undefined : '_blank'}
                      rel={releaseAssets.windowsMsi.startsWith('/') ? undefined : 'noopener noreferrer'}
                      download={releaseAssets.windowsMsi.startsWith('/') ? true : undefined}
                      className="block text-center text-xs font-mono text-[#FACC15] hover:underline transition-colors duration-150 pt-1"
                    >
                      Download .msi
                    </a>
                  )}
                </div>
              </div>

              {/* Linux Card */}
              <div className="rounded-xl bg-black border border-white/12 p-4 space-y-4 flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-white font-display font-bold text-sm">
                    <Terminal className="w-4 h-4 text-[#00AF5C]" />
                    <span>Linux</span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Ubuntu / Debian / Arch
                  </p>
                </div>
                <div className="space-y-2">
                  <a
                    href={releaseAssets?.linuxAppImage ?? fallbackReleaseOrActions}
                    target={releaseAssets?.linuxAppImage?.startsWith('/') ? undefined : '_blank'}
                    rel={releaseAssets?.linuxAppImage?.startsWith('/') ? undefined : 'noopener noreferrer'}
                    download={releaseAssets?.linuxAppImage?.startsWith('/') ? true : undefined}
                    className="btn-modrinth-crisp w-full !min-h-[40px] !text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .AppImage</span>
                  </a>
                  <a
                    href={releaseAssets?.linuxDeb ?? fallbackReleaseOrActions}
                    target={releaseAssets?.linuxDeb?.startsWith('/') ? undefined : '_blank'}
                    rel={releaseAssets?.linuxDeb?.startsWith('/') ? undefined : 'noopener noreferrer'}
                    download={releaseAssets?.linuxDeb?.startsWith('/') ? true : undefined}
                    className="btn-oled w-full !min-h-[40px] !text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .deb</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-dashed border-white/12 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-zinc-400">
                Mod file only
              </span>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={downloadVerifiedJar}
                  className="font-semibold text-[#FACC15] hover:underline transition-colors duration-150 cursor-pointer"
                >
                  Download .jar
                </button>
                <a
                  href={GITHUB_ACTIONS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-zinc-400 hover:text-white transition-colors duration-150 font-mono"
                >
                  <span>GitHub Builds</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal for Full-Resolution Screenshot Inspection */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/92 flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative max-w-5xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 text-white">
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold tracking-tight">
                  {activeShot.title}<span className="text-[#EF4444]">.</span>
                </h3>
                <p className="text-xs text-zinc-400">{activeShot.tag}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close preview"
                className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white cursor-pointer shrink-0 transition-colors duration-150"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative rounded-2xl overflow-hidden border border-white/18 bg-black">
              <img
                src={activeShot.src}
                alt={activeShot.title}
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-auto object-contain max-h-[80vh]"
              />
              <button
                type="button"
                aria-label="Previous preview"
                onClick={() =>
                  setActiveShotIndex((i) => (i - 1 + PREVIEW_ITEMS.length) % PREVIEW_ITEMS.length)
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-black/80 hover:bg-[#FACC15] hover:text-black border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors duration-150"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Next preview"
                onClick={() => setActiveShotIndex((i) => (i + 1) % PREVIEW_ITEMS.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-black/80 hover:bg-[#FACC15] hover:text-black border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors duration-150"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tactile Back-To-Top Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => scrollTo('overview')}
          aria-label="Back to top"
          className="fixed bottom-5 right-5 z-40 w-10 h-10 rounded-lg bg-[#09090C] border border-white/20 hover:border-white/50 flex items-center justify-center text-white hover:-translate-y-0.5 transition-all duration-150 cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
