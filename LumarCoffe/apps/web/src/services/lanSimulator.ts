import {
  PLAN_PRICING_RULES,
  calculatePlanQuotas,
  canAddStaffMember,
  canAddStockItem,
  type ActiveSession,
  type CafeLayoutPayload,
  type OfflineOrderEnvelope,
  type OfflineSyncResult,
  type OrderOrigin,
  type OrderRecord,
  type OrderStatus,
  type PlanAddonsConfig,
  type QuickPinEntry,
  type StaffMember,
  type StaffRole,
  type StockItem,
} from '@lumarcoffe/shared';
import { notifyLocalSimBroadcast, type RealtimeEventName } from './realtimeBus';

const SIM_DB_KEY = 'lumarcoffe_sim_db_v3';
const SIM_LAN_ONLINE_KEY = 'lumarcoffe_sim_lan_online';

interface SimulatedStaff extends StaffMember {
  pin: string;
}

interface SimulatedDatabase {
  cafe: {
    id: string;
    slug: string;
    name: string;
    themeColor: string;
    welcomeMessage: string;
  };
  addons: PlanAddonsConfig;
  layout: CafeLayoutPayload;
  stock: StockItem[];
  staff: SimulatedStaff[];
  orders: OrderRecord[];
}

function buildInitialSimulatedDb(): SimulatedDatabase {
  const now = new Date().toISOString();
  return {
    cafe: {
      id: 'lumar-cafe-01',
      slug: 'lumar-coffe',
      name: 'LumarCoffe — Torrefação & Pastelaria',
      themeColor: '#b45309',
      welcomeMessage: 'Bem-vindo ao LumarCoffe! Selecione a sua mesa e faça o seu pedido na rede do café.',
    },
    addons: {
      extraStockPacks: 0,
      extraStaffSeats: 0,
    },
    layout: {
      zones: [
        { id: 'zone-interior', name: 'Sala Interior', width: 820, height: 480, surface: 'WARM_WOOD', sortOrder: 0 },
        { id: 'zone-esplanada', name: 'Esplanada Solar', width: 860, height: 500, surface: 'TERRACE_GREEN', sortOrder: 1 },
        { id: 'zone-balcao', name: 'Zona Balcão Rápido', width: 740, height: 380, surface: 'CREAM_TILE', sortOrder: 2 },
      ],
      tables: [
        { id: 'tbl-1', zoneId: 'zone-interior', label: 'Mesa 1', shape: 'SQUARE', x: 50, y: 60, width: 92, height: 92, rotation: 0, seats: 4, status: 'FREE', qrToken: 'qr-lumar-m1' },
        { id: 'tbl-2', zoneId: 'zone-interior', label: 'Mesa 2', shape: 'ROUND', x: 210, y: 60, width: 92, height: 92, rotation: 0, seats: 2, status: 'OCCUPIED', qrToken: 'qr-lumar-m2' },
        { id: 'tbl-3', zoneId: 'zone-interior', label: 'Mesa 3', shape: 'RECTANGLE', x: 370, y: 60, width: 130, height: 88, rotation: 0, seats: 6, status: 'PENDING_ORDER', qrToken: 'qr-lumar-m3' },
        { id: 'tbl-4', zoneId: 'zone-interior', label: 'Balcão Principal', shape: 'COUNTER', x: 50, y: 360, width: 280, height: 68, rotation: 0, seats: 5, status: 'FREE', qrToken: 'qr-lumar-b1' },
        { id: 'wall-1', zoneId: 'zone-interior', label: 'Divisória Vidro', shape: 'WALL', x: 370, y: 240, width: 200, height: 22, rotation: 0, seats: 0, status: 'FREE', qrToken: 'wall-1' },
        { id: 'door-1', zoneId: 'zone-interior', label: 'Entrada Principal', shape: 'DOOR', x: 660, y: 430, width: 110, height: 26, rotation: 0, seats: 0, status: 'FREE', qrToken: 'door-1' },
        { id: 'tbl-5', zoneId: 'zone-esplanada', label: 'Esplanada 1', shape: 'ROUND', x: 90, y: 90, width: 96, height: 96, rotation: 0, seats: 4, status: 'FREE', qrToken: 'qr-lumar-e1' },
        { id: 'tbl-6', zoneId: 'zone-esplanada', label: 'Esplanada 2', shape: 'ROUND', x: 260, y: 90, width: 96, height: 96, rotation: 0, seats: 4, status: 'FREE', qrToken: 'qr-lumar-e2' },
      ],
    },
    stock: [
      { id: 'stk-1', sku: 'CAF-001', name: 'Café Expresso Lumar', category: 'Cafetaria', priceCents: 90, stockQty: 240, minStockQty: 30, unit: 'dose', isVisibleOnPage: true, createdAt: now },
      { id: 'stk-2', sku: 'CAF-002', name: 'Abatanado Duplo', category: 'Cafetaria', priceCents: 120, stockQty: 180, minStockQty: 20, unit: 'dose', isVisibleOnPage: true, createdAt: now },
      { id: 'stk-3', sku: 'CAF-003', name: 'Galão Artesanal', category: 'Cafetaria', priceCents: 150, stockQty: 110, minStockQty: 20, unit: 'dose', isVisibleOnPage: true, createdAt: now },
      { id: 'stk-4', sku: 'CAF-004', name: 'Cappuccino Canela', category: 'Cafetaria', priceCents: 210, stockQty: 75, minStockQty: 15, unit: 'dose', isVisibleOnPage: true, createdAt: now },
      { id: 'stk-5', sku: 'PAS-001', name: 'Pastel de Nata Quente', category: 'Pastelaria', priceCents: 130, stockQty: 42, minStockQty: 12, unit: 'un', isVisibleOnPage: true, createdAt: now },
      { id: 'stk-6', sku: 'PAS-002', name: 'Croissant Brioche Misto', category: 'Pastelaria', priceCents: 240, stockQty: 18, minStockQty: 8, unit: 'un', isVisibleOnPage: true, createdAt: now },
      { id: 'stk-7', sku: 'SNK-001', name: 'Torrada Pão Alentejano', category: 'Padaria & Snacks', priceCents: 190, stockQty: 28, minStockQty: 10, unit: 'un', isVisibleOnPage: true, createdAt: now },
      { id: 'stk-8', sku: 'SNK-002', name: 'Tosta de Abacate & Ovo', category: 'Padaria & Snacks', priceCents: 480, stockQty: 6, minStockQty: 8, unit: 'un', isVisibleOnPage: true, createdAt: now },
      { id: 'stk-9', sku: 'BEB-001', name: 'Sumo de Laranja Natural', category: 'Bebidas', priceCents: 260, stockQty: 32, minStockQty: 10, unit: 'un', isVisibleOnPage: true, createdAt: now },
      { id: 'stk-10', sku: 'BEB-002', name: 'Água das Pedras 25cl', category: 'Bebidas', priceCents: 140, stockQty: 64, minStockQty: 15, unit: 'un', isVisibleOnPage: true, createdAt: now },
    ],
    staff: [
      { id: 'stf-1', name: 'Luís Martinho (Gerente)', role: 'ADMIN', pin: '1234', accessPin: '1234', isActive: true, createdAt: now },
      { id: 'stf-2', name: 'Sofia Costa (Barista)', role: 'BARISTA', pin: '2222', accessPin: '2222', isActive: true, createdAt: now },
      { id: 'stf-3', name: 'Tiago Silva (Esplanada)', role: 'WAITER', pin: '3333', accessPin: '3333', isActive: true, createdAt: now },
    ],
    orders: [
      {
        id: 'ord-demo-1',
        clientOrderUuid: 'uuid-demo-initial-1',
        tableId: 'tbl-3',
        tableLabel: 'Mesa 3',
        customerName: 'Cliente Demo',
        origin: 'CAFE_PAGE',
        status: 'PREPARING',
        stockWarning: false,
        totalCents: 410,
        notes: 'Um expresso bem curto e nata com canela',
        items: [
          { stockItemId: 'stk-1', nameSnapshot: 'Café Expresso Lumar', unitPriceCents: 90, quantity: 1 },
          { stockItemId: 'stk-5', nameSnapshot: 'Pastel de Nata Quente', unitPriceCents: 130, quantity: 1 },
          { stockItemId: 'stk-7', nameSnapshot: 'Torrada Pão Alentejano', unitPriceCents: 190, quantity: 1 },
        ],
        createdAt: now,
      },
    ],
  };
}

