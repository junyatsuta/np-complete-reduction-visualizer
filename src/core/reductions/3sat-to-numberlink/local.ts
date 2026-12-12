/**
 * 部品ひとつだけの盤面を作って解く。帰着の解を組み立てるとき（pushCertificate）と、部品のテストに使う。
 * 部品の外へ出る線は、出入口のマスを数字にして表す（外の線はそのマスから先へ続く）。
 */
import { solveNumberlink, type NumberlinkInstance } from '../../problems/numberlink';
import { CLAUSE_COL, GADGET_H, GADGET_W, SPLIT, SPLIT3, crossingGadget } from './gadgets';

const PARTNER: Record<string, [number, number]> = { R: [0, 1], D: [1, 0], r: [0, 2], d: [2, 0] };

/** 部品の文字から障害の組を読む：[[y, x], [y, x]] の並び */
export function obstaclePairs(shape: readonly string[]): [[number, number], [number, number]][] {
  const out: [[number, number], [number, number]][] = [];
  shape.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const d = PARTNER[ch];
      if (d) out.push([[y, x], [y + d[0], x + d[1]]]);
    }),
  );
  return out;
}

export function findMarks(shape: readonly string[], mark: string): [number, number][] {
  const out: [number, number][] = [];
  shape.forEach((row, y) => [...row].forEach((ch, x) => ch === mark && out.push([y, x])));
  return out;
}

export interface LocalSolution {
  /** 障害の組（と交差の部品の '2' の組）の線。始点のマス（部品の中の y, x）→ 線 */
  pairs: { from: [number, number]; path: [number, number][] }[];
  /** 交差の部品：'1' から左の出入口まで、'3' から右の出入口まで、節の線（上から下）。分かれ道：入口から出口まで */
  one?: [number, number][];
  three?: [number, number][];
  main?: [number, number][];
}

function solveLocal(shape: readonly string[], extra: { name: 'one' | 'three' | 'main'; a: [number, number]; b: [number, number] }[], cover = true): LocalSolution | null {
  const H = shape.length;
  const W = shape[0].length;
  const cells = Array.from({ length: H }, () => new Array<number>(W).fill(0));
  const obstacles = obstaclePairs(shape);
  const pairs2 = findMarks(shape, '2');
  const all: [[number, number], [number, number]][] = [...obstacles, ...(pairs2.length === 2 ? [[pairs2[0], pairs2[1]] as [[number, number], [number, number]]] : [])];
  all.forEach(([a, b], i) => {
    cells[a[0]][a[1]] = i + 1;
    cells[b[0]][b[1]] = i + 1;
  });
  extra.forEach(({ a, b }, i) => {
    cells[a[0]][a[1]] = all.length + i + 1;
    cells[b[0]][b[1]] = all.length + i + 1;
  });
  const inst: NumberlinkInstance = { rows: H, cols: W, cells };
  const sol = solveNumberlink(inst, { budget: 3_000_000, cover });
  if (!sol) return null;
  const yx = (k: number): [number, number] => [Math.floor(k / W), k % W];
  const out: LocalSolution = { pairs: all.map(([a], i) => {
    const path = sol.paths[i].map(yx);
    const [y, x] = path[0];
    return { from: a, path: y === a[0] && x === a[1] ? path : path.reverse() };
  }) };
  extra.forEach(({ name, a }, i) => {
    const path = sol.paths[all.length + i].map(yx);
    out[name] = path[0][0] === a[0] && path[0][1] === a[1] ? path : path.reverse();
  });
  return out;
}

const gadgetCache = new Map<string, LocalSolution | null>();

/**
 * 交差の部品を、変数の線が通る行（左の出入口 row、右の出入口 right）と節の線の有無を決めて解く。結果は同じ引数なら同じ。
 * cover = false なら、すべてのマスを埋めなくてよい版（3-SAT → ナンバーリンク（埋めない版）のテスト用）。
 */
export function solveGadget(block: 'true' | 'false' | null, row: number, clause: boolean, right = row, cover = true): LocalSolution | null {
  const key = `${block}:${row}:${right}:${clause}:${cover}`;
  if (!gadgetCache.has(key)) {
    const g = crossingGadget(block);
    const [one] = findMarks(g, '1');
    const [three] = findMarks(g, '3');
    const extra: { name: 'one' | 'three' | 'main'; a: [number, number]; b: [number, number] }[] = [
      { name: 'one', a: one, b: [row, 0] },
      { name: 'three', a: three, b: [right, GADGET_W - 1] },
    ];
    if (clause) extra.push({ name: 'main', a: [0, CLAUSE_COL], b: [GADGET_H - 1, CLAUSE_COL] });
    gadgetCache.set(key, solveLocal(g, extra, cover));
  }
  return gadgetCache.get(key)!;
}

const splitCache = new Map<string, LocalSolution | null>();

/** 分かれ道（出口2つか3つ）を、使う出口を決めて解く */
export function solveSplit(ways: 2 | 3, exit: number, cover = true): LocalSolution | null {
  const key = `${ways}:${exit}:${cover}`;
  if (!splitCache.has(key)) {
    const shape = ways === 2 ? SPLIT : SPLIT3;
    splitCache.set(key, solveLocal(shape, [{ name: 'main', a: [0, 2], b: [4, 2 + 4 * exit] }], cover));
  }
  return splitCache.get(key)!;
}
