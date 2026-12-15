import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { planarPositive1In3SatToKakuro as red } from '.';
import { kakuroProblem, solveKakuro, verifyKakuro } from '../../problems/kakuro';
import { planarPositiveOneInThreeProblem, type PlanarPositiveOneInThreeInstance } from '../../problems/planar-positive-1-in-3-sat';
import { arbPlanarPositive1In3 } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import { layoutRccp } from './layout';
import { DIR_PARITY, DIR_TURN, RED_IN, RED_OUT, UND_TURN, YELLOW_IN, YELLOW_OUT, dirStraight, swapSums, undStraight, type Piece } from './pieces';
import { countCycleCovers, expandRequired } from './rccp';

describeReduction(red, planarPositiveOneInThreeProblem, kakuroProblem, arbPlanarPositive1In3(4, 2), {
  maxRuns: 12,
  timeout: 600_000,
  maxSize: (f) => (400 + 120 * (f.numVars + 3 * f.clauses.length)) ** 2,
});

/** 部品の中だけで、列の決まり（和・重なりなし）を満たす数字の入れ方を全部数える。端子の数字の組 → 入れ方の数 */
function localSolutions(p: Piece): Map<string, number> {
  const cells = p.cells.map(([r, c]) => `${r},${c}`);
  const index = new Map(cells.map((k, i) => [k, i]));
  const runs = p.runs.map((run) => ({ sum: run.sum, idx: run.cells.map(([r, c]) => index.get(`${r},${c}`) as number) }));
  const runsOf = cells.map((_, i) => runs.filter((run) => run.idx.includes(i)));
  const val = new Array<number>(cells.length).fill(0);
  const out = new Map<string, number>();
  const ok = (i: number) =>
    runsOf[i].every((run) => {
      const vs = run.idx.map((x) => val[x]).filter((x) => x > 0);
      if (new Set(vs).size !== vs.length) return false;
      const s = vs.reduce((a, b) => a + b, 0);
      return vs.length === run.idx.length ? s === run.sum : s < run.sum;
    });
  const rec = (i: number) => {
    if (i === cells.length) {
      const key = p.terms.map((t) => val[index.get(`${t.r},${t.c}`) as number]).join('');
      out.set(key, (out.get(key) ?? 0) + 1);
      return;
    }
    for (let d = 1; d <= 9; d++) {
      val[i] = d;
      if (ok(i)) rec(i + 1);
    }
    val[i] = 0;
  };
  rec(0);
  return out;
}

describe('部品の働き（論文の図11–13）', () => {
  const vertex = (stem: string) =>
    ['123', '132', '213', '231', '312', '321'].filter((t) => stem.includes(t[1])).sort();
  test.each([
    ['赤・入る辺', RED_IN, vertex('13')],
    ['赤・出る辺', RED_OUT, vertex('12')],
    ['黄・入る辺', YELLOW_IN, vertex('12')],
    ['黄・出る辺', YELLOW_OUT, vertex('13')],
    ['向きのある辺・まっすぐ（赤→黄）', dirStraight(3, 3), ['11', '22']],
    ['向きのある辺・まっすぐ（黄→赤）', dirStraight(2, 4), ['11', '33']],
    ['向きのある辺・曲がり角', DIR_TURN, ['11', '22']],
    ['向きのある辺・曲がり角（黄→赤）', swapSums(DIR_TURN, { 3: 4, 4: 3 }), ['11', '33']],
    ['向きのある辺・偶奇', DIR_PARITY, ['11', '22']],
    ['向きのある辺・偶奇（黄→赤）', swapSums(DIR_PARITY, { 3: 4, 4: 3 }), ['11', '33']],
    ['向きのない辺・まっすぐ', undStraight(0), ['11', '22', '33']],
    ['向きのない辺・まっすぐ（伸ばした）', undStraight(2), ['11', '22', '33']],
    ['向きのない辺・曲がり角', UND_TURN, ['11', '22', '33']],
  ] as [string, Piece, string[]][])('%s', (_name, piece, want) => {
    const sols = localSolutions(piece);
    expect([...sols.keys()].sort()).toEqual(want);
    // 端子の数字が決まれば、部品の中の入れ方は1通り
    for (const n of sols.values()) expect(n).toBe(1);
  });
});

