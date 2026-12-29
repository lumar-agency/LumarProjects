import type { ActiveSession, QuickPinEntry, StaffRole } from '@lumarcoffe/shared';
import type { FastifyInstance } from 'fastify';
import crypto from 'node:crypto';
import { z } from 'zod';
import { ENV } from '../config/env.js';
import { db, hashPin } from '../db/connection.js';

const staffLoginSchema = z.object({
  pin: z.string().min(4).max(12),
});

const customerSessionSchema = z.object({
  tableId: z.string().min(1),
});

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/auth/quick-pins', async () => {
    const rows = db
      .prepare(
        `SELECT id, name, role, access_pin as pin
         FROM staff_members WHERE is_active = 1 ORDER BY created_at ASC`
      )
      .all<QuickPinEntry>();

    return { pins: rows };
  });

  app.post('/api/auth/staff-session', async (request, reply) => {
    const parsed = staffLoginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_PAYLOAD', details: parsed.error.flatten() });
    }

    const hashed = hashPin(parsed.data.pin);
    const staff = db
      .prepare(
        `SELECT id, name, role FROM staff_members
         WHERE (pin_hash = ? OR access_pin = ?) AND is_active = 1 LIMIT 1`
      )
      .get(hashed, parsed.data.pin) as { id: string; name: string; role: StaffRole } | undefined;

    if (!staff) {
      return reply.code(401).send({ error: 'INVALID_PIN', message: 'PIN inválido ou funcionário inativo.' });
    }

    const sessionToken = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();

    db.prepare(
      `INSERT INTO sessions (token, actor_type, cafe_id, staff_id, expires_at)
       VALUES (?, 'STAFF', ?, ?, ?)`
    ).run(sessionToken, ENV.CAFE_ID, staff.id, expiresAt);

    const session: ActiveSession = {
      sessionToken,
      actorType: 'STAFF',
      cafeId: ENV.CAFE_ID,
      staffId: staff.id,
      staffName: staff.name,
      staffRole: staff.role,
      expiresAt,
    };

    return session;
  });

  app.post('/api/auth/customer-session', async (request, reply) => {
    const parsed = customerSessionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_PAYLOAD', details: parsed.error.flatten() });
    }

    const table = db
      .prepare(`SELECT id, label FROM floor_tables WHERE id = ?`)
      .get(parsed.data.tableId) as { id: string; label: string } | undefined;

    if (!table) {
      return reply.code(404).send({ error: 'TABLE_NOT_FOUND', message: 'Mesa não encontrada na disposição do café.' });
    }

    const sessionToken = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();

    db.prepare(
      `INSERT INTO sessions (token, actor_type, cafe_id, table_id, expires_at)
       VALUES (?, 'CUSTOMER', ?, ?, ?)`
    ).run(sessionToken, ENV.CAFE_ID, table.id, expiresAt);

    const session: ActiveSession = {
      sessionToken,
      actorType: 'CUSTOMER',
      cafeId: ENV.CAFE_ID,
      tableId: table.id,
      expiresAt,
    };

    return session;
  });
}
