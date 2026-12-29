import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { ENV } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const dbPath = path.resolve(process.cwd(), ENV.SQLITE_DB_PATH);
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const sqlite = new DatabaseSync(dbPath);

export interface TypedStatement {
  run(...params: SQLInputValue[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  get<T = unknown>(...params: SQLInputValue[]): T;
  all<T = unknown>(...params: SQLInputValue[]): T[];
}

export const db = {
  exec(sql: string): void {
    sqlite.exec(sql);
  },
  prepare(sql: string): TypedStatement {
    const stmt = sqlite.prepare(sql);
    return {
      run: (...params: SQLInputValue[]) => stmt.run(...params),
      get: <T = unknown>(...params: SQLInputValue[]) => stmt.get(...params) as unknown as T,
      all: <T = unknown>(...params: SQLInputValue[]) => stmt.all(...params) as unknown as T[],
    };
  },
  transaction<Args extends unknown[], Ret>(fn: (...args: Args) => Ret) {
    return (...args: Args): Ret => {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const result = fn(...args);
        sqlite.exec('COMMIT');
        return result;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    };
  },
};

export function hashPin(pin: string): string {
  return crypto
    .createHmac('sha256', ENV.SESSION_SECRET)
    .update(pin)
    .digest('hex');
}

function ensureMigrations(): void {
  const zoneCols = db.prepare(`PRAGMA table_info(floor_zones)`).all<{ name: string }>();
  if (!zoneCols.some((c) => c.name === 'surface')) {
    db.exec(`ALTER TABLE floor_zones ADD COLUMN surface TEXT NOT NULL DEFAULT 'CREAM_TILE'`);
  }
  const staffCols = db.prepare(`PRAGMA table_info(staff_members)`).all<{ name: string }>();
  if (!staffCols.some((c) => c.name === 'access_pin')) {
    db.exec(`ALTER TABLE staff_members ADD COLUMN access_pin TEXT NOT NULL DEFAULT '1234'`);
  }
}

export function initializeDatabase(): void {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schemaSql);
  ensureMigrations();

  db.prepare(
    `INSERT OR IGNORE INTO cafe_profile (id, slug, name) VALUES (?, ?, ?)`
  ).run(ENV.CAFE_ID, ENV.CAFE_SLUG, ENV.CAFE_NAME);

  db.prepare(
    `INSERT OR IGNORE INTO subscription_plan (id, extra_stock_packs, extra_staff_seats, updated_at)
     VALUES (1, 0, 0, ?)`
  ).run(new Date().toISOString());

  const zoneCount = Number(
    (db.prepare(`SELECT COUNT(*) as total FROM floor_zones`).get() as { total: number }).total
  );

  if (zoneCount === 0) {
    db.prepare(
      `INSERT INTO floor_zones (id, name, width, height, surface, sort_order) VALUES
       ('zone-interior', 'Sala Interior', 820, 480, 'WARM_WOOD', 0),
       ('zone-esplanada', 'Esplanada Solar', 860, 500, 'TERRACE_GREEN', 1)`
    ).run();

    const insertTable = db.prepare(
      `INSERT INTO floor_tables (id, zone_id, label, shape, x, y, width, height, rotation, seats, status, qr_token)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'FREE', ?)`
    );

    insertTable.run('tbl-1', 'zone-interior', 'Mesa 1', 'SQUARE', 60, 60, 90, 90, 4, crypto.randomUUID());
    insertTable.run('tbl-2', 'zone-interior', 'Mesa 2', 'ROUND', 220, 60, 90, 90, 2, crypto.randomUUID());
    insertTable.run('tbl-3', 'zone-interior', 'Mesa 3', 'RECTANGLE', 380, 60, 130, 90, 6, crypto.randomUUID());
    insertTable.run('tbl-4', 'zone-interior', 'Balcão Principal', 'COUNTER', 60, 340, 260, 66, 5, crypto.randomUUID());
    insertTable.run('wall-1', 'zone-interior', 'Divisória Vidro', 'WALL', 360, 250, 200, 20, 0, crypto.randomUUID());
    insertTable.run('door-1', 'zone-interior', 'Entrada Café', 'DOOR', 680, 430, 100, 24, 0, crypto.randomUUID());
    insertTable.run('tbl-5', 'zone-esplanada', 'Esplanada 1', 'ROUND', 90, 90, 96, 96, 4, crypto.randomUUID());
    insertTable.run('tbl-6', 'zone-esplanada', 'Esplanada 2', 'ROUND', 260, 90, 96, 96, 4, crypto.randomUUID());
  }

  const staffCount = Number(
    (db.prepare(`SELECT COUNT(*) as total FROM staff_members`).get() as { total: number }).total
  );

  if (staffCount <= 1) {
    const now = new Date().toISOString();
    const upsertStaff = db.prepare(
      `INSERT OR IGNORE INTO staff_members (id, name, role, pin_hash, access_pin, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?)`
    );
    upsertStaff.run('staff-admin-1', 'Gerente Principal', 'ADMIN', hashPin('1234'), '1234', now);
    upsertStaff.run('staff-barista-1', 'Sofia (Balcão/Barista)', 'BARISTA', hashPin('2222'), '2222', now);
    upsertStaff.run('staff-waiter-1', 'Tiago (Mesas/Esplanada)', 'WAITER', hashPin('3333'), '3333', now);
  }

  const stockCount = Number(
    (db.prepare(`SELECT COUNT(*) as total FROM stock_items`).get() as { total: number }).total
  );

  if (stockCount === 0) {
    const now = new Date().toISOString();
    const insertStock = db.prepare(
      `INSERT INTO stock_items (id, sku, name, category, price_cents, stock_qty, min_stock_qty, unit, is_visible_on_page, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    insertStock.run('stk-espresso', 'CAF-001', 'Café Expresso Lumar', 'Cafetaria', 90, 250, 30, 'dose', now);
    insertStock.run('stk-abatanado', 'CAF-002', 'Abatanado Duplo', 'Cafetaria', 120, 180, 20, 'dose', now);
    insertStock.run('stk-galao', 'CAF-003', 'Galão Artesanal', 'Cafetaria', 150, 120, 20, 'dose', now);
    insertStock.run('stk-nata', 'PAS-001', 'Pastel de Nata Quente', 'Pastelaria', 130, 48, 10, 'un', now);
    insertStock.run('stk-croissant', 'PAS-002', 'Croissant Brioche Misto', 'Pastelaria', 240, 22, 8, 'un', now);
    insertStock.run('stk-torrada', 'SNK-001', 'Torrada Pão Alentejano', 'Padaria & Snacks', 190, 35, 8, 'un', now);
    insertStock.run('stk-sumo', 'BEB-001', 'Sumo de Laranja Natural', 'Bebidas', 260, 30, 8, 'un', now);
    insertStock.run('stk-agua', 'BEB-002', 'Água das Pedras 25cl', 'Bebidas', 140, 60, 12, 'un', now);
  }
}
