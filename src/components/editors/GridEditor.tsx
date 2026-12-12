'use client';

import type { LatinSquareInstance } from '@/core/problems/latin-square-completion';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import type { GridSpec } from '@/lib/inputs';
import { EditorFrame, IssueList, Stepper, type EditorProps } from './parts';

/** 重なっている数字のマス（行・列のどちらかで同じ数字がもう1つある） */
function conflicts(cells: LatinSquareInstance['cells']): Set<string> {
  const out = new Set<string>();
  const n = cells.length;
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const v = cells[r][c];
      if (v === null) continue;
      for (let k = 0; k < n; k++) {
        if (k !== c && cells[r][k] === v) out.add(`${r}-${c}`);
        if (k !== r && cells[k][c] === v) out.add(`${r}-${c}`);
      }
    }
  return out;
}

/** 部分ラテン方陣のエディタ。各マスで空きか 1..n を選ぶ */
export function GridEditor({ spec, value, onChange }: EditorProps<GridSpec, LatinSquareInstance>) {
  const { dict } = useI18n();
  const { limits } = spec;
  const issues = spec.check(value);
  const n = value.order;
  const bad = conflicts(value.cells);

  const resize = (m: number) => {
    const next = Math.min(Math.max(m, limits.minOrder), limits.maxOrder);
    const cells = Array.from({ length: next }, (_, r) => Array.from({ length: next }, (_, c) => {
      const v = value.cells[r]?.[c] ?? null;
      return v !== null && v <= next ? v : null;
    }));
    onChange({ order: next, cells }, 'gui');
  };
  const setCell = (r: number, c: number, v: number | null) =>
    onChange({ order: n, cells: value.cells.map((row, i) => row.map((x, j) => (i === r && j === c ? v : x))) }, 'gui');

  return (
    <EditorFrame
      presets={spec.presets}
      value={value}
      onPreset={(s) => onChange(s, 'preset')}
      footer={
        <>
          <IssueList issues={issues} />
          <p className="text-xs text-muted">{fmt(dict.gridEditor.limits, { min: limits.minOrder, max: limits.maxOrder, board: limits.maxOrder ** 2 })}</p>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Stepper label={dict.gridEditor.order} value={n} min={limits.minOrder} max={limits.maxOrder} onChange={resize} />
        <span className="text-sm text-muted">{fmt(dict.gridEditor.outcome, { board: n * n })}</span>
      </div>
      <p className="mb-3 text-sm text-muted">{dict.gridEditor.help}</p>
      <table className="border-collapse">
        <tbody>
          {value.cells.map((row, r) => (
            <tr key={r}>
              {row.map((v, c) => {
                const conflict = bad.has(`${r}-${c}`);
                return (
                  <td key={c} className="p-0">
                    <select
                      aria-label={fmt(dict.gridEditor.cell, { r: r + 1, c: c + 1 })}
                      aria-invalid={conflict || undefined}
                      value={v ?? ''}
                      onChange={(e) => setCell(r, c, e.target.value === '' ? null : Number(e.target.value))}
                      className={`h-12 w-12 appearance-none border text-center font-mono text-lg font-bold sm:h-14 sm:w-14 ${
                        conflict ? 'border-bad bg-bad/10 text-bad' : v === null ? 'border-line bg-surface-2 text-muted' : 'border-line-strong bg-surface'
                      }`}
                    >
                      <option value="">·</option>
                      {Array.from({ length: n }, (_, k) => (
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
