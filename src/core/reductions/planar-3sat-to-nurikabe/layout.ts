/**
 * 平面3-SAT（変数を一直線に並べ、節を上下に描いたもの）から、ぬりかべの部品の配置を作る。
 *
 * - 変数：入力の部品から右へ線を引き、分岐の部品で節への足を出す。上と下の足は1つの分岐で同時に出し、
 *   足が1本だけの変数は入力の部品をその向きに回して置く。足が残るときは、分岐の残りの出口を曲げて右へ続ける。
 * - 節：足（否定のリテラルは NOT の部品を通す）を節の高さで曲げて OR の部品に入れ、出力の部品（真でなければ解けない）
 *   につなぐ。3つのリテラルは OR を2段にする。内側の節から順に、ぶつからない一番低い所に置く。
 * - 位相：線は6マス周期なので、つなぐ出入口どうしの位置を6で割った余りがそろっていなければならない。
 *   変数ごとに置く位置の余り（行・列）を選んでなるべくそろえ、そろわない所（節が輪を作る所）にだけ
 *   位相をずらす部品（1つで余りが1ずれる）を挟む。
 * - 部品どうしは、つなぐ出入口（1-2-1 の列とその両隣）でだけ重なってよい。ほかの部品とは gap マス以上離す。
 */
import { clauseVars, planarLayout, type Side } from '../../problems/planar-3sat/layout';
import { G_INPUT, G_NOT, G_OR, G_OUTPUT, G_PHASE, G_SPLIT, G_TERM, G_WIRE, findPort, flip, portByDir, rotations, type Dir, type Gadget, type Port } from './gadgets';

export type ItemKind = 'input' | 'split' | 'bend' | 'term' | 'not' | 'or' | 'output' | 'phase' | 'wire';
export interface Item {
  art: string[];
  r0: number;
  c0: number;
  /** どの部分か：'var:2'、'leg:0:2'（節0の変数2の足）、'clause:0' */
  tag: string;
  kind: ItemKind;
}
type Cell = [number, number];
export interface PortRef {
  cell: Cell;
  /** 信号の流れる向き */
  dir: Dir;
}

const DV: Record<Dir, Cell> = { R: [0, 1], L: [0, -1], D: [1, 0], U: [-1, 0] };
const mod = (a: number, m: number) => ((a % m) + m) % m;
const add = (p: Cell, q: Cell, k = 1): Cell => [p[0] + k * q[0], p[1] + k * q[1]];

/** u = -1：線の上（行が小さい側）、+1：線の下 */
type U = -1 | 1;
const DCH = (u: U): Dir => (u === -1 ? 'U' : 'D');

/** 時計回りに回す回数（R を基準） */
const TURN: Record<Dir, number> = { R: 0, D: 1, L: 2, U: 3 };
/** 部品 g を、出入口 name の流れが d になるように回す */
const orient = (g: Gadget, name: string, d: Dir): Gadget => rotations(g, TURN[d] - TURN[findPort(g, name).dir]);
const byDir = <T>(f: (d: Dir) => T): Record<Dir, T> => ({ R: f('R'), L: f('L'), U: f('U'), D: f('D') });

const WIRE_TO = byDir((d) => orient(G_WIRE, 'in', d));
const INPUT_TO = byDir((d) => orient(G_INPUT, 'out', d));
const SPLIT_FROM = byDir((d) => orient(G_SPLIT, 'in', d));
const TERM_TO = byDir((d) => orient(G_TERM, 'in', d));
const NOT_TO = byDir((d) => orient(G_NOT, 'in', d));
const PHASE_TO = byDir((d) => orient(G_PHASE, 'in', d));
const OUTPUT_TO = byDir((d) => orient(G_OUTPUT, 'in', d));
/** 節の横棒の OR：a は左から（右向きに）、b は右から（左向きに）入り、出力は線から離れる向き */
const OR_V = (u: U): Gadget => (u === -1 ? rotations(G_OR, 3) : flip(rotations(G_OR, 3)));

