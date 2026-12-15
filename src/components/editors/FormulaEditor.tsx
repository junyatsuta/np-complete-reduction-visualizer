'use client';

import { useId, useState } from 'react';
import { formatLiteral, type Cnf } from '@/core/shared/cnf';
import { fmt, type Dictionary } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { autoSides, type FormulaInput, type FormulaLimits, type FormulaSpec } from '@/lib/inputs';
import type { Side } from '@/core/problems/planar-3sat/layout';
import { formatDimacs, parseDimacs, type DimacsError } from '@/lib/dimacs';
import { Icon } from '@/components/ui/Icon';
import { EditorFrame, IssueList, Stepper, type EditorProps } from './parts';
import { issueMessage } from './issues';

function dimacsMessage(dict: Dictionary, err: DimacsError): string {
  const { code, ...rest } = err;
  return fmt(dict.dimacsError[code], rest as Record<string, string | number>);
}

/** CNF論理式のエディタ（GUI と DIMACS） */
export function FormulaEditor({ spec, value, onChange }: EditorProps<FormulaSpec, FormulaInput>) {
  const { dict } = useI18n();
  const [tab, setTab] = useState<'gui' | 'dimacs'>('gui');
  const issues = spec.check(value);
  const baseId = useId();
  const { limits } = spec;

  return (
    <EditorFrame
      presets={spec.presets}
      value={value}
      onPreset={(f) => onChange(f, 'preset')}
      toolbar={
        <div role="tablist" aria-label={dict.editor.inputMethod} className="flex gap-1 rounded-lg bg-surface-2 p-1">
          {(['gui', 'dimacs'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              id={`${baseId}-tab-${t}`}
              aria-controls={`${baseId}-panel-${t}`}
              aria-selected={tab === t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1 text-sm transition-colors ${tab === t ? 'bg-surface font-semibold' : 'text-muted hover:text-ink'}`}
            >
              {t === 'gui' ? dict.editor.gui : dict.editor.dimacs}
            </button>
          ))}
        </div>
      }
      footer={
        <>
          <p className="mb-1 text-xs font-semibold text-muted">{dict.editor.preview}</p>
          <p className="font-mono text-[0.95rem] leading-relaxed break-words" aria-live="polite">
            {value.clauses.length === 0
              ? '—'
              : value.clauses.map((c, i) => (
                  <span key={i}>
                    {i > 0 && <span className="text-muted"> ∧ </span>}({c.length === 0 ? dict.editor.emptyClause : c.map(formatLiteral).join(' ∨ ')})
                    {value.sides?.[i] !== undefined && <sup className="text-xs text-muted">{value.sides[i] === 'above' ? '↑' : '↓'}</sup>}
                  </span>
                ))}
          </p>
          <IssueList issues={issues} />
          {spec.planar && issues.some((x) => x.code === 'clauses-cross') && (
            <button
              type="button"
              className="mt-2 rounded-lg border border-line px-3 py-1 text-sm hover:bg-surface-2"
              onClick={() => onChange({ ...value, sides: autoSides(value.clauses) }, 'gui')}
            >
              {dict.editor.autoSides}
            </button>
          )}
          <p className="mt-2 text-xs text-muted">{fmt(dict.editor.formulaLimits, { vars: limits.maxVars, clauses: limits.maxClauses, len: limits.maxClauseLength })}</p>
        </>
      }
    >
      <div role="tabpanel" id={`${baseId}-panel-${tab}`} aria-labelledby={`${baseId}-tab-${tab}`}>
        {tab === 'gui' ? (
          <GuiEditor limits={limits} planar={spec.planar} value={value} onChange={(f) => onChange(f, 'gui')} />
        ) : (
          <DimacsEditor spec={spec} value={value} onApply={(f) => onChange(f, 'dimacs')} />
        )}
      </div>
    </EditorFrame>
  );
}

function GuiEditor({
  limits,
  planar,
  value,
  onChange,
}: {
  limits: FormulaLimits;
  planar: boolean;
  value: FormulaInput;
  onChange: (f: FormulaInput) => void;
}) {
  const { dict } = useI18n();
  const { numVars, clauses, sides } = value;
  /** 平面3-SAT のときだけ sides を付ける */
  const emit = (f: Cnf, s: Side[]) => onChange(planar ? { ...f, sides: s } : f);
  const curSides = sides ?? clauses.map((): Side => 'above');
  const setVars = (n: number) => {
    const next = Math.min(Math.max(n, 1), limits.maxVars);
    emit({ numVars: next, clauses: clauses.map((c) => c.filter((l) => Math.abs(l) <= next)) }, curSides);
  };
  const update = (j: number, c: number[]) => emit({ numVars, clauses: clauses.map((x, i) => (i === j ? c : x)) }, curSides);

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <Stepper label={dict.editor.variables} value={numVars} min={1} max={limits.maxVars} onChange={setVars} />
        <span className="font-mono text-sm text-muted">{Array.from({ length: numVars }, (_, i) => `x${i + 1}`).join(', ')}</span>
      </div>
      {planar && <p className="mb-3 text-sm text-muted">{dict.editor.planarHelp}</p>}

      <ol className="space-y-2">
        {clauses.map((c, j) => (
          <ClauseRow
            key={j}
            index={j}
            clause={c}
            numVars={numVars}
            maxLength={limits.maxClauseLength}
            positive={limits.positiveExact === true}
            side={planar ? curSides[j] : undefined}
            onSide={(s) => emit({ numVars, clauses }, curSides.map((x, i) => (i === j ? s : x)))}
            onChange={(nc) => update(j, nc)}
            onRemove={() => emit({ numVars, clauses: clauses.filter((_, i) => i !== j) }, curSides.filter((_, i) => i !== j))}
          />
        ))}
      </ol>

      <button
        type="button"
        className="mt-3 rounded-lg border border-dashed border-line-strong px-3 py-1.5 text-sm text-muted hover:border-accent hover:text-accent disabled:opacity-40"
        disabled={clauses.length >= limits.maxClauses}
        onClick={() => {
          const fresh = limits.positiveExact ? Array.from({ length: Math.min(numVars, limits.maxClauseLength) }, (_, i) => i + 1) : [1];
          emit({ numVars, clauses: [...clauses, fresh] }, [...curSides, 'above']);
        }}
      >
        ＋ {dict.editor.addClause}
      </button>
    </div>
  );
}

function ClauseRow({
  index,
  clause,
  numVars,
  maxLength,
  positive,
  side,
  onSide,
  onChange,
  onRemove,
}: {
  index: number;
  maxLength: number;
  /** 否定を使わない（否定の切り替えを出さない） */
  positive: boolean;
  side?: Side;
  onSide: (s: Side) => void;
  clause: number[];
  numVars: number;
  onChange: (c: number[]) => void;
  onRemove: () => void;
}) {
  const { dict } = useI18n();
  const options = Array.from({ length: numVars }, (_, i) => (positive ? [i + 1] : [i + 1, -(i + 1)]))
    .flat()
    .filter((l) => !clause.includes(l) && !clause.includes(-l));
  return (
    <li className="flex flex-wrap items-center gap-1.5 rounded-sm border border-line bg-bg/60 px-2.5 py-2">
      <span className="w-8 text-xs font-semibold text-muted">C{index + 1}</span>
      {clause.map((lit, k) => (
        <span key={`${lit}-${k}`} className="inline-flex items-center">
          {k > 0 && <span className="mx-1 text-muted">∨</span>}
          <span className="inline-flex items-center overflow-hidden rounded-lg border border-line bg-surface">
            {positive && lit > 0 ? (
              <span className="min-h-7 px-2 py-0.5 font-mono text-sm">{formatLiteral(lit)}</span>
            ) : (
              <button
                type="button"
                title={fmt(dict.editor.toggleNegation, { lit: formatLiteral(lit) })}
                aria-label={fmt(dict.editor.toggleNegation, { lit: formatLiteral(lit) })}
                className="min-h-7 px-2 py-0.5 font-mono text-sm hover:bg-accent-soft"
                onClick={() => {
                  if (clause.includes(-lit)) return;
                  onChange(clause.map((x, i) => (i === k ? -x : x)));
                }}
              >
                {formatLiteral(lit)}
              </button>
            )}
            <button
              type="button"
              aria-label={fmt(dict.editor.removeLiteral, { lit: formatLiteral(lit) })}
              className="min-h-7 min-w-7 border-l border-line px-1.5 py-0.5 text-xs text-muted hover:bg-surface-2 hover:text-bad"
              onClick={() => onChange(clause.filter((_, i) => i !== k))}
            >
              ×
            </button>
          </span>
        </span>
      ))}
      {clause.length < maxLength && options.length > 0 && (
        <select
          aria-label={dict.editor.addLiteral}
          className="min-h-7 rounded-lg border border-dashed border-line-strong bg-transparent px-1.5 py-0.5 text-sm text-muted"
          value=""
          onChange={(e) => {
            const v = Number(e.target.value);
            if (v !== 0) onChange([...clause, v]);
          }}
        >
          <option value="">＋</option>
          {options.map((l) => (
            <option key={l} value={l}>
              {formatLiteral(l)}
            </option>
          ))}
        </select>
      )}
      {side !== undefined && (
        <div role="group" aria-label={fmt(dict.editor.sideOf, { n: index + 1 })} className="ml-auto flex gap-0.5 rounded-lg bg-surface-2 p-0.5">
          {(['above', 'below'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={side === s}
              onClick={() => onSide(s)}
              className={`min-h-7 rounded-md px-2.5 py-0.5 text-xs transition-colors ${side === s ? 'bg-surface font-semibold' : 'text-muted hover:text-ink'}`}
            >
              {s === 'above' ? dict.editor.sideAbove : dict.editor.sideBelow}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        aria-label={fmt(dict.editor.removeClause, { n: index + 1 })}
        title={fmt(dict.editor.removeClause, { n: index + 1 })}
        className={`${side === undefined ? 'ml-auto ' : ''}inline-flex min-h-7 min-w-7 items-center justify-center rounded-md px-2 py-0.5 text-sm text-muted hover:bg-surface-2 hover:text-bad`}
        onClick={onRemove}
      >
        <Icon name="trash" />
      </button>
    </li>
  );
}

function DimacsEditor({ spec, value, onApply }: { spec: FormulaSpec; value: FormulaInput; onApply: (f: FormulaInput) => void }) {
  const { dict } = useI18n();
  const [text, setText] = useState(() => formatDimacs(value));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm text-muted">
        {dict.editor.dimacsHelp}
      </label>
      <textarea
        id={id}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setMessage(null);
        }}
        rows={8}
        spellCheck={false}
        maxLength={20000}
        className="w-full rounded-lg border border-line bg-bg p-3 font-mono text-sm"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="rounded-lg bg-ink px-3 py-1.5 text-sm text-bg hover:opacity-90"
          onClick={() => {
            const r = parseDimacs(text);
            if (!r.ok) {
              setMessage({ ok: false, text: dimacsMessage(dict, r.error) });
              return;
            }
            // 平面3-SAT では、節の上下を自動で振り分ける（あとからエディタで変えられる）
            const f: FormulaInput = spec.planar ? { ...r.formula, sides: autoSides(r.formula.clauses) } : r.formula;
            const iss = spec.check(f);
            if (iss.length > 0) {
              setMessage({ ok: false, text: iss.map((x) => issueMessage(dict, x)).join(' ') });
              return;
            }
            onApply(f);
            setMessage({ ok: true, text: dict.editor.applied });
          }}
        >
          {dict.editor.dimacsApply}
        </button>
        <button type="button" className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-surface-2" onClick={() => setText(formatDimacs(value))}>
          {dict.editor.dimacsExport}
        </button>
        {message && (
          <span role="status" className={`text-sm ${message.ok ? 'text-sol' : 'text-bad'}`}>
            {message.ok ? '✓ ' : '⚠ '}
            {message.text}
          </span>
        )}
      </div>
    </div>
  );
}
