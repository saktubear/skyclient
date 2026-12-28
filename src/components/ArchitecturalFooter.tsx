import { useEffect, useState } from 'react';
import { ArrowRight, Download, X } from 'lucide-react';
import { isAnalyticsEnabled } from '../utils/analytics';

interface ArchitecturalFooterProps {
  onNavigate: (id: string) => void;
  onOpenFeatures: () => void;
  onOpenDownload: () => void;
  releasesUrl: string;
}

type LegalTab = 'privacy' | 'terms' | 'legal';

export function ArchitecturalFooter({
  onNavigate,
  onOpenFeatures,
  onOpenDownload,
  releasesUrl,
}: ArchitecturalFooterProps) {
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>('privacy');
  const analyticsActive = isAnalyticsEnabled();

  const openLegal = (tab: LegalTab) => {
    setLegalTab(tab);
    setLegalOpen(true);
  };

  useEffect(() => {
    if (!legalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLegalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [legalOpen]);

  return (
    <footer className="relative z-10 bg-[#060609]/80 backdrop-blur-md text-white border-t border-white/12">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 space-y-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8 items-start">
          <div className="sm:col-span-2 md:col-span-6 space-y-4">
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
              Sections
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
              Resources &amp; Legal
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
              <li className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5">
                <button
                  type="button"
                  onClick={() => openLegal('privacy')}
                  className="text-zinc-400 hover:text-white transition-colors duration-150 cursor-pointer"
                >
                  Privacy
                </button>
                <span className="text-zinc-700" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => openLegal('terms')}
                  className="text-zinc-400 hover:text-white transition-colors duration-150 cursor-pointer"
                >
                  Terms
                </button>
                <span className="text-zinc-700" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => openLegal('legal')}
                  className="text-zinc-400 hover:text-white transition-colors duration-150 cursor-pointer"
                >
                  Legal
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-white/12 flex flex-col gap-3 text-xs text-zinc-500">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <span className="font-display font-semibold tracking-tight text-white">
              Sky Client<span className="text-[#FACC15]">.</span>
            </span>
            <span className="font-mono">
              Windows &amp; Linux · Fabric Versions
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-500 max-w-3xl">
            Not an official Minecraft product. Not approved by or associated with Mojang AB or
            Microsoft Corporation. Minecraft is a trademark of Mojang AB. Discord is a trademark of
            Discord Inc.
          </p>
        </div>
      </div>

      {legalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLegalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
        >
          <div
            className="w-full max-w-lg max-h-[88dvh] flex flex-col rounded-2xl bg-[#09090C]/95 backdrop-blur-xl border border-white/15 p-5 sm:p-6 gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/12 pb-3 shrink-0">
              <div className="space-y-0.5">
                <p className="font-mono text-xs font-semibold text-[#FACC15]">Legal &amp; Safety</p>
                <h3
                  id="legal-modal-title"
                  className="font-display text-lg font-extrabold tracking-[-0.02em] text-white"
                >
                  {legalTab === 'privacy'
                    ? 'Privacy & Data Protection'
                    : legalTab === 'terms'
                    ? 'Terms of Use'
                    : 'Third-Party & Disclaimers'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLegalOpen(false)}
                aria-label="Close legal dialog"
                className="w-9 h-9 rounded-lg bg-[#14141A] hover:bg-[#1E1E26] border border-white/15 flex items-center justify-center text-white cursor-pointer transition-colors duration-150 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/10 shrink-0">
              {(
                [
                  { id: 'privacy', label: 'Privacy' },
                  { id: 'terms', label: 'Terms' },
                  { id: 'legal', label: 'Third-Party' },
                ] as { id: LegalTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLegalTab(tab.id)}
                  className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    legalTab === tab.id
                      ? 'bg-white text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="overflow-y-auto pr-1 space-y-3 text-sm text-zinc-300 leading-relaxed">
              {legalTab === 'privacy' && (
                <>
                  <p>
                    Sky Client does not require an account to browse this website or download the
                    launcher, and we do not sell, rent, or trade personal data.
                  </p>
                  <p className="text-zinc-400">
                    <strong className="text-zinc-200">Account tokens stay local:</strong> In the
                    desktop launcher, Microsoft sign-in communicates directly with Microsoft and
                    Mojang servers over HTTPS. Session tokens are stored only in an owner-only local
                    config file on your device and are never sent to Sky Client servers or exposed
                    to the interface.
                  </p>
                  <p className="text-zinc-400">
                    <strong className="text-zinc-200">Profile share API:</strong> Short 6–7
                    character share codes store only non-personal module toggles and HUD layout
                    settings (<code className="text-xs text-zinc-200">SKY1:</code> format) — never
                    emails, tokens, passwords, or IP addresses. Codes expire automatically after 90
                    days. Rate-limiting uses salted one-way hashes held only in temporary memory.
                  </p>
                  <p className="text-zinc-400">
                    <strong className="text-zinc-200">Discord Rich Presence:</strong> Runs strictly
                    over Discord&rsquo;s local IPC socket on your machine when the Discord RPC mod
                    is toggled on, with an option to hide server IPs at any time.
                  </p>
                  <p className="text-xs text-zinc-500">
                    {analyticsActive
                      ? 'Google Analytics 4 is active on this site with IP anonymization enabled for aggregate visit metrics only.'
                      : 'Analytics and tracking scripts are currently disabled on this website.'}
                  </p>
                </>
              )}
              {legalTab === 'terms' && (
                <>
                  <p>
                    Sky Client and Sky Launcher are provided free of charge and &ldquo;as is&rdquo;
                    without warranties of any kind. You remain responsible for following the rules
                    and Terms of Service of any Minecraft server you join.
                  </p>
                  <p className="text-zinc-400">
                    <strong className="text-zinc-200">Fair use of the share API:</strong> Do not
                    submit automated spam, malformed payloads, or personal information through the
                    profile sharing endpoint.
                  </p>
                  <p className="text-zinc-400">
                    <strong className="text-zinc-200">Minecraft ownership:</strong> Online
                    multiplayer and official skin/cape management require a valid Minecraft: Java
                    Edition account signed in through Microsoft.
                  </p>
                </>
              )}
              {legalTab === 'legal' && (
                <>
                  <p>
                    Sky Client is an independent community project and is{' '}
                    <strong className="text-zinc-100">
                      not an official Minecraft product, nor approved by or associated with Mojang
                      AB or Microsoft Corporation
                    </strong>
                    .
                  </p>
                  <p className="text-zinc-400">
                    All game assets, trademarks, and names including Minecraft belong to their
                    respective owners (Mojang AB / Microsoft). Discord is a trademark of Discord
                    Inc.
                  </p>
                  <p className="text-zinc-400">
                    Installer releases are hosted on GitHub Releases, optional mods/packs/shaders
                    are fetched from Modrinth&rsquo;s public API, and web fonts are served via
                    Google Fonts under their respective privacy policies and licenses.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
