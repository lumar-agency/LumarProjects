import type { ActiveSession } from '@lumarcoffe/shared';
import React, { useState } from 'react';
import { FloorEditor } from '../components/FloorEditor';
import { OrdersBoard } from '../components/OrdersBoard';
import { PlanUsageCard } from '../components/PlanUsageCard';
import { StaffManager } from '../components/StaffManager';
import { StockManager } from '../components/StockManager';
import { lanFetch, saveActiveSession } from '../services/apiClient';

export function AdminDashboard({
  session,
  onSessionChange,
  onCafeLan,
  pendingCount,
  lastSyncNotice,
  onOpenTableInCafePage,
}: {
  session: ActiveSession | null;
  onSessionChange: (s: ActiveSession | null) => void;
  onCafeLan: boolean;
  pendingCount: number;
  lastSyncNotice: string | null;
  onOpenTableInCafePage: (tableId: string) => void;
}) {
  const [pin, setPin] = useState('1234');
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ORDERS' | 'FLOOR' | 'STOCK' | 'STAFF' | 'PLAN'>(
    'ORDERS'
  );
  const [quotaRefreshKey, setQuotaRefreshKey] = useState(0);

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const nextSession = await lanFetch<ActiveSession>('/api/auth/staff-session', {
        method: 'POST',
        body: JSON.stringify({ pin }),
      });
      saveActiveSession(nextSession);
      onSessionChange(nextSession);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Falha ao iniciar sessão na rede do café'
      );
    }
  };

  const handleLogout = () => {
    saveActiveSession(null);
    onSessionChange(null);
  };

  return (
    <div className="container">
      <header className="topbar">
        <div>
          <h1>🖥️ LumarCoffe — Gestão do Estabelecimento</h1>
          <div className="status-row">
            <span className={onCafeLan ? 'status-dot online' : 'status-dot offline'}>
              {onCafeLan
                ? '📡 Rede Local do Café (LAN Ativa)'
                : '📴 Fora da Rede do Café (Modo Offline)'}
            </span>
            {pendingCount > 0 && (
              <span className="pending-badge">
                ⏳ {pendingCount} pedido(s) offline a aguardar LAN + Sessão
              </span>
            )}
          </div>
        </div>

        <div className="auth-box">
          {session?.actorType === 'STAFF' ? (
            <div className="inline-form" style={{ marginBottom: 0 }}>
              <span className="staff-active-pill">
                👤 <b>{session.staffName}</b> ({session.staffRole})
              </span>
              <button className="btn-secondary btn-sm" onClick={handleLogout}>
                Terminar Sessão
              </button>
            </div>
          ) : (
            <form className="inline-form" style={{ marginBottom: 0 }} onSubmit={handleStaffLogin}>
              <input
                type="password"
                placeholder="PIN Staff (demo: 1234)"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                style={{ width: '175px' }}
              />
              <button type="submit" className="btn-primary">
                Iniciar Sessão Staff
              </button>
            </form>
          )}
        </div>
      </header>

      {!session || session.actorType !== 'STAFF' ? (
        <div className="alert-info">
          💡 <b>Dica:</b> Clique em <b>"Iniciar Sessão Staff"</b> (PIN de demonstração: <code>1234</code>) para guardar alterações na disposição de mesas, stock, funcionários e disparar a sincronização de pedidos pendentes.
        </div>
      ) : null}

      {authError && <div className="alert-error">{authError}</div>}
      {lastSyncNotice && <div className="alert-success">{lastSyncNotice}</div>}

      <nav className="nav-tabs">
        <button
          className={activeTab === 'ORDERS' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('ORDERS')}
        >
          🔔 Pedidos do Café
        </button>
        <button
          className={activeTab === 'FLOOR' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('FLOOR')}
        >
          🪑 Disposição & Mesas
        </button>
        <button
          className={activeTab === 'STOCK' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('STOCK')}
        >
          📦 Stock (100 Grátis)
        </button>
        <button
          className={activeTab === 'STAFF' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('STAFF')}
        >
          👥 Funcionários (5 Grátis)
        </button>
        <button
          className={activeTab === 'PLAN' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('PLAN')}
        >
          💶 Plano & Add-ons (5€ / 2€)
        </button>
      </nav>

      {activeTab === 'ORDERS' && <OrdersBoard />}
      {activeTab === 'FLOOR' && (
        <FloorEditor onOpenTableInCafePage={onOpenTableInCafePage} />
      )}
      {activeTab === 'STOCK' && (
        <StockManager onQuotaChange={() => setQuotaRefreshKey((k) => k + 1)} />
      )}
      {activeTab === 'STAFF' && (
        <StaffManager onQuotaChange={() => setQuotaRefreshKey((k) => k + 1)} />
      )}
      {activeTab === 'PLAN' && <PlanUsageCard refreshKey={quotaRefreshKey} />}
    </div>
  );
}
