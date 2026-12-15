/**
 * 帰着の「変換元」としてユーザーが入力できる問題の定義。
 * 問題ごとに、入力の上限・例題・URLへの書き出し方を決める（AGENTS.md 5.5）。
 *
 * 上限は「その問題から出る帰着の結果が、描画の上限（RENDER_LIMITS）に収まる」ように選ぶ。
 * inputs.test.ts で、上限ぎりぎりの入力でも描画できることを確かめている。
 */
import type { LayoutHint, LocalizedText, Point, ProblemId } from '@/core/types';
import type { Cnf } from '@/core/shared/cnf';
import type { Digraph, Edge, Graph } from '@/core/shared/graph';
import type { SubsetSumInstance } from '@/core/problems/subset-sum';
import type { LatinSquareInstance } from '@/core/problems/latin-square-completion';
import type { GridCells } from '@/core/shared/grid';
import type { TripartiteGraph } from '@/core/problems/tripartite-triangle-partition';
import type { ThreeDmInstance } from '@/core/problems/3dm';
import type { ExactCoverInstance } from '@/core/problems/exact-cover';
import type { PartitionInstance } from '@/core/problems/partition';
import type { IlpInstance } from '@/core/problems/0-1-integer-programming';
import type { NumberlinkInstance } from '@/core/problems/numberlink';
import { inPartitionRange } from '@/core/problems/partition-common';
import { findReduction, getProblem } from '@/core/registry';
import { findCrossing, type Side } from '@/core/problems/planar-3sat/layout';

export type InputIssue =
  | { code: 'no-clauses' }
  | { code: 'empty-clause'; clause: number }
  | { code: 'too-many-vars'; max: number }
  | { code: 'too-many-clauses'; max: number }
  | { code: 'clause-too-long'; clause: number; max: number }
  | { code: 'too-few-vertices'; min: number }
  | { code: 'too-many-vertices'; max: number }
  | { code: 'too-many-edges'; max: number }
  | { code: 'k-out-of-range'; max: number }
  | { code: 'no-items' }
  | { code: 'too-many-items'; max: number }
  | { code: 'value-too-large'; max: string }
  | { code: 'order-out-of-range'; min: number; max: number }
  | { code: 'repeat-in-row'; row: number; value: number }
  | { code: 'repeat-in-col'; col: number; value: number }
  | { code: 'part-size'; part: string; min: number; max: number }
  | { code: 'clauses-cross'; a: number; b: number }
  | { code: 'negative-literal'; clause: number }
  | { code: 'clause-length'; clause: number; n: number }
  | { code: 'partition-count'; k: number }
  | { code: 'partition-range'; k: number; lo: string; hi: string }
  | { code: 'partition-sum'; sum: string; want: string }
  | { code: 'q-out-of-range'; min: number; max: number }
  | { code: 'no-triples' }
  | { code: 'too-many-triples'; max: number }
  | { code: 'duplicate-triple'; triple: string }
  | { code: 'elements-out-of-range'; min: number; max: number }
  | { code: 'no-sets' }
  | { code: 'too-many-sets'; max: number }
  | { code: 'too-many-memberships'; max: number }
  | { code: 'duplicate-set'; set: number }
  | { code: 'set-size'; set: number; size: number }
  | { code: 'elements-multiple'; size: number }
  | { code: 'no-constraints' }
  | { code: 'too-many-constraints'; max: number }
  | { code: 'coefficient-too-large'; max: number }
  | { code: 'board-size'; min: number; max: number }
  | { code: 'too-many-pairs'; max: number }
  | { code: 'unpaired-number'; value: number }
  | { code: 'invalid' };

export interface Preset<I> {
  id: string;
  name: LocalizedText;
  instance: I;
}

export interface FormulaLimits {
  maxVars: number;
  maxClauses: number;
  maxClauseLength: number;
  /** 否定のない変数だけで、どの節もちょうど maxClauseLength 個の異なる変数（平面・正の 1-in-3 SAT） */
  positiveExact?: boolean;
}

export interface GraphLimits {
  directed: boolean;
  /** 目標 k を入力するか（独立集合・クリーク） */
  withK: boolean;
  minVertices: number;
  maxVertices: number;
  maxEdges: number;
  /** k の上限（省略時は頂点の数） */
  maxK?: number;
}

export interface NumbersLimits {
  maxItems: number;
  maxValue: bigint;
  maxTarget: bigint;
  /** 3分割・4分割：k 個ずつの組に分ける（目標値は各組の合計 B） */
  partition?: 3 | 4;
  /** 目標値を入力しない（分割問題：2つの組の合計を等しくする） */
  noTarget?: boolean;
}

export interface SetsLimits {
  maxElements: number;
  maxSets: number;
  /** 集合の大きさの合計の上限 */
  maxMemberships: number;
  /** どの集合もこの大きさにし、要素の数をこの倍数にする（X3C は 3） */
  setSize?: number;
}

export interface IlpLimits {
  maxVars: number;
  maxConstraints: number;
  /** 係数と右辺の絶対値の上限 */
  maxAbs: number;
}
export interface TriplesLimits {
  maxQ: number;
  maxTriples: number;
}

export interface GridLimits {
  minOrder: number;
  maxOrder: number;
}

export interface BoardLimits {
  /** 盤面の一辺の範囲 */
  minSide: number;
  maxSide: number;
  /** 数字の組の数の上限 */
  maxPairs: number;
}

export interface TripartiteLimits {
  /** 各グループの頂点数の範囲 */
  minPerPart: number;
  maxPerPart: number;
}

interface SpecBase<I> {
  problem: ProblemId;
  presets: Preset<I>[];
  check(instance: I): InputIssue[];
  /** URLのハッシュに書き出す（キーは r 以外） */
  encode(instance: I): [string, string][];
  decode(params: URLSearchParams): I | null;
  /** 変換元の図の配置。帰着側はこれを引き継いで変換先を並べる */
  layout?(instance: I): LayoutHint | undefined;
}

/** 論理式の入力。平面3-SAT では節ごとに線の上か下か（sides）も持つ */
export type FormulaInput = Cnf & { sides?: Side[] };
export type FormulaSpec = SpecBase<FormulaInput> & { editor: 'formula'; limits: FormulaLimits; planar: boolean };
export type GraphInput = { vertices: string[]; edges?: Edge[]; arcs?: Edge[]; k?: number };
export type GraphSpec = SpecBase<GraphInput> & { editor: 'graph'; limits: GraphLimits };
export type NumbersSpec = SpecBase<SubsetSumInstance> & { editor: 'numbers'; limits: NumbersLimits };
/** 分割問題の入力（数の並びだけ） */
export type PartitionSpec = SpecBase<PartitionInstance> & { editor: 'partition'; limits: NumbersLimits };
export type SetsSpec = SpecBase<ExactCoverInstance> & { editor: 'sets'; limits: SetsLimits };
export type GridSpec = SpecBase<LatinSquareInstance> & { editor: 'grid'; limits: GridLimits };
export type TripartiteSpec = SpecBase<TripartiteGraph> & { editor: 'tripartite'; limits: TripartiteLimits };
export type TriplesSpec = SpecBase<ThreeDmInstance> & { editor: 'triples'; limits: TriplesLimits };
export type IlpSpec = SpecBase<IlpInstance> & { editor: 'ilp'; limits: IlpLimits };
export type BoardSpec = SpecBase<NumberlinkInstance> & { editor: 'board'; limits: BoardLimits };
export type InputSpec = FormulaSpec | GraphSpec | NumbersSpec | PartitionSpec | GridSpec | TripartiteSpec | TriplesSpec | SetsSpec | IlpSpec | BoardSpec;

const schemaOk = (problem: ProblemId, instance: unknown): boolean => getProblem(problem).schema.safeParse(instance).success;
const withSchema = (problem: ProblemId, issues: InputIssue[], instance: unknown): InputIssue[] =>
  issues.length === 0 && !schemaOk(problem, instance) ? [{ code: 'invalid' }] : issues;

// ---------- 論理式 ----------

/**
 * 節を線の上下に振り分け、同じ側の節が交差しないようにする（交差する節どうしを別の側へ）。
 * 交差する節の組が奇数の輪を作るときは振り分けられないので、残りは上に置く。
 */
export function autoSides(clauses: readonly number[][]): Side[] {
  const sides: (Side | null)[] = clauses.map(() => null);
  const cross = (i: number, j: number) => findCrossing([clauses[i], clauses[j]], ['above', 'above']) !== null;
  for (let s = 0; s < clauses.length; s++) {
    if (sides[s] !== null) continue;
    sides[s] = 'above';
    const queue = [s];
    while (queue.length) {
      const i = queue.shift() as number;
      for (let j = 0; j < clauses.length; j++) {
        if (j === i || sides[j] !== null || !cross(i, j)) continue;
        sides[j] = sides[i] === 'above' ? 'below' : 'above';
        queue.push(j);
      }
    }
  }
  return sides.map((x) => x ?? 'above');
}

