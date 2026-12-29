# ☕ LumarCoffe — Sistema Local-First de Gestão para Cafés

> **Um produto `lumar.agency` — Gestão visual da disposição do café, stock, funcionários e página de pedidos de clientes, 100% operacional na rede local (LAN) do estabelecimento com sincronização offline automática.**

🌐 **Acompanhar Evolução & Testar Simulador Interativo (GitHub Pages):**  
👉 **[https://lumar-agency.github.io/LumarProjects/](https://lumar-agency.github.io/LumarProjects/)**

---

## 📋 Índice

1. [Visão Geral](#-visão-geral)
2. [Modelo Freemium e Preços (Planos & Add-ons)](#-modelo-freemium-e-preços-planos--add-ons)
3. [Funcionalidades Principais](#-funcionalidades-principais)
4. [Arquitetura Local-First & Rede do Café (LAN)](#-arquitetura-local-first--rede-do-café-lan)
5. [Sincronização Offline de Pedidos (Store-and-Forward)](#-sincronização-offline-de-pedidos-store-and-forward)
6. [Modo Dual: Servidor LAN Real vs Simulador GitHub Pages](#-modo-dual-servidor-lan-real-vs-simulador-github-pages)
7. [Estrutura Completa do Projeto](#-estrutura-completa-do-projeto)
8. [Instalação e Arranque na Rede do Café](#-instalação-e-arranque-na-rede-do-café)
9. [Roadmap de Evolução](#-roadmap-de-evolução)

---

## 🎯 Visão Geral

O **LumarCoffe** foi desenhado para cafés, pastelarias, bares e esplanadas que precisam de um software rápido, visual e resiliente, **sem depender de ligação permanente à Internet** para faturar ou receber pedidos às mesas.

O servidor corre localmente num mini-PC, POS ou portátil do próprio café ligado ao router Wi-Fi/Ethernet do estabelecimento. Funcionários e clientes acedem através do browser/PWA na rede local (`http://<IP-DO-CAFE>:3000`), por exemplo lendo o **QR Code gerado para cada mesa**.

Se um funcionário (na esplanada afastada, armazém ou fora do alcance do Wi-Fi) ou um cliente com a página do café aberta anotar pedidos **fora da rede do café**, os pedidos ficam guardados localmente em `IndexedDB` e **assim que o dispositivo voltar à rede do café e a sessão for iniciada, são enviados automaticamente para o estabelecimento**.

---

## 💶 Modelo Freemium e Preços (Planos & Add-ons)

O sistema inclui o motor de quotas `@lumarcoffe/shared` (`QuotaGuard`) aplicado tanto na API SQLite como na interface.

### Plano Base — **Versão Grátis (0 € / mês)**

| Recurso | Limite Incluído (Grátis) | Detalhes |
| :--- | :---: | :--- |
| **Editor de Disposição do Café** | **Ilimitado (Incluído)** | Zonas personalizadas (interior, esplanada, balcão), mesas drag-and-drop, rotação, lugares e QR Code por mesa |
| **Gestão de Stock / Artigos (BD Free)** | **Até 100 artigos** | Produtos registados na base de dados local com controlo de alertas de rutura |
| **Funcionários** | **Até 5 funcionários** | Contas com PIN local e funções (`ADMIN`, `BARISTA`, `WAITER`) |
| **Página de Pedidos do Café (Clientes)** | **Incluído** | Menu digital do café + submissão e controlo de pedidos na LAN + fila offline |
| **Operação Local (LAN) + Sync Offline** | **Incluído** | WebSockets em tempo real + sincronização automática ao iniciar sessão na rede |

### Add-ons Mensais

| Add-on | Custo Mensal | Regra de Capacidade |
| :--- | :---: | :--- |
| **Pack +100 Artigos de Stock** | **+5,00 € / mês** | Aumenta o limite da BD de **100 para até 200 artigos** |
| **Funcionário Extra** | **+2,00 € / mês** *(por cada funcionário a mais)* | Acima dos 5 funcionários gratuitos (ex.: 7 funcionários = +4,00 €/mês) |

---

## ✨ Funcionalidades Principais

1. **Editor Visual da Disposição do Café (`FloorEditor`)**
   - Múltiplas zonas configuráveis (*Sala Interior*, *Esplanada*, *Balcão*, etc.).
   - Drag-and-drop com snap-to-grid, inspeção lateral de mesa (formato, rotação, lugares, dimensões e estado em tempo real).
   - **Gerador de Cartão QR Code por Mesa** (SVG local, zero dependências externas) com link direto para a página de pedidos dessa mesa.
2. **Gestão de Stock e Artigos (`StockManager`)**
   - Barra visual de ocupação da BD (`X / 100` grátis ou `X / 200` com pack de 5€/mês).
   - Pesquisa, filtro por categorias, botões rápidos de ajuste de stock (`-1`, `+1`, `+10`), indicador de **Stock Baixo** e visibilidade na página do café.
3. **Gestão de Funcionários (`StaffManager`)**
   - Barra de lugares `X / 5` grátis (+ extras a 2€/mês), perfis de acesso e PIN encriptado com HMAC-SHA256.
4. **Página do Respetivo Café (`CafePublicPage`) & Quadro de Pedidos (`OrdersBoard`)**
   - Carrinho por mesa, notas personalizadas, cache offline automática do menu e das mesas, e quadro de preparação em tempo real no balcão (`Novo` → `Em Preparação` → `Pronto` → `Entregue`).
5. **Painel de Evolução do Produto (`EvolutionRoadmap`)**
   - Vista dedicada publicada na GitHub Page para acompanhar sprints, estado de cada módulo, changelog e testar a simulação de rede LAN vs Offline.

---

## 🌐 Arquitetura Local-First & Rede do Café (LAN)

```mermaid
flowchart LR
    subgraph ForaRede["Fora da Rede / Sem Wi-Fi"]
        OfflineDev["📱 Telemóvel / Tablet\n(PWA + Fila IndexedDB)"]
    end

    subgraph RedeCafe["Rede Local do Café (LAN Wi-Fi / Ethernet)"]
        Router["📡 Router Local do Café"]
        CustomerPWA["📱 Página do Café (Clientes)"]
        StaffPWA["📲 Backoffice & Balcão"]
        LocalServer["🖥️ Servidor LumarCoffe\n(Fastify + WebSockets)"]
        SQLiteDB[("🗄️ SQLite Local Nativo (node:sqlite WAL)")]
    end

    OfflineDev -. "1. Anota pedidos fora da rede" .-> OfflineDev
    OfflineDev == "2. Liga ao Wi-Fi + Inicia Sessão\nPOST /api/orders/sync" ==> Router
    CustomerPWA <== "LAN HTTP / WS" ==> Router
    StaffPWA <== "LAN HTTP / WS" ==> Router
    Router <==> LocalServer
    LocalServer <==> SQLiteDB
```

---

## 🔄 Sincronização Offline de Pedidos (Store-and-Forward)

O motor `OfflineSyncEngine` garante que qualquer pedido anotado fora da rede é entregue sem duplicações:
1. Cada pedido recebe um `clientOrderUuid` único e `recordedOfflineAt` no momento em que é anotado.
2. Quando o dispositivo **deteta a rede LAN do café** (`GET /api/health/lan`) **E** tem **sessão iniciada** (`STAFF` por PIN ou `CUSTOMER` na mesa), dispara automaticamente `POST /api/orders/sync`.
3. O servidor grava numa transação SQLite idempotente, atualiza o stock (sinalizando `stockWarning` caso algum artigo tenha esgotado entretanto) e notifica o balcão via WebSocket (`order:synced`).

---

## 🧪 Modo Dual: Servidor LAN Real vs Simulador GitHub Pages

Para permitir acompanhar a evolução do **LumarCoffe** online na GitHub Page (`lumar-agency.github.io/LumarProjects/`) sem precisar de ter o servidor Node/SQLite ligado:
- Em ambiente local do café, o cliente usa o servidor Fastify + SQLite real.
- Na GitHub Page, ativa automaticamente o **Simulador Interativo LAN**, incluindo um comutador no topo para simular **"Sair da Rede do Café (Offline)"** → anotar pedidos → **"Voltar à Rede do Café + Iniciar Sessão"** e observar o envio automático em ação!

---

## 📁 Estrutura Completa do Projeto

```text
LumarCoffe/
├── README.md
├── package.json
├── tsconfig.base.json
├── .env.example
├── packages/
│   └── shared/                 # @lumarcoffe/shared — Regras de quotas, tipos e testes unitários
├── apps/
│   ├── server/                 # @lumarcoffe/server — API Fastify, SQLite WAL, lanOnlyGuard, Socket.IO
│   └── web/                    # @lumarcoffe/web — PWA React, Editor de Mesas, Fila Offline e Painel de Evolução
└── scripts/
    └── show-lan-ip.mjs         # Utilitário para listar IPs da rede local do café
```

---

## 🚀 Instalação e Arranque na Rede do Café

```bash
cd LumarCoffe
cp .env.example .env
npm install
npm test
npm run lan:ip
npm run dev
```

- **Painel de Gestão & Evolução:** `http://localhost:5173/?view=admin`
- **Página do Café (Clientes):** `http://localhost:5173/?view=cafe`
- **PIN de Demonstração (Gerente):** `1234`

---

## 🗺️ Roadmap de Evolução

- [x] **Fase 1 (Base & LAN Core):** Monorepo `@lumarcoffe/*`, SQLite WAL, `lanOnlyGuard` (RFC 1918) e motor de quotas Freemium (`100 artigos / +5€`, `5 staff / +2€`).
- [x] **Fase 2 (UX Visual & Sync Offline):** Editor de disposição com inspetor de mesas e QR Code local, fila `IndexedDB` com auto-sync no início de sessão e Simulador Interativo para GitHub Pages.
- [ ] **Fase 3 (Operação de Balcão):** Impressão térmica direta ESC/POS via rede local (porta TCP 9100) e alertas sonoros no balcão/cozinha.
- [ ] **Fase 4 (Fecho de Caixa & Backups):** Relatório diário de turno, exportação CSV/SAF-T simplificado e backup encriptado automático da BD SQLite.
