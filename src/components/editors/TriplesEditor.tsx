'use client';

import type { ThreeDmInstance } from '@/core/problems/3dm';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import type { TriplesSpec } from '@/lib/inputs';
import { Icon } from '@/components/ui/Icon';
import { EditorFrame, IssueList, Stepper, type EditorProps } from './parts';

const GROUPS = ['W', 'X', 'Y'] as const;
const LETTERS = ['w', 'x', 'y'] as const;

/** 3次元マッチングのエディタ。要素の数 q と、三つ組（W・X・Y から1つずつ）を選ぶ */
export function TriplesEditor({ spec, value, onChange }: EditorProps<TriplesSpec, ThreeDmInstance>) {
  const { dict } = useI18n();
  const { limits } = spec;
  const issues = spec.check(value);
  const setQ = (q: number) =>
    onChange({ q, triples: value.triples.map((t) => t.map((v) => Math.min(v, q)) as [number, number, number]) }, 'gui');
  const setTriple = (i: number, d: number, v: number) =>
    onChange({ ...value, triples: value.triples.map((t, k) => (k === i ? (t.map((x, e) => (e === d ? v : x)) as [number, number, number]) : t)) }, 'gui');

  return (
    <EditorFrame
      presets={spec.presets}
      value={value}
      onPreset={(s) => onChange(s, 'preset')}
      footer={
        <>
          <p className="font-mono text-sm break-words">
            {value.triples.map((t) => `(w${t[0]}, x${t[1]}, y${t[2]})`).join(' ')}
          </p>
          <IssueList issues={issues} />
          <p className="mt-2 text-xs text-muted">{fmt(dict.triplesEditor.limits, { q: limits.maxQ, t: limits.maxTriples })}</p>
        </>
      }
    >
      <p className="mb-3 text-sm text-muted">{dict.triplesEditor.help}</p>
      <Stepper label={dict.triplesEditor.q} value={value.q} min={1} max={limits.maxQ} onChange={setQ} />
      <p className="mt-4 mb-2 text-sm font-semibold">{dict.triplesEditor.triples}</p>
      <ol className="flex flex-wrap gap-2">
        {value.triples.map((t, i) => (
          <li key={i} className="flex items-center overflow-hidden rounded-lg border border-line bg-bg/60" aria-label={fmt(dict.triplesEditor.triple, { i: i + 1 })}>
            <span className="px-2 text-xs text-muted">m{i + 1}</span>
            {t.map((v, d) => (
              <select
                key={d}
                aria-label={fmt(dict.triplesEditor.element, { i: i + 1, group: GROUPS[d] })}
                value={v}
                onChange={(e) => setTriple(i, d, Number(e.target.value))}
                className="min-h-8 border-l border-line bg-transparent px-1.5 font-mono text-sm"
              >
                {Array.from({ length: value.q }, (_, k) => (
                  <option key={k} value={k + 1}>
                    {LETTERS[d]}
                    {k + 1}
                  </option>
                ))}
              </select>
            ))}
            <button
              type="button"
              aria-label={fmt(dict.triplesEditor.remove, { i: i + 1 })}
              className="min-h-8 border-l border-line px-2 py-1 text-sm text-muted hover:bg-surface-2 hover:text-bad"
              onClick={() => onChange({ ...value, triples: value.triples.filter((_, k) => k !== i) }, 'gui')}
            >
              <Icon name="trash" />
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            className="rounded-lg border border-dashed border-line-strong px-3 py-1.5 text-sm text-muted hover:border-accent hover:text-accent disabled:opacity-40"
            disabled={value.triples.length >= limits.maxTriples}
            onClick={() => onChange({ ...value, triples: [...value.triples, [1, 1, 1]] }, 'gui')}
          >
            ＋ {dict.triplesEditor.add}
          </button>
        </li>
      </ol>
    </EditorFrame>
  );
}