/** 正の 1-in-3 の解の数（使われない変数は数えない） */
function countOneInThree(f: PlanarPositiveOneInThreeInstance): number {
  const used = [...new Set(f.clauses.flat())];
  let count = 0;
  for (let m = 0; m < 1 << used.length; m++) {
    const t = new Set(used.filter((_, i) => (m >> i) & 1));
    if (f.clauses.every((c) => c.filter((v) => t.has(v)).length === 1)) count++;
  }
  return count;
}

describe('閉路被覆のグラフ（論文の Theorem 6・Corollary 7）', () => {
  test('閉路被覆の数が 1-in-3 の解の数と一致し、辺はどれも赤と黄を結ぶ', () => {
    fc.assert(
      fc.property(arbPlanarPositive1In3(5, 3), (f) => {
        const { graph } = layoutRccp(f.numVars, f.clauses, f.sides);
        const want = countOneInThree(f);
        expect(countCycleCovers(graph)).toBe(want);
        const full = expandRequired(graph);
        expect(countCycleCovers(full)).toBe(want);
        const red = new Map(full.vertices.map((v) => [v.id, v.red]));
        for (const e of full.edges) expect(red.get(e.a)).not.toBe(red.get(e.b));
        // どの頂点も次数3で、向きのある辺を持つ
        for (const v of full.vertices) {
          const inc = full.edges.filter((e) => e.a === v.id || e.b === v.id);
          expect(inc.length).toBe(3);
          expect(inc.some((e) => e.directed)).toBe(true);
        }
      }),
      { numRuns: 40 },
    );
  });

  test('解のない式（K4 の4つの節）では閉路被覆もない', () => {
    const f: PlanarPositiveOneInThreeInstance = {
      numVars: 4,
      clauses: [
        [1, 2, 3],
        [1, 3, 4],
        [1, 2, 4],
        [2, 3, 4],
      ],
      sides: ['above', 'above', 'below', 'below'],
    };
    expect(planarPositiveOneInThreeProblem.schema.safeParse(f).success).toBe(true);
    const { graph } = layoutRccp(f.numVars, f.clauses, f.sides);
    expect(countCycleCovers(expandRequired(graph))).toBe(0);
  });
});

describe('盤面：変数の値を決めると、1-in-3 を満たすときだけ解ける', () => {
  const cases: PlanarPositiveOneInThreeInstance[] = [
    { numVars: 3, clauses: [[1, 2, 3]], sides: ['below'] },
    {
      numVars: 4,
      clauses: [
        [1, 2, 3],
        [2, 3, 4],
      ],
      sides: ['above', 'below'],
    },
  ];
  test.each(cases.map((f) => [JSON.stringify(f.clauses), f] as const))(
    '%s',
    (_name, f) => {
      const { instance } = red.reduce(f);
      for (let m = 0; m < 1 << f.numVars; m++) {
        const a = Array.from({ length: f.numVars }, (_, i) => ((m >> i) & 1) === 1);
        const ok = f.clauses.every((c) => c.filter((v) => a[v - 1]).length === 1);
        let sol: number[][] | null;
        try {
          sol = red.pushCertificate?.(f, instance, a) ?? null;
        } catch {
          sol = null;
        }
        expect(sol !== null).toBe(ok);
        if (sol) {
          expect(verifyKakuro(instance, sol)).toBe(true);
          expect(red.liftCertificate(f, instance, sol)).toEqual(a);
        }
      }
    },
    300_000,
  );

  test('解いた盤面から逆算した値は 1-in-3 を満たす', () => {
    const f = cases[1];
    const { instance } = red.reduce(f);
    const sol = solveKakuro(instance, { budget: 5_000_000 });
    expect(sol).not.toBeNull();
    expect(planarPositiveOneInThreeProblem.verify(f, red.liftCertificate(f, instance, sol as number[][]))).toBe(true);
  }, 300_000);
});
