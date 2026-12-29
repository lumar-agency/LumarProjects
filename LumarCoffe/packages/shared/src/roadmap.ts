export interface RoadmapMilestone {
  version: string;
  title: string;
  date: string;
  status: 'DONE' | 'IN_PROGRESS' | 'NEXT';
  highlights: string[];
}

export const LUMARCOFFE_EVOLUTION: RoadmapMilestone[] = [
  {
    version: 'v0.1.0',
    title: 'Fundação Local-First & Motor Freemium',
    date: 'Sprint 1',
    status: 'DONE',
    highlights: [
      'Arquitetura Monorepo TypeScript (@lumarcoffe/shared, server, web)',
      'Base de dados local SQLite em modo WAL com zero dependências cloud',
      'Middleware lanOnlyGuard (bloqueio estrito a sub-redes privadas RFC 1918 da LAN do café)',
      'Motor de Quotas: Versão Grátis (100 artigos + 5 funcionários) e Add-ons (+5€/mês até 200 artigos, +2€/mês por funcionário extra)',
    ],
  },
  {
    version: 'v0.2.5',
    title: 'Suporte Tátil Completo, Limites do Espaço, POS por Mesa & Sync Multi-Dispositivo LAN',
    date: 'Sprint 2.5 (Atual)',
    status: 'DONE',
    highlights: [
      'Arrastar tátil fluido (Pointer Events + touch-action) em smartphones e tablets para mover mesas e elementos',
      'Personalização completa dos limites do espaço (largura/altura da sala, pavimento, paredes, portas e pilares)',
      'Modo Operação Staff na Planta: tocar numa mesa abre diretamente o seletor de artigos e envia em tempo real via WebSocket para todos os ecrãs Admin na rede',
      'PINs de acesso rápido visíveis e clicáveis com 1 toque + Servidor LAN unificado (porta 3000) para todos os dispositivos da rede verem exatamente o mesmo estado',
    ],
  },
  {
    version: 'v0.3.0',
    title: 'Operação de Balcão, Impressão Térmica & Alertas Sonoros',
    date: 'Sprint 3',
    status: 'IN_PROGRESS',
    highlights: [
      'Integração direta com impressoras térmicas ESC/POS na rede local (TCP 9100) para talões de cozinha/balcão',
      'Divisão parcial de conta por mesa e histórico rápido dos últimos pedidos da mesa',
      'Modo Ecrã de Cozinha / Barista (KDS) otimizado para tablets fixos no balcão',
    ],
  },
  {
    version: 'v0.4.0',
    title: 'Fecho de Turno, Licenciamento Assinado & Backups Locais',
    date: 'Sprint 4',
    status: 'NEXT',
    highlights: [
      'Validação offline de chave criptográfica Ed25519 para ativação de packs (+100 artigos / +staff) sem internet',
      'Fecho diário de caixa por turno e relatório de consumo de stock',
      'Backup automático encriptado do ficheiro SQLite para pasta local / pen USB',
    ],
  },
];
