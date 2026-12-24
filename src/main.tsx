import {createRoot} from 'react-dom/client';
import {APIProvider} from '@vis.gl/react-google-maps';
import App from './App.tsx';
import './index.css';

// Tier 1 Google Maps Platform quota/auth failure handler for auto-provisioned keys
(window as unknown as {gm_authFailure?: () => void}).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};
const origError = console.error;
console.error = (...args: unknown[]) => {
  origError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

createRoot(document.getElementById('root')!).render(
  <APIProvider apiKey={mapsApiKey} language="en" region="US">
    <App />
  </APIProvider>
);