/** 右向きの分岐で、入口から上の出口までの列のずれ */
const SPLIT_UP_DC = findPort(SPLIT_FROM.R, 'up').cell[1] - findPort(SPLIT_FROM.R, 'in').cell[1];

/** 出入口 p（流れ d）でつなぐとき、重なってよいマス：流れの向きに3マス × 横に7マス */
function windowOf(p: Cell, d: Dir): Cell[] {
  const f = DV[d];
  const n: Cell = [f[1], f[0]];
  const out: Cell[] = [];
  for (let a = -1; a <= 1; a++) for (let b = -3; b <= 3; b++) out.push(add(add(p, f, a), n, b));
  return out;
}

const KEY = (r: number, c: number) => (r + 30000) * 60000 + (c + 30000);

interface Link {
  item: number;
  window: Cell[];
}
export interface Placed {
  item: number;
  ports: Map<string, PortRef>;
}
/** 置いた部品の出口（次の部品をつなぐ所） */
interface Stub {
  item: number;
  port: PortRef;
}

/** 置いた部品の、流れが d の向きの最初の出入口 */
const portToward = (p: Placed, d: Dir): PortRef => [...p.ports.values()].find((x) => x.dir === d) as PortRef;
const outStub = (p: Placed): Stub => ({ item: p.item, port: p.ports.get('out') as PortRef });

/** 部品が占めるマス（空白以外）の一覧 */
function occupiedCells(items: readonly Item[]): Cell[] {
  const out: Cell[] = [];
  for (const it of items)
    it.art.forEach((line, dr) => {
      for (let dc = 0; dc < line.length; dc++) if (line[dc] !== ' ') out.push([it.r0 + dr, it.c0 + dc]);
    });
  return out;
}

/** 部品を置く場所。重なりと近すぎを調べる */
class Space {
  items: Item[] = [];
  private links: Link[][] = [];
  private occ = new Map<number, { item: number; ch: string }[]>();
  private log: number[] = [];
  constructor(readonly gap: number) {}

  mark() {
    return { n: this.items.length, log: this.log.length };
  }
  rollback(m: { n: number; log: number }) {
    while (this.log.length > m.log) {
      const k = this.log.pop() as number;
      const l = this.occ.get(k) as { item: number; ch: string }[];
      l.pop();
      if (l.length === 0) this.occ.delete(k);
    }
    this.items.length = m.n;
    this.links.length = m.n;
  }

  /** 部品 g を、出入口 port が at に来るように置く。置けなければ null（何も変えない） */
  place(g: Gadget, port: Port, at: Cell, links: Link[], tag: string, kind: ItemKind): Placed | null {
    const r0 = at[0] - port.cell[0];
    const c0 = at[1] - port.cell[1];
    return this.placeAt(g, r0, c0, links, tag, kind);
  }

  placeAt(g: Gadget, r0: number, c0: number, links: Link[], tag: string, kind: ItemKind): Placed | null {
    const related = new Set<number>();
    for (const l of links) {
      related.add(l.item);
      for (const p of this.links[l.item]) related.add(p.item);
    }
    const win = new Set<number>();
    for (const l of links) for (const [r, c] of l.window) win.add(KEY(r, c));
    const G = this.gap;
    for (let dr = 0; dr < g.art.length; dr++) {
      const line = g.art[dr];
      for (let dc = 0; dc < line.length; dc++) {
        const ch = line[dc];
        if (ch === ' ') continue;
        const r = r0 + dr;
        const c = c0 + dc;
        const here = this.occ.get(KEY(r, c));
        if (here) {
          if (!win.has(KEY(r, c))) return null;
          for (const o of here) {
            if (!related.has(o.item)) return null;
            if (o.ch !== ch && o.ch !== '.' && ch !== '.') return null;
          }
        }
        for (let a = -G; a <= G; a++)
          for (let b = -G; b <= G; b++) {
            if (a === 0 && b === 0) continue;
            const n = this.occ.get(KEY(r + a, c + b));
            if (n) for (const o of n) if (!related.has(o.item)) return null;
          }
      }
    }
    const item = this.items.length;
    this.items.push({ art: g.art, r0, c0, tag, kind });
    this.links.push(links);
    for (let dr = 0; dr < g.art.length; dr++) {
      const line = g.art[dr];
      for (let dc = 0; dc < line.length; dc++) {
        const ch = line[dc];
        if (ch === ' ') continue;
        const k = KEY(r0 + dr, c0 + dc);
        const l = this.occ.get(k);
        if (l) l.push({ item, ch });
        else this.occ.set(k, [{ item, ch }]);
        this.log.push(k);
      }
    }
    const ports = new Map<string, PortRef>(g.ports.map((p) => [p.name, { cell: [p.cell[0] + r0, p.cell[1] + c0] as Cell, dir: p.dir }]));
    return { item, ports };
  }

