/**
 * 盤面全体の組み立て。
 *
 * - 変数ごとに交差の部品を横1列に並べる（列 = 式に現れるリテラル1つ）。変数の線は部品の '3' から右どなりの部品の '1' へ続き、
 *   右端の部品の '3' は、盤面の上を回る通路を通って左端の部品の '1' へ戻る（変数ごとに輪になる）。
 *   回り道は偽の行（6 行目）と真の行（14 行目）で別の通路なので、ここで値は変わらない。
 * - 節の線は、上の端子 c' から分かれ道を通ってリテラルの列のどれか1つを縦に下り、下の分かれ道を通って下の端子 c'' に着く。
 * - 通路の使われないマスは、通路のマス2つごとに沿わせた「詰め物」の組（隣り合う数字の組）が回り込んで埋める。
 * - 残りのマスは、隣り合う数字の組（壁）で埋める。壁の組のどちらかは空きマスに接しないので、まっすぐ結ぶしかない。
 */
import type { NumberlinkCertificate, NumberlinkInstance } from '../../problems/numberlink';
import type { Cnf } from '../../shared/cnf';
import { CLAUSE_COL, GADGET_H, GADGET_W, ROW_FALSE, ROW_TRUE, SPLIT, SPLIT3, crossingGadget } from './gadgets';
import { findMarks, obstaclePairs, solveGadget, solveSplit, type LocalSolution } from './local';

type Block = 'true' | 'false' | null;
type YX = [number, number];

interface Filler {
  label: number;
  a: number;
  b: number;
}
interface Corridor {
  /** 通路のマス（盤面のマスの番号）。先頭から順に */
  cells: number[];
  /** 詰め物 i は cells[2i]・cells[2i+1] に沿う。a が cells[2i] の隣 */
  fillers: Filler[];
}
interface Placed {
  y0: number;
  x0: number;
  /** 下の分かれ道は上下を反転して置く */
  flip: boolean;
  /** 部品の中の組（obstaclePairs の順、交差の部品はそのあとに '2' の組）→ 盤面の数字 */
  labels: number[];
}
interface GadgetPlace extends Placed {
  block: Block;
  one: number;
  three: number;
}
interface ClauseTree {
  /** 元の式の節の番号 */
  clause: number;
  /** この節のリテラルの列 */
  cols: number[];
  label: number;
  top: number;
  bottom: number;
  splits: [Placed, Placed] | null;
  /** 上と下の通路。[0][e] が上の e 番目の出口から部品の上端まで、[1][e] が下の出口から部品の下端まで */
  corridors: [Corridor[], Corridor[]] | null;
}
interface Wall {
  label: number;
  path: number[];
}

export interface NumberlinkBoard {
  instance: NumberlinkInstance;
  numVars: number;
  /** リテラルの列：[節の番号, リテラル] */
  columns: [number, number][];
  gadgets: GadgetPlace[][];
  /** 変数 r の部品 k の '3' から部品 k+1（右端は左端）の '1' への線の数字 */
  links: number[][];
  /** 変数 r の回り道：[偽, 真] */
  arcs: [Corridor, Corridor][];
  trees: ClauseTree[];
  walls: Wall[];
  /** 空節などで、組み立てずに直接作った盤面 */
  trivial: boolean;
}

export function crossingBlock(variable: number, literal: number): Block {
  if (Math.abs(literal) - 1 !== variable) return null;
  return literal > 0 ? 'false' : 'true';
}

const SPLIT_ROWS = 5;
/** 上の木：端子 c' の行から部品の上端までの行数 */
const TREE_DEPTH = 14;

