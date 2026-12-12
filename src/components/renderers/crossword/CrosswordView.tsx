'use client';

import { slotCell, slotId, wordId, type CrosswordInstance } from '@/core/problems/crossword';
import { useI18n } from '@/i18n/client';
import { emphasisOf, isVisible, type Emphasis, type RendererProps } from '../types';

const CELL = 22;

const chip = (em: Emphasis, used: boolean): string =>
  em === 'src'
    ? 'border-2 border-hl-src bg-hl-src-soft'
    : em === 'fresh'
      ? 'border-2 border-dashed border-hl-new bg-hl-new-soft fig-new'
      : used
        ? 'border-2 border-sol bg-surface'
        : 'border border-line bg-surface';

/** クロスワードの描画。盤面（枠のマスだけ白）と、語の一覧 */
export function CrosswordView({ instance: c, layout, view, cert, title }: RendererProps<CrosswordInstance>) {
  const { dict } = useI18n();
  const labels = layout?.type === 'labels' ? layout.labels : {};
  const sol = Array.isArray(cert) && cert.length === c.slots.length ? (cert as number[]) : undefined;
  const letters = new Map<string, string>();
  if (sol)
    c.slots.forEach((s, i) => {
      const w = c.words[sol[i]];
      if (w) for (let t = 0; t < s.length; t++) letters.set(slotCell(s, t).join(','), w[t]);
    });
  const used = new Set(sol ?? []);
  const visibleSlots = c.slots.map((_, i) => isVisible(view, `item:${slotId(i)}`));
  const cells = new Map<string, [number, number]>();
  c.slots.forEach((s, i) => {
    if (!visibleSlots[i]) return;
    for (let t = 0; t < s.length; t++) {
      const [r, q] = slotCell(s, t);
      cells.set(`${r},${q}`, [r, q]);
    }
  });
  const w = c.cols * CELL;
  const h = c.rows * CELL;
  return (
    <div role="img" aria-label={title} className="flex h-full flex-col gap-3 overflow-auto p-4 text-sm">
      <svg viewBox={`-4 -4 ${w + 8} ${h + 8}`} className="max-h-[60%] w-full" style={{ minHeight: Math.min(h + 8, 120) }}>
        <rect x={0} y={0} width={w} height={h} fill="var(--line-strong)" opacity={0.35} />
        {[...cells.values()].map(([r, q]) => (
          <g key={`${r},${q}`}>
            <rect x={q * CELL} y={r * CELL} width={CELL} height={CELL} fill="var(--surface)" stroke="var(--line)" />
            {letters.has(`${r},${q}`) && (
              <text
                x={q * CELL + CELL / 2}
                y={r * CELL + CELL / 2 + 0.5}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={12}
                fontWeight={letters.get(`${r},${q}`) === '1' ? 800 : 500}
                fill={letters.get(`${r},${q}`) === '1' ? 'var(--sol)' : 'var(--muted)'}
                fontFamily="var(--font-mono, monospace)"
              >
                {letters.get(`${r},${q}`)}
              </text>
            )}
          </g>
        ))}
        {c.slots.map((s, i) => {
          const key = `item:${slotId(i)}`;
          if (!visibleSlots[i]) return null;
          const em = emphasisOf(view, key);
          const [r0, q0] = slotCell(s, 0);
          const [r1, q1] = slotCell(s, s.length - 1);
          return (
            <rect
              key={key}
              data-ref={key}
              x={q0 * CELL + 1.5}
              y={r0 * CELL + 1.5}
              width={(q1 - q0 + 1) * CELL - 3}
              height={(r1 - r0 + 1) * CELL - 3}
              fill="none"
              rx={3}
              stroke={em === 'src' ? 'var(--hl-src)' : em === 'fresh' ? 'var(--hl-new)' : 'transparent'}
              strokeWidth={em === 'none' ? 0 : 2.4}
              strokeDasharray={em === 'fresh' ? '5 3' : undefined}
            />
          );
        })}
      </svg>
      <div>
        <p className="mb-1 text-xs text-muted">{dict.crossword.words}</p>
        <ul className="flex flex-wrap gap-1.5">
          {c.words.map((word, i) => {
            const key = `item:${wordId(i)}`;
            if (!isVisible(view, key)) return null;
            return (
              <li key={key} data-ref={key} className={`rounded-md px-2 py-0.5 font-mono text-xs break-all ${chip(emphasisOf(view, key), used.has(i))}`}>
                {labels[wordId(i)] && <span className="mr-1.5 font-sans font-semibold text-muted">{labels[wordId(i)]}</span>}
                {word}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
