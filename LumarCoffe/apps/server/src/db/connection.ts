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

export function initializeDatabase(): void {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schemaSql);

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
      `INSERT INTO floor_zones (id, name, width, height, sort_order) VALUES
       ('zone-interior', 'Sala Interior', 820, 460, 0),
       ('zone-esplanada', 'Esplanada Solar', 820, 460, 1)`
    ).run();

    const insertTable = db.prepare(
      `INSERT INTO floor_tables (id, zone_id, label, shape, x, y, width, height, rotation, seats, status, qr_token)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'FREE', ?)`
    );

    insertTable.run('tbl-1', 'zone-interior', 'Mesa 1', 'SQUARE', 60, 60, 90, 90, 4, crypto.randomUUID());
    insertTable.run('tbl-2', 'zone-interior', 'Mesa 2', 'ROUND', 220, 60, 90, 90, 2, crypto.randomUUID());
    insertTable.run('tbl-3', 'zone-interior', 'Balcão 1', 'COUNTER', 60, 270, 250, 66, 4, crypto.randomUUID());
    insertTable.run('tbl-4', 'zone-esplanada', 'Esplanada 1', 'ROUND', 100, 100, 96, 96, 4, crypto.randomUUID());
  }

  const staffCount = Number(
    (db.prepare(`SELECT COUNT(*) as total FROM staff_members`).get() as { total: number }).total
  );

  if (staffCount === 0) {
    db.prepare(
      `INSERT INTO staff_members (id, name, role, pin_hash, is_active, created_at)
       VALUES (?, ?, 'ADMIN', ?, 1, ?)`
    ).run('staff-admin-1', 'Gerente Principal', hashPin('1234'), new Date().toISOString());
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
    insertStock.run('stk-galao', 'CAF-002', 'Galão Artesanal', 'Cafetaria', 150, 120, 20, 'dose', now);
    insertStock.run('stk-nata', 'PAS-001', 'Pastel de Nata Quente', 'Pastelaria', 130, 48, 10, 'un', now);
    insertStock.run('stk-torrada', 'SNK-001', 'Torrada Pão Alentejano', 'Padaria & Snacks', 190, 35, 8, 'un', now);
    insertStock.run('stk-agua', 'BEB-001', 'Água das Pedras 25cl', 'Bebidas', 140, 60, 12, 'un', now);
  }
}