export function buildBoard(f: Cnf): NumberlinkBoard {
  const nv = f.numVars;
  const empty = { numVars: nv, columns: [], gadgets: [], links: [], arcs: [], trees: [], walls: [], trivial: true };
  if (f.clauses.some((clause) => clause.length === 0)) {
    // 斜めに置いた2組は交わらずに結べない
    return { ...empty, instance: { rows: 2, cols: 2, cells: [[1, 2], [2, 1]] } };
  }
  const columns: [number, number][] = f.clauses.flatMap((clause, i) => clause.map((lit): [number, number] => [i, lit]));
  const L = columns.length;
  if (L === 0 || nv === 0) return { ...empty, instance: { rows: 1, cols: 2, cells: [[1, 1]] } };

  const M = 2 * nv;
  const GX = 4 * M + 1;
  const GY = 4 * M + 1 + TREE_DEPTH;
  const GB = GY + GADGET_H * nv - 1;
  const W = GX + GADGET_W * L + 4 * M + 1;
  const H = GB + TREE_DEPTH + 3;
  const N = W * H;
  const at = (y: number, x: number) => {
    if (y < 1 || y >= H - 1 || x < 1 || x >= W - 1) throw new Error('numberlink layout: out of the board');
    return y * W + x;
  };
  /** -1 未定、0 空きマス、k > 0 数字 */
  const lab = new Int32Array(N).fill(-1);
  const pairs: [number, number][] = [];
  const pair = (a: number, b: number) => {
    if (lab[a] !== -1 || lab[b] !== -1) throw new Error('numberlink layout: overlap');
    pairs.push([a, b]);
    lab[a] = lab[b] = pairs.length;
    return pairs.length;
  };
  const free = (c: number) => {
    if (lab[c] !== -1) throw new Error('numberlink layout: overlap');
    lab[c] = 0;
  };

  // 部品を置く。shape の組を盤面の数字にし、'.' を空きマスにする
  const place = (shape: readonly string[], y0: number, x0: number, flip: boolean): Placed => {
    const h = shape.length;
    const g = (y: number, x: number) => at(flip ? y0 + h - 1 - y : y0 + y, x0 + x);
    const labels = obstaclePairs(shape).map(([a, b]) => pair(g(...a), g(...b)));
    const twos = findMarks(shape, '2');
    if (twos.length === 2) labels.push(pair(g(...twos[0]), g(...twos[1])));
    shape.forEach((row, y) => [...row].forEach((ch, x) => ch === '.' && free(g(y, x))));
    return { y0, x0, flip, labels };
  };

  const gadgets: GadgetPlace[][] = [];
  for (let r = 0; r < nv; r++) {
    gadgets.push(
      columns.map(([, lit], k) => {
        const block = crossingBlock(r, lit);
        const shape = crossingGadget(block);
        const y0 = GY + GADGET_H * r;
        const x0 = GX + GADGET_W * k;
        const placed = place(shape, y0, x0, false);
        const [o] = findMarks(shape, '1');
        const [t] = findMarks(shape, '3');
        return { ...placed, block, one: at(y0 + o[0], x0 + o[1]), three: at(y0 + t[0], x0 + t[1]) };
      }),
    );
  }

  // 変数の線：部品の '3' から右どなりの '1' へ。右端の '3' は左端の '1' と組
  const links = gadgets.map((row) => row.map((g, k) => pair(g.three, row[(k + 1) % L].one)));

  const corridor = (points: YX[]): Corridor => {
    const cells: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const [y, x] = points[i];
      if (i === 0) {
        cells.push(at(y, x));
        continue;
      }
      const [py, px] = points[i - 1];
      const dy = Math.sign(y - py);
      const dx = Math.sign(x - px);
      for (let s = 1; s <= Math.abs(y - py) + Math.abs(x - px); s++) cells.push(at(py + dy * s, px + dx * s));
    }
    if (cells.length % 2 !== 0) throw new Error('numberlink layout: odd corridor');
    cells.forEach(free);
    return { cells, fillers: [] };
  };

  // 回り道：外側ほど下の行。j = 2r（偽）・2r + 1（真）
  const arcs: [Corridor, Corridor][] = [];
  for (let r = 0; r < nv; r++) {
    const make = (j: number, row: number) => {
      const y = GY + GADGET_H * r + row;
      const yA = GY - TREE_DEPTH - 3 - 4 * j;
      const xL = GX - 3 - 4 * j;
      const xR = GX + GADGET_W * L + 2 + 4 * j;
      return corridor([[y, GX + GADGET_W * L], [y, xR], [yA, xR], [yA, xL], [y, xL], [y, GX - 1]]);
    };
    arcs.push([make(2 * r, ROW_FALSE), make(2 * r + 1, ROW_TRUE)]);
  }

  // 節の木。上の木を作り、下の木は上下を折り返した位置に作る
  const trees: ClauseTree[] = [];
  const colX = (k: number) => GX + GADGET_W * k + CLAUSE_COL;
  let k0 = 0;
  f.clauses.forEach((clause, i) => {
    const cols = clause.map((_, e) => k0 + e);
    const x = colX(k0);
    k0 += clause.length;
    if (clause.length === 1) {
      const label = pair(at(GY - 1, x), at(GB + 1, x));
      trees.push({ clause: i, cols, label, top: at(GY - 1, x), bottom: at(GB + 1, x), splits: null, corridors: null });
      return;
    }
    const sy = GY - TREE_DEPTH + 1;
    const shape = clause.length === 2 ? SPLIT : SPLIT3;
    const mirror = (y: number) => GY + GB - y;
    const topSplit = place(shape, sy, x - 2, false);
    const bottomSplit = place(shape, mirror(sy + SPLIT_ROWS - 1), x - 2, true);
    const routes = (m: (y: number) => number): Corridor[] =>
      [
        [[sy + 5, x], [GY - 1, x]],
        [[sy + 5, x + 4], [sy + 10, x + 4], [sy + 10, x + 24], [GY - 1, x + 24]],
        [[sy + 5, x + 8], [sy + 6, x + 8], [sy + 6, x + 48], [GY - 1, x + 48]],
      ]
        .slice(0, clause.length)
        .map((pts) => corridor(pts.map(([y, xx]): YX => [m(y), xx])));
    const corridors: [Corridor[], Corridor[]] = [routes((y) => y), routes(mirror)];
    const top = at(sy - 1, x);
    const bottom = at(mirror(sy - 1), x);
    const label = pair(top, bottom);
    trees.push({ clause: i, cols, label, top, bottom, splits: [topSplit, bottomSplit], corridors });
  });

  // 詰め物：通路のマス2つごとに、平行に並ぶ2マスの組を置く
  const neighbors = (c: number) => [c - W, c + W, c - 1, c + 1];
  const freeNeighbors = (c: number) => neighbors(c).filter((d) => lab[d] === 0);
  const allCorridors = [...arcs.flat(), ...trees.flatMap((t) => (t.corridors ? t.corridors.flat() : []))];
  for (const cor of allCorridors) {
    for (let i = 0; i < cor.cells.length; i += 2) {
      const ca = cor.cells[i];
      const cb = cor.cells[i + 1];
      const along = cb - ca;
      // 3マス先に別の通路があれば、その側に置く（間の2列が両方の詰め物になる）
      const facing = (s: number) => (lab[ca + 3 * s] === 0 || lab[cb + 3 * s] === 0 ? 0 : 1);
      const sides = (Math.abs(along) === 1 ? [-W, W] : [-1, 1]).sort((p, q) => facing(p) - facing(q));
      const side = sides.find((s) => {
        const a = ca + s;
        const b = cb + s;
        return lab[a] === -1 && lab[b] === -1 && freeNeighbors(a).join() === `${ca}` && freeNeighbors(b).join() === `${cb}`;
      });
      if (side === undefined) throw new Error('numberlink layout: no room for a filler');
      cor.fillers.push({ label: pair(ca + side, cb + side), a: ca + side, b: cb + side });
    }
  }

  const inCorridor = new Uint8Array(N);
  for (const cor of allCorridors) for (const c of cor.cells) inCorridor[c] = 1;
  const walls = fillWalls(lab, W, H, pair, inCorridor);
  const cells = Array.from({ length: H }, (_, y) => Array.from(lab.subarray(y * W, (y + 1) * W)));

  return { instance: { rows: H, cols: W, cells }, numVars: nv, columns, gadgets, links, arcs, trees, walls, trivial: false };
}