function formulaSpec(problem: ProblemId, limits: FormulaLimits, presets: Preset<FormulaInput>[], planar = false): FormulaSpec {
  return {
    problem,
    editor: 'formula',
    limits,
    planar,
    presets,
    check(f) {
      const issues: InputIssue[] = [];
      if (f.numVars > limits.maxVars) issues.push({ code: 'too-many-vars', max: limits.maxVars });
      if (f.clauses.length === 0) issues.push({ code: 'no-clauses' });
      if (f.clauses.length > limits.maxClauses) issues.push({ code: 'too-many-clauses', max: limits.maxClauses });
      f.clauses.forEach((c, i) => {
        if (c.length === 0) issues.push({ code: 'empty-clause', clause: i + 1 });
        if (c.length > limits.maxClauseLength) issues.push({ code: 'clause-too-long', clause: i + 1, max: limits.maxClauseLength });
        if (limits.positiveExact) {
          if (c.some((l) => l < 0)) issues.push({ code: 'negative-literal', clause: i + 1 });
          else if (c.length > 0 && c.length < limits.maxClauseLength) issues.push({ code: 'clause-length', clause: i + 1, n: limits.maxClauseLength });
        }
      });
      if (planar) {
        if (f.sides?.length !== f.clauses.length) issues.push({ code: 'invalid' });
        else {
          const bad = findCrossing(f.clauses, f.sides);
          if (bad) issues.push({ code: 'clauses-cross', a: bad[0] + 1, b: bad[1] + 1 });
        }
      } else if (f.sides !== undefined) issues.push({ code: 'invalid' });
      return withSchema(problem, issues, f);
    },
    encode: (f) => {
      const out: [string, string][] = [
        ['n', String(f.numVars)],
        ['c', f.clauses.map((c) => c.join('.')).join('_')],
      ];
      // 節ごとの上下：a = 上、b = 下
      if (planar) out.push(['s', (f.sides ?? []).map((x) => (x === 'above' ? 'a' : 'b')).join('')]);
      return out;
    },
    decode(p) {
      const n = p.get('n');
      const c = p.get('c');
      if (n === null || c === null || !/^\d{1,3}$/.test(n) || !/^[-\d._]{0,1000}$/.test(c)) return null;
      const clauses = c === '' ? [] : c.split('_').map((cl) => (cl === '' ? [] : cl.split('.').map(Number)));
      if (clauses.some((cl) => cl.some((x) => !Number.isSafeInteger(x)))) return null;
      if (!planar) return { numVars: Number(n), clauses };
      const s = p.get('s');
      if (s === null || !/^[ab]{0,100}$/.test(s)) return null;
      return { numVars: Number(n), clauses, sides: [...s].map((x): Side => (x === 'a' ? 'above' : 'below')) };
    },
  };
}

// ---------- グラフ ----------

/** 入力グラフの頂点IDは v1, v2, … に固定する（URLを短くするため） */
export const inputVertexId = (i: number): string => `v${i}`;
export const inputVertexIds = (n: number): string[] => Array.from({ length: n }, (_, i) => inputVertexId(i + 1));

export function circlePositions(vertices: string[]): Record<string, Point> {
  const n = vertices.length;
  const r = Math.max(2.6, n / 2.4);
  return Object.fromEntries(
    vertices.map((v, i) => [v, { x: r * Math.cos((2 * Math.PI * i) / n - Math.PI / 2), y: r * Math.sin((2 * Math.PI * i) / n - Math.PI / 2) }]),
  );
}

function graphSpec(problem: ProblemId, limits: GraphLimits, presets: Preset<GraphInput>[]): GraphSpec {
  const linksOf = (g: GraphInput): Edge[] => (limits.directed ? g.arcs : g.edges) ?? [];
  return {
    problem,
    editor: 'graph',
    limits,
    presets,
    check(g) {
      const issues: InputIssue[] = [];
      const n = g.vertices.length;
      if (n < limits.minVertices) issues.push({ code: 'too-few-vertices', min: limits.minVertices });
      if (n > limits.maxVertices) issues.push({ code: 'too-many-vertices', max: limits.maxVertices });
      if (linksOf(g).length > limits.maxEdges) issues.push({ code: 'too-many-edges', max: limits.maxEdges });
      const maxK = Math.min(n, limits.maxK ?? n);
      if (limits.withK && (g.k === undefined || g.k < 1 || g.k > maxK)) issues.push({ code: 'k-out-of-range', max: maxK });
      if (!g.vertices.every((v, i) => v === inputVertexId(i + 1))) issues.push({ code: 'invalid' });
      return withSchema(problem, issues, g);
    },
    encode(g) {
      const index = new Map(g.vertices.map((v, i) => [v, i + 1]));
      const out: [string, string][] = [
        ['v', String(g.vertices.length)],
        ['e', linksOf(g).map(([u, v]) => `${index.get(u)}-${index.get(v)}`).join('_')],
      ];
      if (limits.withK) out.push(['k', String(g.k ?? 0)]);
      return out;
    },
    decode(p) {
      const v = p.get('v');
      const e = p.get('e');
      if (v === null || e === null || !/^\d{1,2}$/.test(v) || !/^[\d_-]{0,1000}$/.test(e)) return null;
      const vertices = inputVertexIds(Number(v));
      const links: Edge[] = [];
      for (const part of e === '' ? [] : e.split('_')) {
        const m = /^(\d{1,2})-(\d{1,2})$/.exec(part);
        if (!m) return null;
        links.push([inputVertexId(Number(m[1])), inputVertexId(Number(m[2]))]);
      }
      const g: GraphInput = limits.directed ? { vertices, arcs: links } : { vertices, edges: links };
      if (limits.withK) {
        const k = p.get('k');
        if (k === null || !/^\d{1,2}$/.test(k)) return null;
        g.k = Number(k);
      }
      return g;
    },
    layout: (g) => ({
      type: 'positions',
      positions: circlePositions(g.vertices),
      labels: Object.fromEntries(g.vertices.map((v, i) => [v, String(i + 1)])),
    }),
  };
}

/** 頂点番号（1始まり）の組から入力グラフを作る */
export function graphFromPairs(n: number, pairs: [number, number][], k?: number): Graph & { k?: number } {
  const g: Graph & { k?: number } = { vertices: inputVertexIds(n), edges: pairs.map(([a, b]) => [inputVertexId(a), inputVertexId(b)]) };
  if (k !== undefined) g.k = k;
  return g;
}

export function digraphFromPairs(n: number, pairs: [number, number][]): Digraph {
  return { vertices: inputVertexIds(n), arcs: pairs.map(([a, b]) => [inputVertexId(a), inputVertexId(b)]) };
}

// ---------- 数 ----------

export const inputItemId = (i: number): string => `a${i}`;

function numbersSpec(problem: ProblemId, limits: NumbersLimits, presets: Preset<SubsetSumInstance>[]): NumbersSpec {
  const digits = (x: bigint) => x.toString().length;
  return {
    problem,
    editor: 'numbers',
    limits,
    presets,
    check(s) {
      const issues: InputIssue[] = [];
      if (s.items.length === 0) issues.push({ code: 'no-items' });
      if (s.items.length > limits.maxItems) issues.push({ code: 'too-many-items', max: limits.maxItems });
      if (s.items.some((i) => i.value > limits.maxValue)) issues.push({ code: 'value-too-large', max: limits.maxValue.toString() });
      if (s.target > limits.maxTarget) issues.push({ code: 'value-too-large', max: limits.maxTarget.toString() });
      if (!s.items.every((it, i) => it.id === inputItemId(i + 1))) issues.push({ code: 'invalid' });
      const k = limits.partition;
      if (k && s.items.length > 0) {
        if (s.items.length % k !== 0) issues.push({ code: 'partition-count', k });
        if (s.items.some((i) => !inPartitionRange(i.value, s.target, k)))
          issues.push({ code: 'partition-range', k, lo: fraction(s.target, k + 1), hi: fraction(s.target, k - 1) });
        const sum = s.items.reduce((a, i) => a + i.value, 0n);
        if (s.items.length % k === 0 && sum !== BigInt(s.items.length / k) * s.target)
          issues.push({ code: 'partition-sum', sum: sum.toString(), want: (BigInt(s.items.length / k) * s.target).toString() });
      }
      return withSchema(problem, issues, s);
    },
    encode: (s) => [
      ['a', s.items.map((i) => i.value.toString()).join('.')],
      ['s', s.target.toString()],
    ],
    decode(p) {
      const a = p.get('a');
      const s = p.get('s');
      const maxDigits = Math.max(digits(limits.maxValue), digits(limits.maxTarget)) + 1;
      const num = new RegExp(`^\\d{1,${maxDigits}}$`);
      if (a === null || s === null || !num.test(s) || !/^[\d.]{0,500}$/.test(a)) return null;
      const parts = a === '' ? [] : a.split('.');
      if (!parts.every((x) => num.test(x))) return null;
      return { items: parts.map((x, i) => ({ id: inputItemId(i + 1), value: BigInt(x) })), target: BigInt(s) };
    },
  };
}

