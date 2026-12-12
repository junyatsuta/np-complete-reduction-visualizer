import type { ElementRef, ReductionDef } from '../../types';
import { eRef, vRef } from '../../shared/graph';
import { cellRef, type FilledGrid, type GridCells } from '../../shared/grid';
import { isUniform, nonUniformVertices, type TrianglePartition, type TripartiteGraph } from '../../problems/tripartite-triangle-partition';
import type { LatinSquareInstance } from '../../problems/latin-square-completion';
import { step } from '../helpers';

/** グループ 0（A）の頂点 → 行、グループ 1（B）→ 列、グループ 2（C）→ 数字 */
interface Roles {
  rows: string[];
  cols: string[];
  syms: string[];
}

const rolesOf = (g: TripartiteGraph): Roles => ({
  rows: g.vertices.filter((v) => g.part[v] === 0),
  cols: g.vertices.filter((v) => g.part[v] === 1),
  syms: g.vertices.filter((v) => g.part[v] === 2),
});

/** 均一でないとき（三角形に分けられない）に出す、埋められない 2×2 の方陣 */
export const STUCK_SQUARE: GridCells = [
  [1, null],
  [null, 2],
];

/**
 * 二部グラフの割り当て（左 → 右）を、mustRight の右頂点をすべて使うように探す。
 * まず mustRight から増加路を探し、次に左の頂点から増加路を探す。
 * どちらの増加路も、すでに割り当てた頂点を外さない（Hoffman–Kuhn の定理の構成）。
 */
export function matchCovering(left: number, right: number, allowed: (i: number, k: number) => boolean, mustRight: number[]): number[] | null {
  const matchL = new Array<number>(left).fill(-1);
  const matchR = new Array<number>(right).fill(-1);
  const fromRight = (k: number, seen: Set<number>): boolean => {
    for (let i = 0; i < left; i++) {
      if (!allowed(i, k) || seen.has(i)) continue;
      seen.add(i);
      if (matchL[i] === -1 || fromRight(matchL[i], seen)) {
        matchL[i] = k;
        matchR[k] = i;
        return true;
      }
    }
    return false;
  };
  const fromLeft = (i: number, seen: Set<number>): boolean => {
    for (let k = 0; k < right; k++) {
      if (!allowed(i, k) || seen.has(k)) continue;
      seen.add(k);
      if (matchR[k] === -1 || fromLeft(matchR[k], seen)) {
        matchL[i] = k;
        matchR[k] = i;
        return true;
      }
    }
    return false;
  };
  for (const k of mustRight) if (matchR[k] === -1 && !fromRight(k, new Set())) return null;
  for (let i = 0; i < left; i++) if (matchL[i] === -1 && !fromLeft(i, new Set())) return null;
  return matchL;
}

/**
 * Colbourn の Latin framework を作る。頂点数 n のグラフから、位数 2n の部分ラテン方陣。
 * 数字は 1 始まり。空きマスは「行の頂点と列の頂点を結ぶ辺」の位置だけ。
 */
export function latinFramework(g: TripartiteGraph): GridCells {
  const n = g.vertices.length;
  const t = 2 * n;
  const { rows, cols, syms } = rolesOf(g);
  const has = new Set(g.edges.flatMap(([u, v]) => [`${u}\u0000${v}`, `${v}\u0000${u}`]));
  const edge = (u: string | undefined, v: string | undefined) => u !== undefined && v !== undefined && has.has(`${u}\u0000${v}`);
  // 数字 k（0 始まり）を置いてはいけない行・列（その数字の頂点と辺で結ばれている）
  const rowBans = (i: number, k: number) => edge(rows[i], syms[k]);
  const colBans = (j: number, k: number) => edge(cols[j], syms[k]);
  const symDeg = (k: number) => (syms[k] === undefined ? 0 : g.edges.filter(([u, v]) => u === syms[k] || v === syms[k]).length);

  // Lemma 3.1：n×n。辺 (rᵢ, cⱼ) のマスは空け、それ以外は n+1..2n を巡回して埋める
  const L: (number | null)[][] = Array.from({ length: t }, () => new Array<number | null>(t).fill(null));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) L[i][j] = edge(rows[i], cols[j]) ? null : 1 + n + ((i + j) % n);

  // Lemma 3.2：列を1本ずつ足す。R(k) = 方陣の中の k の個数 + (eₖ の次数)/2
  for (let s = n; s < t; s++) {
    const count = new Array<number>(t).fill(0);
    for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) if (L[i][j] !== null) count[(L[i][j] as number) - 1]++;
    const critical: number[] = [];
    for (let k = 0; k < t; k++) if (count[k] + symDeg(k) / 2 === n + s - t) critical.push(k);
    const inRow = (i: number, k: number) => L[i].slice(0, s).includes(k + 1);
    const m = matchCovering(n, t, (i, k) => !inRow(i, k) && !rowBans(i, k), critical);
    if (!m) throw new Error('no system of distinct representatives (the graph must be uniform)');
    for (let i = 0; i < n; i++) L[i][s] = m[i] + 1;
  }

  // Lemma 3.3：行を1本ずつ足す（各列に足りない数字の、相異なる代表系）
  for (let r = n; r < t; r++) {
    const inCol = (j: number, k: number) => L.slice(0, r).some((row) => row[j] === k + 1);
    const m = matchCovering(t, t, (j, k) => !inCol(j, k) && !colBans(j, k), []);
    if (!m) throw new Error('no system of distinct representatives (the graph must be uniform)');
    for (let j = 0; j < t; j++) L[r][j] = m[j] + 1;
  }
  return L;
}

