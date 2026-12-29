# LumarProjects

Repositório público da **lumar.agency** dedicado a produtos próprios, SaaS e sistemas open/freemium desenvolvidos internamente.

🌐 **GitHub Page (Evolução & Demo Interativa ao Vivo):**  
👉 **[https://lumar-agency.github.io/LumarProjects/](https://lumar-agency.github.io/LumarProjects/)**

---

## Projetos incluídos

### [`LumarCoffe/`](./LumarCoffe) — LumarCoffe (Gestão Local-First para Cafés)
- **Live Preview & Painel de Evolução:** `https://lumar-agency.github.io/LumarProjects/`
- **Área:** Software POS / Gestão de Cafés, Pastelarias e Esplanadas (Operação 100% em Rede Local LAN + Fila de Sincronização Offline)
- **Resumo:** Sistema freemium criado pela **lumar.agency** para gestão visual da disposição do café (zonas, mesas drag-and-drop e QR Codes por mesa), controlo de stock, gestão de funcionários e página própria do café para pedidos de clientes na rede local. Inclui motor **Store-and-Forward (`IndexedDB`)** que guarda pedidos anotados fora da rede e os envia automaticamente para o estabelecimento assim que o dispositivo entra na rede do café e inicia sessão.
- **Modelo Freemium:**
  - **Versão Grátis (0 €/mês):** Editor completo da disposição do café + Página de pedidos de clientes + BD até **100 artigos** de stock + até **5 funcionários**.
  - **Add-ons Mensais:** **+5 €/mês** para +100 artigos (até 200 artigos) e **+2 €/mês** por cada funcionário adicional além dos 5 gratuitos.
- **Stack:** TypeScript Monorepo, Node.js, Fastify, SQLite (WAL), Socket.IO, React 19, Vite, PWA (Service Worker + IndexedDB).