/** B / d を小数1桁まで（割り切れれば整数）で書く */
function fraction(b: bigint, d: number): string {
  const x = Number(b) / d;
  return Number.isInteger(x) ? String(x) : x.toFixed(1);
}

export function numbersFrom(values: number[], target: number): SubsetSumInstance {
  return { items: values.map((v, i) => ({ id: inputItemId(i + 1), value: BigInt(v) })), target: BigInt(target) };
}

// ---------- マス目（ラテン方陣） ----------

/** 同じ行・列に重なって書かれた数字（エディタで赤く示す） */
export function gridRepeats(cells: GridCells): InputIssue[] {
  const out: InputIssue[] = [];
  const n = cells.length;
  for (let r = 0; r < n; r++) {
    const seen = new Set<number>();
    for (const v of cells[r]) {
      if (v === null) continue;
      if (seen.has(v)) out.push({ code: 'repeat-in-row', row: r + 1, value: v });
      seen.add(v);
    }
  }
  for (let c = 0; c < n; c++) {
    const seen = new Set<number>();
    for (let r = 0; r < n; r++) {
      const v = cells[r]?.[c];
      if (v === null || v === undefined) continue;
      if (seen.has(v)) out.push({ code: 'repeat-in-col', col: c + 1, value: v });
      seen.add(v);
    }
  }
  return out;
}

function gridSpec(problem: ProblemId, limits: GridLimits, presets: Preset<LatinSquareInstance>[]): GridSpec {
  return {
    problem,
    editor: 'grid',
    limits,
    presets,
    check(s) {
      if (s.order < limits.minOrder || s.order > limits.maxOrder)
        return [{ code: 'order-out-of-range', min: limits.minOrder, max: limits.maxOrder }];
      const shapeOk = s.cells.length === s.order && s.cells.every((row) => row.length === s.order);
      const issues = shapeOk ? gridRepeats(s.cells) : [{ code: 'invalid' } as const];
      return withSchema(problem, issues, s);
    },
    // 行を _ で、マスを . で区切る。空きマスは 0
    encode: (s) => [
      ['o', String(s.order)],
      ['g', s.cells.map((row) => row.map((v) => v ?? 0).join('.')).join('_')],
    ],
    decode(p) {
      const o = p.get('o');
      const g = p.get('g');
      if (o === null || g === null || !/^\d{1,2}$/.test(o) || !/^[\d._]{0,800}$/.test(g)) return null;
      const order = Number(o);
      const rows = g.split('_').map((row) => row.split('.'));
      if (rows.length !== order || rows.some((row) => row.length !== order || row.some((x) => !/^\d{1,2}$/.test(x)))) return null;
      return { order, cells: rows.map((row) => row.map((x) => (x === '0' ? null : Number(x)))) };
    },
  };
}

/** 文字列の盤面（. は空き）からラテン方陣を作る。例：['.2.', '..1', '3..'] */
export function latinFrom(rows: string[]): LatinSquareInstance {
  return { order: rows.length, cells: rows.map((r) => [...r].map((ch) => (ch === '.' ? null : Number(ch)))) };
}

// ---------- ナンバーリンクの盤面 ----------

/** 文字列の盤面（. は空き、1〜9 は数字）からナンバーリンクの盤面を作る。例：['1.2', '...', '2.1'] */
export function boardFrom(rows: string[]): NumberlinkInstance {
  return { rows: rows.length, cols: rows[0]?.length ?? 0, cells: rows.map((r) => [...r].map((ch) => (ch === '.' ? 0 : Number(ch)))) };
}

function boardSpec(problem: ProblemId, limits: BoardLimits, presets: Preset<NumberlinkInstance>[]): BoardSpec {
  return {
    problem,
    editor: 'board',
    limits,
    presets,
    check(b) {
      if (b.rows < limits.minSide || b.rows > limits.maxSide || b.cols < limits.minSide || b.cols > limits.maxSide)
        return [{ code: 'board-size', min: limits.minSide, max: limits.maxSide }];
      if (b.cells.length !== b.rows || b.cells.some((row) => row.length !== b.cols)) return [{ code: 'invalid' }];
      const count = new Map<number, number>();
      for (const row of b.cells) for (const v of row) if (v > 0) count.set(v, (count.get(v) ?? 0) + 1);
      const issues: InputIssue[] = [];
      const top = Math.max(0, ...count.keys());
      if (top > limits.maxPairs) issues.push({ code: 'too-many-pairs', max: limits.maxPairs });
      for (let k = 1; k <= top; k++) if (count.get(k) !== 2) issues.push({ code: 'unpaired-number', value: k });
      return withSchema(problem, issues, b);
    },
    // 行を _ で区切り、マスは1文字（0 は空き）
    encode: (b) => [['b', b.cells.map((row) => row.join('')).join('_')]],
    decode(p) {
      const g = p.get('b');
      if (g === null || !/^[0-9_]{1,200}$/.test(g)) return null;
      const rows = g.split('_');
      const cols = rows[0].length;
      if (cols === 0 || rows.some((r) => r.length !== cols)) return null;
      return { rows: rows.length, cols, cells: rows.map((r) => [...r].map(Number)) };
    },
  };
}

// ---------- 三部グラフ ----------

/** 三部グラフの3つのグループの頂点名の頭文字（a1, b2, c3 など） */
export const PART_LETTERS = ['a', 'b', 'c'] as const;
export const partVertexId = (part: number, i: number): string => `${PART_LETTERS[part]}${i}`;

/** 各グループの頂点数と、辺（頂点名の組）から三部グラフを作る */
export function tripartiteFrom(sizes: [number, number, number], pairs: [string, string][]): TripartiteGraph {
  const vertices = sizes.flatMap((n, p) => Array.from({ length: n }, (_, i) => partVertexId(p, i + 1)));
  return { vertices, edges: pairs.map(([u, v]) => [u, v]), part: Object.fromEntries(vertices.map((v) => [v, PART_LETTERS.indexOf(v[0] as 'a')])) };
}

export const partSizes = (g: TripartiteGraph): [number, number, number] => {
  const out: [number, number, number] = [0, 0, 0];
  for (const v of g.vertices) out[g.part[v]] = (out[g.part[v]] ?? 0) + 1;
  return out;
};

