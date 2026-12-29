export type TableShape =
  | 'ROUND'
  | 'SQUARE'
  | 'RECTANGLE'
  | 'COUNTER'
  | 'WALL'
  | 'DOOR'
  | 'PILLAR';

export type TableStatus = 'FREE' | 'OCCUPIED' | 'PENDING_ORDER' | 'WAITING_BILL';

export type FloorSurface = 'CREAM_TILE' | 'WARM_WOOD' | 'CONCRETE' | 'TERRACE_GREEN';

export interface FloorZone {
  id: string;
  name: string;
  width: number;
  height: number;
  surface?: FloorSurface;
  sortOrder: number;
}

export interface FloorTable {
  id: string;
  zoneId: string;
  label: string;
  shape: TableShape;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  seats: number;
  status: TableStatus;
  qrToken: string;
}

export function isStructuralElement(shape: TableShape): boolean {
  return shape === 'WALL' || shape === 'DOOR' || shape === 'PILLAR';
}

export interface CafeLayoutPayload {
  zones: FloorZone[];
  tables: FloorTable[];
}

export type StockUnit = 'un' | 'kg' | 'l' | 'dose';

export interface StockItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  priceCents: number;
  stockQty: number;
  minStockQty: number;
  unit: StockUnit;
  isVisibleOnPage: boolean;
  createdAt: string;
}

export type StaffRole = 'ADMIN' | 'BARISTA' | 'WAITER';

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  accessPin?: string;
  isActive: boolean;
  createdAt: string;
}

export interface QuickPinEntry {
  id: string;
  name: string;
  role: StaffRole;
  pin: string;
}

export type OrderStatus = 'NEW' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED';
export type OrderOrigin = 'CAFE_PAGE' | 'STAFF_POS' | 'OFFLINE_SYNC';

export interface OrderLineInput {
  stockItemId: string;
  nameSnapshot: string;
  unitPriceCents: number;
  quantity: number;
  notes?: string;
}

export interface OfflineOrderEnvelope {
  /** UUID único gerado no dispositivo quando anotado fora/dentro da rede */
  clientOrderUuid: string;
  cafeId: string;
  tableId: string;
  tableLabel: string;
  customerName?: string;
  items: OrderLineInput[];
  notes?: string;
  /** Timestamp ISO do momento exato em que o pedido foi anotado offline */
  recordedOfflineAt: string;
}

export interface OrderRecord {
  id: string;
  clientOrderUuid: string;
  tableId: string;
  tableLabel: string;
  customerName?: string;
  origin: OrderOrigin;
  status: OrderStatus;
  stockWarning: boolean;
  totalCents: number;
  notes?: string;
  items: OrderLineInput[];
  recordedOfflineAt?: string;
  createdAt: string;
}

export interface ActiveSession {
  sessionToken: string;
  actorType: 'STAFF' | 'CUSTOMER';
  cafeId: string;
  staffId?: string;
  staffName?: string;
  staffRole?: StaffRole;
  tableId?: string;
  expiresAt: string;
}

export interface OfflineSyncResult {
  syncedCount: number;
  results: Array<{
    clientOrderUuid: string;
    orderId: string;
    status: 'SYNCED' | 'ALREADY_SYNCED';
    stockWarning: boolean;
  }>;
}