/**
 * 残りのマスを壁の組で埋める。空きマスに接するマスどうしは組にしない（組の一方が必ず空きマスに接しないようにする）。
 * 二部グラフの完全マッチングを増加路で求める。
 */
function fillWalls(lab: Int32Array, W: number, H: number, pair: (a: number, b: number) => number, inCorridor: Uint8Array): Wall[] {
  const N = W * H;
  const open = (c: number) => lab[c] === -1;
  const exposed = new Uint8Array(N);
  for (let c = 0; c < N; c++) {
    if (!open(c)) continue;
    const y = Math.floor(c / W);
    const x = c % W;
    if ((y > 0 && lab[c - W] === 0) || (y < H - 1 && lab[c + W] === 0) || (x > 0 && lab[c - 1] === 0) || (x < W - 1 && lab[c + 1] === 0))
      exposed[c] = 1;
  }
  // 空きマスに接する2マスを組にしてよいのは、通路の隣り合う2マスに接するときだけ（通路の角の内側など）。
  // 回り込んでも同じ通路のマスを埋めるだけで、詰め物と同じ働きになる
  const freeNbs = (c: number) => [c - W, c + W, c - 1, c + 1].filter((d) => lab[d] === 0);
  const detour = (c: number, d: number) => {
    const fc = freeNbs(c);
    const fd = freeNbs(d);
    if (![...fc, ...fd].every((e) => inCorridor[e])) return false;
    return fc.some((p) => fd.some((q) => Math.abs(p - q) === 1 || Math.abs(p - q) === W));
  };
  const nbs = (c: number): number[] => {
    const y = Math.floor(c / W);
    const x = c % W;
    const out: number[] = [];
    if (x < W - 1) out.push(c + 1);
    if (y < H - 1) out.push(c + W);
    if (x > 0) out.push(c - 1);
    if (y > 0) out.push(c - W);
    return out.filter((d) => open(d) && (!(exposed[c] && exposed[d]) || detour(c, d))).sort((d, e) => exposed[d] - exposed[e]);
  };
  const match = new Int32Array(N).fill(-1);
  for (let c = 0; c < N; c++) {
    if (!open(c) || match[c] >= 0) continue;
    const d = nbs(c).find((e) => match[e] < 0);
    if (d !== undefined) {
      match[c] = d;
      match[d] = c;
    }
  }
  // 増加路：黒マス（y + x が偶数）から交互にたどる
  const stamp = new Int32Array(N);
  let round = 0;
  const augment = (start: number): boolean => {
    round++;
    const stack: { u: number; next: number[]; i: number }[] = [{ u: start, next: nbs(start), i: 0 }];
    const parent = new Map<number, number>();
    stamp[start] = round;
    while (stack.length) {
      const top = stack[stack.length - 1];
      if (top.i >= top.next.length) {
        stack.pop();
        continue;
      }
      const v = top.next[top.i++];
      if (stamp[v] === round) continue;
      stamp[v] = round;
      parent.set(v, top.u);
      const w = match[v];
      if (w < 0) {
        // 増加路を反転する
        let x = v;
        for (;;) {
          const u = parent.get(x) as number;
          const prev = match[u];
          match[u] = x;
          match[x] = u;
          if (u === start) return true;
          x = prev;
        }
      }
      if (stamp[w] === round) continue;
      stamp[w] = round;
      stack.push({ u: w, next: nbs(w), i: 0 });
    }
    return false;
  };
  for (let c = 0; c < N; c++) {
    if (!open(c) || match[c] >= 0) continue;
    const y = Math.floor(c / W);
    if ((y + (c % W)) % 2 !== 0) continue;
    augment(c);
  }
  // 組にならなかったマス x は、隣の壁の組 (v, w) と合わせて「x・v・w」の3マスにする。真ん中の v を空きマスにすると、
  // v のまわりは数字だけなので、x と w の線が v を通るしかない（v は空きマスに接しないものを選ぶ）。
  // x の隣にそういう組がなければ、組を付け替えて（交互にたどる道を反転して）組にならないマスを動かしてから作る
  const trominoes: Wall[] = [];
  const middle = new Uint8Array(N);
  const middleFor = (x: number) =>
    [x - W, x + W, x - 1, x + 1].find(
      (m) => open(m) && match[m] >= 0 && !exposed[m] && [m - W, m + W, m - 1, m + 1].every((e) => lab[e] !== 0 && !middle[e]),
    );
  for (let u = 0; u < N; u++) {
    if (!open(u) || match[u] !== -1) continue;
    const from = new Map<number, number>([[u, -1]]);
    const queue = [u];
    let found = -1;
    for (let i = 0; i < queue.length && found < 0; i++) {
      const x = queue[i];
      if (middleFor(x) !== undefined) found = x;
      else
        for (const v of nbs(x)) {
          const w = match[v];
          if (w < 0 || from.has(w)) continue;
          from.set(w, x);
          queue.push(w);
        }
    }
    if (found < 0) throw new Error(`numberlink layout: walls do not fit at row ${Math.floor(u / W)}, column ${u % W}`);
    // 道を反転：道の各マス x について、ひとつ前のマス p を x の元の相手と組にする
    const chain: number[] = [];
    for (let x = found; x !== -1; x = from.get(x) as number) chain.push(x);
    const partners = chain.map((x) => match[x]);
    for (let i = 0; i + 1 < chain.length; i++) {
      match[chain[i + 1]] = partners[i];
      match[partners[i]] = chain[i + 1];
    }
    match[found] = -1;
    const v = middleFor(found) as number;
    const w = match[v];
    middle[v] = 1;
    match[found] = match[v] = match[w] = -2;
    trominoes.push({ label: 0, path: [found, v, w] });
  }
  const walls: Wall[] = [];
  for (let c = 0; c < N; c++) {
    if (!open(c) || match[c] < c) continue;
    walls.push({ label: 0, path: [c, match[c]] });
  }
  for (const t of trominoes) {
    const [a, m, b] = t.path;
    t.label = pair(a, b);
    lab[m] = 0;
  }
  for (const w of walls) w.label = pair(w.path[0], w.path[1]);
  return [...trominoes, ...walls];
}

