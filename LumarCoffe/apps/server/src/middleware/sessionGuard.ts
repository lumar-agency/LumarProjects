import type { FastifyReply, FastifyRequest } from 'fastify';
import { db } from '../db/connection.js';

export interface AuthenticatedActor {
  token: string;
  actorType: 'STAFF' | 'CUSTOMER';
  cafeId: string;
  staffId?: string;
  tableId?: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    sessionActor?: AuthenticatedActor;
  }
}

export async function requireValidSession(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const authHeader = request.headers.authorization;
  const token = authHeader?.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length).trim()
    : undefined;

  if (!token) {
    reply.code(401).send({
      error: 'SESSION_REQUIRED',
      message: 'Sessão não iniciada. Inicie sessão na rede do café para sincronizar ou enviar dados.',
    });
    return;
  }

  const row = db
    .prepare(
      `SELECT token, actor_type, cafe_id, staff_id, table_id, expires_at
       FROM sessions WHERE token = ?`
    )
    .get(token) as
    | {
        token: string;
        actor_type: 'STAFF' | 'CUSTOMER';
        cafe_id: string;
        staff_id: string | null;
        table_id: string | null;
        expires_at: string;
      }
    | undefined;

  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    reply.code(401).send({
      error: 'SESSION_EXPIRED',
      message: 'A sessão expirou ou é inválida. Inicie nova sessão no café.',
    });
    return;
  }

  request.sessionActor = {
    token: row.token,
    actorType: row.actor_type,
    cafeId: row.cafe_id,
    staffId: row.staff_id ?? undefined,
    tableId: row.table_id ?? undefined,
  };
}
