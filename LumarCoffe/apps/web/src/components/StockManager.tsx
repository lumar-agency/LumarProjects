import type { PlanQuotaSummary, StockItem, StockUnit } from '@lumarcoffe/shared';
import React, { useCallback, useEffect, useState } from 'react';
import { isRunningInSimulatorMode, lanFetch } from '../services/apiClient';
import { fillSimulatedStockTo99 } from '../services/lanSimulator';
import { subscribeRealtimeEvents } from '../services/realtimeBus';

export function StockManager({ onQuotaChange }: { onQuotaChange?: () => void }) {
  const [items, setItems] = useState<StockItem[]>([]);
  const [quota, setQuota] = useState<PlanQuotaSummary | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('TODAS');
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Cafetaria');
  const [priceEur, setPriceEur] = useState('1.20');
  const [stockQty, setStockQty] = useState('30');
  const [minStockQty, setMinStockQty] = useState('8');
  const [unit, setUnit] = useState<StockUnit>('un');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadStock = useCallback(async () => {
    try {
      const res = await lanFetch<{ items: StockItem[]; quota: PlanQuotaSummary }>('/api/stock');
      setItems(res.items);
      setQuota(res.quota);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao carregar stock');
    }
  }, []);

  useEffect(() => {
    void loadStock();
    return subscribeRealtimeEvents((ev) => {
      if (ev === 'stock:updated' || ev === 'order:created') void loadStock();
    });
  }, [loadStock]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await lanFetch('/api/stock', {
        method: 'POST',
        body: JSON.stringify({
          sku,
          name,
          category,
          priceCents: Math.round(Number(priceEur) * 100),
          stockQty: Number(stockQty),
          minStockQty: Number(minStockQty),
          unit,
          isVisibleOnPage: true,
        }),
      });
      setSku('');
      setName('');
      await loadStock();
      onQuotaChange?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao criar artigo');
    }
  };

  const adjustQty = async (item: StockItem, delta: number) => {
    setErrorMsg(null);
    try {
      await lanFetch(`/api/stock/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ stockQty: Math.max(0, item.stockQty + delta) }),
      });
      await loadStock();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao atualizar stock');
    }
  };

  const toggleVisibility = async (item: StockItem) => {
    setErrorMsg(null);
    try {
      await lanFetch(`/api/stock/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isVisibleOnPage: !item.isVisibleOnPage }),
      });
      await loadStock();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao alterar visibilidade');
    }
  };

  const removeItem = async (item: StockItem) => {
    setErrorMsg(null);
    try {
      await lanFetch(`/api/stock/${item.id}`, { method: 'DELETE' });
      await loadStock();
      onQuotaChange?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao apagar artigo');
    }
  };

  const categories = ['TODAS', ...Array.from(new Set(items.map((i) => i.category)))];
  const filtered = items.filter((item) => {
    const matchesCat = categoryFilter === 'TODAS' || item.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesText =
      !q || item.name.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q);
    return matchesCat && matchesText;
  });

  const lowStockCount = items.filter((i) => i.stockQty <= i.minStockQty).length;
  const pct = quota ? Math.min(100, Math.round((quota.currentStockItems / quota.maxStockItems) * 100)) : 0;

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>📦 Stock & Artigos da Base de Dados</h2>
          <p className="muted">
            BD Grátis até 100 artigos incluídos. Pack +100 artigos (até 200) por +5,00 €/mês.
          </p>
        </div>

        <div className="quota-meter-wrap">
          {quota && (
            <>
              <div className="quota-meter-head">
                <strong>
                  {quota.currentStockItems} / {quota.maxStockItems} artigos
                </strong>
                <span>{quota.remainingStockSlots} livres</span>
              </div>
              <div className="progress-track">
                <div
                  className={`progress-fill ${pct >= 95 ? 'danger' : pct >= 80 ? 'warn' : ''}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {isRunningInSimulatorMode() && quota && quota.currentStockItems < 99 && (
        <div className="sim-hint-bar">
          <span>
            🧪 <b>Teste Rápido de Quota:</b> Queres testar já o bloqueio ao atingir os 100 artigos da BD Grátis?
          </span>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => {
              fillSimulatedStockTo99();
              void loadStock();
              onQuotaChange?.();
            }}
          >
            Preencher BD até 99 Artigos
          </button>
        </div>
      )}

      {errorMsg && <div className="alert-error">{errorMsg}</div>}

      <form className="inline-form surface-bar" onSubmit={handleCreate}>
        <input
          required
          placeholder="SKU (ex: CAF-020)"
          value={sku}
          onChange={(e) => setSku(e.target.value)}
        />
        <input
          required
          placeholder="Nome do artigo"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          required
          placeholder="Categoria"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        />
        <input
          required
          type="number"
          step="0.05"
          min="0"
          placeholder="Preço (€)"
          value={priceEur}
          onChange={(e) => setPriceEur(e.target.value)}
          style={{ width: '96px' }}
        />
        <input
          required
          type="number"
          min="0"
          placeholder="Stock"
          value={stockQty}
          onChange={(e) => setStockQty(e.target.value)}
          style={{ width: '86px' }}
        />
        <input
          required
          type="number"
          min="0"
          placeholder="Mín."
          value={minStockQty}
          onChange={(e) => setMinStockQty(e.target.value)}
          style={{ width: '78px' }}
        />
        <select value={unit} onChange={(e) => setUnit(e.target.value as StockUnit)}>
          <option value="un">un</option>
          <option value="dose">dose</option>
          <option value="kg">kg</option>
          <option value="l">l</option>
        </select>
        <button type="submit" className="btn-primary">
          + Registar Artigo
        </button>
      </form>

      <div className="toolbar-split">
        <div className="tabs">
          {categories.map((cat) => (
            <button
              key={cat}
              className={categoryFilter === cat ? 'tab active' : 'tab'}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="inline-form">
          {lowStockCount > 0 && (
            <span className="low-stock-pill">⚠️ {lowStockCount} em stock baixo</span>
          )}
          <input
            placeholder="Pesquisar SKU ou nome..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Artigo</th>
              <th>Categoria</th>
              <th>Preço</th>
              <th>Stock Atual</th>
              <th>Ajuste Rápido</th>
              <th>Página Café</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 60).map((item) => {
              const isLow = item.stockQty <= item.minStockQty;
              return (
                <tr key={item.id}>
                  <td><code>{item.sku}</code></td>
                  <td>
                    <strong>{item.name}</strong>
                    {isLow && <span className="tag-warn">Stock Baixo</span>}
                  </td>
                  <td>{item.category}</td>
                  <td>{(item.priceCents / 100).toFixed(2)} €</td>
                  <td>
                    <b>{item.stockQty}</b> {item.unit} <small className="muted">(mín. {item.minStockQty})</small>
                  </td>
                  <td>
                    <div className="qty-btns">
                      <button type="button" onClick={() => void adjustQty(item, -1)}>-1</button>
                      <button type="button" onClick={() => void adjustQty(item, +1)}>+1</button>
                      <button type="button" onClick={() => void adjustQty(item, +10)}>+10</button>
                    </div>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={item.isVisibleOnPage ? 'vis-btn on' : 'vis-btn off'}
                      onClick={() => void toggleVisibility(item)}
                    >
                      {item.isVisibleOnPage ? 'Visível' : 'Oculto'}
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn-link-danger"
                      onClick={() => void removeItem(item)}
                    >
                      Apagar
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
