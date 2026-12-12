'use client';

import { useState } from 'react';
import type { IlpInstance } from '@/core/problems/0-1-integer-programming';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { ilpFrom, type IlpSpec } from '@/lib/inputs';
import { Icon } from '@/components/ui/Icon';
import { EditorFrame, IssueList, Stepper, type EditorProps } from './parts';

const SIGNED = /^-?\d{0,4}$/;
const minus = (v: number) => (v < 0 ? `−${-v}` : String(v));

/** 「x1 − 2x2 + x3 ≥ 1」の形 */
function inequality(coeffs: number[], rhs: number): string {
  const parts: string[] = [];
  coeffs.forEach((a, j) => {
    if (a === 0) return;
    const mag = Math.abs(a) === 1 ? '' : String(Math.abs(a));
    parts.push(`${a < 0 ? (parts.length ? ' − ' : '−') : parts.length ? ' + ' : ''}${mag}x${j + 1}`);
  });
  return `${parts.length ? parts.join('') : '0'} ≥ ${minus(rhs)}`;
}

/** 整数の入力。入力途中の「-」や空文字を許すため、文字列の状態を別に持つ */
function IntField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const [text, setText] = useState(String(value));
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setText(String(value));
  }
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={label}
      value={text}
      onChange={(e) => {
        const t = e.target.value.trim().replace('−', '-');
        if (!SIGNED.test(t)) return;
        setText(t);
        if (t !== '' && t !== '-') {
          const v = Number(t);
          setPrev(v);
          onChange(v);
        }
      }}
      onBlur={() => setText(String(value))}
      className="h-8 w-14 bg-transparent px-1 text-right font-mono text-sm"
    />
  );
}

/** 0-1 整数計画のエディタ。行が不等式、列が変数の係数の表 */
export function IlpEditor({ spec, value, onChange }: EditorProps<IlpSpec, IlpInstance>) {
  const { dict } = useI18n();
  const { limits } = spec;
  const issues = spec.check(value);
  const n = value.numVars;
  const rows: [number[], number][] = value.constraints.map((c) => [c.coeffs, c.rhs]);
  const emit = (count: number, next: [number[], number][]) =>
    onChange(
      ilpFrom(
        count,
        next.map(([cs, r]) => [Array.from({ length: count }, (_, j) => cs[j] ?? 0), r]),
      ),
      'gui',
    );
  const setCoeff = (i: number, j: number, v: number) => emit(n, rows.map(([cs, r], k) => (k === i ? [cs.map((a, l) => (l === j ? v : a)), r] : [cs, r])));
  const setRhs = (i: number, v: number) => emit(n, rows.map(([cs, r], k) => (k === i ? [cs, v] : [cs, r])));
  const vars = Array.from({ length: n }, (_, j) => j);

  return (
    <EditorFrame
      presets={spec.presets}
      value={value}
      onPreset={(s) => onChange(s, 'preset')}
      footer={
        <>
          <ul className="space-y-0.5 font-mono text-sm">
            {rows.map(([cs, r], i) => (
              <li key={i}>{inequality(cs, r)}</li>
            ))}
          </ul>
          <IssueList issues={issues} />
          <p className="mt-2 text-xs text-muted">{fmt(dict.ilpEditor.limits, { n: limits.maxVars, m: limits.maxConstraints, a: limits.maxAbs })}</p>
        </>
      }
    >
      <p className="mb-3 text-sm text-muted">{dict.ilpEditor.help}</p>
      <div className="mb-4">
        <Stepper label={dict.ilpEditor.vars} value={n} min={1} max={limits.maxVars} onChange={(c) => emit(c, rows)} />
      </div>
      <div className="overflow-x-auto">
        <table className="border-collapse text-center font-mono text-sm">
          <thead>
            <tr>
              <th className="h-8 px-2" />
              {vars.map((j) => (
                <th key={j} scope="col" className="h-8 px-1 font-semibold text-muted">
                  x{j + 1}
                </th>
              ))}
              <th className="h-8 px-1" />
              <th scope="col" className="h-8 px-1 font-semibold text-muted">
                {dict.ilpEditor.rhsHeader}
              </th>
              <th className="h-8 w-9" />
            </tr>
          </thead>
          <tbody>
            {rows.map(([cs, r], i) => (
              <tr key={i}>
                <th scope="row" className="h-8 px-2 text-left font-semibold text-muted">
                  {i + 1}
                </th>
                {vars.map((j) => (
                  <td key={j} className="border border-line">
                    <IntField label={fmt(dict.ilpEditor.coeff, { i: i + 1, j: j + 1 })} value={cs[j] ?? 0} onChange={(v) => setCoeff(i, j, v)} />
                  </td>
                ))}
                <td className="px-1 font-semibold">≥</td>
                <td className="border border-line">
                  <IntField label={fmt(dict.ilpEditor.rhs, { i: i + 1 })} value={r} onChange={(v) => setRhs(i, v)} />
                </td>
                <td className="h-8 w-9">
                  <button
                    type="button"
                    aria-label={fmt(dict.ilpEditor.remove, { i: i + 1 })}
                    className="min-h-8 px-2 text-sm text-muted hover:text-bad"
                    onClick={() => emit(n, rows.filter((_, k) => k !== i))}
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
        disabled={rows.length >= limits.maxConstraints}
        onClick={() => emit(n, [...rows, [new Array<number>(n).fill(0), 0]])}
      >
        ＋ {dict.ilpEditor.add}
      </button>
    </EditorFrame>
  );
}
