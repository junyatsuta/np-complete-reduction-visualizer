'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { ChainSolution, Stage } from '@/core/chain';
import { getProblem, getReduction } from '@/core/registry';
import { refKey } from '@/core/types';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { ExperimentalNotice } from '@/components/reduction/ExperimentalNotice';
import { decodeShareHash, encodeShareHash, type ShareState } from '@/lib/share';
import { track } from '@/lib/analytics';
import { ProblemView } from '@/components/renderers/ProblemView';
import type { ViewState } from '@/components/renderers/types';
import { ReferenceList } from '@/components/ReferenceList';
import { RelatedReductions } from '@/components/reduction/RelatedReductions';
import { useReduceWorker } from './useReduceWorker';
import { Icon } from '@/components/ui/Icon';
import { StepControls } from './StepControls';
import { SolutionPanel, SolveButton } from './SolutionPanel';
import { Legend, Panel, StatusMessage, type Status } from './parts';
import { useStepNavigation } from './useStepNavigation';

interface Loaded {
  share: ShareState;
  stages: Stage[];
}

export function Visualizer() {
  const [hash, setHash] = useState<string | null>(null);

  useEffect(() => {
    const updateHash = () => setHash(window.location.hash);
    updateHash();
    window.addEventListener('hashchange', updateHash);
    return () => window.removeEventListener('hashchange', updateHash);
  }, []);

  const share = useMemo(() => hash ? decodeShareHash(hash) : null, [hash]);
  if (hash === null) return <StatusMessage status={{ kind: 'loading' }} />;
  if (hash === '' || hash === '#') return <StatusMessage status={{ kind: 'empty' }} />;
  if (!share) return <StatusMessage status={{ kind: 'invalid' }} />;

  return <ReductionRun key={hash} share={share} />;
}

