import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import SkyLauncherPreview from './components/SkyLauncherPreview';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SkyLauncherPreview />
  </StrictMode>,
);