  /** from の出口から、線を k 区間のばして g（入口 inName）をつなぐ。置けなければ null（何も変えない） */
  attach(from: Stub, g: Gadget, inName: string, k: number, tag: string, kind: ItemKind, end?: Link): Placed | null {
    const m = this.mark();
    const d = from.port.dir;
    let prev = from.item;
    let at = from.port.cell;
    for (let i = 0; i < k; i++) {
      const w = WIRE_TO[d];
      const p = this.place(w, findPort(w, 'in'), at, [{ item: prev, window: windowOf(at, d) }], tag, 'wire');
      if (!p) {
        this.rollback(m);
        return null;
      }
      prev = p.item;
      at = add(at, DV[d], 6);
    }
    const links: Link[] = [{ item: prev, window: windowOf(at, d) }];
    if (end) links.push(end);
    const p = this.place(g, findPort(g, inName), at, links, tag, kind);
    if (!p) this.rollback(m);
    return p;
  }

  /**
   * 置ける最小の k（1 以上）でつなぐ。部品どうしを直接つなぐと、出入口の近くの太さの違いで小さなくぼみができ、
   * 背景の 1 で埋められなくなるので、間に必ず線を1区間以上はさむ
   */
  attachMin(from: Stub, g: Gadget, inName: string, tag: string, kind: ItemKind, maxK = 12, minK = 1): Placed | null {
    for (let k = minK; k <= maxK; k++) {
      const p = this.attach(from, g, inName, k, tag, kind);
      if (p) return p;
    }
    return null;
  }

  /** from の出口から、位相をずらす部品を n 個置き、線で target（向きは from と同じ）にぴったりつなぐ */
  pathTo(from: Stub, n: number, target: { item: number; cell: Cell }, tag: string): boolean {
    const m = this.mark();
    const d = from.port.dir;
    let cur = from;
    for (let i = 0; i < n; i++) {
      const g = PHASE_TO[d];
      const p = this.attach(cur, g, 'in', 1, tag, 'phase');
      if (!p) {
        this.rollback(m);
        return false;
      }
      cur = outStub(p);
    }
    const dist = (target.cell[0] - cur.port.cell[0]) * DV[d][0] + (target.cell[1] - cur.port.cell[1]) * DV[d][1];
    const sameLine = DV[d][0] === 0 ? target.cell[0] === cur.port.cell[0] : target.cell[1] === cur.port.cell[1];
    if (!sameLine || dist < 6 || mod(dist, 6) !== 0) {
      this.rollback(m);
      return false;
    }
    const end: Link = { item: target.item, window: windowOf(target.cell, d) };
    // 最後の1区間だけ、行き先の部品とも重なってよい
    const k = dist / 6;
    let prev = cur.item;
    let at = cur.port.cell;
    for (let i = 0; i < k; i++) {
      const w = WIRE_TO[d];
      const links: Link[] = [{ item: prev, window: windowOf(at, d) }];
      if (i === k - 1) links.push(end);
      const p = this.place(w, findPort(w, 'in'), at, links, tag, 'wire');
      if (!p) {
        this.rollback(m);
        return false;
      }
      prev = p.item;
      at = add(at, DV[d], 6);
    }
    return true;
  }

