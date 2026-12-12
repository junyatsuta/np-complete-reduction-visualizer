/**
 * 3-SAT → 平面3-SAT の組み立て（描画や説明に依存しない部分）。
 *
 * 出力の変数は、すべて1本の線の上に並ぶ「点」。線を「行」に区切り、行 r と行 r+1 をつなぐ等式の節は、
 * r が偶数なら線の上、奇数なら線の下に描く（行の向きは交互に反転させるので、つなぐ線は入れ子になる）。
 * 各行には、元の変数を運ぶ「線（ワイヤ）」が1本につき1点ずつ並ぶ。
 * 隣り合う2本のワイヤを入れ替えるには、Lichtenstein の交差ガジェットを1つ置く。
 * 節は、3本のワイヤが隣り合ったところで、真ん中のワイヤの写しを終わらせて読む。
 */
import type { Side } from '../../problems/planar-3sat/layout';

/** 交差ガジェットの点。線の上での並び順（Lichtenstein の図で閉路が通る順） */
export const GADGET_ROLES = ['a1', 'gamma', 'b1', 'beta', 'xi', 'delta', 'b2', 'alpha', 'a2'] as const;
export type GadgetRole = (typeof GADGET_ROLES)[number];

/** ガジェットの節。'up' は1つ前の行との間、'down' は次の行との間に描く */
type Lit = [GadgetRole, boolean];
export const GADGET_CLAUSES: { lits: Lit[]; place: 'up' | 'down' }[] = [
  // γ ⇔ ¬a1 ∧ ¬b1
  { lits: [['gamma', false], ['a1', false]], place: 'up' },
  { lits: [['gamma', false], ['b1', false]], place: 'up' },
  { lits: [['gamma', true], ['a1', true], ['b1', true]], place: 'up' },
  // β ⇔ a2 ∧ ¬b1
  { lits: [['beta', false], ['a2', true]], place: 'up' },
  { lits: [['beta', false], ['b1', false]], place: 'up' },
  { lits: [['beta', true], ['a2', false], ['b1', true]], place: 'up' },
  // δ ⇔ ¬a1 ∧ b2
  { lits: [['delta', false], ['a1', false]], place: 'down' },
  { lits: [['delta', false], ['b2', true]], place: 'up' },
  { lits: [['delta', true], ['a1', true], ['b2', false]], place: 'down' },
  // α ⇔ a2 ∧ b2
  { lits: [['alpha', false], ['a2', true]], place: 'up' },
  { lits: [['alpha', false], ['b2', true]], place: 'up' },
  { lits: [['alpha', true], ['a2', false], ['b2', false]], place: 'down' },
  // 隣り合う2つは同時に真にならない
  { lits: [['alpha', false], ['beta', false]], place: 'up' },
  { lits: [['alpha', false], ['delta', false]], place: 'up' },
  { lits: [['gamma', false], ['beta', false]], place: 'down' },
  { lits: [['gamma', false], ['delta', false]], place: 'down' },
  // α ∨ β ∨ γ ∨ δ を ξ で2つに分ける
  { lits: [['gamma', true], ['beta', true], ['xi', true]], place: 'down' },
  { lits: [['xi', false], ['delta', true], ['alpha', true]], place: 'up' },
];

export type PointInfo =
  | { kind: 'wire'; variable: number; root: boolean }
  | { kind: 'gadget'; gadget: number; role: GadgetRole; variable: number };

export interface Gadget {
  /** 役割 → 点 */
  points: Record<GadgetRole, number>;
  /** 横に進むワイヤ a と、縦に抜けるワイヤ b の元の変数 */
  a: number;
  b: number;
}

export interface BuiltClause {
  lits: [number, boolean][];
  side: Side;
  /** どの段階で作られたか（0：最初の行、j：元の節 j の処理） */
  stage: number;
  /** 段階の中の区分：並べ替え（gather）か、節を置く（place）か */
  part: 'start' | 'gather' | 'place';
  kind: 'equal' | 'gadget' | 'clause';
}

export interface Built {
  /** 点（作った順の番号）→ 線の上での位置（1始まり＝出力の変数番号） */
  position: number[];
  points: PointInfo[];
  pointStage: { stage: number; part: 'start' | 'gather' | 'place' }[];
  gadgets: Gadget[];
  clauses: BuiltClause[];
  /** 元の変数 → 最初の行の点 */
  root: Map<number, number>;
  /** 元の節（1始まり）→ その節を読む出力の節の番号（clauses の index） */
  clauseOf: Map<number, number>;
  /** 元の節ごとに、変数を寄せるために置いた交差ガジェットの数 */
  swapsOf: Map<number, number>;
  /** 3変数の節で、写しを作った真ん中の変数 */
  middleOf: Map<number, number>;
  rows: number;
}

interface Wire {
  id: number;
  variable: number;
}

const pageBetween = (r: number): Side => (((r % 2) + 2) % 2 === 0 ? 'above' : 'below');

