import { useEffect, useState } from 'react';
import { ArrowRight, Download, X } from 'lucide-react';
import { isAnalyticsEnabled } from '../utils/analytics';

interface ArchitecturalFooterProps {
  onNavigate: (id: string) => void;
  onOpenFeatures: () => void;
  onOpenDownload: () => void;
  releasesUrl: string;
}

export function ArchitecturalFooter({
  onNavigate,
  onOpenFeatures,
  onOpenDownload,
  releasesUrl,
}: ArchitecturalFooterProps) {
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const analyticsActive = isAnalyticsEnabled();

  useEffect(() => {
    if (!privacyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPrivacyOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [privacyOpen]);

  return (
    <footer className="relative z-10 bg-[#060609]/74 backdrop-blur-md text-white border-t border-dashed border-white/15">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-3">
              <div className="p-0.5 rounded-full border-2 border-[#FACC15] bg-black">
                <img
                  src="/sky-crest.png?v=3"
                  alt="Sky Client logo"
                  width={32}
                  height={32}
                  loading="lazy"
                  decoding="async"
                  className="w-8 h-8 rounded-full object-cover"
                />
              </div>
              <span className="font-display text-lg font-extrabold tracking-tight text-white">
                Sky Client<span className="text-[#EF4444]">.</span>
              </span>
            </div>
            <p className="text-sm text-zinc-400 max-w-xs leading-relaxed">
              Minimal desktop launcher for Windows &amp; Linux built for low-end PCs.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenDownload}
                className="btn-yellow !min-h-[40px] !px-4 !text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Launcher</span>
              </button>
              <button
                type="button"
                onClick={onOpenFeatures}
                className="btn-oled !min-h-[40px] !px-4 !text-xs"
              >
                <span>Cool Features</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#FACC15]" />
              </button>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h2 className="font-mono text-xs font-semibold text-[#FACC15]">
              ( Sections )
            </h2>
            <ul className="space-y-2 text-sm">
              {[
                { id: 'overview', label: 'Overview' },
                { id: 'gallery', label: 'Showcase' },
                { id: 'modules', label: 'Modules' },
              ].map((link) => (
                <li key={link.id}>
                  <a
                    href={`#${link.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(link.id);
                    }}
                    className="text-zinc-400 hover:text-[#FACC15] transition-colors duration-150"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h2 className="font-mono text-xs font-semibold text-[#EF4444]">
              ( Links )
            </h2>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={onOpenFeatures}
                  className="text-zinc-400 hover:text-[#FACC15] transition-colors duration-150 cursor-pointer"
                >
                  Cool Features
                </button>
              </li>
              <li>
                <a
                  href="/launcher"
                  rel="nofollow"
                  className="text-zinc-400 hover:text-[#FACC15] transition-colors duration-150"
                >
                  Launcher Preview
                </a>
              </li>
              <li>
                <a
                  href="/client"
                  rel="nofollow"
                  className="text-zinc-400 hover:text-[#FACC15] transition-colors duration-150"
                >
                  Client Preview
                </a>
              </li>
              <li>
                <a
                  href={releasesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-zinc-400 hover:text-[#EF4444] transition-colors duration-150"
                >
                  GitHub Releases
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setPrivacyOpen(true)}
                  className="text-zinc-400 hover:text-white transition-colors duration-150 cursor-pointer"
                >
                  Privacy
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-dashed border-white/12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-zinc-500">
          <span className="font-display font-semibold tracking-tight text-white">
            Sky Client<span className="text-[#FACC15]">.</span>
          </span>
          <span className="font-mono">
            Windows &amp; Linux · All Fabric Versions
          </span>
        </div>
      </div>

      {privacyOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPrivacyOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#09090C] border border-white/18 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-dashed border-white/15 pb-3">
              <div className="space-y-0.5">
                <p className="font-mono text-xs font-bold text-[#FACC15]">( Privacy )</p>
                <h3
                  id="privacy-modal-title"
                  className="font-display text-lg font-extrabold tracking-[-0.02em] text-white"
                >
                  Privacy &amp; Analytics<span className="text-[#EF4444]">.</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                aria-label="Close privacy dialog"
                className="w-8 h-8 rounded-lg bg-[#14141A] hover:bg-[#1E1E26] border border-white/15 flex items-center justify-center text-white cursor-pointer transition-colors duration-150"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-zinc-300 leading-relaxed">
              <p>
                Sky Client does not require an account to browse this website or download the
                launcher, and we do not sell personal data.
              </p>
              <p className="text-zinc-400">
                {analyticsActive
                  ? 'Google Analytics 4 is active on this site with IP anonymization enabled to measure anonymous page visits and improve the website.'
                  : 'Analytics and tracking scripts are currently disabled on this site. If Google Analytics 4 is enabled in the future, it is configured with IP anonymization and only collects anonymous visit metrics.'}
              </p>
              <p className="text-xs text-zinc-500">
                Installer downloads are served through GitHub Releases, and fonts are loaded from
                Google Fonts under their respective privacy policies.
              </p>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
