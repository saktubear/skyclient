import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Maximize2, X } from 'lucide-react';

interface CoolFeaturesPageProps {
  onBack: () => void;
  onOpenDownload: () => void;
}

interface CoolFeatureItem {
  id: string;
  index: string;
  kicker: string;
  title: string;
  accent: 'yellow' | 'red';
  description: string;
  highlights: string;
  src: string;
  alt: string;
  width: number;
  height: number;
  imageClassName: string;
  frameClassName: string;
}

const COOL_FEATURES: CoolFeatureItem[] = [
  {
    id: 'nametags',
    index: '01',
    kicker: 'Visuals · Lunar & Dawn Style',
    title: 'Sky Client Nametags',
    accent: 'yellow',
    description:
      'Prepends the crisp Sky Client crest directly onto vanilla Minecraft player nametags without replacing server ranks, prefixes, colors, fonts, or distance fading. Turn on Show Own Nametag to see yours in F5 and Freelook.',
    highlights: 'Vanilla ranks preserved · F5 & Freelook self-tag · Zero bulky custom plates',
    src: '/images/sky-client-nametags.webp',
    alt: 'Sky Client Nametags mod showing the Sky Client crest beside a vanilla Minecraft player nametag',
    width: 2732,
    height: 1536,
    imageClassName: 'w-full h-full object-cover object-center',
    frameClassName: 'aspect-[16/9]',
  },
  {
    id: 'shulker-tooltips',
    index: '02',
    kicker: 'General · Hold Keybind',
    title: 'Shulker Box Tooltips',
    accent: 'red',
    description:
      'Hold Left Shift — or any keybind you choose — while hovering over a Shulker Box to open a dye-tinted 9×3 visual slot grid right inside your inventory, complete with a live slot count header.',
    highlights: 'Dye-tinted 9×3 grid · Live 27/27 count · Rebindable hold keybind',
    src: '/images/sky-client-shulker-tooltips.webp',
    alt: 'Sky Client Shulker Box Tooltips showing a purple dye-tinted 9x3 inventory preview',
    width: 1491,
    height: 900,
    imageClassName: 'w-full h-full object-cover object-center',
    frameClassName: 'aspect-[497/300]',
  },
  {
    id: 'spotify-overlay',
    index: '03',
    kicker: 'HUD · Linux, Windows & macOS',
    title: 'Spotify Overlay',
    accent: 'yellow',
    description:
      'Shows your active track, album art, artist name, elapsed time, and live progress bar right in-game using native playerctl, GSMTC, or osascript. Cover art decodes off the render thread so your FPS stays flat.',
    highlights: 'Real album artwork · Off-thread decoding · Cross-platform MPRIS & GSMTC',
    src: '/images/sky-client-spotify-overlay.webp',
    alt: 'Sky Client Spotify Overlay in Minecraft displaying track title, album cover, and live progress bar',
    width: 1616,
    height: 508,
    imageClassName: 'w-full h-auto object-contain',
    frameClassName: 'aspect-[1616/508]',
  },
];

