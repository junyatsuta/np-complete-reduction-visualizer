/** 帰着チェーンの実行と、解の受け渡し（順方向・逆方向） */
import type { LayoutHint, ProblemId, SolveOptions, TraceStep } from './types';
import { getProblem, getReduction, type AnyReduction } from './registry';
import type { ReductionPath } from './graph';
import { TooLargeError } from './errors';

export interface Stage {
  problem: ProblemId;
  instance: unknown;
  layout?: LayoutHint;
  /** この段を作った帰着（最初の段は undefined） */
  reductionId?: string;
  trace: TraceStep[];
  size: number;
}

export function runChain(start: ProblemId, instance: unknown, path: ReductionPath, startLayout?: LayoutHint): Stage[] {
  const stages: Stage[] = [{ problem: start, instance, layout: startLayout, trace: [], size: getProblem(start).size(instance) }];
  for (const id of path) {
    const r = getReduction(id);
    const prev = stages[stages.length - 1];
    if (r.from !== prev.problem) throw new Error(`reduction ${id} does not start at ${prev.problem}`);
    const res = r.reduce(prev.instance, prev.layout);
    stages.push({
      problem: r.to,
      instance: res.instance,
      layout: res.layoutHint,
      reductionId: id,
      trace: res.trace,
      size: getProblem(r.to).size(res.instance),
    });
  }
  return stages;
}

const reductionOf = (stage: Stage): AnyReduction => getReduction(stage.reductionId as string);

/** 元の問題の解を順方向に送り、各段の解を返す（index は stages と一致） */
export function pushChain(stages: Stage[], cert: unknown): unknown[] {
  const certs: unknown[] = [cert];
  for (let i = 1; i < stages.length; i++) {
    const r = reductionOf(stages[i]);
    if (!r.pushCertificate) throw new Error(`${r.id} has no pushCertificate`);
    certs.push(r.pushCertificate(stages[i - 1].instance, stages[i].instance, certs[i - 1]));
  }
  return certs;
}

/** 最後の段の解から逆算して、各段の解を返す（index は stages と一致） */
export function liftChain(stages: Stage[], finalCert: unknown): unknown[] {
  const certs: unknown[] = new Array(stages.length);
  certs[stages.length - 1] = finalCert;
  for (let i = stages.length - 1; i >= 1; i--) {
    const r = reductionOf(stages[i]);
    certs[i - 1] = r.liftCertificate(stages[i - 1].instance, stages[i].instance, certs[i]);
  }
  return certs;
}

export type FinalSolutionSource = 'solved' | 'pushed';

export interface ChainSolution {
  satisfiable: boolean;
  /** 最後の段の解をどうやって得たか */
  source?: FinalSolutionSource;
  /** 逆算した各段の解 */
  certs?: unknown[];
  /** 各段で verify が通ったか */
  verified?: boolean[];
}

/**
 * 最後の段の解を求めて、元の問題まで逆算する。
 * 最後の段を solveSmall で直接解けない大きさのときは、元の問題を解いて順方向に送った解を使う。
 */
export function solveChain(stages: Stage[], options: SolveOptions = {}): ChainSolution {
  const last = stages[stages.length - 1];
  const lastProblem = getProblem(last.problem);
  let finalCert: unknown = null;
  let source: FinalSolutionSource = 'solved';
  let solvedDirectly = false;
  try {
    if (lastProblem.solveSmall) {
      finalCert = lastProblem.solveSmall(last.instance, options);
      solvedDirectly = true;
    }
  } catch (e) {
    if (!(e instanceof TooLargeError)) throw e;
  }
  if (!solvedDirectly) {
    const first = getProblem(stages[0].problem);
    const startCert = first.solveSmall ? first.solveSmall(stages[0].instance) : null;
    if (startCert === null) return { satisfiable: false };
    finalCert = pushChain(stages, startCert)[stages.length - 1];
    source = 'pushed';
  }
  if (finalCert === null) return { satisfiable: false, source };
  const certs = liftChain(stages, finalCert);
  const verified = stages.map((s, i) => getProblem(s.problem).verify(s.instance, certs[i]));
  return { satisfiable: true, source, certs, verified };
}
