import type { FastifyReply, FastifyRequest } from 'fastify';
import { ENV } from '../config/env.js';

/**
 * Verifica se o endereço IP pertence exclusivamente à rede local do café
 * (Loopback, RFC 1918 Private IPv4 ou Link-Local / ULA IPv6).
 */
export function isPrivateLanIp(rawIp: string): boolean {
  const ip = rawIp.replace(/^::ffff:/, '').trim();

  if (ip === '127.0.0.1' || ip === '::1' || ip === 'localhost') {
    return true;
  }

  // IPv6 Unique Local (fc00::/7) ou Link-Local (fe80::/10)
  if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) {
    return true;
  }

  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return false;
  }

  const [a, b] = parts;
  // 10.0.0.0/8
  if (a === 10) return true;
  // 172.16.0.0/12
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.168.0.0/16
  if (a === 192 && b === 168) return true;
  // 169.254.0.0/16 (Link-local)
  if (a === 169 && b === 254) return true;

  return false;
}

export async function lanOnlyGuard(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  if (!ENV.ENFORCE_LAN_ONLY) return;

  if (!isPrivateLanIp(request.ip)) {
    reply.code(403).send({
      error: 'LAN_ACCESS_ONLY',
      message:
        'Acesso negado: este servidor está configurado exclusivamente para a rede local (LAN) do café.',
    });
  }
}
