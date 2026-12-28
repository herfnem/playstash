import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../assets/app.css';
import { initTheme } from '../../lib/theme';
import App from './app';

initTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
