import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Maximize2,
  Menu,
  Monitor,
  Plus,
  Search,
  Terminal,
  X,
} from 'lucide-react';
import { ArchitecturalFooter } from './components/ArchitecturalFooter';
import { AmbientRainCanvas } from './components/AmbientRainCanvas';
import { CoolFeaturesPage } from './components/CoolFeaturesPage';
import { RevealSection } from './components/RevealSection';
import minecraftShaderBg from './assets/images/minecraft_valley_clean_1798101446948.webp';
import { smoothScrollToId } from './utils/smoothScroll';
import { trackPageView } from './utils/analytics';
import { INITIAL_MODULES, ModuleCategory } from './data/skyClientData';

const GITHUB_REPO = 'saktubear/skyclient';
const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases/latest`;
const GITHUB_ACTIONS_URL = `https://github.com/${GITHUB_REPO}/actions/workflows/build-launcher.yml`;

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

type PreviewCategory = 'launcher' | 'ingame';

interface PreviewItem {
  id: string;
  index: string;
  category: PreviewCategory;
  title: string;
  tag: string;
  src: string;
  alt: string;
  width: number;
  height: number;
}

const PREVIEW_ITEMS: PreviewItem[] = [
  {
    id: 'launcher-home',
    index: '01',
    category: 'launcher',
    src: '/images/sky-client-launcher-home.webp',
    title: 'Launcher Home',
    tag: 'Active Profile & Launch',
    alt: 'Sky Client Launcher home screen showing active Minecraft Fabric profile and launch controls',
    width: 1031,
    height: 669,
  },
  {
    id: 'launcher-profiles',
    index: '02',
    category: 'launcher',
    src: '/images/sky-client-launcher-profiles.webp',
    title: 'Profiles',
    tag: 'Prism .zip & .mrpack',
    alt: 'Sky Client Launcher profiles view with isolated Minecraft instances and Prism .zip and .mrpack import',
    width: 1036,
    height: 667,
  },
  {
    id: 'launcher-discover',
    index: '03',
    category: 'launcher',
    src: '/images/sky-client-launcher-discover.webp',
    title: 'Discover',
    tag: 'Mods, Packs & Shaders',
    alt: 'Sky Client Launcher discover browser for Fabric Minecraft mods, resource packs, and shaders',
    width: 1033,
    height: 670,
  },
  {
    id: 'ingame-hud',
    index: '04',
    category: 'ingame',
    src: '/images/sky-client-ingame-hud.webp',
    title: 'In-Game HUD',
    tag: '278 FPS · 4GB RAM low-end device',
    alt: 'Sky Client lightweight Minecraft PvP HUD running in-game on a 4GB RAM device',
    width: 1366,
    height: 768,
  },
  {
    id: 'ingame-menu',
    index: '05',
    category: 'ingame',
    src: '/images/sky-client-module-menu.webp?v=2',
    title: 'Client Menu',
    tag: 'Frosted Glass UI & Modules',
    alt: 'Sky Client in-game frosted teal-slate glass module menu showing enabled and disabled Fabric Minecraft modules and profiles',
    width: 1366,
    height: 768,
  },
  {
    id: 'ingame-hud-editor',
    index: '06',
    category: 'ingame',
    src: '/images/sky-client-hud-editor.webp',
    title: 'HUD Layout',
    tag: 'Snap-Grid Drag & Resize',
    alt: 'Sky Client snap-grid HUD layout editor for positioning and resizing Minecraft overlays',
    width: 1366,
    height: 768,
  },
];

const HOME_TITLE = 'Sky Client — Minecraft Launcher & Fabric Client';
const HOME_DESCRIPTION =
  'Download Sky Client, a lightweight Fabric Minecraft client and desktop launcher for Windows and Linux with 34 HUD, PvP, and visual modules.';
const FEATURES_TITLE = 'Cool Features — Sky Client Minecraft';
const FEATURES_DESCRIPTION =
  'Explore Sky Client standout Minecraft Fabric features including vanilla-style nametags, dye-tinted Shulker Box tooltips, and live Spotify overlay.';