export function CoolFeaturesPage({ onBack, onOpenDownload }: CoolFeaturesPageProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      else if (e.key === 'ArrowRight') {
        setLightboxIndex((i) => (i === null ? null : (i + 1) % COOL_FEATURES.length));
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((i) =>
          i === null ? null : (i - 1 + COOL_FEATURES.length) % COOL_FEATURES.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex]);

  const activeItem = lightboxIndex !== null ? COOL_FEATURES[lightboxIndex] : null;

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      {/* Floating Smoked-Glass Top Bar */}
      <div className="sticky top-0 z-40 px-3 sm:px-6 pt-3 pointer-events-none">
        <header className="max-w-[1140px] mx-auto h-14 px-3 sm:px-4 rounded-2xl oled-topbar flex items-center justify-between gap-2 sm:gap-4 pointer-events-auto">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-200 hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>Back to Home</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            className="hidden sm:inline-flex items-center gap-2 font-display text-[15px] font-extrabold tracking-[-0.025em] text-white cursor-pointer whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
          >
            <span className="w-6 h-6 rounded-full ring-1 ring-[#FACC15]/80 overflow-hidden bg-black shrink-0">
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
          </button>

          <button
            type="button"
            onClick={onOpenDownload}
            className="btn-yellow !min-h-[36px] !px-4 !text-xs !rounded-xl whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </button>
        </header>
      </div>

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-12">
        {/* Page Heading */}
        <section className="space-y-3 border-b border-dashed border-white/15 pb-8">
          <p className="font-mono text-xs font-bold text-[#FACC15]">
            ( Standout Features )
          </p>
          <h1 className="font-display text-[clamp(2.2rem,4.5vw,3.6rem)] font-extrabold tracking-[-0.035em] leading-[1.04] text-white text-balance">
            <span className="font-script text-[1.12em] font-bold text-[#EF4444] mr-3">
              Cool
            </span>
            Features<span className="text-[#FACC15]">.</span>
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 max-w-2xl leading-relaxed">
            In-game captures highlighting Sky Client&rsquo;s vanilla-friendly nametags, Shulker Box previews, and live Spotify overlay.
          </p>
        </section>

        {/* Feature Showcases */}
        <section className="space-y-8">
          {COOL_FEATURES.map((feature, idx) => {
            const periodClass = feature.accent === 'yellow' ? 'text-[#FACC15]' : 'text-[#EF4444]';
            const indexClass = feature.accent === 'yellow' ? 'text-[#FACC15]' : 'text-[#EF4444]';
            const isWideBanner = feature.id === 'spotify-overlay';
            const imageLeft = idx === 1;

            if (isWideBanner) {
              return (
                <article
                  key={feature.id}
                  className="oled-card p-6 sm:p-8 flex flex-col gap-6"
                >
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-dashed border-white/12 pb-5">
                    <div className="space-y-2 max-w-2xl">
                      <p className="text-xs text-zinc-400">
                        <span className={`font-mono font-bold mr-2 ${indexClass}`}>
                          ( {feature.index} )
                        </span>
                        {feature.kicker}
                      </p>
                      <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.025em] leading-tight text-white">
                        {feature.title}
                        <span className={periodClass}>.</span>
                      </h2>
                      <p className="text-sm text-zinc-400 leading-relaxed">
                        {feature.description}
                      </p>
                    </div>
                    <p className="text-xs text-zinc-500 font-mono shrink-0">
                      Click image to enlarge
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className={`group relative w-full ${feature.frameClassName} rounded-xl overflow-hidden border border-white/12 bg-black cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]`}
                  >
                    <img
                      src={feature.src}
                      alt={feature.alt}
                      width={feature.width}
                      height={feature.height}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className={`${feature.imageClassName} transition-transform duration-300 group-hover:scale-[1.015]`}
                    />
                    <span className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-black/85 text-white group-hover:bg-[#FACC15] group-hover:text-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-150">
                      <Maximize2 className="w-4 h-4" />
                    </span>
                  </button>

                  <p className="text-xs text-zinc-400 font-mono pt-1">
                    {feature.highlights}
                  </p>
                </article>
              );
            }

            return (
              <article
                key={feature.id}
                className="oled-card p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center"
              >
                <div
                  className={`lg:col-span-5 space-y-3 ${
                    imageLeft ? 'lg:order-2' : 'lg:order-1'
                  }`}
                >
                  <p className="text-xs text-zinc-400">
                    <span className={`font-mono font-bold mr-2 ${indexClass}`}>
                      ( {feature.index} )
                    </span>
                    {feature.kicker}
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.025em] leading-tight text-white text-balance">
                    {feature.title}
                    <span className={periodClass}>.</span>
                  </h2>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    {feature.description}
                  </p>
                  <p className="pt-3 border-t border-dashed border-white/12 text-xs text-zinc-400 font-mono leading-relaxed">
                    {feature.highlights}
                  </p>
                </div>

                <div
                  className={`lg:col-span-7 ${
                    imageLeft ? 'lg:order-1' : 'lg:order-2'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className={`group relative block w-full ${feature.frameClassName} rounded-xl overflow-hidden border border-white/12 bg-black cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]`}
                  >
                    <img
                      src={feature.src}
                      alt={feature.alt}
                      width={feature.width}
                      height={feature.height}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className={`${feature.imageClassName} transition-transform duration-300 group-hover:scale-[1.02]`}
                    />
                    <span className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-black/85 text-white group-hover:bg-[#FACC15] group-hover:text-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-150">
                      <Maximize2 className="w-4 h-4" />
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>

        {/* Bottom CTA */}
        <section className="oled-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-extrabold tracking-[-0.02em] text-white">
              Ready to try Sky Client<span className="text-[#FACC15]">?</span>
            </h2>
            <p className="text-sm text-zinc-400">
              Grab the native launcher for Windows or Linux, or explore all 34 modules on the home page.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onBack}
              className="btn-oled !min-h-[42px] !text-xs whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </button>
            <button
              type="button"
              onClick={onOpenDownload}
              className="btn-yellow !min-h-[42px] !text-xs whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Launcher</span>
            </button>
          </div>
        </section>
      </main>

      {/* Lightbox Modal for Full-Resolution Feature Inspection */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-8"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-w-5xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 text-white">
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold tracking-tight">
                  {activeItem.title}
                  <span className="text-[#EF4444]">.</span>
                </h3>
                <p className="text-xs text-zinc-400">{activeItem.kicker}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close preview"
                className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white cursor-pointer shrink-0 transition-colors duration-150"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative rounded-2xl overflow-hidden border border-white/18 bg-black">
              <img
                src={activeItem.src}
                alt={activeItem.alt}
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-auto object-contain max-h-[80vh]"
              />
              <button
                type="button"
                aria-label="Previous feature"
                onClick={() =>
                  setLightboxIndex((i) =>
                    i === null ? 0 : (i - 1 + COOL_FEATURES.length) % COOL_FEATURES.length
                  )
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-black/80 hover:bg-[#FACC15] hover:text-black border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors duration-150"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Next feature"
                onClick={() =>
                  setLightboxIndex((i) =>
                    i === null ? 0 : (i + 1) % COOL_FEATURES.length
                  )
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-black/80 hover:bg-[#FACC15] hover:text-black border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors duration-150"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