function ReductionRun({ share }: { share: ShareState }) {
  const { run, solve } = useReduceWorker();
  const [status, setStatus] = useState<Status<Loaded>>({ kind: 'loading' });
  const { reductionId, instance } = share;

  useEffect(() => {
    let cancelled = false;
    run(reductionId, instance)
      .then((stages) => {
        if (cancelled) return;
        setStatus({ kind: 'ready', data: { share: { reductionId, instance }, stages } });
        track('reduction_viewed', { reduction_id: reductionId });
      })
      .catch(() => {
        if (!cancelled) setStatus({ kind: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [reductionId, instance, run]);

  if (status.kind !== 'ready') return <StatusMessage status={status} />;
  return <ReductionResult data={status.data} solveReduction={solve} />;
}

function ReductionResult({ data, solveReduction }: { data: Loaded; solveReduction: () => Promise<ChainSolution> }) {
  const { dict, loc, lang, href } = useI18n();
  const [solution, setSolution] = useState<ChainSolution | null>(null);
  const [solving, setSolving] = useState(false);
  const [solveFailed, setSolveFailed] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null);

  const [from, to] = data.stages;
  const trace = to.trace;
  const nav = useStepNavigation(trace.length);
  const { step } = nav;

  const { reductionId } = data.share;
  useEffect(() => {
    track('step_viewed', { reduction_id: reductionId, step });
  }, [reductionId, step]);

  const { leftView, rightView } = useMemo((): { leftView: ViewState; rightView: ViewState } => {
    const cur = trace[step];
    const visible = new Set<string>();
    for (let i = 0; i <= step && i < trace.length; i++) for (const r of trace[i].created) visible.add(refKey(r));
    return {
      leftView: { highlight: new Set(cur?.source.map(refKey) ?? []), fresh: new Set(), visible: null },
      rightView: { highlight: new Set(), fresh: new Set(cur?.created.map(refKey) ?? []), visible },
    };
  }, [trace, step]);

  const reduction = getReduction(data.share.reductionId);
  const cur = trace[step];
  const certs = overlay && solution?.certs ? solution.certs : undefined;

  const solve = () => {
    setSolving(true);
    setSolveFailed(false);
    track('lift_certificate_clicked', { reduction_id: reduction.id });
    solveReduction()
      .then((s) => {
        setSolution(s);
        if (s.satisfiable) {
          setOverlay(true);
          nav.goto(trace.length - 1);
        }
      })
      .catch(() => setSolveFailed(true))
      .finally(() => setSolving(false));
  };

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied('ok');
      track('share_created', { method: 'hash' });
    } catch {
      setCopied('fail');
    }
    window.setTimeout(() => setCopied(null), 2500);
  };

  const editHref = href(`/reductions/${reduction.id}#${encodeShareHash(data.share)}`);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted">
            <Link href={href('/reductions')} className="hover:text-ink">
              {dict.nav.reductions}
            </Link>{' '}
            /{' '}
            <Link href={href(`/reductions/${reduction.id}`)} className="hover:text-ink">
              {loc(reduction.name)}
            </Link>
          </p>
          <h1 className="text-xl font-bold sm:text-2xl">{loc(reduction.name)}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={editHref} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm hover:bg-surface-2">
            <Icon name="edit" /> {dict.viz.edit}
          </Link>
          <button type="button" onClick={copyUrl} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm hover:bg-surface-2">
            <Icon name="link" /> {dict.viz.share}
          </button>
          <span role="status" className="text-sm text-sol">
            {copied === 'ok' ? dict.viz.copied : copied === 'fail' ? <span className="text-bad">{dict.viz.copyFailed}</span> : ''}
          </span>
        </div>
      </div>

      <section aria-labelledby="reduction-title" className="overflow-hidden rounded-sm border border-line bg-surface">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 id="reduction-title" className="font-sans text-sm font-semibold text-muted">
              {dict.viz.idea}
            </h2>
            <p className="mt-1 max-w-3xl text-sm">{loc(reduction.summary)}</p>
            {reduction.experimental && <ExperimentalNotice lang={lang} note={reduction.experimentalNote} className="mt-1 max-w-3xl" />}
          </div>
          <dl className="shrink-0 text-xs text-muted sm:text-right">
            <dt>{dict.viz.blowup}</dt>
            <dd className="font-mono text-ink">{loc(reduction.blowup)}</dd>
          </dl>
        </header>

        <div className="grid lg:grid-cols-2">
          <Panel label={dict.viz.source} stage={from} tone="src">
            <ProblemView problem={from.problem} instance={from.instance} layout={from.layout} view={leftView} cert={certs?.[0]} />
          </Panel>
          <Panel label={dict.viz.target} stage={to} tone="new" className="border-t border-line lg:border-t-0 lg:border-l">
            <ProblemView problem={to.problem} instance={to.instance} layout={to.layout} view={rightView} cert={certs?.[1]} />
          </Panel>
        </div>

        <div className="border-t border-line bg-surface-2/50 px-5 py-4">
          <div aria-live={nav.playing ? 'off' : 'polite'} className="mb-3 min-h-[4.5rem]">
            <p className="text-xs font-semibold text-muted">{fmt(dict.viz.step, { i: step + 1, n: trace.length })}</p>
            <h3 className="font-bold">{cur ? loc(cur.title) : ''}</h3>
            <p className="text-sm leading-relaxed">{cur ? loc(cur.description) : ''}</p>
          </div>
          <StepControls
            step={step}
            total={trace.length}
            canPrev={nav.canPrev}
            canNext={nav.canNext}
            playing={nav.playing}
            onPrev={nav.prev}
            onNext={nav.next}
            onTogglePlay={nav.togglePlay}
            onJump={nav.goto}
            end={!solution && <SolveButton solving={solving} onSolve={solve} />}
          />
        </div>
      </section>

      <Legend zoomable={data.stages.some((s) => ['graph', 'digraph'].includes(getProblem(s.problem).shape))} />

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        {/* 最後のステップでは、解の逆算のボタンをステップ操作の横に出すので、こちらには出さない */}
        <SolutionPanel stages={data.stages} solution={solution} solving={solving} failed={solveFailed} overlay={overlay} showRun={nav.canNext} onSolve={solve} onOverlay={setOverlay} />
        <div className="space-y-5">
          <section aria-labelledby="refs-title" className="rounded-sm border border-line bg-surface p-5">
            <h2 id="refs-title" className="mb-2 text-base font-bold">
              {dict.viz.references}
            </h2>
            <ReferenceList refs={reduction.references} />
          </section>
          <section aria-labelledby="related-title" className="rounded-sm border border-line bg-surface p-5">
            <h2 id="related-title" className="mb-3 text-base font-bold">
              {dict.reduction.related}
            </h2>
            <RelatedReductions lang={lang} reductionId={reduction.id} />
          </section>
        </div>
      </div>
    </div>
  );
}
