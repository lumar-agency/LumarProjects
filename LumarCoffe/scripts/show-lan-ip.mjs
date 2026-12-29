import os from 'node:os';

const interfaces = os.networkInterfaces();
const port = process.env.PORT || 3000;
const webPort = 5173;

console.log('\n===========================================================');
console.log(' ☕ LumarCoffe — Endereços na Rede Local do Café (LAN)');
console.log('===========================================================\n');

let found = false;
for (const [name, addrs] of Object.entries(interfaces)) {
  if (!addrs) continue;
  for (const addr of addrs) {
    if (addr.family === 'IPv4' && !addr.internal) {
      found = true;
      console.log(`Interface: ${name} (${addr.address})`);
      console.log(`  -> Painel Gestão Café : http://${addr.address}:${webPort}/?view=admin`);
      console.log(`  -> Página de Clientes : http://${addr.address}:${webPort}/?view=cafe`);
      console.log(`  -> Servidor API LAN   : http://${addr.address}:${port}/api/health/lan\n`);
    }
  }
}

if (!found) {
  console.log('Nenhuma interface LAN externa ativa detetada. A correr em localhost (127.0.0.1).\n');
}
