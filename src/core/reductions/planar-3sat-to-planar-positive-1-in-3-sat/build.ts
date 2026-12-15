/**
 * 平面3-SAT → 平面・正の 1-in-3 SAT（Mulzer–Rote 2008, Proposition 3.3）の組み立て。
 *
 * 出力の変数は「点」として作り、最後に線の上の並び順で番号をつける。節には線の上下（side）を決める。
 *
 * 1. 否定をなくす（Figure 7）：変数 x を、値が交互になる点の鎖 x₁ ≠ x₂ ≠ … に置き換える。
 *    元の節の足は、足ごとに別の点につなぐ（正のリテラルは x と同じ値の点、負のリテラルは逆の値の点）。
 *    鎖の隣どうしは不等号の部品（式 (1)）で結ぶ。論文の x′、z′（x = x′ の等号の部品）は、鎖の次の同じ値の点が受け持つ。
 * 2. 3リテラルの節 x ∨ y ∨ z（線の上での並びが x, y, z）を、式 (2) と Figure 8 のとおりに置き換える：
 *    (x, u, a) ∧ (y, u, b) ∧ (a, b, q) ∧ (u = c) ∧ (d ≠ z) ∧ (c, d, r)
 * 3. リテラルが1つ・2つの節は、論文では「すぐ消せる」「z と ¬z で3リテラルにする」とあるが、
 *    平面のまま並べやすいよう、不等号の部品の中の「必ず偽になる変数」（補題 3.4 の a）で3リテラルにそろえる。
 * x と ¬x を両方含む節は常に真なので省く。
 */
import { planarLayout, type Side } from '../../problems/planar-3sat/layout';
import { normalizeClause } from '../planar-3sat-to-nurikabe/layout';
import type { Assignment } from '../../shared/cnf';

const other = (s: Side): Side => (s === 'above' ? 'below' : 'above');

export interface PointInfo {
  label: string;
  /** どの段階で作ったか（'chain:3' = 変数 x3 の鎖、'clause:2' = 節 C3 の部品。番号は0始まりの節） */
  part: string;
}

export interface OutClause {
  pts: [number, number, number];
  side: Side;
  part: string;
}

export interface Built {
  points: PointInfo[];
  /** 点 → 線の上の位置（1始まり。出力の変数番号） */
  position: number[];
  clauses: OutClause[];
  /** 元の変数 → 鎖の最初の点と、その点が x と同じ値か */
  root: Map<number, { point: number; positive: boolean }>;
  /** 省いた節（x と ¬x を両方含む）の番号（0始まり） */
  dropped: number[];
  /** 元の節 → 足をつないだ点（線の上での並び順。リテラルが足りない節は、偽に決まる点を含む） */
  clauseLegs: Map<number, number[]>;
  /** 点の値を、元の式の割り当てから決める */
  values(a: Assignment): boolean[];
}

type Role = 'left' | 'mid' | 'right';

interface Element {
  point: number;
  positive: boolean;
  leg?: { clause: number; role: Role; side: Side };
  /** 点のすぐ左・すぐ右に置く点 */
  before: number[];
  after: number[];
}

const SUB = '₀₁₂₃₄₅₆₇₈₉';
const sub = (n: number) => String(n).replace(/\d/g, (d) => SUB[Number(d)]);

