import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, SlidersHorizontal, X } from 'lucide-react';
import App from './App.tsx';
import './index.css';

type BgGroup = 'paper' | 'scenery';

interface BackgroundOption {
  id: string;
  group: BgGroup;
  label: string;
  kind: 'image' | 'procedural-dots' | 'none';
  src?: string;
  cropScale?: number;
  imageFilter?: string;
  fallbackGradient: string;
  description: string;
}

const BACKGROUNDS: BackgroundOption[] = [
  {
    id: 'crumpled-obsidian',
    group: 'paper',
    label: 'Obsidian Crumpled',
    kind: 'image',
    src: '/src/assets/images/paper_crumpled_obsidian_1798040239054.jpg',
    cropScale: 1,
    fallbackGradient: 'radial-gradient(ellipse at 50% 35%, #161618 0%, #050506 100%)',
    description: 'True neutral near-black crumpled paper matching your reference',
  },
  {
    id: 'crumpled-charcoal',
    group: 'paper',
    label: 'Charcoal Crumpled',
    kind: 'image',
    src: '/src/assets/images/paper_crumpled_dark_hd_1798040240704.jpg',
    cropScale: 1,
    fallbackGradient: 'radial-gradient(ellipse at 50% 35%, #1d2228 0%, #080a0c 100%)',
    description: 'Cool slate-charcoal crumpled paper with crisp crease highlights',
  },
  {
    id: 'crumpled-ref-dark',
    group: 'paper',
    label: 'Inverted Original',
    kind: 'image',
    src: '/assets/aistudio/image_d02a0fd1.png',
    cropScale: 1.08,
    imageFilter: 'invert(1) brightness(0.42) contrast(1.18)',
    fallbackGradient: 'radial-gradient(ellipse at 50% 35%, #141416 0%, #060608 100%)',
    description: 'Your uploaded texture directly converted to dark mode',
  },
  {
    id: 'cotton',
    group: 'paper',
    label: 'Cotton Grain',
    kind: 'image',
    src: '/src/assets/images/paper_obsidian_grain_1798040008702.jpg',
    cropScale: 1.85,
    fallbackGradient: 'radial-gradient(ellipse at 50% 35%, #1d1e22 0%, #0d0e11 100%)',
    description: 'Flat matte obsidian cotton paper fiber grain',
  },
  {
    id: 'dot-paper',
    group: 'paper',
    label: 'Dot Sketch',
    kind: 'procedural-dots',
    fallbackGradient: 'radial-gradient(ellipse at 50% 30%, #16181e 0%, #0a0b0e 100%)',
    description: 'Graphite drafting paper with subtle dot grid',
  },
  {
    id: 'voxel',
    group: 'scenery',
    label: 'Voxel Dusk',
    kind: 'image',
    src: '/src/assets/images/scenery_voxel_dusk_1798039862026.jpg',
    cropScale: 1,
    fallbackGradient: 'linear-gradient(180deg, #0b1018 0%, #1c222e 55%, #3a2e1f 100%)',
    description: 'Minecraft-style misty valley at dusk',
  },
  {
    id: 'alpine',
    group: 'scenery',
    label: 'Alpine Night',
    kind: 'image',
    src: '/src/assets/images/scenery_alpine_night_1798039861838.jpg',
    cropScale: 1,
    fallbackGradient: 'linear-gradient(180deg, #06070c 0%, #141923 62%, #3a2c18 100%)',
    description: 'Starry mountain peaks above clouds',
  },
  {
    id: 'clouds',
    group: 'scenery',
    label: 'Cloud Horizon',
    kind: 'image',
    src: '/src/assets/images/scenery_cloud_horizon_1798039862601.jpg',
    cropScale: 1,
    fallbackGradient: 'linear-gradient(180deg, #040509 0%, #101622 60%, #443118 100%)',
    description: 'Minimalist ocean of dusk clouds',
  },
  {
    id: 'none',
    group: 'paper',
    label: 'Current Black',
    kind: 'none',
    fallbackGradient: '#000000',
    description: 'Original solid OLED black background',
  },
];

const DIM_OPTIONS = [
  { value: 0.08, label: 'Crisp' },
  { value: 0.28, label: 'Mid' },
  { value: 0.52, label: 'Deep' },
] as const;

const PAPER_NOISE_SVG = `url("data:image/svg+xml,%3Csvg viewBox='0 0 240 240' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.88' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.42'/%3E%3C/svg%3E")`;

