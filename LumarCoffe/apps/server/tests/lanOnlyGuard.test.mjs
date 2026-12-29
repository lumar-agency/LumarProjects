import assert from 'node:assert/strict';
import test from 'node:test';
import { isPrivateLanIp } from '../dist/middleware/lanOnlyGuard.js';

test('lanOnlyGuard aceita endereços privados da rede do café e bloqueia IPs públicos da Internet', () => {
  assert.equal(isPrivateLanIp('127.0.0.1'), true);
  assert.equal(isPrivateLanIp('::1'), true);
  assert.equal(isPrivateLanIp('192.168.1.45'), true);
  assert.equal(isPrivateLanIp('::ffff:192.168.0.10'), true);
  assert.equal(isPrivateLanIp('10.0.0.12'), true);
  assert.equal(isPrivateLanIp('172.16.5.9'), true);
  assert.equal(isPrivateLanIp('172.31.255.254'), true);

  // IPs públicos externos devem ser recusados
  assert.equal(isPrivateLanIp('8.8.8.8'), false);
  assert.equal(isPrivateLanIp('1.1.1.1'), false);
  assert.equal(isPrivateLanIp('172.32.0.1'), false);
  assert.equal(isPrivateLanIp('203.0.113.55'), false);
});
