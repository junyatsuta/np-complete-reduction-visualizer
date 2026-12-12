'use client';

import { useState } from 'react';
import type { SubsetSumInstance } from '@/core/problems/subset-sum';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { inputItemId, type NumbersSpec } from '@/lib/inputs';
import { Icon } from '@/components/ui/Icon';
import { EditorFrame, IssueList, type EditorProps } from './parts';

const DIGITS = /^\d{0,8}$/;

/** 数の並びと目標値のエディタ（部分和） */
export function NumbersEditor({ spec, value, onChange }: EditorProps<NumbersSpec, SubsetSumInstance>) {
  const { dict } = useI18n();
  const { limits } = spec;
  const k = limits.partition;
  const targetLabel = k ? dict.numbersEditor.groupSum : dict.numbersEditor.target;
  const issues = spec.check(value);
  const values = value.items.map((i) => i.value);
  const build = (vs: bigint[], target = value.target): SubsetSumInstance => ({
    items: vs.map((v, i) => ({ id: inputItemId(i + 1), value: v })),
    target,
  });

  return (
    <EditorFrame
      presets={spec.presets}
      value={value}
      onPreset={(s) => onChange(s, 'preset')}
      footer={
        <>
          <p className="font-mono text-sm break-words">
            {'{'}
            {values.map(String).join(', ')}
            {'}'} → {value.target.toString()}
          </p>
          <IssueList issues={issues} />
          <p className="mt-2 text-xs text-muted">
            {fmt(k ? dict.numbersEditor.partitionLimits : dict.numbersEditor.limits, {
              n: limits.maxItems,
              v: limits.maxValue.toString(),
              t: limits.maxTarget.toString(),
            })}
          </p>
        </>
      }
    >
      {k && <p className="mb-3 text-sm text-muted">{fmt(dict.numbersEditor.partitionHelp, { k, k1: k + 1, km1: k - 1 })}</p>}
      <p className="mb-2 text-sm font-semibold">{dict.numbersEditor.items}</p>
      <ol className="flex flex-wrap gap-2">
        {values.map((v, i) => (
          <li key={i} className="flex items-center overflow-hidden rounded-lg border border-line bg-bg/60">
            <span className="px-2 text-xs text-muted">a{i + 1}</span>
            <NumberField
              label={fmt(dict.numbersEditor.item, { i: i + 1 })}
              value={v}
              onChange={(x) => onChange(build(values.map((y, j) => (j === i ? x : y))), 'gui')}
            />
            <button
              type="button"
              aria-label={fmt(dict.numbersEditor.remove, { i: i + 1 })}
              className="border-l border-line px-2 py-1 text-sm text-muted hover:bg-surface-2 hover:text-bad"
              onClick={() => onChange(build(values.filter((_, j) => j !== i)), 'gui')}
            >
              <Icon name="trash" />
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            className="rounded-lg border border-dashed border-line-strong px-3 py-1.5 text-sm text-muted hover:border-accent hover:text-accent disabled:opacity-40"
            disabled={values.length >= limits.maxItems}
            onClick={() => onChange(build([...values, 1n]), 'gui')}
          >
            ＋ {dict.numbersEditor.add}
          </button>
        </li>
      </ol>
      <div className="mt-4 flex items-center gap-2">
        <span className="text-sm font-semibold">{targetLabel}</span>
        <span className="overflow-hidden rounded-lg border border-line bg-bg/60">
          <NumberField label={targetLabel} value={value.target} onChange={(t) => onChange(build(values, t), 'gui')} />
        </span>
      </div>
    </EditorFrame>
  );
}

/** 0以上の整数の入力。入力途中の空文字を許すため、文字列の状態を別に持つ */
export function NumberField({ label, value, onChange }: { label: string; value: bigint; onChange: (v: bigint) => void }) {
  const [text, setText] = useState(value.toString());
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setText(value.toString());
  }
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={label}
      value={text}
      onChange={(e) => {
        const t = e.target.value.trim();
        if (!DIGITS.test(t)) return;
        setText(t);
        if (t !== '') {
          const v = BigInt(t);
          setPrev(v);
          onChange(v);
        }
      }}
      onBlur={() => setText(value.toString())}
      className="w-24 bg-transparent px-2 py-1 text-right font-mono text-sm"
    />
  );
}