  /** 別の Space の部品を (dr, dc) ずらして写す。置けなければ null（何も変えない） */
  copyFrom(src: Space, dr: number, dc: number): number | null {
    const m = this.mark();
    const base = this.items.length;
    for (let i = 0; i < src.items.length; i++) {
      const it = src.items[i];
      const links = src.links[i].map((l) => ({ item: l.item + base, window: l.window.map(([r, c]): Cell => [r + dr, c + dc]) }));
      const g: Gadget = { art: it.art, ports: [] };
      if (this.placeAt(g, it.r0 + dr, it.c0 + dc, links, it.tag, it.kind) === null) {
        this.rollback(m);
        return null;
      }
    }
    return base;
  }
}

export interface NurikabeLayout {
  items: Item[];
  /** 変数 → 入力の部品の出口（2 のマス）と流れの向き */
  inputs: Map<number, PortRef>;
}

export interface LayoutOptions {
  /** 関係のない部品どうしの間に空けるマスの数 */
  gap: number;
  /** 足どうしの間隔に足すゆとり（うまく置けないときに増やす） */
  slack: number;
  /** 節の横棒の行を、足の先から何区間先まで探すか（2段目の OR はその 1/3） */
  reach: number;
}

/** 節の中のリテラル（重複を除き、x ∨ ¬x を含む節は null＝常に真） */
export function normalizeClause(clause: readonly number[]): number[] | null {
  const s = [...new Set(clause)].sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
  return s.some((l) => s.includes(-l)) ? null : s;
}

export class LayoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LayoutError';
  }
}

interface LegPlan {
  j: number;
  u: U;
}
/** 変数の分岐の並び：各分岐が出す足（2本なら上と下）。足が1本だけなら分岐なし */
function planSplits(above: number[], below: number[]): LegPlan[][] {
  const a = above.map((j): LegPlan => ({ j, u: -1 }));
  const b = below.map((j): LegPlan => ({ j, u: 1 }));
  const out: LegPlan[][] = [];
  while (a.length + b.length > 2 || (a.length + b.length === 2 && (a.length === 0 || b.length === 0))) {
    out.push([(a.length >= b.length ? a : b).shift() as LegPlan]);
  }
  out.push([...a, ...b]);
  return out;
}

const legKey = (j: number, v: number) => `${j}:${v}`;

/** 曲がり角（分岐の部品を回したもの）の、入口から左右の出口へのずれ */
function bendOffsets(u: U): { R: Cell; L: Cell } {
  const g = SPLIT_FROM[DCH(u)];
  const i = findPort(g, 'in').cell;
  const r = portByDir(g, 'R', 'out').cell;
  const l = portByDir(g, 'L', 'out').cell;
  return { R: [r[0] - i[0], r[1] - i[1]], L: [l[0] - i[0], l[1] - i[1]] };
}
function orOffsets(u: U): { ab: number; out: Cell } {
  const g = OR_V(u);
  const a = findPort(g, 'a').cell;
  const b = findPort(g, 'b').cell;
  const o = findPort(g, 'out').cell;
  return { ab: b[1] - a[1], out: [o[0] - a[0], o[1] - a[1]] };
}
/**
 * 節の横棒で、足 i（1 か 2）をつなぐ OR に左から入る線の出口の列（x0 は足 0 の先の列）。
 * 足 1 は足 0 の曲がり角の右の出口、足 2 は1段目の OR の出口をさらに曲げた右の出口
 */
function barLeftCol(i: number, x0: number, bo: { R: Cell }, oo: { out: Cell }): number {
  return i === 1 ? x0 + bo.R[1] : x0 + bo.R[1] + oo.out[1] + bo.R[1];
}

/** 足の先の候補を前の足から離すために覚えておく、上下それぞれの値（初期値 -∞） */
const perSide = (): Record<U, number> => ({ [-1]: -Infinity, [1]: -Infinity });