export function buildPlanar(clauses: readonly number[][]): Built {
  const used = [...new Set(clauses.flat().map(Math.abs))].sort((a, b) => a - b);
  const points: PointInfo[] = [];
  const pointStage: Built['pointStage'] = [];
  const gadgets: Gadget[] = [];
  const out: BuiltClause[] = [];
  const rows: number[][] = [];
  const clauseOf = new Map<number, number>();
  const swapsOf = new Map<number, number>();
  const middleOf = new Map<number, number>();
  let stage = 0;
  let part: 'start' | 'gather' | 'place' = 'start';
  let wireCount = 0;

  const newPoint = (info: PointInfo): number => {
    points.push(info);
    pointStage.push({ stage, part });
    return points.length - 1;
  };
  const equal = (p: number, q: number, side: Side) => {
    out.push({ lits: [[p, false], [q, true]], side, stage, part, kind: 'equal' });
    out.push({ lits: [[p, true], [q, false]], side, stage, part, kind: 'equal' });
  };

  let order: Wire[] = used.map((v) => ({ id: wireCount++, variable: v }));
  const cur = new Map<number, number>();
  const root = new Map<number, number>();
  rows.push(
    order.map((w) => {
      const p = newPoint({ kind: 'wire', variable: w.variable, root: true });
      cur.set(w.id, p);
      root.set(w.variable, p);
      return p;
    }),
  );

  type Segment = { kind: 'pass'; wire: Wire } | { kind: 'swap'; a: Wire; b: Wire; copy: Wire | null };
  const newRow = (segments: Segment[]): number => {
    const r = rows.length;
    const row: number[] = [];
    const up = pageBetween(r - 1);
    const down = pageBetween(r);
    for (const s of segments) {
      if (s.kind === 'pass') {
        const p = newPoint({ kind: 'wire', variable: s.wire.variable, root: false });
        equal(cur.get(s.wire.id) as number, p, up);
        cur.set(s.wire.id, p);
        row.push(p);
        continue;
      }
      const g = gadgets.length;
      const pts = {} as Record<GadgetRole, number>;
      // 写し（あれば）はガジェットのすぐ左に置き、a1 と等しくする
      const copyPoint = s.copy ? newPoint({ kind: 'wire', variable: s.copy.variable, root: false }) : null;
      if (copyPoint !== null) row.push(copyPoint);
      for (const role of GADGET_ROLES) {
        const variable = role === 'a1' || role === 'a2' ? s.a.variable : role === 'b1' || role === 'b2' ? s.b.variable : 0;
        pts[role] = newPoint(
          role === 'a1' || role === 'a2' || role === 'b1' || role === 'b2'
            ? { kind: 'wire', variable, root: false }
            : { kind: 'gadget', gadget: g, role, variable: 0 },
        );
        row.push(pts[role]);
      }
      if (s.copy && copyPoint !== null) {
        equal(copyPoint, pts.a1, down);
        cur.set(s.copy.id, copyPoint);
      }
      equal(cur.get(s.a.id) as number, pts.a1, up);
      equal(cur.get(s.b.id) as number, pts.b1, up);
      for (const c of GADGET_CLAUSES) {
        out.push({
          lits: c.lits.map(([role, pos]) => [pts[role], pos]),
          side: c.place === 'up' ? up : down,
          stage,
          part,
          kind: 'gadget',
        });
      }
      cur.set(s.a.id, pts.a2);
      cur.set(s.b.id, pts.b2);
      gadgets.push({ points: pts, a: s.a.variable, b: s.b.variable });
    }
    rows.push(row);
    return r;
  };

  /** order[i] と order[i+1] を入れ替える。copy があれば order[i] の写しを左に作る */
  const swapAt = (i: number, copy: Wire | null) => {
    const segments: Segment[] = [];
    order.forEach((w, k) => {
      if (k === i) segments.push({ kind: 'swap', a: order[i], b: order[i + 1], copy });
      else if (k !== i + 1) segments.push({ kind: 'pass', wire: w });
    });
    newRow(segments);
    const [a, b] = [order[i], order[i + 1]];
    order = [...order.slice(0, i), ...(copy ? [copy] : []), b, a, ...order.slice(i + 2)];
    if (part === 'gather') swapsOf.set(stage, (swapsOf.get(stage) ?? 0) + 1);
  };

  clauses.forEach((clause, idx) => {
    stage = idx + 1;
    part = 'gather';
    const vs = [...new Set(clause.map(Math.abs))];
    const col = (w: Wire) => order.indexOf(w);
    const ws = vs.map((v) => order.find((w) => w.variable === v) as Wire).sort((x, y) => col(x) - col(y));
    // 左端のワイヤに、ほかのワイヤを1つずつ寄せる
    let last = col(ws[0]);
    for (const w of ws.slice(1)) {
      while (col(w) > last + 1) swapAt(col(w) - 1, null);
      last = col(w);
    }
    part = 'place';
    const litsOn = (w: Wire, p: number): [number, boolean][] => clause.filter((l) => Math.abs(l) === w.variable).map((l) => [p, l > 0]);
    let readers: Wire[];
    if (ws.length === 3) {
      const [p, q, r] = [...ws].sort((x, y) => col(x) - col(y));
      const copy: Wire = { id: wireCount++, variable: q.variable };
      middleOf.set(stage, q.variable);
      // q の写しを作りながら q と r を入れ替える：p, 写し, r, q の順になる
      swapAt(col(q), copy);
      readers = [p, copy, r];
      newRow(order.map((w): Segment => ({ kind: 'pass', wire: w })));
      // 写しはここで終わり（次の行へ渡さない）
      order = order.filter((w) => w !== copy);
    } else {
      newRow(order.map((w): Segment => ({ kind: 'pass', wire: w })));
      readers = ws;
    }
    const r = rows.length - 1;
    const lits = readers.flatMap((w) => litsOn(w, cur.get(w.id) as number));
    out.push({ lits, side: pageBetween(r), stage, part, kind: 'clause' });
    clauseOf.set(stage, out.length - 1);
  });

  // 行の向きを交互に反転させて、線の上の並びを決める
  const position = new Array<number>(points.length).fill(0);
  let k = 0;
  rows.forEach((row, r) => {
    for (const p of r % 2 === 0 ? row : [...row].reverse()) position[p] = ++k;
  });
  return { position, points, pointStage, gadgets, clauses: out, root, clauseOf, swapsOf, middleOf, rows: rows.length };
}
