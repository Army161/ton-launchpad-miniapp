import { TonConnectUIProvider, THEME } from '@tonconnect/ui-react';
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { BottomNav } from './components/BottomNav';
import { AuthProvider } from './context/AuthContext';
import { WalletProvider } from './context/WalletContext';
import { ToastProvider } from './context/ToastContext';
import { CONFIG } from './lib/config';
import { Create } from './pages/Create';
import { Explore } from './pages/Explore';
import { Home } from './pages/Home';
import { Orders } from './pages/Orders';
import { Portfolio } from './pages/Portfolio';
import { Profile } from './pages/Profile';
import { QuickTrade } from './pages/QuickTrade';
import { TokenDetail } from './pages/TokenDetail';
import { TradeSettings } from './pages/TradeSettings';
import { WalletHub } from './pages/WalletHub';
import { Watchlist } from './pages/Watchlist';
import { displayPrefs } from './lib/tradeSettings';

// The one-time factory deploy (docs/EXECUTION.md, "Factory deploy from a wallet app"): its own chunk, and a route only where it is switched on.
const DeployFactory = lazy(() => import('./pages/DeployFactory').then((m) => ({ default: m.DeployFactory })));

const HIDE_NAV = ['/launch', '/token/', '/buy/', '/sell/', '/deploy-factory'];

function Shell() {
  const { pathname } = useLocation();
  const { reduceMotion } = displayPrefs.use();
  const hideNav = HIDE_NAV.some(
    (p) => pathname === p || pathname.startsWith(p),
  );

  return (
    <div className={`app-shell${hideNav ? ' app-shell--no-nav' : ''}${reduceMotion ? ' reduce-motion' : ''}`}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/watchlist" element={<Watchlist />} />
        <Route path="/launch" element={<Create />} />
        <Route path="/create" element={<Navigate to="/launch" replace />} />
        <Route path="/portfolio" element={<Portfolio />} />
        <Route path="/my-tokens" element={<Navigate to="/portfolio" replace />} />
        <Route path="/wallet" element={<WalletHub />} />
        <Route path="/settings/trading" element={<TradeSettings />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/token/:id" element={<TokenDetail />} />
        <Route path="/buy/:id" element={<QuickTrade key="buy" mode="buy" />} />
        <Route path="/sell/:id" element={<QuickTrade key="sell" mode="sell" />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/profile" element={<Profile />} />
        {CONFIG.factoryDeployPage && (
          <Route
            path="/deploy-factory"
            element={
              <Suspense fallback={<div className="page loading-pulse">Loading…</div>}>
                <DeployFactory />
              </Suspense>
            }
          />
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {!hideNav && <BottomNav />}
    </div>
  );
}

export default function App() {
  return (
    <TonConnectUIProvider
      manifestUrl={CONFIG.manifestUrl}
      uiPreferences={{ theme: THEME.DARK }}
      actionsConfiguration={
        CONFIG.twaReturnUrl ? { twaReturnUrl: CONFIG.twaReturnUrl as `${string}://${string}` } : undefined
      }
    >
      <AuthProvider>
        <WalletProvider>
          <ToastProvider>
            <Shell />
          </ToastProvider>
        </WalletProvider>
      </AuthProvider>
    </TonConnectUIProvider>
  );
}
