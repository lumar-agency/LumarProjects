import type { ActiveSession, OfflineOrderEnvelope } from '@lumarcoffe/shared';
import React, { useEffect, useState } from 'react';
import { FloorEditor } from '../components/FloorEditor';
import { OrdersBoard } from '../components/OrdersBoard';
import { PlanUsageCard } from '../components/PlanUsageCard';
import { QuickPinBar } from '../components/QuickPinBar';
import { StaffManager } from '../components/StaffManager';
import { StockManager } from '../components/StockManager';
import { isRunningInSimulatorMode, lanFetch, saveActiveSession } from '../services/apiClient';
import { subscribeRealtimeEvents } from '../services/realtimeBus';

export function AdminDashboard({
  session,
  onSessionChange,
  onCafeLan,
  lanUrls,
  cafeId,
  pendingCount,
  lastSyncNotice,
  queueOrderOffline,
  onOpenTableInCafePage,
}: {
  session: ActiveSession | null;
  onSessionChange: (s: ActiveSession | null) => void;
  onCafeLan: boolean;
  lanUrls: string[];
  cafeId: string;
  pendingCount: number;
  lastSyncNotice: string | null;
  queueOrderOffline: (order: OfflineOrderEnvelope) => Promise<void>;
  onOpenTableInCafePage: (tableId: string) => void;
}) {
  const [pin, setPin] = useState('1234');
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ORDERS' | 'FLOOR' | 'STOCK' | 'STAFF' | 'PLAN'>(
    'FLOOR'
  );
  const [quotaRefreshKey, setQuotaRefreshKey] = useState(0);
  const [liveAdminToast, setLiveAdminToast] = useState<string | null>(null);

  useEffect(() => {
    return subscribeRealtimeEvents((ev, payload) => {
      if (ev === 'order:created') {
        const data = payload as { tableLabel?: string } | undefined;
        setLiveAdminToast(
          `🔔 Novo pedido recebido ${data?.tableLabel ? `da ${data.tableLabel}` : 'na rede'}!`
        );
      } else if (ev === 'order:synced') {
        const data = payload as { syncedCount?: number } | undefined;
        setLiveAdminToast(
          `🔄 ${data?.syncedCount ?? 1} pedido(s) offline acabaram de sincronizar na rede!`
        );
      }
    });
  }, []);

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

  const handleQuickLoggedIn = (nextSession: ActiveSession) => {
    setAuthError(null);
    onSessionChange(nextSession);
    if (nextSession.staffRole === 'WAITER') {
      setActiveTab('FLOOR');
    }
  };

  return (
    <div className="container">
      <header className="topbar topbar-stacked">
        <div className="topbar-main-row">
          <div>
            <h1>🖥️ LumarCoffe — Painel Staff & Admin</h1>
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
                  Sair
                </button>
              </div>
            ) : (
              <form className="inline-form" style={{ marginBottom: 0 }} onSubmit={handleStaffLogin}>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="PIN Staff"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  style={{ width: '130px' }}
                />
                <button type="submit" className="btn-primary">
                  Entrar com PIN
                </button>
              </form>
            )}
          </div>
        </div>

        {/* PINs de acesso visíveis logo por baixo para ver e abrir com 1 toque em todos os perfis */}
        <QuickPinBar
          activeSession={session}
          onLoggedIn={handleQuickLoggedIn}
          onSelectPinValue={(val) => setPin(val)}
        />
      </header>

      {/* Informação de Sincronização Multi-Dispositivo na Rede Local */}
      {!isRunningInSimulatorMode() && lanUrls.length > 0 ? (
        <div className="lan-share-banner">
          <span>
            📡 <b>Mesma Visão na Tua Rede Wi-Fi:</b> Abre{' '}
            {lanUrls.map((u, idx) => (
              <code key={u} className="lan-url-chip">
                {u}
                {idx < lanUrls.length - 1 ? ' ' : ''}
              </code>
            ))}{' '}
            em qualquer telemóvel/tablet do teu Wi-Fi — todos veem as mesmas mesas e pedidos ao vivo!
          </span>
        </div>
      ) : isRunningInSimulatorMode() ? (
        <div className="lan-share-banner sim">
          <span>
            ℹ️ <b>Nota GitHub Page vs Tua Rede Wi-Fi:</b> Na GitHub Page os dados ficam no browser de cada aparelho (modo demo). Para <b>todos na tua rede Wi-Fi verem exatamente o mesmo ao vivo</b>, basta ligares o servidor local no teu PC (<code>npm start</code>) e abrirem o IP local na porta <code>3000</code>!
          </span>
        </div>
      ) : null}

      {liveAdminToast && (
        <div className="live-order-toast">
          <span>{liveAdminToast}</span>
          <div className="inline-form" style={{ marginBottom: 0 }}>
            {activeTab !== 'ORDERS' && (
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => {
                  setActiveTab('ORDERS');
                  setLiveAdminToast(null);
                }}
              >
                Ver no Admin / Balcão →
              </button>
            )}
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => setLiveAdminToast(null)}
            >
              OK
            </button>
          </div>
        </div>
      )}

      {authError && <div className="alert-error">{authError}</div>}
      {lastSyncNotice && <div className="alert-success">{lastSyncNotice}</div>}

      <nav className="nav-tabs">
        <button
          className={activeTab === 'FLOOR' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('FLOOR')}
        >
          🪑 Espaço & Mesas (Tátil + Pedir)
        </button>
        <button
          className={activeTab === 'ORDERS' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('ORDERS')}
        >
          🔔 Pedidos no Admin / Balcão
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
          👥 Funcionários & PINs
        </button>
        <button
          className={activeTab === 'PLAN' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('PLAN')}
        >
          💶 Plano & Add-ons (5€ / 2€)
        </button>
      </nav>

      {activeTab === 'FLOOR' && (
        <FloorEditor
          session={session}
          onCafeLan={onCafeLan}
          cafeId={cafeId}
          queueOrderOffline={queueOrderOffline}
          onOpenTableInCafePage={onOpenTableInCafePage}
        />
      )}
      {activeTab === 'ORDERS' && <OrdersBoard />}
      {activeTab === 'STOCK' && (
        <StockManager onQuotaChange={() => setQuotaRefreshKey((k) => k + 1)} />
      )}
      {activeTab === 'STAFF' && (
        <StaffManager
          onQuotaChange={() => setQuotaRefreshKey((k) => k + 1)}
          onSwitchSession={onSessionChange}
        />
      )}
      {activeTab === 'PLAN' && <PlanUsageCard refreshKey={quotaRefreshKey} />}
    </div>
  );
}
