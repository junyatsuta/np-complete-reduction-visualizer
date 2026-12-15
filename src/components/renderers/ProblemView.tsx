'use client';

import { useState } from 'react';
import type { LayoutHint, ProblemId } from '@/core/types';
import type { Cnf } from '@/core/shared/cnf';
import type { SubsetSumInstance } from '@/core/problems/subset-sum';
import type { KnapsackInstance } from '@/core/problems/knapsack';
import { getProblem } from '@/core/registry';
import { RENDER_LIMITS } from '@/lib/limits';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { FormulaView } from './formula/FormulaView';
import { PlanarFormulaView } from './formula/PlanarFormulaView';
import type { Planar3SatInstance } from '@/core/problems/planar-3sat';
import { GraphView, type GraphLike } from './graph/GraphView';
import { NumbersView } from './numbers/NumbersView';
import { GridView, type GridLike } from './grid/GridView';
import { HeyawakeView } from './heyawake/HeyawakeView';
import type { HeyawakeInstance } from '@/core/problems/heyawake';
import { NurikabeView } from './nurikabe/NurikabeView';
import type { NurikabeInstance } from '@/core/problems/nurikabe';
import { LightUpView } from './light-up/LightUpView';
import { MinesweeperView } from './minesweeper/MinesweeperView';
import type { MinesweeperInstance } from '@/core/problems/minesweeper';
import { KurottoView } from './kurotto/KurottoView';
import { KakuroView } from './kakuro/KakuroView';
import type { KakuroInstance } from '@/core/problems/kakuro';
import type { PlanarPositiveOneInThreeInstance } from '@/core/problems/planar-positive-1-in-3-sat';
import type { KurottoInstance } from '@/core/problems/kurotto';
import { JuosanView } from './juosan/JuosanView';
import type { JuosanInstance } from '@/core/problems/juosan';
import { NumberlinkView, WataridoriView } from './numberlink/NumberlinkView';
import type { NumberlinkInstance } from '@/core/problems/numberlink';
import type { WataridoriInstance } from '@/core/problems/wataridori';
import type { LightUpInstance } from '@/core/problems/light-up';
import { TriplesView } from './triples/TriplesView';
import type { ThreeDmInstance } from '@/core/problems/3dm';
import { TetrisView } from './tetris/TetrisView';
import type { TetrisInstance } from '@/core/problems/tetris';
import { CircuitView } from './circuit/CircuitView';
import type { CircuitInstance } from '@/core/problems/circuit-sat';
import { IlpView } from './ilp/IlpView';
import type { IlpInstance } from '@/core/problems/0-1-integer-programming';
import type { ViewState } from './types';
import { SetsView } from './sets/SetsView';
import type { SetFamily } from '@/core/problems/set-family';
import { JobsView } from './jobs/JobsView';
import type { JobSequencingInstance } from '@/core/problems/job-sequencing';
import type { PartitionInstance } from '@/core/problems/partition';
import { BinsView } from './bins/BinsView';
import type { BinsInstance } from '@/core/problems/bins-common';
import { CrosswordView } from './crossword/CrosswordView';
import type { CrosswordInstance } from '@/core/problems/crossword';

interface Props {
  problem: ProblemId;
  instance: unknown;
  layout?: LayoutHint;
  view: ViewState;
  cert?: unknown;
}