export const tripartiteTrianglePartitionToLatinSquare: ReductionDef<TripartiteGraph, TrianglePartition, LatinSquareInstance, FilledGrid> = {
  id: 'tripartite-triangle-partition-to-latin-square-completion',
  from: 'tripartite-triangle-partition',
  to: 'latin-square-completion',
  name: { ja: '三部グラフの三角形分割 → ラテン方陣補完', en: 'Tripartite Triangle Partition → Latin Square Completion' },
  summary: {
    ja: '3つのグループ A・B・C を「行・列・数字」と読む。辺 (行, 列) の位置を空きマスにし、行・列に足りない数字が辺と一致するように、残りのマスを相異なる代表系で埋める。',
    en: 'Read the three groups as rows, columns and symbols. Leave the cells of row–column edges empty, and fill the rest with systems of distinct representatives so that the symbols each row and column lacks match the edges.',
  },
  blowup: { ja: '頂点 n 個から位数 2n の方陣（マス 4n²）', en: 'n vertices give a square of order 2n (4n² cells)' },
  references: [
    {
      authors: 'Charles J. Colbourn',
      title: 'The complexity of completing partial Latin squares',
      year: 1984,
      venue: 'Discrete Applied Mathematics 8(1), pp. 25–30',
      locator: '§3 Lemma 3.1–3.3, Theorem 3.4–3.5',
    },
    {
      authors: 'H. J. Ryser',
      title: 'A combinatorial theorem with application to Latin rectangles',
      year: 1951,
      venue: 'Proceedings of the American Mathematical Society 2, pp. 550–552',
    },
  ],
  reduce(g) {
    const n = g.vertices.length;
    const { rows, cols } = rolesOf(g);
    if (!isUniform(g)) {
      const cells = STUCK_SQUARE.map((r) => [...r]);
      const bad = nonUniformVertices(g);
      return {
        instance: { order: 2, cells },
        trace: [
          step(
            { ja: '均一でないので、埋められない方陣を出す', en: 'Not uniform, so output a square that cannot be completed' },
            {
              ja: '三角形に分けられるなら、どの頂点も「ほかの2つのグループへ同じ数の辺」を出しているはずです（どの三角形も、ほかの2グループに1本ずつ辺を使うため）。この条件を破る頂点があるので答えは「いいえ」です。同じ答えになる、埋められない 2×2 の方陣を出します。',
              en: 'If the edges split into triangles, every vertex sends equally many edges to each of the other two groups (each triangle uses one edge to each). Some vertex breaks this, so the answer is no. Output a 2×2 square that also cannot be completed.',
            },
            bad.map(vRef),
            [cellRef(0, 0), cellRef(0, 1), cellRef(1, 0), cellRef(1, 1)],
          ),
        ],
      };
    }
    if (n === 0) {
      // 辺のないグラフは何もせずに分けられる。埋まった 1×1 の方陣を出す
      return {
        instance: { order: 1, cells: [[1]] },
        trace: [
          step(
            { ja: '頂点がないので、埋まった方陣を出す', en: 'No vertices: output a completed square' },
            { ja: '分ける辺がないので答えは「はい」です。すでに埋まった 1×1 の方陣を出します。', en: 'There are no edges to split, so the answer is yes. Output a 1×1 square that is already complete.' },
            [],
            [cellRef(0, 0)],
          ),
        ],
      };
    }
    const cells = latinFramework(g);
    const t = 2 * n;
    const cellsIn = (r0: number, r1: number, c0: number, c1: number): ElementRef[] => {
      const out: ElementRef[] = [];
      for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) out.push(cellRef(r, c));
      return out;
    };
    const role = (a: number, b: number) => g.edges.filter(([u, v]) => (g.part[u] === a && g.part[v] === b) || (g.part[u] === b && g.part[v] === a));
    const blanks: ElementRef[] = [];
    cells.forEach((row, r) => row.forEach((v, c) => v === null && blanks.push(cellRef(r, c))));
    return {
      instance: { order: t, cells },
      trace: [
        step(
          { ja: '行・列を頂点に対応させ、最初の n×n を作る', en: 'Match rows and columns to vertices; build the first n×n' },
          {
            ja: `頂点は ${n} 個なので、位数 ${t} の方陣を作ります。グループ A の頂点を上から順に行、グループ B の頂点を左から順に列、グループ C の頂点を数字 1, 2, … と読みます（a1 → 1 行目、b1 → 1 列目、c1 → 数字 1）。行の頂点と列の頂点が辺で結ばれていればそのマスを空け、それ以外は数字 ${n + 1}〜${t} を1つずつずらして埋めます（Lemma 3.1）。`,
            en: `There are ${n} vertices, so build a square of order ${t}. Read group-A vertices as rows (top to bottom), group-B vertices as columns (left to right) and group-C vertices as the symbols 1, 2, … (a1 → row 1, b1 → column 1, c1 → symbol 1). Leave a cell empty when its row and column vertices are joined; fill the others cyclically with ${n + 1}…${t} (Lemma 3.1).`,
          },
          [...rows.map(vRef), ...cols.map(vRef), ...role(0, 1).map(([u, v]) => eRef(u, v))],
          cellsIn(0, n, 0, n),
        ),
        step(
          { ja: '列を1本ずつ足す', en: 'Add columns one at a time' },
          {
            ja: '各行について「まだ使っていない数字で、行の頂点と辺で結ばれていない数字」を候補にし、行ごとに違う数字を選んで新しい列にします（相異なる代表系。二部グラフのマッチングで求まる）。ほかの数字が置けなくならないよう、残りの置き場所が足りない数字は必ず選びます（Lemma 3.2、Ryser の方法）。行の頂点と辺で結ばれた数字は、その行には最後まで現れません。',
            en: 'For each row, the candidates are symbols not yet used and not joined to the row vertex. Pick a different one for every row to form a new column (a system of distinct representatives, found by bipartite matching). Symbols that are running out of room are always included (Lemma 3.2, after Ryser). A symbol joined to a row vertex never appears in that row.',
          },
          role(0, 2).map(([u, v]) => eRef(u, v)),
          cellsIn(0, n, n, t),
        ),
        step(
          { ja: '行を1本ずつ足して、位数 2n にする', en: 'Add rows to reach order 2n' },
          {
            ja: '同じように、各列に足りない数字（列の頂点と辺で結ばれた数字を除く）から列ごとに違う数字を選び、行を足していきます（Lemma 3.3、M. Hall の定理）。列の頂点と辺で結ばれた数字は、その列には現れません。',
            en: 'Likewise, add rows by choosing, for every column, a different symbol it still lacks, excluding symbols joined to the column vertex (Lemma 3.3, M. Hall’s theorem). A symbol joined to a column vertex never appears in that column.',
          },
          role(1, 2).map(([u, v]) => eRef(u, v)),
          cellsIn(n, t, 0, t),
        ),
        step(
          { ja: '空きマスを埋めることが、三角形を選ぶことになる', en: 'Filling a blank is choosing a triangle' },
          {
            ja: 'できた方陣では「空きマス (i, j)」「行 i に足りない数字 k」「列 j に足りない数字 k」が、それぞれ元のグラフの辺 (行ᵢ, 列ⱼ)、(行ᵢ, 数字ₖ)、(列ⱼ, 数字ₖ) とちょうど対応します。マス (i, j) に k を入れることは三角形 (行ᵢ, 列ⱼ, 数字ₖ) を選ぶことなので、方陣を埋められるのは辺を三角形に分けられるときだけです。',
            en: 'In this square, blank cells (i, j), symbols k missing from row i, and symbols k missing from column j correspond exactly to the edges (rowᵢ, colⱼ), (rowᵢ, symₖ) and (colⱼ, symₖ). Writing k into (i, j) means choosing the triangle (rowᵢ, colⱼ, symₖ), so the square can be completed exactly when the edges split into triangles.',
          },
          g.edges.map(([u, v]) => eRef(u, v)),
          blanks,
        ),
      ],
    };
  },
  liftCertificate(g, _s, sol) {
    if (!isUniform(g)) return [];
    const { rows, cols, syms } = rolesOf(g);
    const out: TrianglePartition = [];
    for (const [u, v] of g.edges) {
      const [r, c] = g.part[u] === 0 && g.part[v] === 1 ? [u, v] : g.part[u] === 1 && g.part[v] === 0 ? [v, u] : [null, null];
      if (r === null || c === null) continue;
      const k = sol[rows.indexOf(r)]?.[cols.indexOf(c)];
      out.push([r, c, syms[(k ?? 0) - 1] ?? '']);
    }
    return out;
  },
  pushCertificate(g, s, tris) {
    const { rows, cols, syms } = rolesOf(g);
    const filled = s.cells.map((row) => row.map((v) => v ?? 0));
    for (const t of tris) {
      const r = t.find((v) => g.part[v] === 0);
      const c = t.find((v) => g.part[v] === 1);
      const k = t.find((v) => g.part[v] === 2);
      if (r === undefined || c === undefined || k === undefined) continue;
      const i = rows.indexOf(r);
      const j = cols.indexOf(c);
      if (filled[i]?.[j] === 0) filled[i][j] = syms.indexOf(k) + 1;
    }
    return filled;
  },
};