function SceneryPreviewShell() {
  const [group, setGroup] = useState<BgGroup>('paper');
  const [bgId, setBgId] = useState<string>('crumpled-obsidian');
  const [dimOpacity, setDimOpacity] = useState<number>(0.28);
  const [barCollapsed, setBarCollapsed] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  const activeBg = BACKGROUNDS.find((b) => b.id === bgId) ?? BACKGROUNDS[0];
  const hasBg = activeBg.kind !== 'none';
  const imageFailed = activeBg.src ? Boolean(failedSrcs[activeBg.src]) : false;

  const visibleOptions = BACKGROUNDS.filter(
    (b) => b.group === group || b.id === 'none'
  );

  const cardAlpha = activeBg.group === 'paper' ? 0.72 : 0.72;
  const topbarAlpha = activeBg.group === 'paper' ? 0.62 : 0.58;

  const switchGroup = (nextGroup: BgGroup) => {
    setGroup(nextGroup);
    if (activeBg.id !== 'none' && activeBg.group !== nextGroup) {
      setBgId(nextGroup === 'paper' ? 'crumpled-obsidian' : 'voxel');
      setDimOpacity(nextGroup === 'paper' ? 0.28 : 0.42);
    }
  };

  return (
    <div className={hasBg ? 'scenery-preview-active' : undefined}>
      {/* Scoped overrides only mounted on /scenery — real website remains untouched */}
      <style>{`
        .scenery-preview-active {
          position: relative;
        }
        .scenery-preview-active > .scenery-site-layer > div {
          background-color: transparent !important;
        }
        .scenery-preview-active .oled-topbar {
          background-color: rgba(6, 6, 9, ${topbarAlpha}) !important;
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
        }
        .scenery-preview-active .oled-topbar-scrolled {
          background-color: rgba(6, 6, 9, ${Math.min(0.9, topbarAlpha + 0.2)}) !important;
        }
        .scenery-preview-active .oled-card {
          background-color: rgba(9, 9, 12, ${cardAlpha}) !important;
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
        }
        .scenery-preview-active .oled-card-interactive:hover {
          background-color: rgba(15, 15, 20, ${Math.min(0.92, cardAlpha + 0.14)}) !important;
        }
        .scenery-preview-active footer {
          background-color: rgba(6, 6, 9, 0.74) !important;
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
        }
      `}</style>

      {/* Fixed full-viewport dark crumpled paper or scenery backdrop */}
      {hasBg && (
        <div
          className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
          style={{ background: activeBg.fallbackGradient }}
          aria-hidden="true"
        >
          {activeBg.kind === 'image' && activeBg.src && !imageFailed && (
            <img
              key={activeBg.id}
              src={activeBg.src}
              alt=""
              referrerPolicy="no-referrer"
              onError={() =>
                setFailedSrcs((prev) => ({
                  ...prev,
                  [activeBg.src as string]: true,
                }))
              }
              className="w-full h-full object-cover object-center transition-[transform,filter] duration-300"
              style={{
                transform: `scale(${activeBg.cropScale ?? 1})`,
                filter: activeBg.imageFilter ?? 'none',
              }}
            />
          )}

          {activeBg.kind === 'procedural-dots' && (
            <>
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(255, 255, 255, 0.14) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              />
              <div
                className="absolute inset-0 opacity-35 mix-blend-overlay"
                style={{
                  backgroundImage: PAPER_NOISE_SVG,
                  backgroundSize: '220px 220px',
                }}
              />
            </>
          )}

          {/* Soft vignette so hero/headline pop sharply */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse 92% 78% at 50% 38%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.46) 100%)',
            }}
          />

          {/* Adjustable contrast scrim */}
          <div
            className="absolute inset-0 transition-opacity duration-200"
            style={{ backgroundColor: `rgba(2, 2, 4, ${dimOpacity})` }}
          />
        </div>
      )}

      {/* Real Sky Client website rendered verbatim */}
      <div className="scenery-site-layer relative z-10">
        <App />
      </div>

      {/* Compact preview switcher bar (floating bottom-center) */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-24px)]">
        {barCollapsed ? (
          <button
            type="button"
            onClick={() => setBarCollapsed(false)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-black/85 border border-white/20 text-xs font-medium text-white backdrop-blur-md hover:border-[#FACC15]/70 transition-colors cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>Preview: {activeBg.label}</span>
          </button>
        ) : (
          <div
            role="region"
            aria-label="Background preview controls"
            className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-[#07080C]/92 border border-white/18 backdrop-blur-xl shadow-2xl"
          >
            <a
              href="/"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium text-zinc-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              title="Open the real untouched website"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Real Site</span>
            </a>

            <span className="hidden sm:inline-block h-4 w-px bg-white/15" aria-hidden="true" />

            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-white/[0.06] border border-white/10">
              {(['paper', 'scenery'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => switchGroup(g)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    group === g
                      ? 'bg-white text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1 p-0.5 rounded-lg bg-white/[0.05]">
              {visibleOptions.map((opt) => {
                const active = opt.id === bgId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBgId(opt.id)}
                    title={opt.description}
                    className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#FACC15] text-black font-semibold'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {hasBg && (
              <>
                <span className="hidden sm:inline-block h-4 w-px bg-white/15" aria-hidden="true" />
                <div className="flex items-center gap-1" aria-label="Texture strength">
                  {DIM_OPTIONS.map((opt) => {
                    const active = Math.abs(dimOpacity - opt.value) < 0.09;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setDimOpacity(opt.value)}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-white/18 text-white font-semibold'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => setBarCollapsed(true)}
              aria-label="Hide preview bar"
              title="Hide preview bar"
              className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SceneryPreviewShell />
  </StrictMode>
);
