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
    version: 'v0.2.0',
    title: 'Editor Visual de Mesas, Fila Offline & GitHub Pages Live Demo',
    date: 'Sprint 2 (Atual)',
    status: 'DONE',
    highlights: [
      'Editor visual da disposição do café com múltiplas zonas, snap-to-grid, rotação, estados de mesa e Inspetor Lateral',
      'Gerador local de Cartão QR Code SVG por mesa para acesso direto à Página do Café (?mesa=...)',
      'Sincronização Store-and-Forward (IndexedDB): pedidos anotados fora da rede são enviados automaticamente ao entrar na LAN e iniciar sessão',
      'Simulador Interativo LAN/Offline integrado para preview contínuo da evolução na GitHub Page da lumar.agency',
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
