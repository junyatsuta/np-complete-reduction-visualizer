'use client';

import type { PartitionInstance } from '@/core/problems/partition';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { inputItemId, type PartitionSpec } from '@/lib/inputs';
import { Icon } from '@/components/ui/Icon';
import { EditorFrame, IssueList, type EditorProps } from './parts';
import { NumberField } from './NumbersEditor';

/** 分割問題のエディタ（数の並びだけ。目標値はない） */
export function PartitionEditor({ spec, value, onChange }: EditorProps<PartitionSpec, PartitionInstance>) {
  const { dict } = useI18n();
  const { limits } = spec;
  const issues = spec.check(value);
  const values = value.items.map((i) => i.value);
  const build = (vs: bigint[]): PartitionInstance => ({ items: vs.map((v, i) => ({ id: inputItemId(i + 1), value: v })) });
  const total = values.reduce((a, v) => a + v, 0n);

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
            {'}'} Σ = {total.toString()}
          </p>
          <IssueList issues={issues} />
          <p className="mt-2 text-xs text-muted">{fmt(dict.numbersEditor.partitionOnlyLimits, { n: limits.maxItems, v: limits.maxValue.toString() })}</p>
        </>
      }
    >
      <p className="mb-3 text-sm text-muted">{dict.numbersEditor.partitionOnlyHelp}</p>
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
    </EditorFrame>
  );
}
