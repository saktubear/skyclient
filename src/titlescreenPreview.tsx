import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import SkyTitleScreenPreview from './components/SkyTitleScreenPreview';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="w-screen h-screen overflow-hidden bg-black">
      <SkyTitleScreenPreview />
    </div>
  </StrictMode>,
);
