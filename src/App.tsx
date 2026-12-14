import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Laptop,
  Maximize2,
  Monitor,
  Package,
  Search,
  Terminal,
  X,
} from 'lucide-react';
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
  category: PreviewCategory;
  title: string;
  subtitle: string;
  src?: string;
  launcherView?: 'home' | 'discover' | 'instances';
}

const PREVIEW_ITEMS: PreviewItem[] = [
  {
    id: 'launcher-home',
    category: 'launcher',
    launcherView: 'home',
    title: 'Sky Launcher — Home & Launch',
    subtitle: 'Instant profile launcher with Microsoft & Offline accounts and live Modrinth stack status.',
  },
  {
    id: 'launcher-discover',
    category: 'launcher',
    launcherView: 'discover',
    title: 'Sky Launcher — Modrinth Browser',
    subtitle: 'Infinite-scroll Modrinth catalog for Fabric mods, resource packs, and shader packs.',
  },
  {
    id: 'launcher-instances',
    category: 'launcher',
    launcherView: 'instances',
    title: 'Sky Launcher — Profiles & Running Status',
    subtitle: 'Create Sky Client or clean Vanilla profiles across Minecraft versions up to 26.3.',
  },
  {
    id: 'ingame-menu',
    category: 'ingame',
    src: '/assets/aistudio/image_f30790e8_clean.png',
    title: 'In-Game — Modular Client Menu',
    subtitle: 'Category filters, instant search, Default profile, and per-module settings.',
  },
  {
    id: 'ingame-hud-editor',
    category: 'ingame',
    src: '/assets/aistudio/image_f309348d.png',
    title: 'In-Game — Drag & Drop HUD Editor',
    subtitle: 'Snap-grid layout customization for Keystrokes, FPS, Ping, Potion Effects, and Armor Status.',
  },
  {
    id: 'ingame-hitboxes',
    category: 'ingame',
    src: '/assets/aistudio/image_8884be0d.png',
    title: 'In-Game — Clean Entity Hitboxes',
    subtitle: 'Crisp custom-colored Gizmo hitboxes with distracting eye lines disabled by default.',
  },
];

function ScaledLauncherFrame({ view }: { view: 'home' | 'discover' | 'instances' }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.32);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setScale(width / 1040);
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="relative w-full aspect-[16/10] bg-[#16181D] overflow-hidden">
      <iframe
        src={`/launcher.html?embed=1&view=${view}`}
        title={`Sky Launcher ${view} preview`}
        loading="lazy"
        tabIndex={-1}
        style={{
          width: 1040,
          height: 650,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
        className="border-0 pointer-events-none select-none"
      />
    </div>
  );
}

interface ReleaseAssets {
  tagName: string | null;
  windowsExe: string | null;
  windowsMsi: string | null;
  linuxAppImage: string | null;
  linuxDeb: string | null;
}

const FAQS = [
  {
    q: 'What is included in Sky Launcher?',
    a: 'Sky Launcher is a lightweight desktop launcher for Windows and Linux built specifically around Sky Client. It supports Microsoft sign-in and Offline accounts, Fabric profiles from 1.7.10 up to 26.3, and direct infinite-scroll Modrinth installation for mods, resource packs, and shaders.',
  },
  {
    q: 'Is Sky Client allowed on Hypixel, MinemenClub, and public SMP servers?',
    a: 'Yes, 100%. Sky Client is strictly a client-side visual, HUD, and quality-of-life mod. It gives no unfair movement advantages, automation, or packets that violate server rules.',
  },
  {
    q: 'Does it work alongside Sodium, Lithium, and Iris Shaders?',
    a: 'Yes. Sky Client has been engineered and tested specifically to run seamlessly with Sodium, Lithium, FerriteCore, ImmediatelyFast, and Iris Shaders without custom OpenGL state corruptions or render crashes.',
  },
  {
    q: 'How do I open the HUD Editor in-game, and can I change the keybind?',
    a: 'Press Right Shift in-game to open the HUD Editor canvas. If you prefer another key (like Right Ctrl, Backtick, or a side mouse button like Mouse 4/5), open the Sky Client Menu, head to the Settings tab, and click the HUD Editor / Menu Keybind button to bind any key or mouse button.',
  },
  {
    q: 'How does the Screenshot Copy feature work?',
    a: 'Whenever you take a screenshot (F2), Sky Client automatically appends an interactive [Copy] button to the chat message. Clicking it immediately copies the raw PNG image directly to your OS clipboard (tested on Windows, macOS, and Linux wl-copy/xclip) so you can paste it straight into Discord.',
  },
];