function readSimDb(): SimulatedDatabase {
  const raw = localStorage.getItem(SIM_DB_KEY);
  if (!raw) {
    const seeded = buildInitialSimulatedDb();
    localStorage.setItem(SIM_DB_KEY, JSON.stringify(seeded));
    return seeded;
  }
  try {
    return JSON.parse(raw) as SimulatedDatabase;
  } catch {
    const seeded = buildInitialSimulatedDb();
    localStorage.setItem(SIM_DB_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function writeSimDb(db: SimulatedDatabase, event: RealtimeEventName = 'layout:updated', payload?: unknown): void {
  localStorage.setItem(SIM_DB_KEY, JSON.stringify(db));
  notifyLocalSimBroadcast(event, payload);
}

export function isSimulatedLanConnected(): boolean {
  const val = localStorage.getItem(SIM_LAN_ONLINE_KEY);
  return val === null ? true : val === 'true';
}

export function setSimulatedLanConnected(online: boolean): void {
  localStorage.setItem(SIM_LAN_ONLINE_KEY, online ? 'true' : 'false');
  window.dispatchEvent(new CustomEvent('lumarcoffe:lan-toggled', { detail: { online } }));
}

export function resetSimulatedDatabase(): void {
  localStorage.setItem(SIM_DB_KEY, JSON.stringify(buildInitialSimulatedDb()));
  localStorage.setItem(SIM_LAN_ONLINE_KEY, 'true');
  notifyLocalSimBroadcast('layout:updated');
}

export function fillSimulatedStockTo99(): void {
  const db = readSimDb();
  const now = new Date().toISOString();
  let seq = db.stock.length + 1;
  while (db.stock.length < 99) {
    db.stock.push({
      id: `stk-auto-${seq}`,
      sku: `DEMO-${String(seq).padStart(3, '0')}`,
      name: `Artigo Demo Café #${seq}`,
      category: 'Mercearia & Extras',
      priceCents: 150,
      stockQty: 20,
      minStockQty: 5,
      unit: 'un',
      isVisibleOnPage: false,
      createdAt: now,
    });
    seq += 1;
  }
  writeSimDb(db, 'stock:updated');
}

function computeQuota(db: SimulatedDatabase) {
  return calculatePlanQuotas(db.addons, {
    currentStockItems: db.stock.length,
    currentStaffMembers: db.staff.filter((s) => s.isActive).length,
  });
}

function persistSimOrder(
  db: SimulatedDatabase,
  envelope: OfflineOrderEnvelope,
  origin: OrderOrigin
): { orderId: string; alreadyExisted: boolean; stockWarning: boolean } {
  const found = db.orders.find((o) => o.clientOrderUuid === envelope.clientOrderUuid);
  if (found) {
    return {
      orderId: found.id,
      alreadyExisted: true,
      stockWarning: found.stockWarning,
    };
  }

  let totalCents = 0;
  let stockWarning = false;

  for (const line of envelope.items) {
    totalCents += line.unitPriceCents * line.quantity;
    const item = db.stock.find((s) => s.id === line.stockItemId);
    if (!item || item.stockQty < line.quantity) {
      stockWarning = true;
    }
    if (item) {
      item.stockQty = Math.max(0, item.stockQty - line.quantity);
    }
  }

  const orderId = `ord-${Math.random().toString(36).slice(2, 8)}`;
  const newOrder: OrderRecord = {
    id: orderId,
    clientOrderUuid: envelope.clientOrderUuid,
    tableId: envelope.tableId,
    tableLabel: envelope.tableLabel,
    customerName: envelope.customerName,
    origin,
    status: 'NEW',
    stockWarning,
    totalCents,
    notes: envelope.notes,
    items: envelope.items,
    recordedOfflineAt: envelope.recordedOfflineAt,
    createdAt: new Date().toISOString(),
  };

  db.orders.unshift(newOrder);
  const tbl = db.layout.tables.find((t) => t.id === envelope.tableId);
  if (tbl) tbl.status = 'PENDING_ORDER';

  return { orderId, alreadyExisted: false, stockWarning };
}

export async function handleSimulatedLanRequest<T>(
  path: string,
  options: RequestInit,
  activeSession: ActiveSession | null
): Promise<T> {
  if (!isSimulatedLanConnected()) {
    throw new Error('Fora da rede local do café (Simulador LAN desligado).');
  }

  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : undefined;
  const db = readSimDb();

  if (path === '/api/health/lan' && method === 'GET') {
    return {
      ok: true,
      onCafeLan: true,
      simulated: true,
      lanUrls: [],
      cafe: db.cafe,
    } as T;
  }

  if (path === '/api/auth/quick-pins' && method === 'GET') {
    const pins: QuickPinEntry[] = db.staff
      .filter((s) => s.isActive)
      .map((s) => ({
        id: s.id,
        name: s.name,
        role: s.role,
        pin: s.pin,
      }));
    return { pins } as T;
  }

  if (path === '/api/auth/staff-session' && method === 'POST') {
    const member = db.staff.find((s) => s.isActive && s.pin === body.pin);
    if (!member) {
      throw new Error('PIN inválido (clique num dos PINs rápidos abaixo).');
    }
    const session: ActiveSession = {
      sessionToken: `sim-staff-${Date.now()}`,
      actorType: 'STAFF',
      cafeId: db.cafe.id,
      staffId: member.id,
      staffName: member.name,
      staffRole: member.role,
      expiresAt: new Date(Date.now() + 12 * 3600 * 1000).toISOString(),
    };
    return session as T;
  }

  if (path === '/api/auth/customer-session' && method === 'POST') {
    const tbl = db.layout.tables.find((t) => t.id === body.tableId);
    if (!tbl) throw new Error('Mesa não encontrada na disposição do café.');
    const session: ActiveSession = {
      sessionToken: `sim-cust-${Date.now()}`,
      actorType: 'CUSTOMER',
      cafeId: db.cafe.id,
      tableId: tbl.id,
      expiresAt: new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
    };
    return session as T;
  }

  if (path === '/api/layout' && method === 'GET') {
    return db.layout as T;
  }

  if (path === '/api/layout' && method === 'PUT') {
    if (!activeSession) throw new Error('Inicie sessão num dos PINs rápidos para guardar a planta.');
    db.layout = body as CafeLayoutPayload;
    writeSimDb(db, 'layout:updated');
    return { ok: true } as T;
  }

  if (path === '/api/stock' && method === 'GET') {
    return { items: db.stock, quota: computeQuota(db) } as T;
  }

  if (path === '/api/stock' && method === 'POST') {
    if (!activeSession) throw new Error('Inicie sessão num dos PINs rápidos para gerir stock.');
    const check = canAddStockItem(db.addons, db.stock.length);
    if (!check.allowed) {
      throw new Error(check.upgradeHint || 'Limite de artigos do plano atingido.');
    }
    if (db.stock.some((s) => s.sku.toLowerCase() === String(body.sku).toLowerCase())) {
      throw new Error('Já existe um artigo registado com este SKU.');
    }
    const id = `stk-${Math.random().toString(36).slice(2, 8)}`;
    db.stock.unshift({
      id,
      sku: body.sku,
      name: body.name,
      category: body.category,
      priceCents: body.priceCents,
      stockQty: body.stockQty,
      minStockQty: body.minStockQty ?? 5,
      unit: body.unit ?? 'un',
      isVisibleOnPage: body.isVisibleOnPage ?? true,
      createdAt: new Date().toISOString(),
    });
    writeSimDb(db, 'stock:updated');
    return { id, quota: computeQuota(db) } as T;
  }

  if (path.startsWith('/api/stock/') && method === 'PATCH') {
    if (!activeSession) throw new Error('Inicie sessão num dos PINs rápidos para editar stock.');
    const id = path.replace('/api/stock/', '');
    const target = db.stock.find((s) => s.id === id);
    if (!target) throw new Error('Artigo não encontrado.');
    if (body.stockQty !== undefined) target.stockQty = Math.max(0, Number(body.stockQty));
    if (body.priceCents !== undefined) target.priceCents = Number(body.priceCents);
    if (body.isVisibleOnPage !== undefined) target.isVisibleOnPage = Boolean(body.isVisibleOnPage);
    writeSimDb(db, 'stock:updated');
    return { ok: true, quota: computeQuota(db) } as T;
  }

  if (path.startsWith('/api/stock/') && method === 'DELETE') {
    if (!activeSession) throw new Error('Inicie sessão num dos PINs rápidos para remover artigos.');
    const id = path.replace('/api/stock/', '');
    db.stock = db.stock.filter((s) => s.id !== id);
    writeSimDb(db, 'stock:updated');
    return { ok: true, quota: computeQuota(db) } as T;
  }

  if (path === '/api/staff' && method === 'GET') {
    const activeStaff = db.staff
      .filter((s) => s.isActive)
      .map(({ pin, ...rest }) => ({ ...rest, accessPin: pin }));
    return { staff: activeStaff, quota: computeQuota(db) } as T;
  }

  if (path === '/api/staff' && method === 'POST') {
    if (!activeSession) throw new Error('Inicie sessão de gerente para adicionar funcionários.');
    const activeCount = db.staff.filter((s) => s.isActive).length;
    const check = canAddStaffMember(db.addons, activeCount);
    if (!check.allowed) {
      throw new Error(check.upgradeHint || 'Limite de funcionários atingido.');
    }
    const id = `stf-${Math.random().toString(36).slice(2, 8)}`;
    db.staff.push({
      id,
      name: body.name,
      role: body.role as StaffRole,
      pin: body.pin,
      accessPin: body.pin,
      isActive: true,
      createdAt: new Date().toISOString(),
    });
    writeSimDb(db, 'staff:updated');
    return { id, quota: computeQuota(db) } as T;
  }

  if (path.startsWith('/api/staff/') && method === 'DELETE') {
    if (!activeSession) throw new Error('Inicie sessão de gerente para remover funcionários.');
    const id = path.replace('/api/staff/', '');
    const activeStaff = db.staff.filter((s) => s.isActive);
    if (activeStaff.length <= 1) {
      throw new Error('Não é possível remover o último funcionário ativo do café.');
    }
    const member = db.staff.find((s) => s.id === id);
    if (member) member.isActive = false;
    writeSimDb(db, 'staff:updated');
    return { ok: true, quota: computeQuota(db) } as T;
  }

  if (path === '/api/orders' && method === 'GET') {
    return { orders: db.orders } as T;
  }

  if (path === '/api/orders' && method === 'POST') {
    if (!activeSession) throw new Error('Sessão necessária para submeter pedido direto na LAN.');
    const origin: OrderOrigin =
      activeSession.actorType === 'STAFF' ? 'STAFF_POS' : 'CAFE_PAGE';
    const env = body as OfflineOrderEnvelope;
    const outcome = persistSimOrder(db, env, origin);
    writeSimDb(db, 'order:created', {
      orderId: outcome.orderId,
      tableId: env.tableId,
      tableLabel: env.tableLabel,
    });
    return outcome as T;
  }

  if (path === '/api/orders/sync' && method === 'POST') {
    if (!activeSession) throw new Error('Sessão necessária para sincronizar fila offline.');
    const envelopes = (body.orders ?? []) as OfflineOrderEnvelope[];
    const results: OfflineSyncResult['results'] = [];
    let syncedCount = 0;

    for (const env of envelopes) {
      const outcome = persistSimOrder(db, env, 'OFFLINE_SYNC');
      if (!outcome.alreadyExisted) syncedCount += 1;
      results.push({
        clientOrderUuid: env.clientOrderUuid,
        orderId: outcome.orderId,
        status: outcome.alreadyExisted ? 'ALREADY_SYNCED' : 'SYNCED',
        stockWarning: outcome.stockWarning,
      });
    }
    writeSimDb(db, 'order:synced', { syncedCount });
    return { syncedCount, results } as T;
  }

  if (path.startsWith('/api/orders/') && path.endsWith('/status') && method === 'PATCH') {
    if (!activeSession) throw new Error('Inicie sessão de staff para atualizar estados.');
    const id = path.replace('/api/orders/', '').replace('/status', '');
    const ord = db.orders.find((o) => o.id === id);
    if (ord) {
      ord.status = body.status as OrderStatus;
      if (ord.status === 'DELIVERED' || ord.status === 'CANCELLED') {
        const tbl = db.layout.tables.find((t) => t.id === ord.tableId);
        if (tbl) tbl.status = 'OCCUPIED';
      }
      writeSimDb(db, 'order:status_changed', { orderId: id, status: ord.status });
    }
    return { ok: true } as T;
  }

  if (path === '/api/plan' && method === 'GET') {
    return {
      pricingRules: PLAN_PRICING_RULES,
      addons: db.addons,
      quota: computeQuota(db),
    } as T;
  }

  if (path === '/api/plan' && method === 'PATCH') {
    db.addons = {
      extraStockPacks: body.extraStockPacks >= 1 ? 1 : 0,
      extraStaffSeats: Math.max(0, Number(body.extraStaffSeats ?? 0)),
    };
    writeSimDb(db, 'layout:updated');
    return {
      addons: db.addons,
      quota: computeQuota(db),
    } as T;
  }

  throw new Error(`Rota simulada não suportada: ${method} ${path}`);
}