/** グループ a・b・c を、大きな三角形の3辺（左・右・下）に並べる */
export function tripartitePositions(g: TripartiteGraph): Record<string, Point> {
  const sizes = partSizes(g);
  const corners: Point[] = [
    { x: 0, y: -3.2 },
    { x: 3.4, y: 2.4 },
    { x: -3.4, y: 2.4 },
  ];
  const index = new Map<string, number>();
  const pos: Record<string, Point> = {};
  for (const v of g.vertices) {
    const p = g.part[v];
    const i = index.get(String(p)) ?? 0;
    index.set(String(p), i + 1);
    const a = corners[(p + 2) % 3];
    const b = corners[p];
    const t = (i + 1) / ((sizes[p] ?? 1) + 1);
    pos[v] = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
  return pos;
}

function tripartiteSpec(problem: ProblemId, limits: TripartiteLimits, presets: Preset<TripartiteGraph>[]): TripartiteSpec {
  return {
    problem,
    editor: 'tripartite',
    limits,
    presets,
    check(g) {
      const issues: InputIssue[] = [];
      const sizes = partSizes(g);
      sizes.forEach((n, p) => {
        if (n < limits.minPerPart || n > limits.maxPerPart)
          issues.push({ code: 'part-size', part: PART_LETTERS[p].toUpperCase(), min: limits.minPerPart, max: limits.maxPerPart });
      });
      const expected = tripartiteFrom(sizes, []);
      if (g.vertices.join(',') !== expected.vertices.join(',') || g.vertices.some((v) => g.part[v] !== expected.part[v]))
        issues.push({ code: 'invalid' });
      return withSchema(problem, issues, g);
    },
    // p=各グループの頂点数、e=辺（頂点名をつなげたもの）。例：p=2.2.2&e=a1b1_a1c1
    encode: (g) => [
      ['p', partSizes(g).join('.')],
      ['e', g.edges.map(([u, v]) => `${u}${v}`).join('_')],
    ],
    decode(params) {
      const p = params.get('p');
      const e = params.get('e');
      if (p === null || e === null || !/^\d\.\d\.\d$/.test(p) || !/^[abc\d_]{0,400}$/.test(e)) return null;
      const sizes = p.split('.').map(Number) as [number, number, number];
      const pairs: [string, string][] = [];
      for (const part of e === '' ? [] : e.split('_')) {
        const m = /^([abc]\d)([abc]\d)$/.exec(part);
        if (!m) return null;
        pairs.push([m[1], m[2]]);
      }
      return tripartiteFrom(sizes, pairs);
    },
    layout: (g) => ({ type: 'positions', positions: tripartitePositions(g) }),
  };
}

/** 頂点名の組を「a1b1 a1c1 …」の書き方から作る */
const pairsOf = (s: string): [string, string][] => s.split(' ').map((x) => [x.slice(0, 2), x.slice(2, 4)]);

// ---------- 三つ組（3次元マッチング） ----------

function triplesSpec(problem: ProblemId, limits: TriplesLimits, presets: Preset<ThreeDmInstance>[]): TriplesSpec {
  return {
    problem,
    editor: 'triples',
    limits,
    presets,
    check(s) {
      const issues: InputIssue[] = [];
      if (s.q < 1 || s.q > limits.maxQ) issues.push({ code: 'q-out-of-range', min: 1, max: limits.maxQ });
      if (s.triples.length === 0) issues.push({ code: 'no-triples' });
      if (s.triples.length > limits.maxTriples) issues.push({ code: 'too-many-triples', max: limits.maxTriples });
      const seen = new Set<string>();
      for (const t of s.triples) {
        const key = t.join(',');
        if (seen.has(key)) issues.push({ code: 'duplicate-triple', triple: `(w${t[0]}, x${t[1]}, y${t[2]})` });
        seen.add(key);
      }
      return withSchema(problem, issues, s);
    },
    // q=各グループの要素数、t=三つ組（番号を . で、三つ組を _ でつなぐ）。例：q=2&t=1.1.2_2.2.1
    encode: (s) => [
      ['q', String(s.q)],
      ['t', s.triples.map((t) => t.join('.')).join('_')],
    ],
    decode(p) {
      const q = p.get('q');
      const t = p.get('t');
      if (q === null || t === null || !/^\d{1,2}$/.test(q) || !/^[\d._]{0,400}$/.test(t)) return null;
      const triples: [number, number, number][] = [];
      for (const part of t === '' ? [] : t.split('_')) {
        const m = /^(\d{1,2})\.(\d{1,2})\.(\d{1,2})$/.exec(part);
        if (!m) return null;
        triples.push([Number(m[1]), Number(m[2]), Number(m[3])]);
      }
      return { q: Number(q), triples };
    },
  };
}

// ---------- 分割問題（数だけ） ----------

function partitionSpec(problem: ProblemId, limits: NumbersLimits, presets: Preset<PartitionInstance>[]): PartitionSpec {
  const digits = limits.maxValue.toString().length + 1;
  return {
    problem,
    editor: 'partition',
    limits,
    presets,
    check(s) {
      const issues: InputIssue[] = [];
      if (s.items.length === 0) issues.push({ code: 'no-items' });
      if (s.items.length > limits.maxItems) issues.push({ code: 'too-many-items', max: limits.maxItems });
      if (s.items.some((i) => i.value < 0n || i.value > limits.maxValue)) issues.push({ code: 'value-too-large', max: limits.maxValue.toString() });
      if (!s.items.every((it, i) => it.id === inputItemId(i + 1))) issues.push({ code: 'invalid' });
      return withSchema(problem, issues, s);
    },
    encode: (s) => [['a', s.items.map((i) => i.value.toString()).join('.')]],
    decode(p) {
      const a = p.get('a');
      const num = new RegExp(`^\\d{1,${digits}}$`);
      if (a === null || !/^[\d.]{0,500}$/.test(a)) return null;
      const parts = a === '' ? [] : a.split('.');
      if (!parts.every((x) => num.test(x))) return null;
      return { items: parts.map((x, i) => ({ id: inputItemId(i + 1), value: BigInt(x) })) };
    },
  };
}

export const partitionFrom = (values: number[]): PartitionInstance => ({ items: values.map((v, i) => ({ id: inputItemId(i + 1), value: BigInt(v) })) });

// ---------- 集合族（完全被覆） ----------

/** 入力の要素は u1, u2, …、集合は S1, S2, … に固定する */
export const inputElementId = (i: number): string => `u${i}`;
export const inputSetId = (j: number): string => `S${j}`;

/** 要素の数と、各集合の要素の番号（1 始まり）から完全被覆の入力を作る */
export function familyFrom(t: number, sets: number[][]): ExactCoverInstance {
  return {
    universe: Array.from({ length: t }, (_, i) => inputElementId(i + 1)),
    sets: sets.map((m, j) => ({ id: inputSetId(j + 1), members: [...m].sort((a, b) => a - b).map(inputElementId) })),
  };
}

function setsSpec(problem: ProblemId, limits: SetsLimits, presets: Preset<ExactCoverInstance>[]): SetsSpec {
  return {
    problem,
    editor: 'sets',
    limits,
    presets,
    check(f) {
      const issues: InputIssue[] = [];
      const t = f.universe.length;
      if (t < 1 || t > limits.maxElements) issues.push({ code: 'elements-out-of-range', min: 1, max: limits.maxElements });
      if (f.sets.length === 0) issues.push({ code: 'no-sets' });
      if (f.sets.length > limits.maxSets) issues.push({ code: 'too-many-sets', max: limits.maxSets });
      if (f.sets.reduce((n, s) => n + s.members.length, 0) > limits.maxMemberships) issues.push({ code: 'too-many-memberships', max: limits.maxMemberships });
      const size = limits.setSize;
      if (size !== undefined) {
        if (t % size !== 0) issues.push({ code: 'elements-multiple', size });
        f.sets.forEach((s, j) => {
          if (s.members.length !== size) issues.push({ code: 'set-size', set: j + 1, size });
        });
      }
      const seen = new Map<string, number>();
      f.sets.forEach((s, j) => {
        const key = [...s.members].sort().join(',');
        if (seen.has(key)) issues.push({ code: 'duplicate-set', set: j + 1 });
        else seen.set(key, j);
      });
      const expected = familyFrom(t, []);
      if (f.universe.join(',') !== expected.universe.join(',') || !f.sets.every((s, j) => s.id === inputSetId(j + 1))) issues.push({ code: 'invalid' });
      return withSchema(problem, issues, f);
    },
    // t=要素の数、f=集合（要素の番号を . で、集合を _ でつなぐ。空の集合は空文字）。例：t=3&f=1.2_3
    encode: (f) => {
      const index = new Map(f.universe.map((u, i) => [u, i + 1]));
      return [
        ['t', String(f.universe.length)],
        ['f', f.sets.map((s) => s.members.map((m) => index.get(m)).join('.')).join('_')],
      ];
    },
    decode(p) {
      const t = p.get('t');
      const fs = p.get('f');
      if (t === null || fs === null || !/^\d{1,2}$/.test(t) || !/^[\d._]{0,400}$/.test(fs)) return null;
      const n = Number(t);
      const sets: number[][] = [];
      for (const part of fs.split('_')) {
        if (part !== '' && !/^\d{1,2}(\.\d{1,2})*$/.test(part)) return null;
        const ms = part === '' ? [] : part.split('.').map(Number);
        if (ms.some((m) => m < 1 || m > n) || new Set(ms).size !== ms.length) return null;
        sets.push(ms);
      }
      return familyFrom(n, sets);
    },
  };
}

/** 係数の行と右辺から 0-1 整数計画の入力を作る */
export const ilpFrom = (numVars: number, rows: [number[], number][]): IlpInstance => ({
  numVars,
  constraints: rows.map(([coeffs, rhs]) => ({ coeffs: [...coeffs], rhs })),
});

function ilpSpec(problem: ProblemId, limits: IlpLimits, presets: Preset<IlpInstance>[]): IlpSpec {
  return {
    problem,
    editor: 'ilp',
    limits,
    presets,
    check(s) {
      const issues: InputIssue[] = [];
      if (s.numVars > limits.maxVars) issues.push({ code: 'too-many-vars', max: limits.maxVars });
      if (s.constraints.length === 0) issues.push({ code: 'no-constraints' });
      if (s.constraints.length > limits.maxConstraints) issues.push({ code: 'too-many-constraints', max: limits.maxConstraints });
      if (s.constraints.some((c) => [...c.coeffs, c.rhs].some((a) => Math.abs(a) > limits.maxAbs))) issues.push({ code: 'coefficient-too-large', max: limits.maxAbs });
      return withSchema(problem, issues, s);
    },
    // n=変数の数、c=制約（係数を . で、右辺を ~ のあとに、制約を _ でつなぐ）。例：n=2&c=1.-1~0_1.1~1
    encode: (s) => [
      ['n', String(s.numVars)],
      ['c', s.constraints.map((c) => `${c.coeffs.join('.')}~${c.rhs}`).join('_')],
    ],
    decode(p) {
      const n = p.get('n');
      const cs = p.get('c');
      if (n === null || cs === null || !/^\d{1,2}$/.test(n) || !/^[-\d.~_]{1,600}$/.test(cs)) return null;
      const numVars = Number(n);
      if (numVars < 1) return null;
      const num = /^-?\d{1,4}$/;
      const constraints = [];
      for (const part of cs.split('_')) {
        const [lhs, rhs, extra] = part.split('~');
        if (extra !== undefined || rhs === undefined || !num.test(rhs)) return null;
        const coeffs = lhs.split('.');
        if (coeffs.length !== numVars || !coeffs.every((x) => num.test(x))) return null;
        constraints.push({ coeffs: coeffs.map(Number), rhs: Number(rhs) });
      }
      return { numVars, constraints };
    },
  };
}

// ---------- 問題ごとの定義 ----------

const L = (ja: string, en: string): LocalizedText => ({ ja, en });

// 例題の約束（inputs.test.ts で確かめる）：
// - 先頭（既定の例）は解がある
// - 解のある論理式は「全部真」「全部偽」のどちらでも解けない（つまらない例を避ける）
// - ラテン方陣の既定の例の解は、数独の下地と同じ「1 つずつずらした方陣」にならない
const SAT_PRESETS: Preset<Cnf>[] = [
  {
    id: 'mixed',
    name: L('長い節を含む例（充足可能）', 'With a long clause (satisfiable)'),
    instance: { numVars: 4, clauses: [[1, 2, -3, 4], [-1, -2], [2, 3], [-3, -4]] },
  },
  {
    id: 'long-clause',
    name: L('4リテラルの節と短い節', 'A 4-literal clause and short ones'),
    instance: { numVars: 4, clauses: [[1, 2, 3, 4], [-1, 3], [-2, -4]] },
  },
  { id: 'unsat', name: L('充足不能な例', 'Unsatisfiable'), instance: { numVars: 2, clauses: [[1, 2], [-1, 2], [1, -2], [-1, -2]] } },
  { id: 'tiny', name: L('最小の例（ちょうど一方が真）', 'Tiny (exactly one is true)'), instance: { numVars: 2, clauses: [[1, 2], [-1, -2]] } },
];

const THREE_SAT_PRESETS: Preset<Cnf>[] = [
  {
    id: 'small',
    name: L('4節の例（充足可能）', 'Four clauses (satisfiable)'),
    instance: { numVars: 3, clauses: [[1, -2, 3], [-1, 2], [-2, -3], [2, 3]] },
  },
  {
    id: 'mixed',
    name: L('正と負の3リテラル節', 'Positive and negative 3-clauses'),
    instance: { numVars: 3, clauses: [[1, 2, 3], [-1, -2, -3], [-1, 2], [1, -3]] },
  },
  { id: 'unsat', name: L('充足不能な例', 'Unsatisfiable'), instance: { numVars: 2, clauses: [[1, 2], [-1, 2], [1, -2], [-1, -2]] } },
  { id: 'tiny', name: L('最小の例（ちょうど一方が真）', 'Tiny (exactly one is true)'), instance: { numVars: 2, clauses: [[1, 2], [-1, -2]] } },
];

/** 平面3-SAT の例題（上下は autoSides と同じ振り分けにしておく） */
const planarOf = (numVars: number, clauses: number[][], sides: Side[]): FormulaInput => ({ numVars, clauses, sides });
const PLANAR_PRESETS: Preset<FormulaInput>[] = [
  { id: 'tiny', name: L('ちょうど一方が真（解あり）', 'Exactly one is true (yes)'), instance: planarOf(2, [[1, 2], [-1, -2]], ['above', 'below']) },
  { id: 'three', name: L('3リテラルの節を含む（解あり）', 'With a 3-literal clause (yes)'), instance: planarOf(3, [[1, 2, 3], [-1, -3]], ['above', 'below']) },
  { id: 'unsat', name: L('x と ¬x（解なし）', 'x and ¬x (no)'), instance: planarOf(1, [[1], [-1]], ['above', 'below']) },
];

const C5: [number, number][] = [[1, 2], [2, 3], [3, 4], [4, 5], [1, 5]];
const HOUSE: [number, number][] = [[1, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 5]];
/** 三角柱（2つの三角形を3本の辺でつないだグラフ） */
const PRISM: [number, number][] = [[1, 2], [2, 3], [1, 3], [4, 5], [5, 6], [4, 6], [1, 4], [2, 5], [3, 6]];
/** 頂点 1, 3, 4, 6 が隠れたクリークになっているグラフ */
const HIDDEN_K4: [number, number][] = [[1, 2], [1, 3], [1, 4], [1, 6], [2, 3], [2, 5], [3, 4], [3, 6], [4, 5], [4, 6], [5, 6]];

export const INPUT_SPECS: Partial<Record<ProblemId, InputSpec>> = {
  sat: formulaSpec('sat', { maxVars: 6, maxClauses: 8, maxClauseLength: 6 }, SAT_PRESETS),
  '3sat': formulaSpec('3sat', { maxVars: 6, maxClauses: 8, maxClauseLength: 3 }, THREE_SAT_PRESETS),
  'nae-3sat': formulaSpec('nae-3sat', { maxVars: 6, maxClauses: 8, maxClauseLength: 3 }, [
    { id: 'small', name: L('3節の例（解あり）', 'Three clauses (solvable)'), instance: { numVars: 3, clauses: [[1, 2, 3], [-1, 2, -3], [1, -2]] } },
    {
      id: 'mirror',
      name: L('否定し合う節を含む例（解あり）', 'With negated twins (solvable)'),
      instance: { numVars: 3, clauses: [[1, 2, 3], [-1, -2, -3], [1, -2, 3], [-1, 2, -3]] },
    },
    { id: 'odd-cycle', name: L('3つの「値が違う」が輪になる例（解なし）', 'An odd cycle of “differ” (no solution)'), instance: { numVars: 3, clauses: [[1, 2], [2, 3], [1, 3]] } },
  ]),
  'independent-set': graphSpec('independent-set', { directed: false, withK: true, minVertices: 1, maxVertices: 10, maxEdges: 45 }, [
    { id: 'house-tail', name: L('家としっぽ（k = 3、解あり）', 'House with a tail (k = 3, yes)'), instance: graphFromPairs(6, [...HOUSE, [4, 6]], 3) },
    { id: 'house', name: L('家の形（k = 2、解あり）', 'House (k = 2, yes)'), instance: graphFromPairs(5, HOUSE, 2) },
    { id: 'c5-yes', name: L('5頂点の閉路（k = 2、解あり）', '5-cycle (k = 2, yes)'), instance: graphFromPairs(5, C5, 2) },
    { id: 'c5-no', name: L('5頂点の閉路（k = 3、解なし）', '5-cycle (k = 3, no)'), instance: graphFromPairs(5, C5, 3) },
  ]),
  clique: graphSpec('clique', { directed: false, withK: true, minVertices: 1, maxVertices: 10, maxEdges: 45 }, [
    { id: 'hidden-k4', name: L('隠れた4頂点のクリーク（k = 4、解あり）', 'A hidden 4-clique (k = 4, yes)'), instance: graphFromPairs(6, HIDDEN_K4, 4) },
    { id: 'house', name: L('家の形（k = 3、解あり）', 'House (k = 3, yes)'), instance: graphFromPairs(5, HOUSE, 3) },
    { id: 'c5-no', name: L('5頂点の閉路（k = 3、解なし）', '5-cycle (k = 3, no)'), instance: graphFromPairs(5, C5, 3) },
    {
      id: 'k4',
      name: L('4頂点の完全グラフ＋1頂点（k = 4、解あり）', 'K4 plus a vertex (k = 4, yes)'),
      instance: graphFromPairs(5, [[1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4], [4, 5]], 4),
    },
  ]),
  'directed-hamiltonian-cycle': graphSpec(
    'directed-hamiltonian-cycle',
    { directed: true, withK: false, minVertices: 2, maxVertices: 7, maxEdges: 20 },
    [
      {
        id: 'zigzag',
        name: L('5頂点・回り道が必要（解あり）', 'Five vertices, needs a detour (yes)'),
        instance: digraphFromPairs(5, [[1, 2], [1, 3], [2, 3], [2, 5], [3, 2], [3, 4], [4, 1], [4, 5], [5, 4]]),
      },
      { id: 'cycle-chord', name: L('4頂点の閉路＋近道（解あり）', '4-cycle with a chord (yes)'), instance: digraphFromPairs(4, [[1, 2], [2, 3], [3, 4], [4, 1], [1, 3]]) },
      { id: 'dead-end', name: L('戻れない頂点がある（解なし）', 'A vertex you cannot leave (no)'), instance: digraphFromPairs(4, [[1, 2], [2, 3], [3, 1], [3, 4], [1, 4]]) },
      { id: 'two-way', name: L('3頂点・両向き（解あり）', 'Triangle, both directions (yes)'), instance: digraphFromPairs(3, [[1, 2], [2, 1], [2, 3], [3, 2], [3, 1]]) },
    ],
  ),
  'hamiltonian-cycle': graphSpec('hamiltonian-cycle', { directed: false, withK: false, minVertices: 3, maxVertices: 8, maxEdges: 28 }, [
    { id: 'prism', name: L('三角柱（解あり）', 'Triangular prism (yes)'), instance: graphFromPairs(6, PRISM) },
    { id: 'house', name: L('家の形（解あり）', 'House (yes)'), instance: graphFromPairs(5, HOUSE) },
    { id: 'star', name: L('星形（解なし）', 'Star (no)'), instance: graphFromPairs(4, [[1, 2], [1, 3], [1, 4]]) },
    {
      id: 'cube',
      name: L('立方体（解あり）', 'Cube (yes)'),
      instance: graphFromPairs(8, [[1, 2], [2, 3], [3, 4], [4, 1], [5, 6], [6, 7], [7, 8], [8, 5], [1, 5], [2, 6], [3, 7], [4, 8]]),
    },
  ]),
  'hamiltonian-path': graphSpec('hamiltonian-path', { directed: false, withK: false, minVertices: 1, maxVertices: 8, maxEdges: 28 }, [
    { id: 'house', name: L('家の形（解あり）', 'House (yes)'), instance: graphFromPairs(5, HOUSE) },
    { id: 'star', name: L('星形（解なし）', 'Star (no)'), instance: graphFromPairs(4, [[1, 2], [1, 3], [1, 4]]) },
    {
      id: 'broom',
      name: L('ほうき形（解あり）', 'Broom (yes)'),
      instance: graphFromPairs(6, [[1, 2], [2, 3], [3, 4], [4, 5], [4, 6], [5, 6]]),
    },
    {
      id: 'two-stars',
      name: L('2つの星をつないだ形（解なし）', 'Two stars joined (no)'),
      instance: graphFromPairs(7, [[1, 2], [1, 3], [1, 4], [1, 5], [5, 6], [5, 7]]),
    },
  ]),
  'directed-hamiltonian-path': graphSpec(
    'directed-hamiltonian-path',
    { directed: true, withK: false, minVertices: 1, maxVertices: 7, maxEdges: 20 },
    [
      {
        id: 'zigzag',
        name: L('5頂点・回り道が必要（解あり）', 'Five vertices, needs a detour (yes)'),
        instance: digraphFromPairs(5, [[1, 3], [3, 2], [2, 4], [4, 5], [1, 2], [5, 3]]),
      },
      { id: 'two-sources', name: L('入る矢印のない頂点が2つ（解なし）', 'Two vertices with no incoming arc (no)'), instance: digraphFromPairs(4, [[1, 3], [2, 3], [3, 4]]) },
      { id: 'chain', name: L('一本道（解あり）', 'A single chain (yes)'), instance: digraphFromPairs(4, [[1, 2], [2, 3], [3, 4]]) },
    ],
  ),
  '3-coloring': graphSpec('3-coloring', { directed: false, withK: false, minVertices: 1, maxVertices: 6, maxEdges: 12 }, [
    { id: 'prism', name: L('三角柱（解あり）', 'Triangular prism (yes)'), instance: graphFromPairs(6, [[1, 2], [2, 3], [1, 3], [4, 5], [5, 6], [4, 6], [1, 4], [2, 5], [3, 6]]) },
    { id: 'k4', name: L('4頂点の完全グラフ（解なし）', 'Complete graph on 4 vertices (no)'), instance: graphFromPairs(4, [[1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]]) },
    {
      id: 'wheel',
      name: L('5角形の車輪（解なし）', 'Wheel with a 5-cycle rim (no)'),
      instance: graphFromPairs(6, [[1, 2], [2, 3], [3, 4], [4, 5], [1, 5], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5]]),
    },
    { id: 'kite', name: L('凧形（解あり）', 'Kite (yes)'), instance: graphFromPairs(4, [[1, 2], [2, 3], [3, 4], [1, 4], [1, 3]]) },
  ]),
  '0-1-integer-programming': ilpSpec('0-1-integer-programming', { maxVars: 6, maxConstraints: 6, maxAbs: 99 }, [
    {
      id: 'pick',
      name: L('3変数・3制約（解あり）', 'Three variables, three constraints (yes)'),
      instance: ilpFrom(3, [
        [[1, 1, 1], 2],
        [[-1, -1, 0], -1],
        [[2, -1, 1], 1],
      ]),
    },
    {
      id: 'parity',
      name: L('ちょうど半分は選べない（解なし）', 'Cannot pick exactly half (no)'),
      instance: ilpFrom(3, [
        [[2, 2, 2], 3],
        [[-2, -2, -2], -3],
      ]),
    },
    {
      id: 'knap',
      name: L('重さと価値の形（解あり）', 'Weight and value (yes)'),
      instance: ilpFrom(4, [
        [[-5, -4, -6, -3], -10],
        [[10, 40, 30, 50], 90],
      ]),
    },
  ]),
  'subset-sum': numbersSpec('subset-sum', { maxItems: 10, maxValue: 999_999n, maxTarget: 9_999_999n }, [
    { id: 'classic', name: L('6個の数（解あり）', 'Six numbers (yes)'), instance: numbersFrom([3, 34, 4, 12, 5, 2], 19) },
    { id: 'even', name: L('偶数だけ（解なし）', 'Only even numbers (no)'), instance: numbersFrom([2, 4, 6, 10], 7) },
    { id: 'small', name: L('3個の数（解あり）', 'Three numbers (yes)'), instance: numbersFrom([5, 8, 13], 18) },
  ]),
  // Karp 1972 の帰着の変換元。頂点被覆からは集合被覆・フィードバック頂点／辺集合・有向ハミルトン閉路へ
  'vertex-cover': graphSpec('vertex-cover', { directed: false, withK: true, minVertices: 1, maxVertices: 8, maxEdges: 16 }, [
    { id: 'house', name: L('家の形（k = 3、解あり）', 'House (k = 3, yes)'), instance: graphFromPairs(5, HOUSE, 3) },
    { id: 'c5-no', name: L('5頂点の閉路（k = 2、解なし）', '5-cycle (k = 2, no)'), instance: graphFromPairs(5, C5, 2) },
    { id: 'star', name: L('星形（k = 1、解あり）', 'Star (k = 1, yes)'), instance: graphFromPairs(5, [[1, 2], [1, 3], [1, 4], [1, 5]], 1) },
  ]),
  // 彩色数からはクリーク被覆・完全被覆へ。完全被覆は要素 n + m + 2mk 個になるので、帰着ごとに小さくする
  'chromatic-number': graphSpec('chromatic-number', { directed: false, withK: true, minVertices: 1, maxVertices: 8, maxEdges: 20, maxK: 4 }, [
    { id: 'c5-yes', name: L('5頂点の閉路（k = 3、解あり）', '5-cycle (k = 3, yes)'), instance: graphFromPairs(5, C5, 3) },
    { id: 'c5-no', name: L('5頂点の閉路（k = 2、解なし）', '5-cycle (k = 2, no)'), instance: graphFromPairs(5, C5, 2) },
    {
      id: 'k4-no',
      name: L('4頂点の完全グラフ（k = 3、解なし）', 'Complete graph on 4 vertices (k = 3, no)'),
      instance: graphFromPairs(4, [[1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]], 3),
    },
    { id: 'house', name: L('家の形（k = 3、解あり）', 'House (k = 3, yes)'), instance: graphFromPairs(5, HOUSE, 3) },
  ]),
  // 完全被覆からはヒッティング集合・シュタイナー木・3次元マッチング・部分和へ
  'exact-cover': setsSpec('exact-cover', { maxElements: 6, maxSets: 6, maxMemberships: 12 }, [
    { id: 'five', name: L('要素5つ・集合5つ（解あり）', 'Five elements, five sets (yes)'), instance: familyFrom(5, [[1, 2], [2, 3], [3, 4, 5], [1, 4], [2, 5]]) },
    { id: 'triangle', name: L('3つの組がどれも重なる（解なし）', 'Three overlapping pairs (no)'), instance: familyFrom(3, [[1, 2], [2, 3], [1, 3]]) },
    { id: 'four', name: L('要素4つ・2通りの覆い方（解あり）', 'Four elements, two covers (yes)'), instance: familyFrom(4, [[1, 2], [3, 4], [2, 3], [1, 4], [1, 3]]) },
  ]),
  // X3C からは三角形への分割へ（頂点 3q + 9|C| 個）。要素6・集合5までで、最大 51 頂点
  x3c: setsSpec('x3c', { maxElements: 6, maxSets: 5, maxMemberships: 15, setSize: 3 }, [
    { id: 'four', name: L('要素6つ・集合4つ（解あり）', 'Six elements, four sets (yes)'), instance: familyFrom(6, [[1, 2, 3], [3, 4, 5], [4, 5, 6], [1, 2, 6]]) },
    { id: 'overlap', name: L('どの2つも重なる（解なし）', 'Every two sets overlap (no)'), instance: familyFrom(6, [[1, 2, 3], [3, 4, 5], [2, 5, 6]]) },
    { id: 'one', name: L('要素3つ・集合1つ（解あり）', 'Three elements, one set (yes)'), instance: familyFrom(3, [[1, 2, 3]]) },
  ]),
  // 分割問題からは最大カットへ（頂点 s 個、辺 s(s−1)/2 本）
  partition: partitionSpec('partition', { maxItems: 8, maxValue: 99n, maxTarget: 0n, noTarget: true }, [
    { id: 'six', name: L('6個の数（解あり）', 'Six numbers (yes)'), instance: partitionFrom([3, 1, 1, 2, 2, 1]) },
    { id: 'classic', name: L('1, 5, 11, 5（解あり）', '1, 5, 11, 5 (yes)'), instance: partitionFrom([1, 5, 11, 5]) },
    { id: 'no', name: L('合計は偶数だが分けられない（解なし）', 'Even total but no split (no)'), instance: partitionFrom([2, 3, 7]) },
  ]),
  // 部品が大きく、変数3・節3で盤面は最大 4 万マスほどになる
  'planar-3sat': formulaSpec('planar-3sat', { maxVars: 3, maxClauses: 3, maxClauseLength: 3 }, PLANAR_PRESETS, true),
  // 節1つから白マス 6 千ほど、節2つで最大 1.4 万ほどのカックロができる。節2つまで
  'planar-positive-1-in-3-sat': formulaSpec(
    'planar-positive-1-in-3-sat',
    { maxVars: 6, maxClauses: 2, maxClauseLength: 3, positiveExact: true },
    [
      { id: 'one', name: L('節1つ（解あり・3通り）', 'One clause (yes, three ways)'), instance: planarOf(3, [[1, 2, 3]], ['above']) },
      {
        id: 'shared',
        name: L('変数2つを共有する2つの節（解あり）', 'Two clauses sharing two variables (yes)'),
        instance: planarOf(4, [[1, 2, 3], [2, 3, 4]], ['above', 'below']),
      },
      {
        id: 'apart',
        name: L('共有しない2つの節（解あり・9通り）', 'Two separate clauses (yes, nine ways)'),
        instance: planarOf(6, [[1, 2, 3], [4, 5, 6]], ['above', 'above']),
      },
    ],
    true,
  ),
  // 頂点 n 個から位数 2n のラテン方陣ができる。各グループ3個まで（位数 18 まで）
  'tripartite-triangle-partition': tripartiteSpec('tripartite-triangle-partition', { minPerPart: 1, maxPerPart: 3 }, [
    {
      id: 'octahedron',
      name: L('正八面体（解あり・分け方は2通り）', 'Octahedron (yes, two ways)'),
      instance: tripartiteFrom([2, 2, 2], pairsOf('a1b1 a1b2 a2b1 a2b2 a1c1 a1c2 a2c1 a2c2 b1c1 b1c2 b2c1 b2c2')),
    },
    {
      id: 'two-triangles',
      name: L('頂点を共有する2つの三角形（解あり）', 'Two triangles sharing a vertex (yes)'),
      instance: tripartiteFrom([1, 2, 2], pairsOf('a1b1 a1c1 b1c1 a1b2 a1c2 b2c2')),
    },
    {
      id: 'hexagon',
      name: L('六角形（そろっているが三角形がない・解なし）', 'Hexagon (uniform but no triangles, no)'),
      instance: tripartiteFrom([2, 2, 2], pairsOf('a1b1 b1c1 a2c1 a2b2 b2c2 a1c2')),
    },
    {
      id: 'extra-edge',
      name: L('三角形＋余分な辺（そろっていない・解なし）', 'A triangle plus an extra edge (not uniform, no)'),
      instance: tripartiteFrom([1, 2, 1], pairsOf('a1b1 a1c1 b1c1 a1b2')),
    },
  ]),
  // 三つ組1つから4分割の数が4つできる。8個まで（数 32 個まで）
  '3dm': triplesSpec('3dm', { maxQ: 3, maxTriples: 8 }, [
    {
      id: 'three',
      name: L('3個ずつ・三つ組5つ（解あり）', 'Three per group, five triples (yes)'),
      instance: { q: 3, triples: [[1, 2, 1], [1, 1, 2], [2, 3, 1], [3, 2, 3], [2, 1, 3]] },
    },
    {
      id: 'stuck',
      name: L('2個ずつ・行き詰まる（解なし）', 'Two per group, gets stuck (no)'),
      instance: { q: 2, triples: [[1, 1, 1], [1, 2, 2], [2, 1, 2]] },
    },
    { id: 'tiny', name: L('1個ずつ（解あり）', 'One per group (yes)'), instance: { q: 1, triples: [[1, 1, 1]] } },
  ]),
  // 4m 個の数から 3分割の数が 24m² − 3m 個できる。8個（m = 2、90 個）まで
  '4-partition': numbersSpec('4-partition', { maxItems: 8, maxValue: 999n, maxTarget: 2999n, partition: 4 }, [
    { id: 'two', name: L('8個・B = 40（解あり）', 'Eight numbers, B = 40 (yes)'), instance: numbersFrom([9, 10, 11, 9, 10, 11, 9, 11], 40) },
    { id: 'no', name: L('8個・B = 100（解なし）', 'Eight numbers, B = 100 (no)'), instance: numbersFrom([21, 21, 21, 21, 21, 31, 32, 32], 100) },
    { id: 'one', name: L('4個（組が1つ・解あり）', 'Four numbers, one group (yes)'), instance: numbersFrom([10, 10, 10, 10], 40) },
  ]),
  // テトリスの盤面の高さは 6T + 22 行ほど（条件をそろえるため 4s 倍することがある）。
  // 数6個（バケツ2つ）・T は 13 まで（解のない例が作れる最小の T）
  '3-partition': numbersSpec('3-partition', { maxItems: 6, maxValue: 99n, maxTarget: 13n, partition: 3 }, [
    { id: 'one', name: L('3個・T = 12（バケツ1つ・解あり）', 'Three numbers, T = 12 (one bucket, yes)'), instance: numbersFrom([4, 4, 4], 12) },
    { id: 'two', name: L('6個・T = 10（バケツ2つ・解あり）', 'Six numbers, T = 10 (two buckets, yes)'), instance: numbersFrom([3, 3, 4, 3, 4, 3], 10) },
    { id: 'no', name: L('6個・T = 13（解なし）', 'Six numbers, T = 13 (no)'), instance: numbersFrom([4, 4, 4, 4, 4, 6], 13) },
  ]),
  // 一辺 5 マス・数字の組 3 つまで。ワタリドリの盤面は一辺 (4k + 5) × 5 マス（k = 1：45 × 45）
  'numberlink-noncovering': boardSpec('numberlink-noncovering', { minSide: 1, maxSide: 5, maxPairs: 3 }, [
    { id: 'small', name: L('3×3・組2つ（解あり）', '3×3 with two pairs (yes)'), instance: boardFrom(['1.2', '...', '1.2']) },
    { id: 'around', name: L('4×4・回り込む（解あり）', '4×4 with a detour (yes)'), instance: boardFrom(['1...', '.2..', '..2.', '...1']) },
    { id: 'cross', name: L('2×2・交わる（解なし）', '2×2 that must cross (no)'), instance: boardFrom(['12', '21']) },
  ]),
  // 位数 n のラテン方陣から一辺 n² の数独ができる。4（16×16）までにする
  'latin-square-completion': gridSpec('latin-square-completion', { minOrder: 2, maxOrder: 4 }, [
    { id: 'three', name: L('3×3・数字3つ（解は1つ）', '3×3 with three clues (one solution)'), instance: latinFrom(['..2', '1..', '.3.']) },
    { id: 'four', name: L('4×4・数字5つ（解あり）', '4×4 with five clues (yes)'), instance: latinFrom(['.3..', '2..4', '..1.', '....']) },
    { id: 'stuck', name: L('3×3・行き詰まる（解なし）', '3×3 that gets stuck (no)'), instance: latinFrom(['12.', '..3', '...']) },
    { id: 'tiny', name: L('2×2・数字1つ（解あり）', '2×2 with one clue (yes)'), instance: latinFrom(['.2', '..']) },
  ]),
};

