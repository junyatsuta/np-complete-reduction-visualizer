'use client';

import type { ExactCoverInstance } from '@/core/problems/exact-cover';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { familyFrom, type SetsSpec } from '@/lib/inputs';
import { Icon } from '@/components/ui/Icon';
import { EditorFrame, IssueList, Stepper, type EditorProps } from './parts';

/** 集合族（完全被覆）のエディタ。行が集合、列が要素の表のチェックで、集合に要素を入れる */
export function SetsEditor({ spec, value, onChange }: EditorProps<SetsSpec, ExactCoverInstance>) {
  const { dict } = useI18n();
  const { limits } = spec;
  const issues = spec.check(value);
  const t = value.universe.length;
  const index = new Map(value.universe.map((u, i) => [u, i + 1]));
  const sets = value.sets.map((s) => s.members.map((m) => index.get(m) ?? 0));
  const memberships = sets.reduce((n, m) => n + m.length, 0);
  const emit = (count: number, next: number[][]) => onChange(familyFrom(count, next.map((m) => m.filter((x) => x <= count))), 'gui');
  const toggle = (j: number, e: number) => emit(t, sets.map((m, k) => (k !== j ? m : m.includes(e) ? m.filter((x) => x !== e) : [...m, e])));
  const els = Array.from({ length: t }, (_, i) => i + 1);

  return (
    <EditorFrame
      presets={spec.presets}
      value={value}
      onPreset={(s) => onChange(s, 'preset')}
      footer={
        <>
          <p className="font-mono text-sm break-words">
            {sets.map((m, j) => `S${j + 1} = {${[...m].sort((a, b) => a - b).join(', ')}}`).join('  ')}
          </p>
          <IssueList issues={issues} />
          <p className="mt-2 text-xs text-muted">{fmt(dict.setsEditor.limits, { t: limits.maxElements, s: limits.maxSets, m: limits.maxMemberships })}</p>
        </>
      }
    >
      <p className="mb-3 text-sm text-muted">{limits.setSize === 3 ? dict.setsEditor.helpTriples : dict.setsEditor.help}</p>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Stepper label={dict.setsEditor.elements} value={t} min={1} max={limits.maxElements} onChange={(c) => emit(c, sets)} />
        <span className="text-sm text-muted">{fmt(dict.setsEditor.summary, { t, s: sets.length })}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="border-collapse text-center font-mono text-sm">
          <thead>
            <tr>
              <th className="h-8 px-2" />
              {els.map((e) => (
                <th key={e} scope="col" className="h-8 w-9 font-semibold text-muted">
                  {e}
                </th>
              ))}
              <th className="h-8 w-9" />
            </tr>
          </thead>
          <tbody>
            {sets.map((m, j) => (
              <tr key={j}>
                <th scope="row" className="h-8 px-2 text-left font-semibold text-muted">
                  S{j + 1}
                </th>
                {els.map((e) => (
                  <td key={e} className="h-8 w-9 border border-line">
                    <label className="flex h-8 w-9 cursor-pointer items-center justify-center">
                      <input
                        type="checkbox"
                        checked={m.includes(e)}
                        disabled={!m.includes(e) && (memberships >= limits.maxMemberships || (limits.setSize !== undefined && m.length >= limits.setSize))}
                        onChange={() => toggle(j, e)}
                        aria-label={fmt(dict.setsEditor.member, { i: j + 1, e })}
                        className="h-4 w-4 cursor-pointer accent-[var(--accent)]"
                      />
                    </label>
                  </td>
                ))}
                <td className="h-8 w-9">
                  <button
                    type="button"
                    aria-label={fmt(dict.setsEditor.remove, { i: j + 1 })}
                    className="min-h-8 px-2 text-sm text-muted hover:text-bad"
                    onClick={() => emit(t, sets.filter((_, k) => k !== j))}
                  >
                    <Icon name="trash" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        className="mt-3 rounded-lg border border-dashed border-line-strong px-3 py-1.5 text-sm text-muted hover:border-accent hover:text-accent disabled:opacity-40"
        disabled={sets.length >= limits.maxSets}
        onClick={() => emit(t, [...sets, []])}
      >
        ＋ {dict.setsEditor.add}
      </button>
    </EditorFrame>
  );
}
