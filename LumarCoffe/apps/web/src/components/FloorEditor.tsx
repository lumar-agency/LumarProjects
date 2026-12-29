import type {
  CafeLayoutPayload,
  FloorTable,
  FloorZone,
  TableShape,
  TableStatus,
} from '@lumarcoffe/shared';
import React, { useEffect, useState } from 'react';
import { lanFetch } from '../services/apiClient';
import { QrCodeCard } from './QrCodeCard';

const STATUS_LABELS: Record<TableStatus, string> = {
  FREE: 'Livre',
  OCCUPIED: 'Ocupada',
  PENDING_ORDER: 'Pedido Pendente',
  WAITING_BILL: 'Aguardar Conta',
};

export function FloorEditor({
  onOpenTableInCafePage,
}: {
  onOpenTableInCafePage: (tableId: string) => void;
}) {
  const [layout, setLayout] = useState<CafeLayoutPayload>({ zones: [], tables: [] });
  const [activeZoneId, setActiveZoneId] = useState<string>('');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [newShape, setNewShape] = useState<TableShape>('SQUARE');
  const [newZoneName, setNewZoneName] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    lanFetch<CafeLayoutPayload>('/api/layout')
      .then((data) => {
        setLayout(data);
        if (data.zones[0]) setActiveZoneId(data.zones[0].id);
        if (data.tables[0]) setSelectedTableId(data.tables[0].id);
      })
      .catch((err) =>
        setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Erro ao carregar planta' })
      );
  }, []);

  const snap = (val: number) => Math.round(val / 10) * 10;

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!draggingId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setLayout((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => {
        if (t.id !== draggingId) return t;
        const nextX = snap(Math.max(10, Math.min(rect.width - t.width - 10, e.clientX - rect.left - t.width / 2)));
        const nextY = snap(Math.max(10, Math.min(rect.height - t.height - 10, e.clientY - rect.top - t.height / 2)));
        return { ...t, x: nextX, y: nextY };
      }),
    }));
  };

  const addZone = () => {
    const trimmed = newZoneName.trim();
    if (!trimmed) return;
    const newZone: FloorZone = {
      id: `zone-${Date.now()}`,
      name: trimmed,
      width: 820,
      height: 460,
      sortOrder: layout.zones.length,
    };
    setLayout((prev) => ({ ...prev, zones: [...prev.zones, newZone] }));
    setActiveZoneId(newZone.id);
    setNewZoneName('');
  };

  const addTable = () => {
    if (!activeZoneId) return;
    const nextNum = layout.tables.length + 1;
    const width = newShape === 'COUNTER' ? 220 : newShape === 'RECTANGLE' ? 130 : 90;
    const height = newShape === 'COUNTER' ? 66 : 90;
    const newTable: FloorTable = {
      id: `tbl-${Date.now()}`,
      zoneId: activeZoneId,
      label: newLabel.trim() || `Mesa ${nextNum}`,
      shape: newShape,
      x: 40,
      y: 40,
      width,
      height,
      rotation: 0,
      seats: newShape === 'ROUND' ? 2 : 4,
      status: 'FREE',
      qrToken: `qr-${Date.now()}`,
    };
    setLayout((prev) => ({ ...prev, tables: [...prev.tables, newTable] }));
    setSelectedTableId(newTable.id);
    setNewLabel('');
  };

  const updateSelectedTable = (patch: Partial<FloorTable>) => {
    if (!selectedTableId) return;
    setLayout((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => (t.id === selectedTableId ? { ...t, ...patch } : t)),
    }));
  };

  const deleteSelectedTable = () => {
    if (!selectedTableId) return;
    setLayout((prev) => ({
      ...prev,
      tables: prev.tables.filter((t) => t.id !== selectedTableId),
    }));
    setSelectedTableId(null);
  };

  const saveDisposition = async () => {
    setStatusMsg(null);
    try {
      await lanFetch('/api/layout', {
        method: 'PUT',
        body: JSON.stringify(layout),
      });
      setStatusMsg({
        type: 'ok',
        text: 'Planta e disposição do café guardadas com sucesso na base de dados local!',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao guardar disposição',
      });
    }
  };

  const visibleTables = layout.tables.filter((t) => t.zoneId === activeZoneId);
  const selectedTable = layout.tables.find((t) => t.id === selectedTableId) ?? null;

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>🪑 Editor Visual da Disposição do Café (100% Grátis Incluído)</h2>
          <p className="muted">
            Personalize zonas, arraste mesas com alinhamento à grelha, defina lugares e gere o QR Code local por mesa.
          </p>
        </div>
        <button className="btn-primary" onClick={() => void saveDisposition()}>
          💾 Guardar Disposição na LAN
        </button>
      </div>

      {statusMsg && (
        <div className={statusMsg.type === 'ok' ? 'alert-success' : 'alert-error'}>
          {statusMsg.text}
        </div>
      )}

      <div className="toolbar-split">
        <div className="tabs">
          {layout.zones.map((z) => {
            const count = layout.tables.filter((t) => t.zoneId === z.id).length;
            return (
              <button
                key={z.id}
                className={z.id === activeZoneId ? 'tab active' : 'tab'}
                onClick={() => setActiveZoneId(z.id)}
              >
                {z.name} <span className="pill-mini">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="inline-form">
          <input
            placeholder="Nova zona (ex: Terraço)"
            value={newZoneName}
            onChange={(e) => setNewZoneName(e.target.value)}
          />
          <button type="button" className="btn-secondary" onClick={addZone}>
            + Zona
          </button>
        </div>
      </div>

      <div className="inline-form surface-bar">
        <input
          placeholder="Nome (ex: Mesa 7)"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
        />
        <select
          value={newShape}
          onChange={(e) => setNewShape(e.target.value as TableShape)}
        >
          <option value="SQUARE">Quadrada</option>
          <option value="ROUND">Redonda</option>
          <option value="RECTANGLE">Retangular</option>
          <option value="COUNTER">Balcão</option>
        </select>
        <button type="button" className="btn-primary" onClick={addTable}>
          + Adicionar Elemento à Zona
        </button>
        <div className="legend-group">
          <span className="legend-item"><i className="dot free" /> Livre</span>
          <span className="legend-item"><i className="dot occupied" /> Ocupada</span>
          <span className="legend-item"><i className="dot pending" /> Pedido Pendente</span>
          <span className="legend-item"><i className="dot bill" /> Conta</span>
        </div>
      </div>

      <div className="editor-workspace">
        <div
          className="floor-canvas"
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={() => setDraggingId(null)}
          onMouseLeave={() => setDraggingId(null)}
        >
          {visibleTables.length === 0 && (
            <div className="canvas-empty">
              Esta zona ainda não tem mesas. Clique em "+ Adicionar Elemento à Zona".
            </div>
          )}
          {visibleTables.map((t) => (
            <div
              key={t.id}
              onMouseDown={() => {
                setSelectedTableId(t.id);
                setDraggingId(t.id);
              }}
              className={`floor-table shape-${t.shape.toLowerCase()} status-${t.status.toLowerCase()} ${
                t.id === selectedTableId ? 'selected' : ''
              }`}
              style={{
                left: `${t.x}px`,
                top: `${t.y}px`,
                width: `${t.width}px`,
                height: `${t.height}px`,
                transform: `rotate(${t.rotation}deg)`,
              }}
            >
              <strong>{t.label}</strong>
              <span>{t.seats} lug.</span>
              <small>{STATUS_LABELS[t.status]}</small>
            </div>
          ))}
        </div>

        <aside className="inspector-panel">
          {selectedTable ? (
            <>
              <h3>Inspetor: {selectedTable.label}</h3>
              <label className="field-label">
                Etiqueta da Mesa
                <input
                  value={selectedTable.label}
                  onChange={(e) => updateSelectedTable({ label: e.target.value })}
                />
              </label>

              <div className="field-grid-2">
                <label className="field-label">
                  Formato
                  <select
                    value={selectedTable.shape}
                    onChange={(e) =>
                      updateSelectedTable({ shape: e.target.value as TableShape })
                    }
                  >
                    <option value="SQUARE">Quadrada</option>
                    <option value="ROUND">Redonda</option>
                    <option value="RECTANGLE">Retangular</option>
                    <option value="COUNTER">Balcão</option>
                  </select>
                </label>

                <label className="field-label">
                  Estado Atual
                  <select
                    value={selectedTable.status}
                    onChange={(e) =>
                      updateSelectedTable({ status: e.target.value as TableStatus })
                    }
                  >
                    <option value="FREE">Livre</option>
                    <option value="OCCUPIED">Ocupada</option>
                    <option value="PENDING_ORDER">Pedido Pendente</option>
                    <option value="WAITING_BILL">Aguardar Conta</option>
                  </select>
                </label>
              </div>

              <div className="field-grid-3">
                <label className="field-label">
                  Lugares
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={selectedTable.seats}
                    onChange={(e) =>
                      updateSelectedTable({ seats: Math.max(1, Number(e.target.value)) })
                    }
                  />
                </label>
                <label className="field-label">
                  Largura
                  <input
                    type="number"
                    min={60}
                    max={360}
                    step={10}
                    value={selectedTable.width}
                    onChange={(e) =>
                      updateSelectedTable({ width: Math.max(60, Number(e.target.value)) })
                    }
                  />
                </label>
                <label className="field-label">
                  Rotação (°)
                  <select
                    value={selectedTable.rotation}
                    onChange={(e) =>
                      updateSelectedTable({ rotation: Number(e.target.value) })
                    }
                  >
                    <option value={0}>0°</option>
                    <option value={45}>45°</option>
                    <option value={90}>90°</option>
                  </select>
                </label>
              </div>

              <QrCodeCard
                table={selectedTable}
                onOpenTablePage={onOpenTableInCafePage}
              />

              <button
                type="button"
                className="btn-danger-outline full-width"
                onClick={deleteSelectedTable}
              >
                Remover Mesa da Planta
              </button>
            </>
          ) : (
            <p className="muted">
              Clique numa mesa da planta para personalizar dimensões, estado ou imprimir o QR Code da rede local.
            </p>
          )}
        </aside>
      </div>
    </section>
  );
}
