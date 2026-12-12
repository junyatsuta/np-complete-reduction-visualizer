/** すべての帰着に共通する性質ベーステスト（AGENTS.md 5.3） */
import fc from 'fast-check';
import { describe, expect, test as vtest } from 'vitest';
import type { LayoutHint, ProblemDef, ReductionDef } from '../types';
import { refKey } from '../types';

interface HarnessOptions<A> {
  numRuns?: number;
  /** 変換先の大きさの上限（blowup の見積もり） */
  maxSize?: (a: A) => number;
  /** 入力側のレイアウト（グラフ→グラフの帰着で引き継ぎを確かめる） */
  inputLayout?: (a: A) => LayoutHint | undefined;
  /** 解の有無の一致を確かめる（変換先の総当たりが重すぎる場合は false） */
  checkEquivalence?: boolean;
  /** 変換や求解が重い帰着向け：すべての性質の試行回数をこの値以下にする */
  maxRuns?: number;
  /** 1つのテストの制限時間（ミリ秒） */
  timeout?: number;
}

export function describeReduction<A, CA, B, CB>(
  reduction: ReductionDef<A, CA, B, CB>,
  from: ProblemDef<A, CA>,
  to: ProblemDef<B, CB>,
  arb: fc.Arbitrary<A>,
  opts: HarnessOptions<A> = {},
): void {
  const cap = (n: number) => Math.min(n, opts.maxRuns ?? n);
  const numRuns = cap(opts.numRuns ?? 200);
  const timeout = opts.timeout;
  const reduce = (a: A) => reduction.reduce(a, opts.inputLayout?.(a));

  const test = (name: string, fn: () => void) => vtest(name, fn, timeout);
  describe(`${reduction.id}（性質ベーステスト）`, () => {
    test('生成器の入力が変換元のスキーマを満たす', () => {
      fc.assert(fc.property(arb, (a) => from.schema.safeParse(a).success), { numRuns: cap(50) });
    });

    test('出力が変換先のスキーマを満たす', () => {
      fc.assert(
        fc.property(arb, (a) => {
          const r = to.schema.safeParse(reduce(a).instance);
          if (!r.success) throw new Error(JSON.stringify(r.error.issues.slice(0, 3)));
        }),
        { numRuns },
      );
    });

    if (opts.checkEquivalence !== false) {
      test('同値性：解の有無が一致し、変換先の解から元の解を逆算できる', () => {
        fc.assert(
          fc.property(arb, (a) => {
            const { instance: b } = reduce(a);
            const sa = from.solveSmall?.(a) ?? null;
            const sb = to.solveSmall?.(b) ?? null;
            expect(sa !== null).toBe(sb !== null);
            if (sb !== null) expect(from.verify(a, reduction.liftCertificate(a, b, sb))).toBe(true);
          }),
          { numRuns },
        );
      });
    }

    if (reduction.pushCertificate) {
      const push = reduction.pushCertificate.bind(reduction);
      test('順方向：元の解を送ると変換先の解になり、逆算すると元の解として正しい', () => {
        fc.assert(
          fc.property(arb, (a) => {
            const sa = from.solveSmall?.(a) ?? null;
            if (sa === null) return;
            const { instance: b } = reduce(a);
            const cb = push(a, b, sa);
            expect(to.verify(b, cb)).toBe(true);
            expect(from.verify(a, reduction.liftCertificate(a, b, cb))).toBe(true);
          }),
          { numRuns },
        );
      });
    }

    test('決定性：2回呼んで結果が完全一致', () => {
      fc.assert(
        fc.property(arb, (a) => {
          expect(reduce(a)).toStrictEqual(reduce(a));
        }),
        { numRuns: cap(50) },
      );
    });

    test('トレースの整合性：参照するIDがすべて実在し、変換先の要素はどこかのステップで作られる', () => {
      fc.assert(
        fc.property(arb, (a) => {
          const res = reduce(a);
          const srcKeys = new Set(from.refs(a).map(refKey));
          const dstKeys = new Set(to.refs(res.instance).map(refKey));
          const created = new Set<string>();
          expect(res.trace.length).toBeGreaterThan(0);
          expect(res.trace.length).toBeLessThanOrEqual(10);
          for (const s of res.trace) {
            for (const r of s.source) expect(srcKeys.has(refKey(r)), `source ${refKey(r)}`).toBe(true);
            for (const r of s.created) {
              expect(dstKeys.has(refKey(r)), `created ${refKey(r)}`).toBe(true);
              created.add(refKey(r));
            }
          }
          for (const k of dstKeys) expect(created.has(k), `never created: ${k}`).toBe(true);
        }),
        { numRuns: cap(100) },
      );
    });

    test('レイアウトのヒントがすべての頂点を含む', () => {
      fc.assert(
        fc.property(arb, (a) => {
          const res = reduce(a);
          if (res.layoutHint?.type !== 'positions') return;
          for (const r of to.refs(res.instance))
            if (r.kind === 'vertex') expect(res.layoutHint.positions[r.id], r.id).toBeDefined();
        }),
        { numRuns: cap(50) },
      );
    });

    if (opts.maxSize) {
      const maxSize = opts.maxSize;
      test('出力の大きさが blowup の見積もりを超えない', () => {
        fc.assert(
          fc.property(arb, (a) => {
            expect(to.size(reduce(a).instance)).toBeLessThanOrEqual(maxSize(a));
          }),
          { numRuns },
        );
      });
    }

    test('出典が書かれている', () => {
      expect(reduction.references.length + (reduction.experimental ? 1 : 0)).toBeGreaterThan(0);
    });
  });
}
