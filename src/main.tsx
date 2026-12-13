import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { captureReferral } from './lib/referral';
import '@fontsource/permanent-marker/latin-400.css';
import './index.css';
import '@fontsource/barlow-condensed/latin-700-italic.css';
import './royal.css';

const tg = window.Telegram?.WebApp;
captureReferral(tg?.initDataUnsafe?.start_param, window.location.search);
if (tg) {
  tg.ready();
  tg.expand();
  tg.setHeaderColor?.('#04070D');
  tg.setBackgroundColor?.('#04070D');
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
