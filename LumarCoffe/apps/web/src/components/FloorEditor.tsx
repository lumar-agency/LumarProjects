import {
  isStructuralElement,
  type ActiveSession,
  type CafeLayoutPayload,
  type FloorSurface,
  type FloorTable,
  type FloorZone,
  type OfflineOrderEnvelope,
  type TableShape,
  type TableStatus,
} from '@lumarcoffe/shared';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { lanFetch } from '../services/apiClient';
import { subscribeRealtimeEvents } from '../services/realtimeBus';
import { QrCodeCard } from './QrCodeCard';
import { TableOrderModal } from './TableOrderModal';

const STATUS_LABELS: Record<TableStatus, string> = {
  FREE: 'Livre',
  OCCUPIED: 'Ocupada',
  PENDING_ORDER: 'Com Pedido',
  WAITING_BILL: 'Conta',
};

const SHAPE_LABELS: Record<TableShape, string> = {
  SQUARE: 'Mesa Quadrada',
  ROUND: 'Mesa Redonda',
  RECTANGLE: 'Mesa Retangular',
  COUNTER: 'Balcão',
  WALL: '🧱 Parede / Limite',
  DOOR: '🚪 Porta / Entrada',
  PILLAR: '🏛️ Pilar / Obstáculo',
};

