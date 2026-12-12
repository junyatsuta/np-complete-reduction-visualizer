'use client';

import { useMemo } from 'react';
import { nonUniformVertices, type TripartiteGraph } from '@/core/problems/tripartite-triangle-partition';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { PART_LETTERS, partSizes, partVertexId, tripartiteFrom, type TripartiteSpec } from '@/lib/inputs';
import { GraphView } from '@/components/renderers/graph/GraphView';
import { EMPTY_VIEW } from '@/components/renderers/types';
import { EditorFrame, IssueList, Stepper, type EditorProps } from './parts';

/** グループの組（左の表から順に a–b、a–c、b–c） */
const PAIRS: [number, number][] = [
  [0, 1],
  [0, 2],
  [1, 2],
];
const key = (u: string, v: string) => (u < v ? `${u}-${v}` : `${v}-${u}`);
const upper = (p: number) => PART_LETTERS[p].toUpperCase();

/** 三部グラフのエディタ。グループの組ごとに、隣接行列のチェックボックスで辺を選ぶ */
export function TripartiteEditor({ spec, value, onChange }: EditorProps<TripartiteSpec, TripartiteGraph>) {
  const { dict } = useI18n();
  const { limits } = spec;
  const sizes = partSizes(value);
  const linkSet = useMemo(() => new Set(value.edges.map(([u, v]) => key(u, v))), [value]);
  const issues = spec.check(value);
  const layout = useMemo(() => spec.layout?.(value), [spec, value]);
  const uneven = useMemo(() => (issues.length === 0 ? nonUniformVertices(value) : []), [issues.length, value]);

  const build = (next: [number, number, number], pairs: [string, string][]) => {
    const g = tripartiteFrom(next, []);
    const has = new Set(g.vertices);
    // 頂点の並び順に辺をそろえる（URLを決定的にするため）
    const order = new Map(g.vertices.map((v, i) => [v, i]));
    const kept = pairs
      .filter(([u, v]) => has.has(u) && has.has(v))
      .map(([u, v]) => ((order.get(u) as number) < (order.get(v) as number) ? [u, v] : [v, u]) as [string, string])
      .sort((a, b) => (order.get(a[0]) as number) - (order.get(b[0]) as number) || (order.get(a[1]) as number) - (order.get(b[1]) as number));
    return tripartiteFrom(next, kept);
  };
  const setSize = (p: number, n: number) => {
    const next = [...sizes] as [number, number, number];
    next[p] = n;
    onChange(build(next, value.edges), 'gui');
  };
  const toggle = (u: string, v: string) => {
    const k = key(u, v);
    const next = linkSet.has(k) ? value.edges.filter(([a, b]) => key(a, b) !== k) : [...value.edges, [u, v] as [string, string]];
    onChange(build(sizes, next), 'gui');
  };

  return (
    <EditorFrame
      presets={spec.presets}
      value={value}
      onPreset={(g) => onChange(g, 'preset')}
      footer={
        <>
          <p className="text-sm">
            {fmt(dict.tripartiteEditor.summary, { v: value.vertices.length, e: value.edges.length })}
            <span className="ml-2 text-muted">{fmt(dict.tripartiteEditor.outcome, { order: 2 * value.vertices.length })}</span>
          </p>
          <IssueList issues={issues} />
          {uneven.length > 0 && <p className="mt-1 text-sm text-muted">{fmt(dict.tripartiteEditor.notUniform, { list: uneven.join(', ') })}</p>}
          <p className="mt-2 text-xs text-muted">{fmt(dict.tripartiteEditor.limits, { min: limits.minPerPart, max: limits.maxPerPart })}</p>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        {[0, 1, 2].map((p) => (
          <Stepper
            key={p}
            label={fmt(dict.tripartiteEditor.part, { part: upper(p) })}
            value={sizes[p]}
            min={limits.minPerPart}
            max={limits.maxPerPart}
            onChange={(n) => setSize(p, n)}
          />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <div>
          <p className="mb-2 text-xs text-muted">{dict.tripartiteEditor.help}</p>
          <div className="flex flex-wrap gap-4">
            {PAIRS.map(([pa, pb]) => {
              const rows = Array.from({ length: sizes[pa] }, (_, i) => partVertexId(pa, i + 1));
              const cols = Array.from({ length: sizes[pb] }, (_, i) => partVertexId(pb, i + 1));
              return (
                <table key={`${pa}${pb}`} className="border-collapse text-center font-mono text-sm">
                  <caption className="pb-1 text-left text-xs text-muted">{fmt(dict.tripartiteEditor.table, { a: upper(pa), b: upper(pb) })}</caption>
                  <thead>
                    <tr>
                      <th className="h-8 w-8" aria-hidden="true" />
                      {cols.map((c) => (
                        <th key={c} scope="col" className="h-8 w-8 font-semibold text-muted">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r}>
                        <th scope="row" className="h-8 w-8 font-semibold text-muted">
                          {r}
                        </th>
                        {cols.map((c) => (
                          <td key={c} className="h-8 w-8 border border-line">
                            <input
                              type="checkbox"
                              checked={linkSet.has(key(r, c))}
                              onChange={() => toggle(r, c)}
                              aria-label={fmt(dict.tripartiteEditor.edge, { a: r, b: c })}
                              className="h-4 w-4 cursor-pointer accent-[var(--accent)]"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              );
            })}
          </div>
        </div>
        <div className="h-72 min-w-0 rounded-sm border border-line bg-bg/60">
          <GraphView problem={spec.problem} instance={value} layout={layout} view={EMPTY_VIEW} title={dict.graphEditor.preview} />
        </div>
      </div>
    </EditorFrame>
  );
}
