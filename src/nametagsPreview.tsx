import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import SkyNametagsPreview from './components/SkyNametagsPreview';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SkyNametagsPreview />
  </StrictMode>,
);
