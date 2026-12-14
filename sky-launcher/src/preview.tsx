import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="w-screen h-screen overflow-hidden bg-[#080A0F]">
      <App />
    </div>
  </StrictMode>,
);
