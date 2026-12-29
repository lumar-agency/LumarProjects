import type { ActiveSession } from '@lumarcoffe/shared';
import { useEffect, useState } from 'react';
import { useOfflineSync } from './hooks/useOfflineSync';
import { AdminDashboard } from './pages/AdminDashboard';
import { CafePublicPage } from './pages/CafePublicPage';
import { EvolutionPage } from './pages/EvolutionPage';
import {
  getSavedSession,
  isRunningInSimulatorMode,
  saveActiveSession,
} from './services/apiClient';
import {
  isSimulatedLanConnected,
  resetSimulatedDatabase,
  setSimulatedLanConnected,
} from './services/lanSimulator';

type AppView = 'EVOLUTION' | 'ADMIN' | 'CAFE_PAGE';

function resolveInitialView(): { view: AppView; tableId?: string } {
  const params = new URLSearchParams(window.location.search);
  const v = params.get('view');
  const mesa = params.get('mesa') || undefined;
  if (v === 'admin' || window.location.pathname.endsWith('/admin')) {
    return { view: 'ADMIN', tableId: mesa };
  }
  if (v === 'cafe' || mesa || window.location.pathname.endsWith('/cafe')) {
    return { view: 'CAFE_PAGE', tableId: mesa };
  }
  return { view: 'EVOLUTION', tableId: mesa };
}

export function App() {
  const initial = resolveInitialView();
  const [view, setView] = useState<AppView>(initial.view);
  const [preselectedTableId, setPreselectedTableId] = useState<string | undefined>(
    initial.tableId
  );
  const [session, setSession] = useState<ActiveSession | null>(() => getSavedSession());
  const [simMode, setSimMode] = useState<boolean>(() => isRunningInSimulatorMode());
  const [simLanOnline, setSimLanOnline] = useState<boolean>(() => isSimulatedLanConnected());

  const {
    onCafeLan,
    lanUrls,
    cafeInfo,
    pendingCount,
    lastSyncNotice,
    queueOrderOffline,
  } = useOfflineSync(session);

  useEffect(() => {
    const syncFlags = () => {
      setSimMode(isRunningInSimulatorMode());
      setSimLanOnline(isSimulatedLanConnected());
    };
    window.addEventListener('lumarcoffe:mode-changed', syncFlags);
    window.addEventListener('lumarcoffe:lan-toggled', syncFlags);
    return () => {
      window.removeEventListener('lumarcoffe:mode-changed', syncFlags);
      window.removeEventListener('lumarcoffe:lan-toggled', syncFlags);
    };
  }, []);

  const navigateTo = (nextView: AppView, tableId?: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set(
      'view',
      nextView === 'ADMIN' ? 'admin' : nextView === 'CAFE_PAGE' ? 'cafe' : 'evolution'
    );
    if (tableId) {
      url.searchParams.set('mesa', tableId);
      setPreselectedTableId(tableId);
    }
    window.history.pushState({}, '', url.toString());
    setView(nextView);
  };

  const toggleSimulatedLan = () => {
    const next = !simLanOnline;
    setSimulatedLanConnected(next);
    setSimLanOnline(next);
  };

  const handleResetDemo = () => {
    resetSimulatedDatabase();
    saveActiveSession(null);
    setSession(null);
    window.location.reload();
  };

  return (
    <div className="app-shell">
      <nav className="top-nav">
        <div className="brand-cluster" onClick={() => navigateTo('EVOLUTION')}>
          <span className="brand-logo">☕</span>
          <div>
            <strong>LumarCoffe</strong>
            <small>by lumar.agency</small>
          </div>
        </div>

        <div className="view-Segment">
          <button
            className={view === 'EVOLUTION' ? 'switch-btn active' : 'switch-btn'}
            onClick={() => navigateTo('EVOLUTION')}
          >
            📈 Evolução & Roadmap
          </button>
          <button
            className={view === 'ADMIN' ? 'switch-btn active' : 'switch-btn'}
            onClick={() => navigateTo('ADMIN')}
          >
            🖥️ Gestão do Café
          </button>
          <button
            className={view === 'CAFE_PAGE' ? 'switch-btn active' : 'switch-btn'}
            onClick={() => navigateTo('CAFE_PAGE')}
          >
            📱 Página do Café (Clientes)
            {pendingCount > 0 && <span className="nav-badge">{pendingCount}</span>}
          </button>
        </div>
      </nav>

      {simMode && (
        <div className="sim-banner">
          <div className="sim-banner-left">
            <span className="sim-chip">LIVE DEMO · SIMULADOR LAN</span>
            <span>
              Estado simulado do dispositivo:{' '}
              <b>{simLanOnline ? '📡 Na Rede do Café (LAN)' : '📴 Fora do Café (Offline)'}</b>
            </span>
          </div>
          <div className="sim-banner-actions">
            <button
              type="button"
              className={simLanOnline ? 'btn-sim-offline' : 'btn-sim-online'}
              onClick={toggleSimulatedLan}
            >
              {simLanOnline
                ? 'Simular Saída da Rede (Ficar Offline)'
                : 'Simular Regresso ao Wi-Fi do Café (LAN)'}
            </button>
            <button type="button" className="btn-sim-reset" onClick={handleResetDemo}>
              Repor Dados Demo
            </button>
          </div>
        </div>
      )}

      <main>
        {view === 'EVOLUTION' && (
          <EvolutionPage
            onNavigate={(target) => navigateTo(target)}
            onQuickSessionLogin={(s) => setSession(s)}
            activeSession={session}
            pendingOfflineCount={pendingCount}
            onCafeLan={onCafeLan}
          />
        )}
        {view === 'ADMIN' && (
          <AdminDashboard
            session={session}
            onSessionChange={setSession}
            onCafeLan={onCafeLan}
            lanUrls={lanUrls}
            cafeId={cafeInfo?.id ?? 'lumar-cafe-01'}
            pendingCount={pendingCount}
            lastSyncNotice={lastSyncNotice}
            queueOrderOffline={queueOrderOffline}
            onOpenTableInCafePage={(tblId) => navigateTo('CAFE_PAGE', tblId)}
          />
        )}
        {view === 'CAFE_PAGE' && (
          <CafePublicPage
            session={session}
            onSessionChange={setSession}
            onCafeLan={onCafeLan}
            cafeInfo={cafeInfo}
            pendingCount={pendingCount}
            lastSyncNotice={lastSyncNotice}
            queueOrderOffline={queueOrderOffline}
            preselectedTableId={preselectedTableId}
            onJumpToAdmin={() => navigateTo('ADMIN')}
          />
        )}
      </main>

      <footer className="app-footer">
        <span>
          <b>LumarCoffe</b> · Repositório Público{' '}
          <a
            href="https://github.com/lumar-agency/LumarProjects"
            target="_blank"
            rel="noreferrer"
          >
            lumar-agency/LumarProjects
          </a>
        </span>
        <span>Operação Local-First (LAN) · Plano Grátis 100 Artigos / 5 Staff</span>
      </footer>
    </div>
  );
}