const COMPACT_SUMMARY: Record<string, string> = {
  fps: '250ms cached FPS',
  cps: 'LMB & RMB CPS',
  ping: 'Server latency ms',
  coordinates: 'XYZ & Nether coords',
  armor: 'Armor, offhand & durability bar HUD',
  potions: 'Active buff timers',
  keystrokes: 'Live WASD & Sprint',
  compass: 'Cardinal heading tape',
  reach: 'Melee hit distance',
  combo: 'Hit streak counter',
  health: 'Numeric HP & absorption',
  saturation: 'Yellow drumstick saturation bar',
  clock: '12h / 24h & world time',
  memory: 'JVM heap readout',
  biome: 'Current biome tag',
  media_player: 'Spotify & Now Playing overlay',
  freelook: '360° camera orbit',
  zoom: 'Scroll optical zoom',
  toggle_sprint: 'Auto-sprint toggle',
  toggle_sneak: 'Crouch toggle',
  crosshair: 'Vanilla crosshair size & color',
  fullbright: 'Lightmap boost',
  hitboxes: 'Custom entity boxes',
  damage_tint: 'Screen tilt & vignette',
  nametags: 'Sky Client icon on vanilla tags',
  performance_mode: 'Lowers HUD & shadow load',
  unfocused_fps: 'Background FPS cap',
  scoreboard_pos: 'Move or hide sidebar',
  chat_pos: 'Chat offset & scale',
  time_changer: 'Visual time & weather',
  shulker_tooltips: 'Hold Shift 9×3 shulker preview',
  screenshot: 'In-chat [Copy] PNG',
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
    q: 'Which Minecraft versions are supported?',
    a: 'Sky Client natively supports Fabric 1.21.11 and 26.3, while Sky Launcher lets you create and play isolated Fabric profiles across versions with automatic Java management.',
  },
  {
    q: 'Can I get banned for using Sky Client on multiplayer servers?',
    a: 'No. Every module is strictly client-side HUD, visual, or quality-of-life (FPS, Keystrokes, Freelook, Zoom, Shulker previews, Waypoints) with zero combat advantages or packet modifications. Always check individual server rules for mods like Freelook.',
  },
  {
    q: 'How do I open the module menu or rearrange my HUD?',
    a: 'Press Right Shift in-game to open the Sky Client menu, toggle modules, tweak settings, or launch the snap-grid HUD editor to drag and scale elements freely.',
  },
  {
    q: 'Does Sky Client work with Sodium, Lithium, Iris, and FerriteCore?',
    a: 'Yes. Sky Client is built around Fabric and designed to run alongside Sodium, Lithium, FerriteCore, ImmediatelyFast, and Iris Shaders without rendering conflicts.',
  },
  {
    q: 'Can I import my existing Prism Launcher or Modrinth modpacks?',
    a: 'Yes. Sky Launcher supports importing both .mrpack files and Prism Launcher .zip instances, and lets you export profiles back to .mrpack anytime.',
  },
  {
    q: 'How do Microsoft login, offline accounts, and screenshots work?',
    a: 'Sign in with Microsoft OAuth for official servers and skin/cape management, or add an offline profile for local play. Press F2 in-game and click [Copy] in chat to copy screenshots straight to your clipboard.',
  },
];

const NAV_LINKS = [
  { id: 'overview', label: 'Overview' },
  { id: 'gallery', label: 'Showcase' },
  { id: 'modules', label: 'Modules' },
];