/** 要素数を数えて、描画するか要約にするかを決める */
function measure(problem: ProblemId, instance: unknown): { elements: number; tooBig: boolean } {
  const shape = getProblem(problem).shape;
  if (shape === 'graph' || shape === 'digraph') {
    const g = instance as GraphLike;
    const e = (g.edges ?? g.arcs ?? []).length;
    return { elements: g.vertices.length + e, tooBig: g.vertices.length > RENDER_LIMITS.maxVertices || e > RENDER_LIMITS.maxEdges };
  }
  if (shape === 'numbers') {
    const n = (instance as { items: unknown[] }).items.length;
    return { elements: n, tooBig: n > RENDER_LIMITS.maxItems };
  }
  if (shape === 'sets') {
    const f = instance as SetFamily;
    const n = f.universe.length + f.sets.length;
    return { elements: n, tooBig: f.sets.length > RENDER_LIMITS.maxItems || f.universe.length > RENDER_LIMITS.maxVertices };
  }
  if (shape === 'bins') {
    const n = (instance as BinsInstance).items.length;
    return { elements: n, tooBig: n > RENDER_LIMITS.maxItems };
  }
  if (shape === 'jobs') {
    const n = (instance as JobSequencingInstance).jobs.length;
    return { elements: n, tooBig: n > RENDER_LIMITS.maxItems };
  }
  if (shape === 'triples') {
    const n = (instance as ThreeDmInstance).triples.length;
    return { elements: n, tooBig: n > RENDER_LIMITS.maxItems };
  }
  if (shape === 'tetris') {
    const t = instance as TetrisInstance;
    return { elements: t.rows * t.cols, tooBig: t.rows * t.cols > RENDER_LIMITS.maxBoardCells };
  }
  if (shape === 'circuit') {
    const c = instance as CircuitInstance;
    const nodes = c.numInputs + c.gates.length;
    const wires = c.gates.reduce((n, g) => n + g.inputs.length, 0);
    return { elements: nodes + wires, tooBig: nodes > RENDER_LIMITS.maxVertices || wires > RENDER_LIMITS.maxEdges };
  }
  if (shape === 'crossword') {
    const c = instance as CrosswordInstance;
    return { elements: c.rows * c.cols, tooBig: c.rows * c.cols > RENDER_LIMITS.maxBoardCells };
  }
  if (shape === 'ilp') {
    const n = (instance as IlpInstance).constraints.length;
    return { elements: n, tooBig: n > RENDER_LIMITS.maxItems };
  }
  if (problem === 'nurikabe' || problem === 'heyawake' || problem === 'light-up' || problem === 'minesweeper' || problem === 'numberlink' || problem === 'numberlink-noncovering' || problem === 'wataridori' || problem === 'kurotto' || problem === 'juosan') {
    const b = instance as NurikabeInstance | HeyawakeInstance | LightUpInstance | MinesweeperInstance | NumberlinkInstance | WataridoriInstance | KurottoInstance | JuosanInstance;
    return { elements: b.rows * b.cols, tooBig: b.rows * b.cols > RENDER_LIMITS.maxBoardCells };
  }
  if (problem === 'kakuro') {
    // 盤面のほとんどは黒マスなので、白マスの数で測る
    const k = instance as KakuroInstance;
    const white = k.cells.reduce((n, row) => n + row.filter((v) => v === -1).length, 0);
    return { elements: white, tooBig: white > RENDER_LIMITS.maxKakuroWhite };
  }
  if (shape === 'grid') {
    const n = (instance as GridLike).cells.length;
    return { elements: n * n, tooBig: n * n > RENDER_LIMITS.maxCells };
  }
  const f = instance as Cnf;
  return { elements: f.clauses.length, tooBig: false };
}