const NAV_LINKS = [
  { id: 'overview', label: 'Overview' },
  { id: 'gallery', label: 'Preview' },
  { id: 'modules', label: 'Modules' },
  { id: 'install', label: 'Installation' },
  { id: 'faq', label: 'FAQ' },
];

export default function App() {
  const [previewFilter, setPreviewFilter] = useState<'all' | PreviewCategory>('all');
  const [activeShotIndex, setActiveShotIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [releaseAssets, setReleaseAssets] = useState<ReleaseAssets | null>(null);
  const [tableFilter, setTableFilter] = useState<'ALL' | ModuleCategory>('ALL');
  const [tableQuery, setTableQuery] = useState('');
  const [activeInstallTab, setActiveInstallTab] = useState<'launcher' | 'modrinth' | 'prism' | 'vanilla'>('launcher');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const totalScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (totalScroll > 0) {
        setScrollProgress((window.scrollY / totalScroll) * 100);
      }
      setShowScrollTop(window.scrollY > 320);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!downloadModalOpen || releaseAssets) return;
    fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { tag_name?: string; assets?: Array<{ name: string; browser_download_url: string }> } | null) => {
        if (!data?.assets) {
          setReleaseAssets({
            tagName: null,
            windowsExe: null,
            windowsMsi: null,
            linuxAppImage: null,
            linuxDeb: null,
          });
          return;
        }
        const assets = data.assets;
        setReleaseAssets({
          tagName: data.tag_name ?? null,
          windowsExe: assets.find((a) => a.name.endsWith('.exe'))?.browser_download_url ?? null,
          windowsMsi: assets.find((a) => a.name.endsWith('.msi'))?.browser_download_url ?? null,
          linuxAppImage: assets.find((a) => a.name.endsWith('.AppImage'))?.browser_download_url ?? null,
          linuxDeb: assets.find((a) => a.name.endsWith('.deb'))?.browser_download_url ?? null,
        });
      })
      .catch(() => {
        setReleaseAssets({
          tagName: null,
          windowsExe: null,
          windowsMsi: null,
          linuxAppImage: null,
          linuxDeb: null,
        });
      });
  }, [downloadModalOpen, releaseAssets]);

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
    if (!downloadModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDownloadModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [downloadModalOpen]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const filteredCatalog = useMemo(() => {
    const q = tableQuery.trim().toLowerCase();
    return INITIAL_MODULES.filter((m) => {
      if (tableFilter !== 'ALL' && m.category !== tableFilter) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q);
    });
  }, [tableFilter, tableQuery]);

  const activeShot = PREVIEW_ITEMS[activeShotIndex];
  const fallbackReleaseOrActions = releaseAssets?.tagName ? GITHUB_RELEASES_URL : GITHUB_ACTIONS_URL;

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] selection:bg-[#00AF5C]/30 selection:text-white">
      {/* Scroll Progress Indicator */}
      <div
        className="fixed top-0 left-0 right-0 h-[2px] origin-left bg-[#00AF5C] z-50 pointer-events-none transition-all duration-75"
        style={{ width: `${scrollProgress}%` }}
        aria-hidden="true"
      />

      {/* Floating Header */}
      <header className="sticky top-4 sm:top-6 z-40 px-4 sm:px-6 pointer-events-none">
        <div
          className="max-w-[980px] mx-auto pointer-events-auto h-14 sm:h-16 px-4 sm:px-5 rounded-2xl backdrop-blur-xl flex items-center justify-between gap-4 border border-white/10 bg-[#090C12]/90 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.6)] transition-colors duration-200"
        >
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              scrollTo('overview');
            }}
            className="inline-flex items-center gap-2.5 font-display text-[15px] sm:text-[17px] font-semibold tracking-tight text-[var(--color-ink)] whitespace-nowrap shrink-0 group"
          >
            <img
              src="/icon.png"
              alt="Sky Client Crest"
              className="w-7 h-7 rounded-lg object-cover border border-white/15 shadow-sm group-hover:border-[#00AF5C] transition-colors"
            />
            <span className="font-bold">Sky Client</span>
          </a>

          <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollTo(item.id);
                }}
                className="px-3 py-1.5 rounded-lg text-[13.5px] font-medium text-[var(--color-secondary)] hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setDownloadModalOpen(true)}
              className="btn-primary !min-h-[36px] !px-3.5 !text-xs group"
              title="Download Sky Launcher for Windows & Linux"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-[980px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-20 space-y-16">
        {/* HERO SECTION (#overview) */}
        <section id="overview" className="space-y-8">
          {/* Centered Logo & Title Block */}
          <div className="flex flex-col items-center text-center space-y-4 pt-2">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden border border-white/15 p-1.5 bg-[#0E131E] shadow-2xl">
              <img
                src="/icon.png"
                alt="Sky Client official crest"
                className="w-full h-full rounded-2xl object-cover"
              />
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[var(--color-ink)]">
              Sky Client
            </h1>
          </div>

          {/* Value Proposition Statement */}
          <div className="space-y-3 text-center max-w-[700px] mx-auto">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--color-ink)] leading-snug">
              Lightweight. Event-driven. Zero bloat.
            </h2>
            <p className="text-sm sm:text-base text-[var(--color-secondary)] leading-relaxed">
              Launch effortlessly with Sky Launcher on Windows &amp; Linux or drop the standalone Sky Client Fabric mod directly into your mods folder.
            </p>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setDownloadModalOpen(true)}
              className="btn-primary group"
            >
              <Download className="w-4 h-4" />
              <span>Download Launcher</span>
            </button>
            <a
              href={MODRINTH_MOD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-modrinth group"
            >
              <ModrinthIcon className="w-4 h-4" />
              <span>Sky Client Mod</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80 group-hover:opacity-100 transition-opacity" />
            </a>
          </div>
        </section>

        {/* PREVIEW GALLERY (#gallery) — Launcher + In-Game */}
        <section id="gallery" className="space-y-5 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-baseline gap-3">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-ink)]">
                Preview
              </h2>
              <span className="font-mono text-xs text-[#00AF5C] hidden sm:inline">
                Click any card to expand
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0E131E] border border-white/10">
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
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-white/15 text-white font-semibold'
                          : 'text-[var(--color-secondary)] hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <a
                href="/launcher"
                className="px-3 py-1.5 rounded-xl bg-[#0E131E] hover:bg-[#141B2A] border border-white/10 text-xs font-medium text-sky-300 hover:text-sky-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Laptop className="w-3.5 h-3.5" />
                <span>Open Interactive Preview</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                  className="client-card client-card-interactive overflow-hidden text-left group cursor-pointer flex flex-col"
                >
                  <div className="relative aspect-[16/10] bg-[#05070B] overflow-hidden border-b border-white/10">
                    {shot.category === 'launcher' && shot.launcherView ? (
                      <ScaledLauncherFrame view={shot.launcherView} />
                    ) : (
                      <img
                        src={shot.src}
                        alt={shot.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    )}
                    <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-black/75 border border-white/15 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Maximize2 className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <div className="p-3.5 space-y-1 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-[var(--color-ink)] group-hover:text-white transition-colors truncate">
                        {shot.title}
                      </h3>
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${
                          shot.category === 'launcher'
                            ? 'text-sky-300 bg-sky-500/10 border-sky-400/25'
                            : 'text-[#1BD96A] bg-[#00AF5C]/10 border-[#00AF5C]/25'
                        }`}
                      >
                        {shot.category === 'launcher' ? 'Launcher' : 'In-Game'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-secondary)] leading-relaxed">
                      {shot.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* MODULE CATALOG SECTION (#modules) */}
        <section id="modules" className="space-y-6 pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-ink)]">
              Module Catalog
            </h2>
            <span className="font-mono text-xs text-[var(--color-quiet)]">
              {filteredCatalog.length} of {INITIAL_MODULES.length} Modules
            </span>
          </div>

          {/* Filter Bar & Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0E131E] border border-white/10">
              {(['ALL', 'HUD', 'PVP', 'VISUALS', 'PERF', 'GENERAL'] as const).map((cat) => {
                const active = tableFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setTableFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-white/15 text-white font-semibold border border-white/15 shadow-sm'
                        : 'text-[var(--color-secondary)] hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="relative flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-quiet)]" />
              <input
                type="text"
                placeholder="Search modules..."
                value={tableQuery}
                onChange={(e) => setTableQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl text-xs bg-[#0E131E] border border-white/10 text-[var(--color-ink)] placeholder-[var(--color-quiet)] focus:outline-none focus:border-[#00AF5C] transition-colors"
              />
            </div>
          </div>

          {/* Module List Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredCatalog.map((m) => {
              const keybindOpt = m.options.find((o) => o.id === 'keybind' || o.type === 'keybind');
              const keybindValue = typeof keybindOpt?.value === 'string' && keybindOpt.value !== 'NONE' ? keybindOpt.value : null;

              return (
                <div
                  key={m.id}
                  className="client-card client-card-interactive p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--color-ink)]">{m.name}</span>
                      <span className="font-mono text-[10px] text-[var(--color-quiet)] px-1.5 py-0.5 rounded bg-white/5 border border-white/10">
                        {m.category}
                      </span>
                    </div>
                    {keybindValue && (
                      <span className="font-mono text-[10px] font-semibold text-emerald-400 px-1.5 py-0.5 rounded bg-[#00AF5C]/10 border border-[#00AF5C]/30">
                        [{keybindValue}]
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--color-secondary)] leading-relaxed">
                    {m.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* INSTALLATION SECTION (#install) */}
        <section id="install" className="space-y-6 pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-ink)]">
              Installation Guide
            </h2>
            <span className="font-mono text-xs text-[var(--color-quiet)]">
              Sky Launcher · Fabric Loader 0.15+
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0E131E] border border-white/10">
            {(
              [
                { id: 'launcher', label: 'Sky Launcher' },
                { id: 'modrinth', label: 'Modrinth App' },
                { id: 'prism', label: 'Prism Launcher' },
                { id: 'vanilla', label: 'Vanilla Mods Folder' },
              ] as const
            ).map((tab) => {
              const active = activeInstallTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveInstallTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#00AF5C] text-[#051A0E] font-bold shadow-sm'
                      : 'text-[var(--color-secondary)] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="client-card p-5 space-y-4">
            {activeInstallTab === 'launcher' && (
              <div className="space-y-3 text-xs sm:text-sm text-[var(--color-secondary)]">
                <p>
                  <strong className="text-[var(--color-ink)]">1.</strong> Download <strong className="text-white">Sky Launcher</strong> for Windows (.exe / .msi) or Linux (.AppImage / .deb).
                </p>
                <p>
                  <strong className="text-[var(--color-ink)]">2.</strong> Sign in with Microsoft or add an Offline account, then pick any Minecraft version up to <code className="font-mono text-sky-300">26.3</code>.
                </p>
                <p>
                  <strong className="text-[var(--color-ink)]">3.</strong> Click <strong className="text-white">Launch</strong> — Sky Launcher automatically configures Fabric, optimization mods, and Sky Client.
                </p>
              </div>
            )}

            {activeInstallTab === 'modrinth' && (
              <div className="space-y-3 text-xs sm:text-sm text-[var(--color-secondary)]">
                <p>
                  <strong className="text-[var(--color-ink)]">1.</strong> Open the Modrinth App and create or select your Fabric profile.
                </p>
                <p>
                  <strong className="text-[var(--color-ink)]">2.</strong> Search for <code className="font-mono text-[#1BD96A]">Sky Client</code> or visit{' '}
                  <a
                    href={MODRINTH_MOD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#1BD96A] underline hover:text-[#00C668]"
                  >
                    {MODRINTH_MOD_URL}
                  </a>{' '}
                  to install with 1-click.
                </p>
                <p>
                  <strong className="text-[var(--color-ink)]">3.</strong> Launch Minecraft. Press <code className="font-mono text-[var(--color-ink)]">Right Shift</code> in-game to configure your HUD layout.
                </p>
              </div>
            )}

            {activeInstallTab === 'prism' && (
              <div className="space-y-3 text-xs sm:text-sm text-[var(--color-secondary)]">
                <p>
                  <strong className="text-[var(--color-ink)]">1.</strong> Create or open a Minecraft Fabric instance with Fabric Loader (0.15+).
                </p>
                <p>
                  <strong className="text-[var(--color-ink)]">2.</strong> Click <span className="text-[var(--color-ink)] font-mono">Edit Instance &gt; Mods &gt; Add</span> and select the Sky Client mod JAR.
                </p>
                <p>
                  <strong className="text-[var(--color-ink)]">3.</strong> Launch the game. Press <code className="font-mono text-[var(--color-ink)]">Right Shift</code> in-game to customize your HUD layout.
                </p>
              </div>
            )}

            {activeInstallTab === 'vanilla' && (
              <div className="space-y-3 text-xs sm:text-sm text-[var(--color-secondary)]">
                <p>
                  <strong className="text-[var(--color-ink)]">1.</strong> Install the official Fabric Loader from fabricmc.net for your target version.
                </p>
                <p>
                  <strong className="text-[var(--color-ink)]">2.</strong> Open your <code className="font-mono text-[var(--color-ink)]">.minecraft/mods</code> folder (Windows: <code className="font-mono text-neutral-400">%appdata%/.minecraft/mods</code>; Linux: <code className="font-mono text-neutral-400">~/.minecraft/mods</code>).
                </p>
                <p>
                  <strong className="text-[var(--color-ink)]">3.</strong> Drop the universal Sky Client JAR and <code className="font-mono text-[var(--color-ink)]">fabric-api.jar</code> directly into the mods folder.
                </p>
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setDownloadModalOpen(true)}
                className="btn-primary !min-h-[38px] !text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Launcher</span>
              </button>
              <a
                href={MODRINTH_MOD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-modrinth !min-h-[38px] !text-xs"
              >
                <ModrinthIcon className="w-3.5 h-3.5" />
                <span>Sky Client Mod</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={downloadVerifiedJar}
                className="btn-secondary !min-h-[38px] !text-xs"
              >
                <Package className="w-3.5 h-3.5" />
                <span>Mod JAR</span>
              </button>
            </div>
          </div>
        </section>

        {/* FAQ SECTION (#faq) */}
        <section id="faq" className="space-y-6 pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-ink)]">
              Frequently Asked Questions
            </h2>
            <span className="font-mono text-xs text-[var(--color-quiet)]">
              Launcher, Safety &amp; Performance
            </span>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div
                  key={faq.q}
                  className="client-card overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="font-display text-sm sm:text-base font-semibold text-[var(--color-ink)]">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[var(--color-quiet)] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-white' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 sm:px-5 sm:pb-5 text-xs sm:text-sm text-[var(--color-secondary)] leading-relaxed border-t border-white/10 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* QUIET EDITORIAL FOOTER */}
        <footer className="pt-8 border-t border-white/10 flex items-center justify-center text-xs text-[var(--color-quiet)] font-mono">
          <span>Sky Client</span>
        </footer>
      </main>

      {/* Download Sky Launcher Modal (Windows & Linux) */}
      {downloadModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setDownloadModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#0E131E] border border-white/15 p-5 sm:p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-white">
                  Download Sky Launcher
                </h3>
                <p className="text-xs text-[var(--color-secondary)]">
                  Choose your operating system installer for Windows or Linux.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDownloadModalOpen(false)}
                aria-label="Close download modal"
                className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Windows card */}
              <div className="rounded-xl bg-[#090C12] border border-white/10 p-4 space-y-3 flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-white font-display font-bold text-sm">
                    <Monitor className="w-4 h-4 text-sky-400" />
                    <span>Windows</span>
                  </div>
                  <p className="text-[11px] text-[var(--color-secondary)]">
                    Windows 10 / 11 (x64) · NSIS `.exe` &amp; `.msi`
                  </p>
                </div>
                <div className="space-y-2">
                  <a
                    href={releaseAssets?.windowsExe ?? fallbackReleaseOrActions}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary w-full !min-h-[36px] !text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{releaseAssets?.windowsExe ? 'Download .exe' : 'Get Windows Build'}</span>
                  </a>
                  {releaseAssets?.windowsMsi && (
                    <a
                      href={releaseAssets.windowsMsi}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-center text-[11px] font-mono text-sky-300 hover:underline"
                    >
                      Download .msi installer
                    </a>
                  )}
                </div>
              </div>

              {/* Linux card */}
              <div className="rounded-xl bg-[#090C12] border border-white/10 p-4 space-y-3 flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-white font-display font-bold text-sm">
                    <Terminal className="w-4 h-4 text-[#1BD96A]" />
                    <span>Linux</span>
                  </div>
                  <p className="text-[11px] text-[var(--color-secondary)]">
                    Ubuntu / Debian / Arch · `.AppImage` &amp; `.deb`
                  </p>
                </div>
                <div className="space-y-2">
                  <a
                    href={releaseAssets?.linuxAppImage ?? fallbackReleaseOrActions}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-modrinth w-full !min-h-[36px] !text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{releaseAssets?.linuxAppImage ? 'Download .AppImage' : 'Get Linux Build'}</span>
                  </a>
                  {releaseAssets?.linuxDeb && (
                    <a
                      href={releaseAssets.linuxDeb}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-center text-[11px] font-mono text-[#1BD96A] hover:underline"
                    >
                      Download .deb package
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
              <a
                href="/launcher.html"
                className="inline-flex items-center gap-1.5 text-sky-300 hover:text-sky-200 font-medium"
              >
                <Laptop className="w-3.5 h-3.5" />
                <span>Open Interactive Launcher Preview</span>
              </a>
              <a
                href={GITHUB_ACTIONS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--color-secondary)] hover:text-white font-mono"
              >
                <span>GitHub Builds</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal for Full-Resolution Preview Inspection */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative max-w-5xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 text-white">
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold">{activeShot.title}</h3>
                <p className="text-xs text-slate-400">{activeShot.subtitle}</p>
              </div>
              <div className="flex items-center gap-2">
                {activeShot.category === 'launcher' && activeShot.launcherView && (
                  <a
                    href={`/launcher.html?view=${activeShot.launcherView}`}
                    className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5"
                  >
                    <span>Open Full View</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Close preview"
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-black shadow-2xl">
              {activeShot.category === 'launcher' && activeShot.launcherView ? (
                <iframe
                  src={`/launcher.html?embed=1&view=${activeShot.launcherView}`}
                  title={activeShot.title}
                  className="w-full aspect-[16/10] max-h-[80vh] border-0 bg-[#080A0F]"
                />
              ) : (
                <img
                  src={activeShot.src}
                  alt={activeShot.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto object-contain max-h-[80vh]"
                />
              )}
              <button
                type="button"
                aria-label="Previous preview"
                onClick={() =>
                  setActiveShotIndex((i) => (i - 1 + PREVIEW_ITEMS.length) % PREVIEW_ITEMS.length)
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-black/70 hover:bg-black/95 border border-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Next preview"
                onClick={() => setActiveShotIndex((i) => (i + 1) % PREVIEW_ITEMS.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-black/70 hover:bg-black/95 border border-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Back-To-Top Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => scrollTo('overview')}
          aria-label="Back to top"
          className="fixed bottom-5 right-5 z-40 w-10 h-10 rounded-xl flex items-center justify-center bg-[#0E131E] border border-white/15 text-white hover:bg-[#141B2A] transition-all cursor-pointer shadow-lg hover:-translate-y-0.5"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