export default function App() {
  const [currentPage, setCurrentPage] = useState<'home' | 'features'>(() =>
    typeof window !== 'undefined' && window.location.hash === '#/features' ? 'features' : 'home'
  );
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
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [detectedOS] = useState<DetectedOS>(() => detectClientOS());
  const [osMenuOpen, setOsMenuOpen] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);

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
    const onHashChange = () => {
      setCurrentPage(window.location.hash === '#/features' ? 'features' : 'home');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const nextTitle = currentPage === 'features' ? FEATURES_TITLE : HOME_TITLE;
    const nextDesc = currentPage === 'features' ? FEATURES_DESCRIPTION : HOME_DESCRIPTION;
    document.title = nextTitle;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', nextDesc);
    }
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) {
      ogTitle.setAttribute('content', nextTitle);
    }
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) {
      ogDesc.setAttribute('content', nextDesc);
    }
    trackPageView(currentPage === 'features' ? '/#/features' : '/', nextTitle);
  }, [currentPage]);

  useEffect(() => {
    if (currentPage !== 'home') return;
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
  }, [currentPage]);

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

  const openFeaturesPage = () => {
    setMobileMenuOpen(false);
    setCurrentPage('features');
    if (window.location.hash !== '#/features') {
      window.history.pushState(null, '', '#/features');
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const goHome = () => {
    setMobileMenuOpen(false);
    setCurrentPage('home');
    if (window.location.hash === '#/features') {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const scrollTo = (id: string) => {
    setMobileMenuOpen(false);
    if (currentPage !== 'home') {
      setCurrentPage('home');
      window.history.pushState(null, '', window.location.pathname + window.location.search);
      requestAnimationFrame(() => requestAnimationFrame(() => smoothScrollToId(id)));
      return;
    }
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
    }).sort((a, b) => a.name.localeCompare(b.name));
  }, [tableFilter, defaultOnly, tableQuery]);

  const activeShot = PREVIEW_ITEMS[activeShotIndex];
  const fallbackReleaseOrActions = releaseAssets?.tagName ? GITHUB_RELEASES_URL : GITHUB_ACTIONS_URL;

  return (
    <div className="relative min-h-screen bg-black text-white">
      {/* Fixed Minecraft Shader Render Backdrop + Ambient Rain */}
      <div
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#090d10]"
        aria-hidden="true"
      >
        {!bgFailed && (
          <img
            src={minecraftShaderBg}
            alt=""
            onError={() => setBgFailed(true)}
            className="w-full h-full object-cover object-center"
            style={{ filter: 'blur(2.5px) brightness(0.56) contrast(1.08) saturate(1.06)', transform: 'scale(1.03)' }}
          />
        )}
        <div className="absolute inset-0 bg-black/52" />
      </div>
      <AmbientRainCanvas />

      {/* Top Reading Progress Line */}
      <div
        ref={progressBarRef}
        className="fixed top-0 left-0 right-0 h-[2px] origin-left bg-[#FACC15] z-50 pointer-events-none"
        style={{ transform: 'scaleX(0)' }}
        aria-hidden="true"
      />

      {currentPage === 'features' ? (
        <>
          <CoolFeaturesPage
            onBack={goHome}
            onOpenDownload={() => setDownloadModalOpen(true)}
          />
          <ArchitecturalFooter
            onNavigate={scrollTo}
            onOpenFeatures={openFeaturesPage}
            onOpenDownload={() => setDownloadModalOpen(true)}
            releasesUrl={GITHUB_RELEASES_URL}
          />
        </>
      ) : (
        <>
      {/* Floating Smoked-Glass Top Bar */}
      <div className="sticky top-0 z-40 px-4 sm:px-6 pt-3 pointer-events-none">
        <header
          className={`max-w-[1140px] mx-auto rounded-2xl oled-topbar pointer-events-auto ${
            isScrolled ? 'oled-topbar-scrolled' : ''
          }`}
        >
          <div className="px-3 sm:px-4 h-14 flex items-center justify-between gap-4 sm:gap-8">
            {/* Zone 1: Brand Wordmark & Crest */}
            <a
              href="#overview"
              onClick={(e) => {
                e.preventDefault();
                scrollTo('overview');
              }}
              className="group inline-flex items-center gap-2.5 font-display text-[17px] font-extrabold tracking-[-0.03em] text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] rounded-xl pl-0.5"
            >
              <span className="w-7 h-7 rounded-full ring-1 ring-[#FACC15]/80 group-hover:ring-[#FACC15] bg-black overflow-hidden shrink-0 transition-transform duration-200 group-hover:scale-105">
                <img
                  src="/sky-crest.webp?v=3"
                  alt=""
                  aria-hidden="true"
                  className="w-full h-full object-cover"
                />
              </span>
              <span>
                Sky Client<span className="text-[#EF4444]">.</span>
              </span>
            </a>

            {/* Zone 2: Clean Borderless Navigation */}
            <nav
              className="hidden md:flex items-center gap-7"
              aria-label="Primary navigation"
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
                    className={`relative py-1.5 text-[13.5px] tracking-[-0.01em] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FACC15] ${
                      isActive
                        ? 'text-white font-semibold after:content-[""] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[1.5px] after:rounded-full after:bg-[#FACC15]'
                        : 'text-zinc-400 font-medium hover:text-white'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>

            {/* Zone 3: Single Primary Action */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDownloadModalOpen(true)}
                className="btn-yellow !min-h-[36px] !px-4 !text-xs !rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
                title="Download Sky Launcher for Windows & Linux"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((open) => !open)}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                className="md:hidden w-9 h-9 rounded-xl bg-white/[0.05] border border-white/12 flex items-center justify-center text-white hover:bg-white/[0.1] transition-colors duration-150 cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <nav
              aria-label="Mobile navigation"
              className="md:hidden border-t border-white/10 px-3 py-3 grid grid-cols-2 gap-2"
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
                    className={`px-3 py-2 rounded-xl text-xs font-medium text-center border transition-colors duration-150 ${
                      isActive
                        ? 'bg-[#FACC15] text-black border-[#EAB308] font-bold'
                        : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>
          )}
        </header>
      </div>

      {/* Main Content Container */}
      <main className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-24 space-y-24">
        {/* EXPRESSIVE 2-COLUMN HERO (#overview) */}
        <section id="overview" className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center pt-2 sm:pt-6">
          {/* Left Column: Headline, Dashed Arrow, CTAs & Big Stat */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-1">
              <p className="font-script text-3xl sm:text-4xl text-[#FACC15] leading-none">
                Meet
              </p>
              <h1 className="font-display text-[clamp(2.9rem,5vw,4.25rem)] font-extrabold tracking-[-0.035em] leading-[1.02] text-white text-balance">
                Sky Client<span className="text-[#EF4444]">.</span>
              </h1>
            </div>

            {/* Sweeping Dashed Arrow Toward Right Emblem */}
            <div className="hidden lg:block py-1" aria-hidden="true">
              <svg
                width="210"
                height="62"
                viewBox="0 0 210 62"
                fill="none"
                className="text-[#EF4444] scale-x-[-1]"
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
                    title="Other OS versions (.exe, .msi, .AppImage, .deb)"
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

                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={openFeaturesPage}
                className="btn-oled !px-4 !text-[13px] group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
              >
                <span>Cool Features</span>
                <ArrowRight className="w-4 h-4 text-[#FACC15] transition-transform duration-150 group-hover:translate-x-0.5" />
              </button>
            </div>

            <p className="text-xs font-mono text-zinc-400 -mt-3">
              Beta &mdash; expect bugs.
            </p>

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

          {/* Right Column: Yellow-Ringed Sky Client Emblem & Signature Sign-Off */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-end justify-center gap-6 py-4 lg:py-0">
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
                  src="/sky-crest.webp?v=3"
                  alt="Sky Client 3D logo for Minecraft launcher and Fabric client"
                  width={512}
                  height={512}
                  loading="eager"
                  fetchPriority="high"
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

            <div className="text-center lg:text-right leading-none pt-1">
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
                        alt={shot.alt}
                        width={shot.width}
                        height={shot.height}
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
                {(['ALL', 'HUD', 'PVP', 'VISUALS', 'PERF', 'GENERAL', 'SETTINGS'] as const).map((cat) => {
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

        {/* COMPACT INTERACTIVE FAQ (#faq) */}
        <RevealSection id="faq" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 space-y-1">
            <p className="font-mono text-xs font-bold text-[#FACC15]">
              ( 03 )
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

        {/* 3D Still Building Sign-Off */}
        <section
          aria-label="Development status"
          className="text-3d-building-wrap pt-8 pb-4 text-center select-none overflow-visible"
        >
          <p className="text-3d-building text-[clamp(2.6rem,8vw,6.2rem)] uppercase">
            Still Building
          </p>
        </section>
      </main>

      {/* OLED Footer */}
      <ArchitecturalFooter
        onNavigate={scrollTo}
        onOpenFeatures={openFeaturesPage}
        onOpenDownload={() => setDownloadModalOpen(true)}
        releasesUrl={GITHUB_RELEASES_URL}
      />
        </>
      )}

      {/* Download Sky Launcher Modal (Windows & Linux) */}
      {downloadModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
          onClick={() => setDownloadModalOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#09090C]/95 backdrop-blur-xl border border-white/18 p-5 sm:p-7 space-y-6"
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
                <p className="text-xs font-mono text-zinc-400">
                  Beta &mdash; expect bugs.
                </p>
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
                    className="btn-yellow w-full !min-h-[40px] !text-xs"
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

            <div className="pt-3 border-t border-dashed border-white/12 flex items-center justify-end text-xs">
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
                alt={activeShot.alt}
                width={activeShot.width}
                height={activeShot.height}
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
          onClick={() =>
            currentPage === 'features'
              ? window.scrollTo({ top: 0, behavior: 'smooth' })
              : scrollTo('overview')
          }
          aria-label="Back to top"
          className="fixed bottom-5 right-5 z-40 w-10 h-10 rounded-lg bg-[#09090C] border border-white/20 hover:border-white/50 flex items-center justify-center text-white hover:-translate-y-0.5 transition-all duration-150 cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