export function buildLayout(numVars: number, clauses: readonly number[][], sides: readonly Side[], opts: LayoutOptions): NurikabeLayout {
  const pl = planarLayout(clauses, sides);
  const lits = clauses.map(normalizeClause);
  const sideOf = (u: U) => (u === -1 ? pl.above : pl.below);
  /** 節 j を描く側 */
  const uOf = (j: number): U => (sides[j] === 'above' ? -1 : 1);
  const varsOf = lits.map((l) => (l === null ? [] : clauseVars(l)));
  const positive = (j: number, v: number) => (lits[j] as number[]).includes(v);
  const legsAt = (v: number, u: U) => (sideOf(u).legs.get(v) ?? []).filter((j) => lits[j] !== null);

  /** 同じ側で隣り合う足の最小の間隔 */
  const LEG_SEP = 16 + opts.slack;
  /** 足の通り道の半分の幅（足の列から左右これだけのマス） */
  const LANE_HALF = 3 + opts.gap;

  // ---------- 変数のひな形（入力の出口を (0, 0) に置く） ----------
  const buildVar = (v: number, rowfix: Map<string, number>) => {
    const S = new Space(opts.gap);
    const tag = `var:${v}`;
    const plan = planSplits(legsAt(v, -1), legsAt(v, 1));
    const stubs = new Map<string, Stub>();
    /** 分岐の出口 from から、位相をずらす部品と（否定なら）NOT をつなぎ、足の先を stubs に記録する */
    const leg = (from: Stub, j: number): boolean => {
      const tagL = `leg:${j}:${v}`;
      const d = from.port.dir;
      let cur = from;
      const extend = (g: Gadget, kind: ItemKind): boolean => {
        const p = S.attachMin(cur, g, 'in', tagL, kind);
        if (!p) return false;
        cur = outStub(p);
        return true;
      };
      for (let i = 0; i < (rowfix.get(legKey(j, v)) ?? 0); i++) if (!extend(PHASE_TO[d], 'phase')) return false;
      if (!positive(j, v) && !extend(NOT_TO[d], 'not')) return false;
      stubs.set(legKey(j, v), cur);
      return true;
    };
    if (plan.length === 1 && plan[0].length === 1) {
      // 足が1本だけ：入力の部品をその向きに置く
      const d = DCH(plan[0][0].u);
      const g = INPUT_TO[d];
      const p = S.place(g, findPort(g, 'out'), [0, 0], [], tag, 'input') as Placed;
      const port = p.ports.get('out') as PortRef;
      if (!leg({ item: p.item, port }, plan[0][0].j)) throw new LayoutError('leg');
      return { S, stubs, input: port };
    }
    const g = INPUT_TO.R;
    const ip = S.place(g, findPort(g, 'out'), [0, 0], [], tag, 'input') as Placed;
    const input = ip.ports.get('out') as PortRef;
    let cur: Stub = { item: ip.item, port: input };
    const lastCol = perSide();
    plan.forEach((emit, idx) => {
      // 分岐を置き、足・曲がり角・線の終わりまで置けたら、続きの出口を返す（置けなければ null。何も変えない）
      const tryAt = (k: number): { next: Stub; col: number } | null => {
        // 同じ側の前の足から LEG_SEP 以上離す（内側の節の曲がり角が、外側の節の足にぶつからないように）
        const legCol = cur.port.cell[1] + 6 * k + SPLIT_UP_DC;
        if (emit.some((e) => legCol < lastCol[e.u] + LEG_SEP)) return null;
        const m = S.mark();
        const fail = () => {
          S.rollback(m);
          return null;
        };
        const sp = S.attach(cur, SPLIT_FROM.R, 'in', k, tag, 'split');
        if (!sp) return null;
        const portOf = (u: U): Stub => ({ item: sp.item, port: portToward(sp, DCH(u)) });
        for (const e of emit) if (!leg(portOf(e.u), e.j)) return fail();
        const free = ([-1, 1] as U[]).filter((u) => !emit.some((e) => e.u === u));
        if (idx === plan.length - 1) {
          for (const u of free) if (!S.attachMin(portOf(u), TERM_TO[DCH(u)], 'in', tag, 'term', 12, 0)) return fail();
          return { next: cur, col: legCol };
        }
        // 残りの出口を曲げて右へ続ける（曲がり角の左の出口は線の終わり）
        const u = free[0];
        const bp = S.attachMin(portOf(u), SPLIT_FROM[DCH(u)], 'in', tag, 'bend');
        if (!bp) return fail();
        if (!S.attachMin({ item: bp.item, port: portToward(bp, 'L') }, TERM_TO.L, 'in', tag, 'term', 12, 0)) return fail();
        return { next: { item: bp.item, port: portToward(bp, 'R') }, col: legCol };
      };
      let r: ReturnType<typeof tryAt> = null;
      for (let k = 1; k <= 40 && r === null; k++) r = tryAt(k);
      if (!r) throw new LayoutError('split');
      for (const e of emit) lastCol[e.u] = Math.max(lastCol[e.u], r.col);
      cur = r.next;
    });
    return { S, stubs, input };
  };

  // ---------- 位相の余りを決める ----------
  const usedVars: number[] = [];
  for (let v = 1; v <= numVars; v++) if (legsAt(v, -1).length + legsAt(v, 1).length > 0) usedVars.push(v);
  const base = new Map(usedVars.map((v) => [v, buildVar(v, new Map())]));
  const stub0 = (j: number, v: number) => (base.get(v) as ReturnType<typeof buildVar>).stubs.get(legKey(j, v)) as Stub;
  const res = new Map<number, Cell>(); // 変数 → (行, 列) のずれ（0〜5）
  const rowfix = new Map<string, number>();
  const colfix = new Map<string, number>(); // 'j:i'：節 j の足 i（1 か 2）の横棒の位相をずらす部品の数
  for (const v of usedVars) {
    let best: { cost: number; R: number; C: number; rf: [string, number][]; cf: [string, number][] } | null = null;
    for (let R = 0; R < 6; R++)
      for (let C = 0; C < 6; C++) {
        let cost = 0;
        const rf: [string, number][] = [];
        const cf: [string, number][] = [];
        lits.forEach((l, j) => {
          if (l === null) return;
          const vs = varsOf[j];
          const i = vs.indexOf(v);
          if (i <= 0) return;
          const u = uOf(j);
          const bo = bendOffsets(u);
          const oo = orOffsets(u);
          const v0 = vs[0];
          const [R0, C0] = res.get(v0) as Cell;
          const s0 = stub0(j, v0).port.cell;
          const s = stub0(j, v).port.cell;
          const rho0 = s0[0] + R0;
          const rho = s[0] + R;
          const x0 = s0[1] + C0;
          const x = s[1] + C;
          // 横棒の行：足 1 は足 0 と同じ、足 2 は1段目の OR の出口と同じ余り
          const want = i === 1 ? rho0 : rho0 + bo.R[0] + oo.out[0];
          // 縦の位相をずらす部品1つで、足の先の行は 11 マス進む（6 で割った余りは、上向きなら +1、下向きなら -1）
          const kr = mod(u === -1 ? want - rho : rho - want, 6);
          // 横棒：右の足の曲がり角から OR の入口 b まで、長さ ≡ 11·kc（mod 6）
          const diff = x + bo.L[1] - (barLeftCol(i, x0, bo, oo) + oo.ab);
          const kc = mod(-diff, 6);
          cost += kr + kc;
          rf.push([legKey(j, v), kr]);
          cf.push([`${j}:${i}`, kc]);
        });
        if (best === null || cost < best.cost) best = { cost, R, C, rf, cf };
      }
    const b = best as NonNullable<typeof best>;
    res.set(v, [b.R, b.C]);
    for (const [k, n] of b.rf) rowfix.set(k, n);
    for (const [k, n] of b.cf) colfix.set(k, n);
  }

  // ---------- 変数を左から置く ----------
  const W = new Space(opts.gap);
  const stubs = new Map<string, Stub>();
  const inputs = new Map<number, PortRef>();
  const legCol = new Map<string, number>();
  const lastLeg = perSide();
  /** 置いた足の通り道：足の先 (row, col) から u の向きへ節までまっすぐ伸びる */
  const lanes: { col: number; row: number; u: U }[] = [];
  let colStart = 0;
  for (const v of usedVars) {
    const t = buildVar(v, rowfix);
    const [R, C] = res.get(v) as Cell;
    const varLegs = [...t.stubs].map(([k, s]) => {
      const [j, vj] = k.split(':').map(Number);
      return { k, j, v: vj, s, u: uOf(j) };
    });
    // この変数の足の列についての下限
    let cmin = colStart;
    for (const { j, v: vj, s, u } of varLegs) {
      cmin = Math.max(cmin, lastLeg[u] + LEG_SEP - s.port.cell[1]);
      const cvs = varsOf[j];
      const i = cvs.indexOf(vj);
      if (i <= 0) continue;
      const bo = bendOffsets(u);
      const oo = orOffsets(u);
      const x0 = legCol.get(legKey(j, cvs[0])) as number;
      const kc = colfix.get(`${j}:${i}`) ?? 0;
      // 右の曲がり角の出口 ≥ 左の出口 ＋ 線1区間 ＋ OR（a〜b）＋（線1区間＋位相の部品）× kc ＋ 線1区間
      const need = barLeftCol(i, x0, bo, oo) + 6 + oo.ab + 17 * kc + 6 - bo.L[1] + opts.slack;
      cmin = Math.max(cmin, need - s.port.cell[1]);
    }
    // W はこの変数を置くまで変わらないので、占めるマスは先に1度だけ数える
    const ownCells = occupiedCells(t.S.items);
    const placedCells = occupiedCells(W.items);
    // 先に置いた変数の足は、節まで縦にまっすぐ伸びる。その通り道（足の列 ±LANE_HALF、足の先より外側）に部品を置かない
    const inLane = (dr: number, dc: number) =>
      ownCells.some(([r, c]) => lanes.some((l) => Math.abs(c + dc - l.col) <= LANE_HALF && (r + dr - l.row) * l.u >= 0));
    // 逆に、この変数の足の通り道に、先に置いた部品があってもいけない
    const blocked = (dr: number, dc: number) =>
      varLegs.some(({ s, u }) => {
        const row = s.port.cell[0] + dr;
        const col = s.port.cell[1] + dc;
        return placedCells.some(([r, c]) => (r - row) * u >= 0 && Math.abs(c - col) <= LANE_HALF);
      });
    let c = cmin + mod(C - cmin, 6);
    let b0: number | null = null;
    for (let tries = 0; tries < 200; tries++, c += 6) {
      if (inLane(R, c) || blocked(R, c)) continue;
      b0 = W.copyFrom(t.S, R, c);
      if (b0 !== null) break;
    }
    if (b0 === null) throw new LayoutError('variable placement');
    const sh = (p: PortRef): PortRef => ({ cell: [p.cell[0] + R, p.cell[1] + c], dir: p.dir });
    for (const { k, s, u } of varLegs) {
      const port = sh(s.port);
      stubs.set(k, { item: s.item + b0, port });
      legCol.set(k, port.cell[1]);
      lastLeg[u] = Math.max(lastLeg[u], port.cell[1]);
      lanes.push({ col: port.cell[1], row: port.cell[0], u });
    }
    inputs.set(v, sh(t.input));
    colStart = Math.max(...W.items.map((it) => it.c0 + Math.max(...it.art.map((l) => l.length)))) - 40;
  }

  // ---------- 節（内側から） ----------
  for (const u of [-1, 1] as U[]) {
    const { depth } = sideOf(u);
    const drawnHere = (j: number) => uOf(j) === u && lits[j] !== null;
    const levels = [...new Set(depth.filter((x, j) => x > 0 && drawnHere(j)))].sort((a, b) => a - b);
    for (const level of levels) {
      depth.forEach((dj, j) => {
        if (dj !== level || !drawnHere(j)) return;
        const st = varsOf[j].map((v) => stubs.get(legKey(j, v)) as Stub);
        if (!placeClause(W, j, u, st, `clause:${j}`, colfix, opts.reach)) throw new LayoutError(`clause ${j}`);
      });
    }
  }
  return { items: W.items, inputs };
}

