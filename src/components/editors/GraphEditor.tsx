'use client';

import { useMemo } from 'react';
import type { Edge } from '@/core/shared/graph';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { inputVertexId, inputVertexIds, type GraphInput, type GraphSpec } from '@/lib/inputs';
import { GraphView } from '@/components/renderers/graph/GraphView';
import { EMPTY_VIEW } from '@/components/renderers/types';
import { EditorFrame, IssueList, Stepper, type EditorProps } from './parts';

const index = (v: string): number => Number(v.slice(1));

/** グラフのエディタ。隣接行列のチェックボックスで辺を選ぶ（キーボードでも操作できる） */
export function GraphEditor({ spec, value, onChange }: EditorProps<GraphSpec, GraphInput>) {
  const { dict } = useI18n();
  const { limits } = spec;
  const { directed, withK } = limits;
  const n = value.vertices.length;
  const links = useMemo(() => (directed ? value.arcs : value.edges) ?? [], [directed, value]);
  const linkSet = useMemo(() => new Set(links.map(([u, v]) => `${index(u)}-${index(v)}`)), [links]);
  const issues = spec.check(value);
  const layout = useMemo(() => spec.layout?.(value), [spec, value]);

  const build = (count: number, pairs: [number, number][], k = value.k): GraphInput => {
    const sorted = [...pairs].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const ls: Edge[] = sorted.map(([a, b]) => [inputVertexId(a), inputVertexId(b)]);
    const g: GraphInput = directed ? { vertices: inputVertexIds(count), arcs: ls } : { vertices: inputVertexIds(count), edges: ls };
    if (withK) g.k = Math.min(Math.max(k ?? 1, 1), count, limits.maxK ?? count);
    return g;
  };
  const pairs = (): [number, number][] => links.map(([u, v]) => [index(u), index(v)]);

  const setCount = (c: number) => onChange(build(c, pairs().filter(([a, b]) => a <= c && b <= c)), 'gui');
  const toggle = (a: number, b: number) => {
    const key = `${a}-${b}`;
    const next = linkSet.has(key) ? pairs().filter(([x, y]) => `${x}-${y}` !== key) : [...pairs(), [a, b] as [number, number]];
    onChange(build(n, next), 'gui');
  };
  const cellLabel = (a: number, b: number) => fmt(directed ? dict.graphEditor.arc : dict.graphEditor.edge, { a, b });
  const ids = Array.from({ length: n }, (_, i) => i + 1);

  return (
    <EditorFrame
      presets={spec.presets}
      value={value}
      onPreset={(g) => onChange(g, 'preset')}
      footer={
        <>
          <p className="text-sm">
            {fmt(dict.graphEditor.summary, { v: n, e: links.length })}
            {withK && <span className="ml-2 font-mono">k = {value.k}</span>}
          </p>
          <IssueList issues={issues} />
          <p className="mt-2 text-xs text-muted">
            {fmt(dict.graphEditor.limits, { min: limits.minVertices, max: limits.maxVertices, e: limits.maxEdges })}
          </p>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Stepper label={dict.graphEditor.vertices} value={n} min={limits.minVertices} max={limits.maxVertices} onChange={setCount} />
        {withK && <Stepper label={dict.graphEditor.k} value={value.k ?? 1} min={1} max={Math.max(Math.min(n, limits.maxK ?? n), 1)} onChange={(k) => onChange(build(n, pairs(), k), 'gui')} />}
      </div>
      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <div className="overflow-x-auto">
          <p className="mb-1 text-xs text-muted">{directed ? dict.graphEditor.helpDirected : dict.graphEditor.help}</p>
          <table className="border-collapse text-center font-mono text-sm">
            <thead>
              <tr>
                <th className="h-8 w-8" aria-hidden="true">
                  {directed ? <span className="text-xs text-muted">↓→</span> : ''}
                </th>
                {ids.map((j) => (
                  <th key={j} scope="col" className="h-8 w-8 font-semibold text-muted">
                    {j}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ids.map((i) => (
                <tr key={i}>
                  <th scope="row" className="h-8 w-8 font-semibold text-muted">
                    {i}
                  </th>
                  {ids.map((j) => {
                    const editable = directed ? i !== j : i < j;
                    const [a, b] = directed || i < j ? [i, j] : [j, i];
                    const on = i !== j && linkSet.has(`${a}-${b}`);
                    return (
                      <td key={j} className="h-8 w-8 border border-line">
                        {editable ? (
                          // マス全体を押せるように、チェックボックスをマスいっぱいのラベルで包む
                          <label className="flex h-8 w-8 cursor-pointer items-center justify-center">
                            <input
                              type="checkbox"
                              checked={on}
                              onChange={() => toggle(i, j)}
                              aria-label={cellLabel(i, j)}
                              className="h-4 w-4 cursor-pointer accent-[var(--accent)]"
                            />
                          </label>
                        ) : (
                          <span aria-hidden="true" className={on ? 'text-accent' : 'text-line-strong'}>
                            {i === j ? '·' : on ? '●' : ''}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="h-72 min-w-0 rounded-sm border border-line bg-bg/60">
          <GraphView problem={spec.problem} instance={value} layout={layout} view={EMPTY_VIEW} title={dict.graphEditor.preview} />
        </div>
      </div>
    </EditorFrame>
  );
}
