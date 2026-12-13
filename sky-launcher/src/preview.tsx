import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft } from 'lucide-react';
import App from './App';
import './index.css';

const params = new URLSearchParams(window.location.search);
const isEmbed = params.get('embed') === '1';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isEmbed ? (
      <div className="w-screen h-screen overflow-hidden bg-[#080A0F]">
        <App />
      </div>
    ) : (
      <div className="min-h-screen w-full bg-[#050608] flex flex-col items-center justify-center p-4 gap-3">
        <div className="w-[1040px] max-w-full flex items-center justify-between text-xs text-slate-400">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sky Client site</span>
          </a>
          <span>Sky Launcher Desktop Preview · Windows &amp; Linux</span>
        </div>

        <div className="w-[1040px] max-w-full h-[640px] rounded-xl overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
          <App />
        </div>
      </div>
    )}
  </StrictMode>,
);
