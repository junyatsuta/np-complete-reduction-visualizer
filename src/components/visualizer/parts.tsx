'use client';

import Link from 'next/link';
import type { Stage } from '@/core/chain';
import { getProblem } from '@/core/registry';
import { useI18n } from '@/i18n/client';

export type Status<T> = { kind: 'loading' } | { kind: 'empty' } | { kind: 'invalid' } | { kind: 'error' } | { kind: 'ready'; data: T };

/** 変換元・変換先の図の枠 */
export function Panel({
  label,
  stage,
  tone,
  className = '',
  children,
}: {
  label: string;
  stage: Stage;
  tone: 'src' | 'new';
  className?: string;
  children: React.ReactNode;
}) {
  const { loc } = useI18n();
  const def = getProblem(stage.problem);
  return (
    <div className={`flex min-w-0 flex-col ${className}`}>
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <p className="text-sm">
          <span className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${tone === 'src' ? 'bg-hl-src' : 'bg-hl-new'}`} aria-hidden="true" />
          <span className="text-muted">{label}：</span>
          <span className="font-semibold">{loc(def.name)}</span>
        </p>
        <p className="font-mono text-xs text-muted">
          {def
            .stats(stage.instance)
            .map((s) => `${loc(s.label)} ${s.value}`)
            .join(' · ')}
        </p>
      </div>
      <div className={def.shape === 'formula' ? 'max-h-[30rem] min-h-[7rem] overflow-auto lg:h-[30rem]' : 'h-[22rem] sm:h-[26rem] lg:h-[30rem]'}>{children}</div>
    </div>
  );
}

/** zoomable：グラフの図があるときだけ、拡大縮小の操作を案内する */
export function Legend({ zoomable }: { zoomable: boolean }) {
  const { dict } = useI18n();
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 px-1 text-xs text-muted" aria-label="legend">
      <li className="flex items-center gap-1.5">
        <span className="inline-block h-3 w-5 rounded-sm border-2 border-hl-src bg-hl-src-soft" aria-hidden="true" />
        {dict.legend.source}
      </li>
      <li className="flex items-center gap-1.5">
        <span className="inline-block h-3 w-5 rounded-sm border-2 border-dashed border-hl-new bg-hl-new-soft" aria-hidden="true" />
        {dict.legend.created}
      </li>
      <li className="flex items-center gap-1.5">
        <span className="inline-block h-3 w-5 rounded-sm border-2 border-sol bg-sol-soft" aria-hidden="true" />
        {dict.legend.solution}
      </li>
      {zoomable && <li>{dict.legend.zoom}</li>}
    </ul>
  );
}

export function StatusMessage<T>({ status }: { status: Status<T> }) {
  const { dict, href } = useI18n();
  if (status.kind === 'loading')
    return (
      <div className="grid min-h-[50vh] place-items-center text-muted" role="status">
        <p className="flex items-center gap-3">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" aria-hidden="true" />
          {dict.viz.loading}
        </p>
      </div>
    );
  const msg = status.kind === 'empty' ? dict.viz.noInput : status.kind === 'invalid' ? dict.viz.invalidInput : dict.viz.error;
  return (
    <div className="grid min-h-[50vh] place-items-center text-center">
      <div>
        {/* 可視化できないときは、この文がページの見出しになる */}
        <h1 className="mb-4 text-lg font-semibold">{msg}</h1>
        <Link href={href('/')} className="rounded-lg bg-accent px-4 py-2 text-accent-ink">
          {dict.viz.backHome}
        </Link>
      </div>
    </div>
  );
}