export function buildPositive(numVars: number, clauses: readonly number[][], sides: readonly Side[]): Built {
  const points: PointInfo[] = [];
  const out: OutClause[] = [];
  /** 値の決め方（作った順に呼ぶ） */
  const assigners: ((val: boolean[], a: Assignment) => void)[] = [];
  const newPoint = (label: string, part: string): number => {
    points.push({ label, part });
    return points.length - 1;
  };
  const clause = (p: number, q: number, r: number, side: Side, part: string) => out.push({ pts: [p, q, r], side, part });

  /** 不等号の部品の中身（式 (1)）：(p, a, s) と、a を偽にする3つの節。a, b, c, d を返す */
  const inequality = (p: number, s: number, side: Side, part: string): number[] => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((l) => newPoint(l, part));
    clause(p, a, s, side, part);
    clause(a, b, c, side, part);
    clause(a, c, d, side, part);
    clause(b, c, d, other(side), part);
    assigners.push((val) => {
      val[a] = false;
      val[b] = false;
      val[c] = true;
      val[d] = false;
    });
    return [a, b, c, d];
  };
  /** 偽に決まる点 F（補題 3.4 の a）：(F, b, c), (F, c, d) と (b, c, d)。F, b, c, d を返す */
  const falsePoint = (side: Side, part: string): number[] => {
    const f = newPoint('F', part);
    const [b, c, d] = ['b', 'c', 'd'].map((l) => newPoint(l, part));
    clause(f, b, c, side, part);
    clause(f, c, d, side, part);
    clause(b, c, d, other(side), part);
    assigners.push((val) => {
      val[f] = false;
      val[b] = false;
      val[c] = true;
      val[d] = false;
    });
    return [f, b, c, d];
  };

  // ---- 節の正規化と、足の並び ----
  const norm = clauses.map((c) => normalizeClause(c));
  const dropped = norm.flatMap((c, j) => (c === null ? [j] : []));
  const keptIdx = norm.flatMap((c, j) => (c === null ? [] : [j]));
  const pl = planarLayout(
    keptIdx.map((j) => norm[j] as number[]),
    keptIdx.map((j) => sides[j]),
  );
  const roleOf = (j: number, v: number): Role => {
    const vars = (norm[j] as number[]).map(Math.abs);
    const i = vars.indexOf(v);
    if (vars.length === 1) return 'left';
    if (vars.length === 2) return i === 0 ? 'left' : 'right';
    return i === 0 ? 'left' : i === 1 ? 'mid' : 'right';
  };

  // ---- 1. 否定をなくす：鎖 ----
  const chains = new Map<number, Element[]>();
  const root = new Map<number, { point: number; positive: boolean }>();
  /** 元の節 j の、変数 v の足をつないだ点 */
  const legPoint = new Map<string, number>();
  for (let v = 1; v <= numVars; v++) {
    const legs: { clause: number; side: Side }[] = [];
    for (const side of ['above', 'below'] as Side[]) {
      for (const k of pl[side].legs.get(v) ?? []) legs.push({ clause: keptIdx[k], side });
    }
    if (legs.length === 0) continue;
    const part = `chain:${v}`;
    const els: Element[] = [];
    const mk = (positive: boolean, leg?: Element['leg']): Element => {
      const point = newPoint(positive ? `x${v}` : `¬x${v}`, part);
      const el: Element = { point, positive, leg, before: [], after: [] };
      assigners.push((val, a) => {
        val[point] = (a[v - 1] === true) === positive;
      });
      return el;
    };
    for (const l of legs) {
      const lit = (norm[l.clause] as number[]).find((x) => Math.abs(x) === v) as number;
      const positive = lit > 0;
      const leg = { clause: l.clause, role: roleOf(l.clause, v), side: l.side };
      const last = els[els.length - 1];
      if (last && last.positive === positive) els.push(mk(!positive));
      // 不等号の部品の向きの決まり（下）が両側からぶつかるなら、点を2つはさむ
      const prev = els[els.length - 1];
      if (prev && prev.leg?.role === 'left' && leg.role === 'right' && prev.leg.side !== leg.side) {
        els.push(mk(!prev.positive), mk(prev.positive));
      }
      const el = mk(positive, leg);
      els.push(el);
      legPoint.set(`${l.clause}:${v}`, el.point);
    }
    chains.set(v, els);
    root.set(v, { point: els[0].point, positive: els[0].positive });
  }

  // ---- 2. 節の部品（式 (2)、Figure 8） ----
  const clauseLegs = new Map<number, number[]>();
  const elementOf = new Map<number, Element>();
  for (const els of chains.values()) for (const el of els) elementOf.set(el.point, el);
  for (const j of keptIdx) {
    const lits = norm[j] as number[];
    const S = sides[j];
    const T = other(S);
    const part = `clause:${j}`;
    const name = (l: string) => newPoint(`${l}${sub(j + 1)}`, part);
    const vars = lits.map(Math.abs);
    const X = legPoint.get(`${j}:${vars[0]}`) as number;
    const host = elementOf.get(X) as Element;
    const [u, q, a, b] = ['u', 'q', 'a', 'b'].map(name);
    host.after.push(u, q, a, b);
    let Y: number;
    let Z: number;
    let zHost: Element | null = null;
    const F: number[] = [];
    if (vars.length === 3) {
      Y = legPoint.get(`${j}:${vars[1]}`) as number;
      Z = legPoint.get(`${j}:${vars[2]}`) as number;
      zHost = elementOf.get(Z) as Element;
    } else if (vars.length === 2) {
      const fp = falsePoint(S, part);
      host.after.push(...fp);
      F.push(fp[0]);
      Y = fp[0];
      Z = legPoint.get(`${j}:${vars[1]}`) as number;
      zHost = elementOf.get(Z) as Element;
    } else {
      const fp = falsePoint(S, part);
      host.after.push(...fp);
      F.push(fp[0]);
      Y = fp[0];
      Z = -1;
    }
    clause(X, u, a, T, part);
    clause(q, a, b, S, part);
    clause(Y, u, b, S, part);
    // 右の部分：(u = c) の中身、c r d、(d ≠ z) の中身
    const e = name('e');
    const c = name('c');
    const r = name('r');
    const d = name('d');
    const right: number[] = [];
    const in1 = inequality(u, e, S, part);
    right.push(...in1, e);
    const in2 = inequality(e, c, S, part);
    right.push(...in2, c, r, d);
    clause(c, r, d, S, part);
    if (Z === -1) {
      const fp = falsePoint(S, part);
      F.push(fp[0]);
      Z = fp[0];
      const in3 = inequality(d, Z, T, part);
      right.push(...in3);
      host.after.push(...right, ...fp);
    } else {
      const in3 = inequality(d, Z, T, part);
      right.push(...in3);
      (zHost as Element).before.push(...right);
    }
    clauseLegs.set(j, [X, Y, Z]);
    const xs = [X, Y, Z];
    assigners.push((val) => {
      const [vx, vy, vz] = xs.map((p) => val[p]);
      if (vx || vy) {
        val[u] = false;
        val[a] = !vx;
        val[b] = !vy;
        val[q] = !(val[a] || val[b]);
        val[c] = false;
        val[d] = !vz;
        val[r] = vz;
        val[e] = true;
      } else {
        val[u] = true;
        val[a] = false;
        val[b] = false;
        val[q] = true;
        val[c] = true;
        val[d] = false;
        val[r] = false;
        val[e] = false;
      }
    });
  }

  // ---- 鎖の不等号の部品（向きは、端の点につながる節の向きで決まる） ----
  const between = new Map<number, number[]>();
  for (const [v, els] of chains) {
    for (let i = 0; i + 1 < els.length; i++) {
      const L = els[i];
      const R = els[i + 1];
      let side: Side = 'above';
      if (L.leg?.role === 'left') side = other(L.leg.side);
      else if (R.leg?.role === 'right') side = other(R.leg.side);
      between.set(L.point, inequality(L.point, R.point, side, `chain:${v}`));
    }
  }

  // ---- 並び順 ----
  const order: number[] = [];
  for (let v = 1; v <= numVars; v++) {
    for (const el of chains.get(v) ?? []) {
      order.push(...el.before, el.point, ...el.after, ...(between.get(el.point) ?? []));
    }
  }
  const position = new Array<number>(points.length).fill(0);
  order.forEach((p, i) => (position[p] = i + 1));
  if (order.length !== points.length) throw new Error('positive 1-in-3: some points were not placed');

  return {
    points,
    position,
    clauses: out,
    root,
    dropped,
    clauseLegs,
    values(a) {
      const val = new Array<boolean>(points.length).fill(false);
      for (const f of assigners) f(val, a);
      return val;
    },
  };
}