/** 足 st の先に節の部品を置く。置けなければ false（何も変えない） */
function placeClause(W: Space, j: number, u: U, st: Stub[], tag: string, colfix: Map<string, number>, reach: number): boolean {
  const d = DCH(u);
  const out = OUTPUT_TO[d];
  if (st.length === 1) return W.attachMin(st[0], out, 'in', tag, 'output', 40) !== null;
  const bend = SPLIT_FROM[d];
  const orr = OR_V(u);
  // 足の先のうち、いちばん線から遠いもの
  const far = (rows: number[]) => (u === -1 ? Math.min(...rows) : Math.max(...rows));
  /** 足 s を行 r（曲がり角の入口）まで伸ばして曲げ、keep の向きの出口を返す（反対側は終端） */
  const bendAt = (s: Stub, r: number, keep: 'L' | 'R'): Stub | null => {
    const k = (r - s.port.cell[0]) * u;
    if (k < 6 || mod(k, 6) !== 0) return null;
    const p = W.attach(s, bend, 'in', k / 6, tag, 'bend');
    if (!p) return null;
    const drop = portToward(p, keep === 'L' ? 'R' : 'L');
    if (!W.attachMin({ item: p.item, port: drop }, TERM_TO[drop.dir], 'in', tag, 'term', 3, 0)) return null;
    return { item: p.item, port: portToward(p, keep) };
  };
  /** 左の出口 left から OR を置き、右の足 s を行 r で曲げて OR の b につなぐ。OR の出口を返す */
  const orWith = (left: Stub, s: Stub, r: number, kc: number): Stub | null => {
    for (let k0 = 1; k0 <= 4; k0++) {
      const m = W.mark();
      const o = W.attach(left, orr, 'a', k0, tag, 'or');
      if (!o) continue;
      const bIn = o.ports.get('b') as PortRef;
      const rb = bendAt(s, r, 'L');
      if (rb && W.pathTo(rb, kc, { item: o.item, cell: bIn.cell }, tag)) return outStub(o);
      W.rollback(m);
    }
    return null;
  };
  const start = far(st.map((s) => s.port.cell[0]));
  const r0s = st[0].port.cell[0];
  for (let t = 0; t < reach; t++) {
    // 足 0 の行の余りにそろえた、線から遠い向きへの候補
    const r = r0s + 6 * u * (Math.max(0, Math.ceil(((start - r0s) * u) / 6)) + 1 + t);
    const m = W.mark();
    const lb = bendAt(st[0], r, 'R');
    const o1 = lb && orWith(lb, st[1], r, colfix.get(`${j}:1`) ?? 0);
    if (!o1) {
      W.rollback(m);
      continue;
    }
    if (st.length === 2) {
      if (W.attachMin(o1, out, 'in', tag, 'output', 6)) return true;
      W.rollback(m);
      continue;
    }
    // 3つ目：1段目の OR の出口を曲げて、2段目の OR へ
    for (let t2 = 0; t2 < Math.ceil(reach / 3); t2++) {
      const m2 = W.mark();
      const rC = o1.port.cell[0] + 6 * u * (t2 + 1);
      const cb = bendAt(o1, rC, 'R');
      const o2 = cb && orWith(cb, st[2], rC, colfix.get(`${j}:2`) ?? 0);
      if (o2 && W.attachMin(o2, out, 'in', tag, 'output', 6)) return true;
      W.rollback(m2);
    }
    W.rollback(m);
  }
  return false;
}
