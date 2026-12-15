import { useMemo } from 'react';

/**
 * Deterministic enterprise SVG barcode visualization (Code-128 style bars)
 * suitable for label printing and product sheets.
 */
export function BarcodePreview({ value, height = 44 }: { value: string; height?: number }) {
  const bars = useMemo(() => {
    const clean = value || '000000000000';
    const items: { x: number; w: number }[] = [];
    let cursor = 6;
    // Start guard
    items.push({ x: cursor, w: 2 });
    cursor += 4;
    items.push({ x: cursor, w: 1 });
    cursor += 3;

    for (let i = 0; i < clean.length; i++) {
      const code = clean.charCodeAt(i);
      const w1 = (code % 3) + 1;
      const g1 = ((code >> 2) % 2) + 1;
      const w2 = ((code >> 3) % 2) + 1;
      const g2 = ((code >> 4) % 2) + 1;
      items.push({ x: cursor, w: w1 });
      cursor += w1 + g1;
      items.push({ x: cursor, w: w2 });
      cursor += w2 + g2;
    }

    // Stop guard
    items.push({ x: cursor, w: 2 });
    cursor += 4;
    items.push({ x: cursor, w: 2 });
    cursor += 8;

    return { items, totalWidth: cursor };
  }, [value]);

  return (
    <div className="inline-flex flex-col items-center bg-white border border-slate-200 rounded-md px-3 py-2">
      <svg
        width={bars.totalWidth}
        height={height}
        viewBox={`0 0 ${bars.totalWidth} ${height}`}
        className="max-w-full"
        aria-label={`Barcode ${value}`}
      >
        {bars.items.map((bar, idx) => (
          <rect key={idx} x={bar.x} y={2} width={bar.w} height={height - 4} fill="#142A43" />
        ))}
      </svg>
      <span className="font-mono text-[11px] tracking-widest text-[#142A43] mt-1">{value}</span>
    </div>
  );
}
