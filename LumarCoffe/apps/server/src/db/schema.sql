PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS cafe_profile (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  theme_color TEXT NOT NULL DEFAULT '#b45309',
  welcome_message TEXT NOT NULL DEFAULT 'Bem-vindo! Escolha a sua mesa e faça o seu pedido.'
);

CREATE TABLE IF NOT EXISTS subscription_plan (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  extra_stock_packs INTEGER NOT NULL DEFAULT 0 CHECK (extra_stock_packs IN (0, 1)),
  extra_staff_seats INTEGER NOT NULL DEFAULT 0 CHECK (extra_staff_seats >= 0),
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS floor_zones (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  width INTEGER NOT NULL DEFAULT 820,
  height INTEGER NOT NULL DEFAULT 480,
  surface TEXT NOT NULL DEFAULT 'CREAM_TILE',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS floor_tables (
  id TEXT PRIMARY KEY,
  zone_id TEXT NOT NULL REFERENCES floor_zones(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  shape TEXT NOT NULL DEFAULT 'SQUARE',
  x INTEGER NOT NULL,
  y INTEGER NOT NULL,
  width INTEGER NOT NULL DEFAULT 80,
  height INTEGER NOT NULL DEFAULT 80,
  rotation INTEGER NOT NULL DEFAULT 0,
  seats INTEGER NOT NULL DEFAULT 4,
  status TEXT NOT NULL DEFAULT 'FREE',
  qr_token TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stock_items (
  id TEXT PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  stock_qty REAL NOT NULL DEFAULT 0,
  min_stock_qty REAL NOT NULL DEFAULT 5,
  unit TEXT NOT NULL DEFAULT 'un',
  is_visible_on_page INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS staff_members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  access_pin TEXT NOT NULL DEFAULT '1234',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('STAFF', 'CUSTOMER')),
  cafe_id TEXT NOT NULL,
  staff_id TEXT REFERENCES staff_members(id) ON DELETE CASCADE,
  table_id TEXT,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  client_order_uuid TEXT NOT NULL UNIQUE,
  table_id TEXT NOT NULL,
  table_label TEXT NOT NULL,
  customer_name TEXT,
  origin TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'NEW',
  stock_warning INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  recorded_offline_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  stock_item_id TEXT NOT NULL,
  name_snapshot TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  notes TEXT
);
