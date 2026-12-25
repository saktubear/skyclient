import { ArrowRight, Download } from 'lucide-react';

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
  return (
    <footer className="relative z-10 bg-[#060609]/74 backdrop-blur-md text-white border-t border-dashed border-white/15">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-3">
              <div className="p-0.5 rounded-full border-2 border-[#FACC15] bg-black">
                <img
                  src="/sky-crest.png?v=2"
                  alt="Sky Client crest"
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
            <h3 className="font-mono text-xs font-semibold text-[#FACC15]">
              ( Sections )
            </h3>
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
            <h3 className="font-mono text-xs font-semibold text-[#EF4444]">
              ( Links )
            </h3>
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
                  href={releasesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-zinc-400 hover:text-[#EF4444] transition-colors duration-150"
                >
                  GitHub Releases
                </a>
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
    </footer>
  );
}