// ---------- 解の組み立て ----------

const local = (p: Placed, h: number, W: number) => ([y, x]: [number, number]) =>
  (p.flip ? p.y0 + h - 1 - y : p.y0 + y) * W + p.x0 + x;

/** 割り当てから盤面の解を組み立てる。どの節も満たされないと null */
export function assemble(board: NumberlinkBoard, f: Cnf, assignment: readonly boolean[]): NumberlinkCertificate | null {
  const { instance, gadgets, links, arcs, trees, walls, columns } = board;
  const W = instance.cols;
  const K = Math.max(0, ...instance.cells.flat());
  const paths: number[][] = new Array(K);
  const L = columns.length;
  // 節ごとに真のリテラルを1つ選ぶ
  const chosen = new Map<number, number>(); // 列 k → 節を通す
  const choice: number[] = [];
  for (const t of trees) {
    const e = f.clauses[t.clause].findIndex((lit) => assignment[Math.abs(lit) - 1] === lit > 0);
    if (e < 0) return null;
    choice[t.clause] = e;
    chosen.set(t.cols[e], t.clause);
  }
  const usedCorridors = new Set<Corridor>();
  const sols: LocalSolution[][] = gadgets.map((row, r) =>
    row.map((g, k) => {
      const sol = solveGadget(g.block, assignment[r] ? ROW_TRUE : ROW_FALSE, chosen.has(k));
      if (!sol) throw new Error('numberlink: a crossing gadget has no local solution');
      const m = local(g, GADGET_H, W);
      sol.pairs.forEach((p, i) => (paths[g.labels[i] - 1] = p.path.map(m)));
      return sol;
    }),
  );
  const gm = (r: number, k: number) => local(gadgets[r][k], GADGET_H, W);
  gadgets.forEach((row, r) => {
    const arc = arcs[r][assignment[r] ? 1 : 0];
    usedCorridors.add(arc);
    row.forEach((_, k) => {
      const next = (k + 1) % L;
      paths[links[r][k] - 1] = [
        ...(sols[r][k].three as YX[]).map(gm(r, k)),
        ...(next === 0 ? arc.cells : []),
        ...[...(sols[r][next].one as YX[])].reverse().map(gm(r, next)),
      ];
    });
  });
  for (const t of trees) {
    const e = choice[t.clause];
    const column = gadgets.flatMap((_, r) => (sols[r][t.cols[e]].main as YX[]).map(gm(r, t.cols[e])));
    if (!t.splits || !t.corridors) {
      paths[t.label - 1] = [t.top, ...column, t.bottom];
      continue;
    }
    const ways = t.cols.length as 2 | 3;
    const split = solveSplit(ways, e);
    if (!split) throw new Error('numberlink: a split has no local solution');
    const [top, bottom] = t.splits;
    const mt = local(top, SPLIT_ROWS, W);
    const mb = local(bottom, SPLIT_ROWS, W);
    split.pairs.forEach((p, i) => {
      paths[top.labels[i] - 1] = p.path.map(mt);
      paths[bottom.labels[i] - 1] = p.path.map(mb);
    });
    usedCorridors.add(t.corridors[0][e]);
    usedCorridors.add(t.corridors[1][e]);
    paths[t.label - 1] = [
      t.top,
      ...(split.main as YX[]).map(mt),
      ...t.corridors[0][e].cells,
      ...column,
      ...[...t.corridors[1][e].cells].reverse(),
      ...[...(split.main as YX[])].reverse().map(mb),
      t.bottom,
    ];
  }
  const allCorridors = [...arcs.flat(), ...trees.flatMap((t) => (t.corridors ? t.corridors.flat() : []))];
  for (const cor of allCorridors) {
    const used = usedCorridors.has(cor);
    cor.fillers.forEach(({ label, a, b }, i) => {
      paths[label - 1] = used ? [a, b] : [a, cor.cells[2 * i], cor.cells[2 * i + 1], b];
    });
  }
  for (const w of walls) paths[w.label - 1] = w.path;
  return { paths };
}

/** 盤面の解から割り当てを読む：変数の輪が回り道の真の通路を通れば真 */
export function readAssignment(board: NumberlinkBoard, cert: NumberlinkCertificate): boolean[] {
  return Array.from({ length: board.numVars }, (_, r) => {
    if (board.trivial) return false;
    const label = board.links[r][board.columns.length - 1];
    const path = cert.paths[label - 1] ?? [];
    return path.includes(board.arcs[r][1].cells[0]);
  });
}
