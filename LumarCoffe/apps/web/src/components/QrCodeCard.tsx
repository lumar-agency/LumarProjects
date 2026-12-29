import type { FloorTable } from '@lumarcoffe/shared';

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Gera uma matriz visual estilo QR determinística em SVG local (sem pedir APIs externas na Internet,
 * ideal para operação 100% offline/LAN no café).
 */
export function QrCodeCard({
  table,
  onOpenTablePage,
}: {
  table: FloorTable;
  onOpenTablePage: (tableId: string) => void;
}) {
  const size = 21;
  const seedBase = `${table.id}:${table.qrToken}:${table.label}`;
  const baseUrl = `${window.location.origin}${window.location.pathname}?view=cafe&mesa=${encodeURIComponent(
    table.id
  )}`;

  const isFinderCell = (r: number, c: number) => {
    const inTopLeft = r < 7 && c < 7;
    const inTopRight = r < 7 && c >= size - 7;
    const inBottomLeft = r >= size - 7 && c < 7;
    if (!inTopLeft && !inTopRight && !inBottomLeft) return null;

    const lr = r < 7 ? r : r - (size - 7);
    const lc = c < 7 ? c : c - (size - 7);
    const border = lr === 0 || lr === 6 || lc === 0 || lc === 6;
    const center = lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4;
    return border || center;
  };

  const cells: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const finder = isFinderCell(r, c);
      if (finder !== null) {
        if (finder) cells.push({ r, c });
        continue;
      }
      const bit = (hashString(`${seedBase}:${r}:${c}`) & 1) === 1;
      if (bit) cells.push({ r, c });
    }
  }

  return (
    <div className="qr-card">
      <div className="qr-card-badge">CARTÃO DE MESA — REDE DO CAFÉ</div>
      <h4>{table.label}</h4>
      <svg
        viewBox={`0 0 ${size + 2} ${size + 2}`}
        width="136"
        height="136"
        className="qr-svg"
        aria-label={`QR Code ${table.label}`}
      >
        <rect width={size + 2} height={size + 2} fill="#ffffff" rx="1.2" />
        {cells.map((cell, idx) => (
          <rect
            key={idx}
            x={cell.c + 1}
            y={cell.r + 1}
            width="0.95"
            height="0.95"
            fill="#1c1412"
          />
        ))}
      </svg>
      <code className="qr-url">{baseUrl}</code>
      <button
        type="button"
        className="btn-primary btn-sm"
        onClick={() => onOpenTablePage(table.id)}
      >
        Simular Leitura QR desta Mesa →
      </button>
    </div>
  );
}