export function FloorEditor({
  session,
  onCafeLan,
  cafeId,
  queueOrderOffline,
  onOpenTableInCafePage,
  defaultMode = 'SERVICE',
}: {
  session: ActiveSession | null;
  onCafeLan: boolean;
  cafeId: string;
  queueOrderOffline: (order: OfflineOrderEnvelope) => Promise<void>;
  onOpenTableInCafePage: (tableId: string) => void;
  defaultMode?: 'SERVICE' | 'EDIT';
}) {
  const [layout, setLayout] = useState<CafeLayoutPayload>({ zones: [], tables: [] });
  const [mode, setMode] = useState<'SERVICE' | 'EDIT'>(defaultMode);
  const [activeZoneId, setActiveZoneId] = useState<string>('');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [orderingTable, setOrderingTable] = useState<FloorTable | null>(null);
  const [zoom, setZoom] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 680 ? 0.65 : 1
  );

  const [newLabel, setNewLabel] = useState('');
  const [newShape, setNewShape] = useState<TableShape>('SQUARE');
  const [newZoneName, setNewZoneName] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Refs para arrastar tátil (Pointer Events) sem lag nem saltos
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    tableId: string;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const resizeZoneRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origWidth: number;
    origHeight: number;
  } | null>(null);

  const isDirtyRef = useRef<boolean>(false);

  const loadLayout = useCallback(async (force = false) => {
    if (isDirtyRef.current && !force) return;
    try {
      const data = await lanFetch<CafeLayoutPayload>('/api/layout');
      setLayout(data);
      setActiveZoneId((prev) =>
        prev && data.zones.some((z) => z.id === prev) ? prev : data.zones[0]?.id ?? ''
      );
      setSelectedTableId((prev) =>
        prev && data.tables.some((t) => t.id === prev) ? prev : data.tables[0]?.id ?? null
      );
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao carregar planta',
      });
    }
  }, []);

  useEffect(() => {
    void loadLayout(true);
    return subscribeRealtimeEvents((ev) => {
      if (ev === 'layout:updated' || ev === 'order:created' || ev === 'order:status_changed') {
        void loadLayout(false);
      }
    });
  }, [loadLayout]);

  const activeZone = layout.zones.find((z) => z.id === activeZoneId) ?? layout.zones[0] ?? null;
  const snap = (val: number) => Math.round(val / 10) * 10;

  // Arrastar Mesa / Parede no Tátil ou Rato (Pointer Events)
  const handleTablePointerDown = (e: React.PointerEvent<HTMLDivElement>, table: FloorTable) => {
    e.stopPropagation();
    setSelectedTableId(table.id);

    if (mode === 'SERVICE') {
      if (!isStructuralElement(table.shape)) {
        setOrderingTable(table);
      }
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      tableId: table.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: table.x,
      origY: table.y,
      moved: false,
    };
  };

  const handleTablePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId || !activeZone) return;

    const dx = (e.clientX - st.startClientX) / zoom;
    const dy = (e.clientY - st.startClientY) / zoom;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      st.moved = true;
      isDirtyRef.current = true;
    }

    setLayout((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => {
        if (t.id !== st.tableId) return t;
        const maxX = Math.max(0, activeZone.width - t.width);
        const maxY = Math.max(0, activeZone.height - t.height);
        const nextX = snap(Math.max(0, Math.min(maxX, st.origX + dx)));
        const nextY = snap(Math.max(0, Math.min(maxY, st.origY + dy)));
        return { ...t, x: nextX, y: nextY };
      }),
    }));
  };

  const handleTablePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (st && st.pointerId === e.pointerId) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      dragStateRef.current = null;
    }
  };

  // Arrastar Pega dos Limites do Espaço (Canto Inferior Direito da Sala) no Tátil ou Rato
  const handleBoundaryPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeZone || mode !== 'EDIT') return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeZoneRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origWidth: activeZone.width,
      origHeight: activeZone.height,
    };
  };

  const handleBoundaryPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rz = resizeZoneRef.current;
    if (!rz || rz.pointerId !== e.pointerId || !activeZone) return;
    isDirtyRef.current = true;
    const dx = (e.clientX - rz.startClientX) / zoom;
    const dy = (e.clientY - rz.startClientY) / zoom;
    const nextWidth = snap(Math.max(360, Math.min(1800, rz.origWidth + dx)));
    const nextHeight = snap(Math.max(280, Math.min(1400, rz.origHeight + dy)));
    updateActiveZone({ width: nextWidth, height: nextHeight });
  };

  const handleBoundaryPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (resizeZoneRef.current?.pointerId === e.pointerId) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      resizeZoneRef.current = null;
    }
  };

  const updateActiveZone = (patch: Partial<FloorZone>) => {
    if (!activeZone) return;
    isDirtyRef.current = true;
    setLayout((prev) => {
      const nextZones = prev.zones.map((z) =>
        z.id === activeZone.id ? { ...z, ...patch } : z
      );
      const targetZone = nextZones.find((z) => z.id === activeZone.id)!;
      // Garante que nenhuma mesa fica fora dos novos limites do espaço!
      const clampedTables = prev.tables.map((t) => {
        if (t.zoneId !== targetZone.id) return t;
        return {
          ...t,
          x: Math.min(t.x, Math.max(0, targetZone.width - t.width)),
          y: Math.min(t.y, Math.max(0, targetZone.height - t.height)),
        };
      });
      return { zones: nextZones, tables: clampedTables };
    });
  };

  const addZone = () => {
    const trimmed = newZoneName.trim();
    if (!trimmed) return;
    isDirtyRef.current = true;
    const newZone: FloorZone = {
      id: `zone-${Date.now()}`,
      name: trimmed,
      width: 820,
      height: 480,
      surface: 'CREAM_TILE',
      sortOrder: layout.zones.length,
    };
    setLayout((prev) => ({ ...prev, zones: [...prev.zones, newZone] }));
    setActiveZoneId(newZone.id);
    setNewZoneName('');
  };

  const deleteActiveZone = () => {
    if (!activeZone || layout.zones.length <= 1) return;
    isDirtyRef.current = true;
    const remainingZones = layout.zones.filter((z) => z.id !== activeZone.id);
    setLayout((prev) => ({
      zones: remainingZones,
      tables: prev.tables.filter((t) => t.zoneId !== activeZone.id),
    }));
    setActiveZoneId(remainingZones[0].id);
  };

  const addElementToZone = (shapeOverride?: TableShape) => {
    if (!activeZone) return;
    isDirtyRef.current = true;
    const shape = shapeOverride ?? newShape;
    const structural = isStructuralElement(shape);
    const tableCount = layout.tables.filter((t) => !isStructuralElement(t.shape)).length + 1;

    const dims: Record<TableShape, { w: number; h: number; seats: number; defaultName: string }> = {
      SQUARE: { w: 90, h: 90, seats: 4, defaultName: `Mesa ${tableCount}` },
      ROUND: { w: 92, h: 92, seats: 2, defaultName: `Mesa ${tableCount}` },
      RECTANGLE: { w: 130, h: 88, seats: 6, defaultName: `Mesa ${tableCount}` },
      COUNTER: { w: 220, h: 66, seats: 4, defaultName: `Balcão ${tableCount}` },
      WALL: { w: 200, h: 20, seats: 0, defaultName: 'Parede / Limite' },
      DOOR: { w: 100, h: 24, seats: 0, defaultName: 'Porta / Entrada' },
      PILLAR: { w: 50, h: 50, seats: 0, defaultName: 'Pilar' },
    };

    const spec = dims[shape];
    const newTable: FloorTable = {
      id: `${structural ? 'str' : 'tbl'}-${Date.now()}`,
      zoneId: activeZone.id,
      label: newLabel.trim() || spec.defaultName,
      shape,
      x: 40,
      y: 40,
      width: spec.w,
      height: spec.h,
      rotation: 0,
      seats: spec.seats,
      status: 'FREE',
      qrToken: `qr-${Date.now()}`,
    };
    setLayout((prev) => ({ ...prev, tables: [...prev.tables, newTable] }));
    setSelectedTableId(newTable.id);
    setNewLabel('');
  };

  const updateSelectedTable = (patch: Partial<FloorTable>) => {
    if (!selectedTableId) return;
    isDirtyRef.current = true;
    setLayout((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => (t.id === selectedTableId ? { ...t, ...patch } : t)),
    }));
  };

  const deleteSelectedTable = () => {
    if (!selectedTableId) return;
    isDirtyRef.current = true;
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
      isDirtyRef.current = false;
      setStatusMsg({
        type: 'ok',
        text: '✅ Planta, limites do espaço e mesas guardados e sincronizados em todos os dispositivos da rede!',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao guardar disposição',
      });
    }
  };

  const visibleTables = layout.tables.filter((t) => t.zoneId === activeZone?.id);
  const selectedTable = layout.tables.find((t) => t.id === selectedTableId) ?? null;

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>🪑 Espaço & Mesas do Café (Tátil + Atendimento Direto)</h2>
          <p className="muted">
            {mode === 'SERVICE'
              ? 'Modo Atendimento Ativo: toque numa mesa para adicionar artigos e enviar pedido para o Admin!'
              : 'Modo Editar Espaço: arraste mesas com o dedo/rato, ajuste os limites da sala (metros/px) e adicione paredes ou portas.'}
          </p>
        </div>

        <div className="mode-pill-toggle">
          <button
            type="button"
            className={mode === 'SERVICE' ? 'mode-pill active-service' : 'mode-pill'}
            onClick={() => setMode('SERVICE')}
          >
            🍽️ Atendimento (Tocar Mesa → Pedir)
          </button>
          <button
            type="button"
            className={mode === 'EDIT' ? 'mode-pill active-edit' : 'mode-pill'}
            onClick={() => setMode('EDIT')}
          >
            📐 Personalizar Espaço & Limites
          </button>
          {mode === 'EDIT' && (
            <button className="btn-primary" onClick={() => void saveDisposition()}>
              💾 Guardar Espaço
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className={statusMsg.type === 'ok' ? 'alert-success' : 'alert-error'}>
          {statusMsg.text}
        </div>
      )}

      {/* Seletor de Zonas e Zoom */}
      <div className="toolbar-split">
        <div className="tabs" style={{ marginBottom: 0 }}>
          {layout.zones.map((z) => {
            const count = layout.tables.filter(
              (t) => t.zoneId === z.id && !isStructuralElement(t.shape)
            ).length;
            return (
              <button
                key={z.id}
                type="button"
                className={z.id === activeZone?.id ? 'tab active' : 'tab'}
                onClick={() => setActiveZoneId(z.id)}
              >
                {z.name} <span className="pill-mini">{count} mesas</span>
              </button>
            );
          })}
        </div>

        <div className="inline-form" style={{ marginBottom: 0 }}>
          <span className="muted">Zoom:</span>
          {[0.6, 0.8, 1].map((zVal) => (
            <button
              key={zVal}
              type="button"
              className={Math.abs(zoom - zVal) < 0.06 ? 'btn-secondary btn-sm active-zoom' : 'btn-secondary btn-sm'}
              onClick={() => setZoom(zVal)}
            >
              {Math.round(zVal * 100)}%
            </button>
          ))}
        </div>
      </div>

      {/* Controlos de Personalização dos Limites do Espaço (Visíveis em Modo Edição) */}
      {mode === 'EDIT' && activeZone && (
        <div className="space-config-panel">
          <div className="space-config-row">
            <label className="field-inline">
              <span>Zona:</span>
              <input
                value={activeZone.name}
                onChange={(e) => updateActiveZone({ name: e.target.value })}
                style={{ width: '150px' }}
              />
            </label>

            <label className="field-inline">
              <span>Largura Limite ({(activeZone.width / 100).toFixed(1)}m):</span>
              <input
                type="number"
                min={360}
                max={1800}
                step={20}
                value={activeZone.width}
                onChange={(e) =>
                  updateActiveZone({ width: Math.max(360, Number(e.target.value)) })
                }
                style={{ width: '88px' }}
              />
            </label>

            <label className="field-inline">
              <span>Altura Limite ({(activeZone.height / 100).toFixed(1)}m):</span>
              <input
                type="number"
                min={280}
                max={1400}
                step={20}
                value={activeZone.height}
                onChange={(e) =>
                  updateActiveZone({ height: Math.max(280, Number(e.target.value)) })
                }
                style={{ width: '88px' }}
              />
            </label>

            <label className="field-inline">
              <span>Pavimento:</span>
              <select
                value={activeZone.surface ?? 'CREAM_TILE'}
                onChange={(e) =>
                  updateActiveZone({ surface: e.target.value as FloorSurface })
                }
              >
                <option value="WARM_WOOD">🪵 Madeira Quente</option>
                <option value="CREAM_TILE">⬜ Mosaico Creme</option>
                <option value="CONCRETE">🪨 Cimento Industrial</option>
                <option value="TERRACE_GREEN">🌿 Esplanada / Exterior</option>
              </select>
            </label>

            {layout.zones.length > 1 && (
              <button
                type="button"
                className="btn-link-danger"
                onClick={deleteActiveZone}
              >
                Apagar Zona
              </button>
            )}
          </div>

          <div className="space-config-row" style={{ marginTop: '0.55rem' }}>
            <input
              placeholder="Nome (ex: Mesa 8)"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              style={{ width: '150px' }}
            />
            <select
              value={newShape}
              onChange={(e) => setNewShape(e.target.value as TableShape)}
            >
              <option value="SQUARE">Mesa Quadrada</option>
              <option value="ROUND">Mesa Redonda</option>
              <option value="RECTANGLE">Mesa Retangular</option>
              <option value="COUNTER">Balcão</option>
              <option value="WALL">🧱 Parede / Divisória</option>
              <option value="DOOR">🚪 Porta / Entrada</option>
              <option value="PILLAR">🏛️ Pilar / Limite</option>
            </select>
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => addElementToZone()}
            >
              + Adicionar ao Espaço
            </button>

            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => addElementToZone('WALL')}
            >
              + 🧱 Parede
            </button>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => addElementToZone('DOOR')}
            >
              + 🚪 Porta
            </button>

            <div className="inline-form" style={{ marginLeft: 'auto', marginBottom: 0 }}>
              <input
                placeholder="Nova zona (ex: Piso 1)"
                value={newZoneName}
                onChange={(e) => setNewZoneName(e.target.value)}
                style={{ width: '145px' }}
              />
              <button type="button" className="btn-secondary btn-sm" onClick={addZone}>
                + Criar Zona
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="editor-workspace">
        <div className="floor-scroll-viewport">
          {activeZone && (
            <div
              style={{
                width: `${Math.round(activeZone.width * zoom)}px`,
                height: `${Math.round(activeZone.height * zoom)}px`,
                position: 'relative',
              }}
            >
              <div
                ref={canvasRef}
                className={`floor-canvas surface-${(
                  activeZone.surface ?? 'CREAM_TILE'
                ).toLowerCase()} ${mode === 'EDIT' ? 'is-editing' : 'is-service'}`}
                style={{
                  width: `${activeZone.width}px`,
                  height: `${activeZone.height}px`,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                }}
              >
                <div className="zone-dimensions-watermark">
                  Limites: {(activeZone.width / 100).toFixed(1)}m ×{' '}
                  {(activeZone.height / 100).toFixed(1)}m ({activeZone.width}×{activeZone.height}px)
                </div>

                {visibleTables.map((t) => {
                  const structural = isStructuralElement(t.shape);
                  return (
                    <div
                      key={t.id}
                      onPointerDown={(e) => handleTablePointerDown(e, t)}
                      onPointerMove={handleTablePointerMove}
                      onPointerUp={handleTablePointerUp}
                      onPointerCancel={handleTablePointerUp}
                      className={`floor-table shape-${t.shape.toLowerCase()} ${
                        structural ? 'is-structural' : `status-${t.status.toLowerCase()}`
                      } ${t.id === selectedTableId ? 'selected' : ''}`}
                      style={{
                        left: `${t.x}px`,
                        top: `${t.y}px`,
                        width: `${t.width}px`,
                        height: `${t.height}px`,
                        transform: `rotate(${t.rotation}deg)`,
                      }}
                    >
                      <strong>{t.label}</strong>
                      {!structural && (
                        <>
                          <span>{t.seats} lug.</span>
                          <small>
                            {mode === 'SERVICE' ? '➕ Pedir' : STATUS_LABELS[t.status]}
                          </small>
                        </>
                      )}
                    </div>
                  );
                })}

                {mode === 'EDIT' && (
                  <div
                    className="zone-resize-handle"
                    title="Arraste para alterar os limites do espaço"
                    onPointerDown={handleBoundaryPointerDown}
                    onPointerMove={handleBoundaryPointerMove}
                    onPointerUp={handleBoundaryPointerUp}
                    onPointerCancel={handleBoundaryPointerUp}
                  >
                    ↘ Limites
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <aside className="inspector-panel">
          {selectedTable ? (
            <>
              <h3>
                {isStructuralElement(selectedTable.shape) ? '🧱' : '🪑'}{' '}
                {selectedTable.label}
              </h3>

              {!isStructuralElement(selectedTable.shape) && (
                <button
                  type="button"
                  className="btn-primary full-width"
                  style={{ marginBottom: '0.85rem' }}
                  onClick={() => setOrderingTable(selectedTable)}
                >
                  ➕ Adicionar Artigos a {selectedTable.label}
                </button>
              )}

              <label className="field-label">
                Nome / Etiqueta
                <input
                  value={selectedTable.label}
                  onChange={(e) => updateSelectedTable({ label: e.target.value })}
                />
              </label>

              <div className="field-grid-2">
                <label className="field-label">
                  Tipo de Elemento
                  <select
                    value={selectedTable.shape}
                    onChange={(e) => {
                      const nextShape = e.target.value as TableShape;
                      updateSelectedTable({
                        shape: nextShape,
                        seats: isStructuralElement(nextShape) ? 0 : Math.max(1, selectedTable.seats),
                      });
                    }}
                  >
                    {Object.entries(SHAPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>

                {!isStructuralElement(selectedTable.shape) && (
                  <label className="field-label">
                    Estado da Mesa
                    <select
                      value={selectedTable.status}
                      onChange={(e) =>
                        updateSelectedTable({ status: e.target.value as TableStatus })
                      }
                    >
                      <option value="FREE">Livre</option>
                      <option value="OCCUPIED">Ocupada</option>
                      <option value="PENDING_ORDER">Com Pedido</option>
                      <option value="WAITING_BILL">Conta</option>
                    </select>
                  </label>
                )}
              </div>

              <div className="field-grid-3">
                {!isStructuralElement(selectedTable.shape) && (
                  <label className="field-label">
                    Lugares
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={selectedTable.seats}
                      onChange={(e) =>
                        updateSelectedTable({ seats: Math.max(1, Number(e.target.value)) })
                      }
                    />
                  </label>
                )}
                <label className="field-label">
                  Largura (px)
                  <input
                    type="number"
                    min={16}
                    max={800}
                    step={10}
                    value={selectedTable.width}
                    onChange={(e) =>
                      updateSelectedTable({ width: Math.max(16, Number(e.target.value)) })
                    }
                  />
                </label>
                <label className="field-label">
                  Altura (px)
                  <input
                    type="number"
                    min={16}
                    max={800}
                    step={10}
                    value={selectedTable.height}
                    onChange={(e) =>
                      updateSelectedTable({ height: Math.max(16, Number(e.target.value)) })
                    }
                  />
                </label>
                <label className="field-label">
                  Rotação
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

              {!isStructuralElement(selectedTable.shape) && (
                <QrCodeCard
                  table={selectedTable}
                  onOpenTablePage={onOpenTableInCafePage}
                />
              )}

              {mode === 'EDIT' && (
                <button
                  type="button"
                  className="btn-danger-outline full-width"
                  onClick={deleteSelectedTable}
                >
                  Remover Elemento do Espaço
                </button>
              )}
            </>
          ) : (
            <p className="muted">
              Toque numa mesa para adicionar artigos ao pedido ou editar o seu formato e limites.
            </p>
          )}
        </aside>
      </div>

      {orderingTable && (
        <TableOrderModal
          table={orderingTable}
          session={session}
          onCafeLan={onCafeLan}
          cafeId={cafeId}
          queueOrderOffline={queueOrderOffline}
          onClose={() => setOrderingTable(null)}
          onOrderSubmitted={(msg) => {
            setStatusMsg({ type: 'ok', text: msg });
            void loadLayout(true);
          }}
        />
      )}
    </section>
  );
}