export function ProblemView(props: Props) {
  const { dict, loc } = useI18n();
  const { problem, instance } = props;
  const def = getProblem(problem);
  const { elements, tooBig } = measure(problem, instance);
  const [force, setForce] = useState(false);
  const stats = def.stats(instance);
  const title =
    def.shape === 'triples'
      ? fmt(dict.triples.figure, { name: loc(def.name), q: String(stats[0]?.value ?? ''), t: String(stats[1]?.value ?? '') })
      : def.shape === 'tetris'
      ? fmt(dict.tetris.figure, {
          name: loc(def.name),
          size: String(stats[0]?.value ?? ''),
          pieces: String(stats[1]?.value ?? ''),
          goal: String(stats[2]?.value ?? ''),
        })
      : def.shape === 'sets'
      ? fmt(dict.sets.figure, { name: loc(def.name), u: String(stats[0]?.value ?? ''), s: String(stats[1]?.value ?? '') })
      : def.shape === 'bins'
      ? fmt(dict.bins.figure, { name: loc(def.name), n: String(stats[0]?.value ?? '') })
      : def.shape === 'jobs'
      ? fmt(dict.jobs.figure, { name: loc(def.name), n: String(stats[0]?.value ?? '') })
      : def.shape === 'numbers'
      ? loc(def.name)
      : def.shape === 'circuit'
      ? fmt(dict.circuit.figure, { name: loc(def.name), inputs: String(stats[0]?.value ?? ''), gates: String(stats[1]?.value ?? '') })
      : def.shape === 'crossword'
      ? fmt(dict.crossword.figure, {
          name: loc(def.name),
          size: String(stats[0]?.value ?? ''),
          slots: String(stats[1]?.value ?? ''),
          words: String(stats[2]?.value ?? ''),
        })
      : def.shape === 'ilp'
      ? fmt(dict.ilp.figure, { name: loc(def.name), n: String(stats[0]?.value ?? ''), m: String(stats[1]?.value ?? '') })
      : problem === 'heyawake'
      ? fmt(dict.heyawake.figure, { name: loc(def.name), size: String(stats[0]?.value ?? ''), rooms: String(stats[1]?.value ?? '') })
      : problem === 'light-up'
      ? fmt(dict.lightUp.figure, { name: loc(def.name), size: String(stats[0]?.value ?? ''), clues: String(stats[2]?.value ?? '') })
      : problem === 'minesweeper'
      ? fmt(dict.minesweeper.figure, { name: loc(def.name), size: String(stats[0]?.value ?? ''), unknown: String(stats[1]?.value ?? '') })
      : problem === 'kakuro'
      ? fmt(dict.kakuro.figure, { name: loc(def.name), size: String(stats[0]?.value ?? ''), white: String(stats[1]?.value ?? '') })
      : problem === 'kurotto'
      ? fmt(dict.kurotto.figure, { name: loc(def.name), size: String(stats[0]?.value ?? ''), clues: String(stats[1]?.value ?? '') })
      : problem === 'juosan'
      ? fmt(dict.juosan.figure, { name: loc(def.name), size: String(stats[0]?.value ?? ''), clues: String(stats[2]?.value ?? '') })
      : problem === 'wataridori'
      ? fmt(dict.wataridori.figure, { name: loc(def.name), size: String(stats[0]?.value ?? ''), regions: String(stats[1]?.value ?? ''), circles: String(stats[2]?.value ?? '') })
      : problem === 'numberlink' || problem === 'numberlink-noncovering'
      ? fmt(dict.numberlink.figure, { name: loc(def.name), size: String(stats[0]?.value ?? ''), pairs: String(stats[1]?.value ?? '') })
      : problem === 'nurikabe'
      ? fmt(dict.nurikabe.figure, { name: loc(def.name), size: String(stats[0]?.value ?? ''), clues: String(stats[1]?.value ?? '') })
      : def.shape === 'grid'
      ? fmt(dict.grid.figure, { name: loc(def.name), size: String(stats[0]?.value ?? ''), blanks: String(stats[1]?.value ?? '') })
      : fmt(dict.graph.figure, {
          name: loc(def.name),
          v: String(stats[0]?.value ?? ''),
          e: String(stats[1]?.value ?? ''),
        });

  if (tooBig && !force) {
    return (
      <SummaryView
        {...props}
        stats={stats.map((s) => ({ label: loc(s.label), value: String(s.value) }))}
        canForce={elements <= RENDER_LIMITS.hardMaxElements}
        onForce={() => setForce(true)}
      />
    );
  }
  switch (def.shape) {
    case 'formula':
      if (problem === 'planar-3sat') return <PlanarFormulaView {...props} instance={instance as Planar3SatInstance} title={title} />;
      if (problem === 'planar-positive-1-in-3-sat')
        return <PlanarFormulaView {...props} instance={instance as PlanarPositiveOneInThreeInstance} title={title} exactlyOne />;
      return <FormulaView {...props} instance={instance as Cnf & { k?: number }} title={title} />;
    case 'graph':
    case 'digraph':
      return <GraphView {...props} instance={instance as GraphLike} title={title} />;
    case 'numbers':
      return <NumbersView {...props} instance={instance as SubsetSumInstance | KnapsackInstance | PartitionInstance} title={title} />;
    case 'sets':
      return <SetsView {...props} instance={instance as SetFamily & { k?: number }} title={title} />;
    case 'bins':
      return <BinsView {...props} instance={instance as BinsInstance} title={title} />;
    case 'jobs':
      return <JobsView {...props} instance={instance as JobSequencingInstance} title={title} />;
    case 'grid':
      if (problem === 'heyawake') return <HeyawakeView {...props} instance={instance as HeyawakeInstance} title={title} />;
      if (problem === 'light-up') return <LightUpView {...props} instance={instance as LightUpInstance} title={title} />;
      if (problem === 'minesweeper') return <MinesweeperView {...props} instance={instance as MinesweeperInstance} title={title} />;
      if (problem === 'kakuro') return <KakuroView {...props} instance={instance as KakuroInstance} title={title} />;
      if (problem === 'kurotto') return <KurottoView {...props} instance={instance as KurottoInstance} title={title} />;
      if (problem === 'juosan') return <JuosanView {...props} instance={instance as JuosanInstance} title={title} />;
      if (problem === 'wataridori') return <WataridoriView {...props} instance={instance as WataridoriInstance} title={title} />;
      if (problem === 'numberlink' || problem === 'numberlink-noncovering') return <NumberlinkView {...props} instance={instance as NumberlinkInstance} title={title} />;
      if (problem === 'nurikabe') return <NurikabeView {...props} instance={instance as NurikabeInstance} title={title} />;
      return <GridView {...props} instance={instance as GridLike} title={title} />;
    case 'triples':
      return <TriplesView {...props} instance={instance as ThreeDmInstance} title={title} />;
    case 'tetris':
      return <TetrisView {...props} instance={instance as TetrisInstance} title={title} />;
    case 'circuit':
      return <CircuitView {...props} instance={instance as CircuitInstance} title={title} />;
    case 'crossword':
      return <CrosswordView {...props} instance={instance as CrosswordInstance} title={title} />;
    case 'ilp':
      return <IlpView {...props} instance={instance as IlpInstance} title={title} />;
  }
}

