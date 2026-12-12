'use client';

import type { NumberlinkInstance } from '@/core/problems/numberlink';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import type { BoardSpec } from '@/lib/inputs';
import { EditorFrame, IssueList, Stepper, type EditorProps } from './parts';

/** ナンバーリンクの盤面のエディタ。縦横の大きさを決め、各マスで空きか数字 1〜K を選ぶ */
export function BoardEditor({ spec, value, onChange }: EditorProps<BoardSpec, NumberlinkInstance>) {
  const { dict } = useI18n();
  const { limits } = spec;
  const issues = spec.check(value);
  const count = new Map<number, number>();
  for (const row of value.cells) for (const v of row) if (v > 0) count.set(v, (count.get(v) ?? 0) + 1);

  const resize = (rows: number, cols: number) => {
    const clamp = (x: number) => Math.min(Math.max(x, limits.minSide), limits.maxSide);
    const R = clamp(rows);
    const C = clamp(cols);
    const cells = Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => value.cells[r]?.[c] ?? 0));
    onChange({ rows: R, cols: C, cells }, 'gui');
  };
  const setCell = (r: number, c: number, v: number) =>
    onChange({ ...value, cells: value.cells.map((row, i) => row.map((x, j) => (i === r && j === c ? v : x))) }, 'gui');

  return (
    <EditorFrame
      presets={spec.presets}
      value={value}
      onPreset={(s) => onChange(s, 'preset')}
      footer={
        <>
          <IssueList issues={issues} />
          <p className="text-xs text-muted">{fmt(dict.boardEditor.limits, { max: limits.maxSide, pairs: limits.maxPairs })}</p>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Stepper label={dict.boardEditor.rows} value={value.rows} min={limits.minSide} max={limits.maxSide} onChange={(n) => resize(n, value.cols)} />
        <Stepper label={dict.boardEditor.cols} value={value.cols} min={limits.minSide} max={limits.maxSide} onChange={(n) => resize(value.rows, n)} />
      </div>
      <p className="mb-3 text-sm text-muted">{dict.boardEditor.help}</p>
      <table className="border-collapse">
        <tbody>
          {value.cells.map((row, r) => (
            <tr key={r}>
              {row.map((v, c) => {
                const odd = v > 0 && count.get(v) !== 2;
                return (
                  <td key={c} className="p-0">
                    <select
                      aria-label={fmt(dict.boardEditor.cell, { r: r + 1, c: c + 1 })}
                      aria-invalid={odd || undefined}
                      value={v}
                      onChange={(e) => setCell(r, c, Number(e.target.value))}
                      className={`h-12 w-12 appearance-none border text-center font-mono text-lg font-bold sm:h-14 sm:w-14 ${
                        odd ? 'border-bad bg-bad/10 text-bad' : v === 0 ? 'border-line bg-surface-2 text-muted' : 'border-line-strong bg-surface'
                      }`}
                    >
                      <option value={0}>·</option>
                      {Array.from({ length: limits.maxPairs }, (_, k) => (
                        <option key={k + 1} value={k + 1}>
                          {k + 1}
                        </option>
                      ))}
                    </select>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </EditorFrame>
  );
}
