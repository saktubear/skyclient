import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import SkyClientPreview from './components/SkyClientPreview';
import './index.css';

type Pane = 'both' | 'launcher' | 'client';

function DualPreviewApp() {
  const [pane, setPane] = useState<Pane>('both');

  return (
    <div className="w-screen h-screen bg-black text-white flex flex-col overflow-hidden">
      {/* Compact Top Switcher */}
      <header className="h-12 shrink-0 px-4 bg-[#080808] border-b border-white/[0.14] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <img src="/sky-crest.png?v=2" alt="Sky Client" className="w-5 h-5 rounded" />
          <span className="text-xs sm:text-sm font-bold tracking-tight whitespace-nowrap">
            Sky Preview
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#D71921] shrink-0" />
          <span className="hidden sm:inline text-[11px] font-mono text-[#FFD400]">
            Launcher: Prism .zip Import + Editorial · Client: Clean Hybrid
          </span>
        </div>

        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#111111] border border-white/[0.14]">
          {(
            [
              { id: 'both', label: 'Both' },
              { id: 'launcher', label: 'Launcher' },
              { id: 'client', label: 'Client' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPane(item.id)}
              className={`h-7 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                pane === item.id
                  ? 'bg-white text-black'
                  : 'text-[#A3A3A3] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-2 text-[11px] font-mono text-[#A3A3A3]">
          <a href="/launcher" className="hover:text-white">
            /launcher
          </a>
          <span className="text-white/25">·</span>
          <a href="/client" className="hover:text-white">
            /client
          </a>
          <span className="text-white/25">·</span>
          <a href="/" className="hover:text-white">
            /
          </a>
        </div>
      </header>

      {/* Live Preview Workspace */}
      <main
        className={`flex-1 min-h-0 p-3 grid gap-3 overflow-hidden ${
          pane === 'both' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {(pane === 'both' || pane === 'launcher') && (
          <section className="min-h-0 flex flex-col rounded-xl border border-white/[0.14] bg-[#0A0A0A] overflow-hidden">
            <div className="h-8 px-3 shrink-0 border-b border-white/[0.12] flex items-center justify-between text-[11px] font-mono">
              <span className="text-white font-semibold flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FFD400]" />
                SKY LAUNCHER
              </span>
              <a href="/launcher" className="text-[#A3A3A3] hover:text-white">
                Open full ↗
              </a>
            </div>
            <iframe
              src="/launcher?embed=1"
              title="Sky Launcher live preview"
              className="flex-1 w-full border-0 bg-black"
            />
          </section>
        )}

        {(pane === 'both' || pane === 'client') && (
          <section className="min-h-0 flex flex-col rounded-xl border border-white/[0.14] bg-[#0A0A0A] overflow-hidden">
            <div className="h-8 px-3 shrink-0 border-b border-white/[0.12] flex items-center justify-between text-[11px] font-mono">
              <span className="text-white font-semibold flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D71921]" />
                SKY CLIENT
              </span>
              <a href="/client" className="text-[#A3A3A3] hover:text-white">
                Open full ↗
              </a>
            </div>
            <div className="flex-1 min-h-0 relative">
              <SkyClientPreview />
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DualPreviewApp />
  </StrictMode>,
);
