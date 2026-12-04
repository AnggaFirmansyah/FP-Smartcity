import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/base.css';
import { useSimStore } from './sim/store';

declare global {
  interface Window { __sim?: { getState: typeof useSimStore.getState } }
}

if (new URLSearchParams(window.location.search).get('qa') === '1') {
  window.__sim = { getState: useSimStore.getState };
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