function SummaryView({
  view,
  stats,
  canForce,
  onForce,
}: Props & { stats: { label: string; value: string }[]; canForce: boolean; onForce: () => void }) {
  const { dict, lang } = useI18n();
  const fresh = [...view.fresh];
  const byKind = new Map<string, number>();
  for (const k of fresh) {
    const kind = k.slice(0, k.indexOf(':'));
    byKind.set(kind, (byKind.get(kind) ?? 0) + 1);
  }
  return (
    <div className="flex h-full flex-col justify-center gap-4 p-5 text-sm">
      <div>
        <h4 className="font-semibold">{dict.summary.title}</h4>
        <p className="text-muted">{fmt(dict.summary.reason, { size: stats.map((s) => `${s.label} ${s.value}`).join(lang === 'ja' ? '・' : ', ') })}</p>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border border-line bg-surface px-3 py-2">
            <dt className="text-xs text-muted">{s.label}</dt>
            <dd className="font-mono text-lg font-semibold">{s.value}</dd>
          </div>
        ))}
      </dl>
      {fresh.length > 0 && (
        <div>
          <p className="text-xs text-muted">{dict.summary.createdInStep}</p>
          <p className="font-mono">
            {[...byKind.entries()].map(([k, n]) => `${dict.summary.kinds[k] ?? k} +${n}`).join('　')}
          </p>
        </div>
      )}
      <div>
        {canForce ? (
          <button type="button" onClick={onForce} className="rounded-lg border border-line px-3 py-1.5 hover:bg-surface-2">
            {dict.summary.render}
          </button>
        ) : (
          <p className="text-muted">{dict.summary.tooLarge}</p>
        )}
      </div>
    </div>
  );
}