export function getInputSpec(problem: ProblemId): InputSpec | undefined {
  return Object.prototype.hasOwnProperty.call(INPUT_SPECS, problem) ? INPUT_SPECS[problem] : undefined;
}

/**
 * 帰着ごとに入力の上限を変えたいときの上書き（キーは帰着ID）。
 * 変換先が大きくなりやすい帰着は、変換元の上限を小さくして図を読める大きさに収める。
 */
export const REDUCTION_INPUT_SPECS: Record<string, InputSpec> = {
  // 盤面は (30n + 31) × (24ℓ + 16n + 2) マス。変数3・節3までで最大 121 × 266 マス
  '3sat-to-numberlink': formulaSpec('3sat', { maxVars: 3, maxClauses: 3, maxClauseLength: 3 }, [
    { id: 'two', name: L('ちょうど一方が真（解あり）', 'Exactly one is true (yes)'), instance: { numVars: 2, clauses: [[1, 2], [-1, -2]] } },
    { id: 'three', name: L('真と偽がどちらも必要（解あり）', 'Both true and false are needed (yes)'), instance: { numVars: 3, clauses: [[1, 2, 3], [-1, -2, -3]] } },
    { id: 'unsat', name: L('x と ¬x（解なし）', 'x and ¬x (no)'), instance: { numVars: 1, clauses: [[1], [-1]] } },
  ]),
  '3sat-to-heyawake': formulaSpec('3sat', { maxVars: 3, maxClauses: 2, maxClauseLength: 3 }, [
    { id: 'three', name: L('真と偽がどちらも必要（解あり）', 'Both true and false are needed (yes)'), instance: { numVars: 3, clauses: [[1, 2, 3], [-1, -2, -3]] } },
    { id: 'two', name: L('ちょうど一方が真（解あり）', 'Exactly one is true (yes)'), instance: { numVars: 2, clauses: [[1, 2], [-1, -2]] } },
    { id: 'unsat', name: L('x と ¬x（解なし）', 'x and ¬x (no)'), instance: { numVars: 1, clauses: [[1], [-1]] } },
  ]),
  // 格子1枚が36頂点。変数3・節2までで、最大でも頂点 309・辺 1011
  '3sat-to-tripartite-triangle-partition': formulaSpec('3sat', { maxVars: 3, maxClauses: 2, maxClauseLength: 3 }, [
    { id: 'tiny', name: L('ちょうど一方が真（解あり）', 'Exactly one is true (yes)'), instance: { numVars: 2, clauses: [[1, 2], [-1, -2]] } },
    { id: 'three', name: L('3リテラルの節を含む（解あり）', 'With a 3-literal clause (yes)'), instance: { numVars: 3, clauses: [[1, 2, 3], [-1, -2]] } },
    { id: 'unsat', name: L('x と ¬x（解なし）', 'x and ¬x (no)'), instance: { numVars: 1, clauses: [[1], [-1]] } },
  ]),
  // H を2つ作って結ぶ3正則グラフ。変数3・節2までで、最大でも頂点 420・辺 630
  '3sat-to-edge-3-coloring': formulaSpec('3sat', { maxVars: 3, maxClauses: 2, maxClauseLength: 3 }, [
    { id: 'tiny', name: L('ちょうど一方が真（解あり）', 'Exactly one is true (yes)'), instance: { numVars: 2, clauses: [[1, 2], [-1, -2]] } },
    { id: 'three', name: L('真と偽がどちらも必要（解あり）', 'Both true and false are needed (yes)'), instance: { numVars: 3, clauses: [[1, 2, 3], [-1, -2, -3]] } },
    { id: 'unsat', name: L('x と ¬x（解なし）', 'x and ¬x (no)'), instance: { numVars: 1, clauses: [[1], [-1]] } },
  ]),
  // 要素は各グループ 2mn 個、ごみ集めの三つ組が 2m²n(n−1) 個。変数3・節2までで三つ組は最大 66 個
  '3sat-to-3dm': formulaSpec('3sat', { maxVars: 3, maxClauses: 2, maxClauseLength: 3 }, [
    { id: 'tiny', name: L('ちょうど一方が真（解あり）', 'Exactly one is true (yes)'), instance: { numVars: 2, clauses: [[1, 2], [-1, -2]] } },
    { id: 'three', name: L('3リテラルの節を含む（解あり）', 'With a 3-literal clause (yes)'), instance: { numVars: 3, clauses: [[1, 2, 3], [-1, -2]] } },
    { id: 'unsat', name: L('x と ¬x（解なし）', 'x and ¬x (no)'), instance: { numVars: 1, clauses: [[1], [-1]] } },
  ]),
  // 辺1本につき4頂点。頂点5・辺6までで、閉路を総当たりで探せる大きさ（最大 29 頂点）
  'vertex-cover-to-directed-hamiltonian-cycle': graphSpec(
    'vertex-cover',
    { directed: false, withK: true, minVertices: 1, maxVertices: 5, maxEdges: 6 },
    [
      { id: 'path', name: L('4頂点の道（k = 2、解あり）', 'Path on 4 vertices (k = 2, yes)'), instance: graphFromPairs(4, [[1, 2], [2, 3], [3, 4]], 2) },
      { id: 'triangle-no', name: L('三角形（k = 1、解なし）', 'Triangle (k = 1, no)'), instance: graphFromPairs(3, [[1, 2], [2, 3], [1, 3]], 1) },
      { id: 'star', name: L('星形（k = 1、解あり）', 'Star (k = 1, yes)'), instance: graphFromPairs(4, [[1, 2], [1, 3], [1, 4]], 1) },
    ],
  ),
  // 辺1本につき12頂点。頂点5・辺6までで、最大 77 頂点
  'vertex-cover-to-hamiltonian-cycle': graphSpec(
    'vertex-cover',
    { directed: false, withK: true, minVertices: 1, maxVertices: 5, maxEdges: 6 },
    [
      { id: 'path', name: L('4頂点の道（k = 2、解あり）', 'Path on 4 vertices (k = 2, yes)'), instance: graphFromPairs(4, [[1, 2], [2, 3], [3, 4]], 2) },
      { id: 'triangle-no', name: L('三角形（k = 1、解なし）', 'Triangle (k = 1, no)'), instance: graphFromPairs(3, [[1, 2], [2, 3], [1, 3]], 1) },
      { id: 'star', name: L('星形（k = 1、解あり）', 'Star (k = 1, yes)'), instance: graphFromPairs(4, [[1, 2], [1, 3], [1, 4]], 1) },
    ],
  ),
  // 要素 n + m + 2mk 個・集合 nk + mk(k−1) 個。頂点5・辺6・k ≤ 3 までで、集合は最大 51 個
  'chromatic-number-to-exact-cover': graphSpec(
    'chromatic-number',
    { directed: false, withK: true, minVertices: 1, maxVertices: 5, maxEdges: 6, maxK: 3 },
    [
      { id: 'path', name: L('3頂点の道（k = 2、解あり）', 'Path on 3 vertices (k = 2, yes)'), instance: graphFromPairs(3, [[1, 2], [2, 3]], 2) },
      { id: 'triangle-no', name: L('三角形（k = 2、解なし）', 'Triangle (k = 2, no)'), instance: graphFromPairs(3, [[1, 2], [2, 3], [1, 3]], 2) },
      { id: 'triangle-yes', name: L('三角形（k = 3、解あり）', 'Triangle (k = 3, yes)'), instance: graphFromPairs(3, [[1, 2], [2, 3], [1, 3]], 3) },
    ],
  ),
  // 札 |T| = Σ|S_j| 枚、三つ組 |T| + (|T| − t)|T| 個。要素4・集合4・札8枚までで、三つ組は最大 64 個
  'exact-cover-to-3dm': setsSpec('exact-cover', { maxElements: 4, maxSets: 4, maxMemberships: 8 }, [
    { id: 'three', name: L('要素3つ（解あり）', 'Three elements (yes)'), instance: familyFrom(3, [[1, 2], [3], [2, 3]]) },
    { id: 'triangle', name: L('3つの組がどれも重なる（解なし）', 'Three overlapping pairs (no)'), instance: familyFrom(3, [[1, 2], [2, 3], [1, 3]]) },
    { id: 'two', name: L('要素2つ（解あり）', 'Two elements (yes)'), instance: familyFrom(2, [[1], [1, 2], [2]]) },
  ]),
  // 出力の変数を1本の線に並べて描く。変数3・節3までで、最大でも変数 50 個ほど
  '3sat-to-planar-3sat': formulaSpec('3sat', { maxVars: 3, maxClauses: 3, maxClauseLength: 3 }, [
    { id: 'two', name: L('節2つ（解あり）', 'Two clauses (yes)'), instance: { numVars: 3, clauses: [[1, 2, 3], [-1, -3]] } },
    { id: 'one', name: L('3変数の節と1変数の節（解あり）', 'A 3-variable and a 1-variable clause (yes)'), instance: { numVars: 3, clauses: [[1, 2, 3], [-2]] } },
    { id: 'skip', name: L('離れた x1 と x3 をつなぐ（解あり）', 'Joining the distant x1 and x3 (yes)'), instance: { numVars: 3, clauses: [[1, 3], [-1, -3]] } },
    { id: 'unsat', name: L('x1 と x3 が矛盾（解なし）', 'x1 and x3 conflict (no)'), instance: { numVars: 3, clauses: [[1, 3], [-1], [-3]] } },
  ]),
};

/** 帰着の入力の定義（上書きがあればそれ、なければ変換元の問題のもの） */
export function inputSpecFor(reductionId: string): InputSpec | undefined {
  if (Object.prototype.hasOwnProperty.call(REDUCTION_INPUT_SPECS, reductionId)) return REDUCTION_INPUT_SPECS[reductionId];
  const r = findReduction(reductionId);
  return r && getInputSpec(r.from);
}

/** 型を消した呼び出し（spec と instance の組が正しいことは呼び出し側が保証する） */
export function checkInput(spec: InputSpec, instance: unknown): InputIssue[] {
  return (spec.check as (i: unknown) => InputIssue[])(instance);
}
export function encodeInput(spec: InputSpec, instance: unknown): [string, string][] {
  return (spec.encode as (i: unknown) => [string, string][])(instance);
}
export function inputLayout(spec: InputSpec, instance: unknown): LayoutHint | undefined {
  return (spec.layout as ((i: unknown) => LayoutHint | undefined) | undefined)?.(instance);
}
