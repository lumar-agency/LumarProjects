import {
  LUMARCOFFE_EVOLUTION,
  PLAN_PRICING_RULES,
  type ActiveSession,
  type CafeLayoutPayload,
  type OrderRecord,
  type PlanQuotaSummary,
} from '@lumarcoffe/shared';
import { useEffect, useState } from 'react';
import { QuickPinBar } from '../components/QuickPinBar';
import { lanFetch } from '../services/apiClient';

export function EvolutionPage({
  onNavigate,
  onQuickSessionLogin,
  activeSession,
  pendingOfflineCount,
  onCafeLan,
}: {
  onNavigate: (target: 'ADMIN' | 'CAFE_PAGE') => void;
  onQuickSessionLogin: (s: ActiveSession) => void;
  activeSession: ActiveSession | null;
  pendingOfflineCount: number;
  onCafeLan: boolean;
}) {
  const [quota, setQuota] = useState<PlanQuotaSummary | null>(null);
  const [tablesCount, setTablesCount] = useState<number>(0);
  const [zonesCount, setZonesCount] = useState<number>(0);
  const [ordersCount, setOrdersCount] = useState<number>(0);

  useEffect(() => {
    lanFetch<{ quota: PlanQuotaSummary }>('/api/plan')
      .then((res) => setQuota(res.quota))
      .catch(() => {});
    lanFetch<CafeLayoutPayload>('/api/layout')
      .then((res) => {
        setTablesCount(res.tables.length);
        setZonesCount(res.zones.length);
      })
      .catch(() => {});
    lanFetch<{ orders: OrderRecord[] }>('/api/orders')
      .then((res) => setOrdersCount(res.orders.length))
      .catch(() => {});
  }, [onCafeLan, pendingOfflineCount]);

  return (
    <div className="container">
      <section className="hero-banner">
        <div className="hero-content">
          <div className="brand-eyebrow">LUMAR.AGENCY · PRODUTO PRÓPRIO · LUMARPROJECTS</div>
          <h1>☕ LumarCoffe — Evolução & Live Preview</h1>
          <p>
            Software local-first gratuito para cafés: disposição visual de mesas personalizada,
            stock até {PLAN_PRICING_RULES.FREE_STOCK_LIMIT} artigos grátis, até{' '}
            {PLAN_PRICING_RULES.FREE_STAFF_LIMIT} funcionários e página própria do café para
            pedidos na rede local — com fila offline automática assim que o dispositivo e a sessão
            são iniciados.
          </p>
          <div className="hero-actions">
            <button className="btn-hero-primary" onClick={() => onNavigate('ADMIN')}>
              🖥️ Abrir Gestão do Café (Planta, Stock, Staff, Pedidos)
            </button>
            <button className="btn-hero-secondary" onClick={() => onNavigate('CAFE_PAGE')}>
              📱 Testar Página do Café (Pedidos de Clientes)
            </button>
          </div>
        </div>

        <div className="hero-stats-box">
          <h3>Estado Vivo da Instância</h3>
          <div className="mini-stat-row">
            <span>Rede Local (LAN):</span>
            <b className={onCafeLan ? 'text-green' : 'text-amber'}>
              {onCafeLan ? 'Ativa no Café' : 'Fora da Rede (Offline)'}
            </b>
          </div>
          <div className="mini-stat-row">
            <span>Zonas / Mesas na Planta:</span>
            <b>
              {zonesCount} zonas · {tablesCount} mesas
            </b>
          </div>
          <div className="mini-stat-row">
            <span>Stock na Base de Dados:</span>
            <b>
              {quota ? `${quota.currentStockItems} / ${quota.maxStockItems}` : '—'} artigos
            </b>
          </div>
          <div className="mini-stat-row">
            <span>Equipa Ativa:</span>
            <b>
              {quota ? `${quota.currentStaffMembers} / ${quota.maxStaffMembers}` : '—'} funcionários
            </b>
          </div>
          <div className="mini-stat-row">
            <span>Pedidos Registados / Fila Offline:</span>
            <b>
              {ordersCount} na BD · {pendingOfflineCount} em espera
            </b>
          </div>
          <div className="mini-stat-row highlight">
            <span>Mensalidade Atual:</span>
            <b>{quota ? `${quota.monthlyPriceEur.toFixed(2)} € / mês` : '0.00 € / mês'}</b>
          </div>
        </div>
      </section>

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <QuickPinBar
          activeSession={activeSession}
          onLoggedIn={(s) => {
            onQuickSessionLogin(s);
            onNavigate('ADMIN');
          }}
        />
      </div>

      <div className="feature-pillars">
        <div className="pillar-card">
          <span className="pillar-tag">0,00 € / MÊS</span>
          <h3>Versão Grátis Completa</h3>
          <ul>
            <li>Editor visual drag-and-drop da disposição do café e QR por mesa</li>
            <li>Base de dados local até <b>100 artigos</b> de stock</li>
            <li>Até <b>5 funcionários</b> com PIN individual</li>
            <li>Página do respetivo café para controlo de pedidos de clientes</li>
          </ul>
        </div>

        <div className="pillar-card">
          <span className="pillar-tag">LAN + OFFLINE SYNC</span>
          <h3>100% na Rede do Café</h3>
          <ul>
            <li>Isolamento estrito RFC 1918 (`lanOnlyGuard`) sem depender de cloud</li>
            <li>Pedidos anotados fora do café ficam seguros em `IndexedDB`</li>
            <li>Envio automático <b>assim que o dispositivo entra na LAN e inicia sessão</b></li>
            <li>Idempotência por `clientOrderUuid` (zero pedidos duplicados)</li>
          </ul>
        </div>

        <div className="pillar-card">
          <span className="pillar-tag">ADD-ONS SIMPLES</span>
          <h3>Cresce com o Estabelecimento</h3>
          <ul>
            <li>
              <b>+5,00 € / mês</b>: +100 artigos de stock (expande BD até <b>200 artigos</b>)
            </li>
            <li>
              <b>+2,00 € / mês</b>: por cada funcionário extra além dos 5 gratuitos
            </li>
            <li>Controlo em tempo real pelo motor `QuotaGuard`</li>
          </ul>
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2>🧪 Como testar o fluxo "Pedido Fora da Rede → Auto-Sync" nesta GitHub Page</h2>
            <p className="muted">
              Experimente em 30 segundos o comportamento real de um telemóvel que anota pedidos fora do café e regressa à rede:
            </p>
          </div>
        </div>
        <ol className="walkthrough-steps">
          <li>
            Na barra superior de simulação, clique em <b>"Simular Saída da Rede (Ficar Offline)"</b>.
          </li>
          <li>
            Abra a <b>📱 Página do Café (Clientes)</b>, adicione cafés/pastéis ao pedido e clique em{' '}
            <b>"Anotar Pedido Offline"</b> (verá o contador da fila offline subir).
          </li>
          <li>
            Volte a clicar na barra superior em <b>"Simular Regresso ao Wi-Fi do Café (LAN)"</b> e clique em{' '}
            <b>"Iniciar Sessão no Café"</b> — os pedidos são despachados automaticamente e surgem no{' '}
            <b>🖥️ Quadro de Pedidos</b> com a etiqueta <code>🔄 Sync Offline</code>!
          </li>
        </ol>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2>🗺️ Timeline de Evolução — LumarCoffe</h2>
            <p className="muted">
              Registo vivo de progresso técnico publicado automaticamente a partir de <code>lumar-agency/LumarProjects</code>.
            </p>
          </div>
        </div>

        <div className="roadmap-list">
          {LUMARCOFFE_EVOLUTION.map((item) => (
            <div key={item.version} className={`roadmap-item status-${item.status.toLowerCase()}`}>
              <div className="roadmap-meta">
                <span className="version-chip">{item.version}</span>
                <span className="sprint-label">{item.date}</span>
                <span className={`roadmap-status badge-${item.status.toLowerCase()}`}>
                  {item.status === 'DONE'
                    ? '✓ Concluído'
                    : item.status === 'IN_PROGRESS'
                    ? '⚙️ Em Desenvolvimento'
                    : '⏳ Próxima Fase'}
                </span>
              </div>
              <h3>{item.title}</h3>
              <ul>
                {item.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
