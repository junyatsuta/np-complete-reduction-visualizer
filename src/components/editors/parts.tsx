'use client';

import { useId } from 'react';
import { useI18n } from '@/i18n/client';
import type { InputIssue, Preset } from '@/lib/inputs';
import { issueMessage } from './issues';

export type InputMethod = 'gui' | 'dimacs' | 'preset';

export interface EditorProps<S, I> {
  spec: S;
  value: I;
  onChange: (value: I, method: InputMethod) => void;
}

/** 2つの入力が同じか（配列・オブジェクトは中身で比べる。bigint もそのまま比べられる） */
export function sameInput(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => sameInput((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/**
 * エディタの外枠：上に入力方法と例題の選択、下にプレビューと上限。
 * 例題の選択欄には、今の入力と同じ例題の名前を出す（入力を変えたら「例を選ぶ…」に戻る）
 */
export function EditorFrame<I>({
  presets,
  value,
  onPreset,
  toolbar,
  footer,
  children,
}: {
  presets: Preset<I>[];
  value: I;
  onPreset: (instance: I) => void;
  toolbar?: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const { dict, loc } = useI18n();
  const current = presets.find((p) => sameInput(p.instance, value))?.id ?? '';
  return (
    <div className="rounded-sm border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <div>{toolbar}</div>
        <label className="flex min-w-0 max-w-full items-center gap-2 text-sm text-muted">
          <span className="shrink-0">{dict.editor.preset}</span>
          <select
            className="min-w-0 flex-1 truncate rounded-md border border-line bg-surface px-2 py-1 text-ink"
            value={current}
            onChange={(e) => {
              const p = presets.find((x) => x.id === e.target.value);
              if (p) onPreset(structuredClone(p.instance));
            }}
          >
            <option value="">{dict.editor.presetPlaceholder}</option>
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {loc(p.name)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="p-4">{children}</div>
      <div className="border-t border-line bg-surface-2/60 px-4 py-3">{footer}</div>
    </div>
  );
}

export function IssueList({ issues }: { issues: InputIssue[] }) {
  const { dict } = useI18n();
  if (issues.length === 0) return null;
  return (
    <ul className="mt-2 space-y-0.5 text-sm text-bad" role="alert">
      {issues.map((iss, i) => (
        <li key={i}>⚠ {issueMessage(dict, iss)}</li>
      ))}
    </ul>
  );
}

/** − n ＋ の数の入力 */
export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const id = useId();
  return (
    <span className="inline-flex items-center gap-2">
      <span className="text-sm font-semibold" id={id}>
        {label}
      </span>
      <span className="flex items-center rounded-lg border border-line" role="group" aria-labelledby={id}>
        <button
          type="button"
          aria-label={`${label} −1`}
          className="px-3 py-1 text-lg leading-none hover:bg-surface-2 disabled:opacity-40"
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          −
        </button>
        <output className="w-8 text-center font-mono font-semibold" aria-live="polite">
          {value}
        </output>
        <button
          type="button"
          aria-label={`${label} +1`}
          className="px-3 py-1 text-lg leading-none hover:bg-surface-2 disabled:opacity-40"
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          +
        </button>
      </span>
    </span>
  );
}
