/**
 * カックロの部品（Susukita–Teruyama 2026, Figure 11–13）。
 *
 * 部品は「白マスの集まり」と「部品の中で完結する列（横または縦に続く白マス）と、その和」で表す。
 * 黒マスとヒントの数字は、盤面を組み立てたあとで列の前のマスに置く（盤面.ts）。
 * カックロの決まり（列の和と、列の中で数字が重ならないこと）は向きによらないので、
 * 部品は回転・裏返ししてもよい（ヒントは置き直す）。
 *
 * 端子：ほかの部品と共有するマス。部品の中の列（向き i）と、部品の外へ開いた向き e を持つ。
 * 端子のマスは、この部品の中の列（i の向きに伸びる）と、相手の部品の列（e の向きに伸びる）の2つに属する。
 * 2つの部品は、一方の端子 (i, e) と他方の端子 (e, i) を同じマスに重ねてつなぐ。
 *
 * 数字の意味（論文の5.1節）：辺の状態を端子の数字で表す。1 = 使わない辺、
 * 2 = 赤（V1）から黄（V2）へ向きをつけて使う辺、3 = 黄から赤へ使う辺。
 */

export type Dir = 'N' | 'E' | 'S' | 'W';
export type Cell = readonly [number, number];

export interface Run {
  cells: Cell[];
  sum: number;
}

export interface Terminal {
  r: number;
  c: number;
  /** 部品の中の列が伸びる向き */
  i: Dir;
  /** 部品の外へ開いた向き（相手の部品の列が伸びる向き） */
  e: Dir;
}

export interface Piece {
  cells: Cell[];
  runs: Run[];
  terms: Terminal[];
}

export const STEP: Record<Dir, Cell> = { N: [-1, 0], S: [1, 0], E: [0, 1], W: [0, -1] };

const run = (sum: number, ...cells: Cell[]): Run => ({ sum, cells });

/** 列の和の付け替え（論文：入る辺と出る辺の頂点の部品、黄→赤の辺の部品は、ヒントの 3 と 4 を入れ替えて作る） */
export function swapSums(p: Piece, map: Record<number, number>): Piece {
  return { ...p, runs: p.runs.map((r) => ({ cells: r.cells, sum: map[r.sum] ?? r.sum })) };
}

// ---- 頂点の部品（Figure 11）。どれも左下の端子（terms[1]）が、向きのある辺の端子（茎） ----

/**
 * 赤の頂点（V1）・入る辺つき（Figure 11a）。3つの端子の数字は 1, 2, 3 を1つずつ。
 * 左下の端子は {1, 3}（使わない／黄から入る）。
 */
export const RED_IN: Piece = {
  cells: [
    [1, 2],
    [2, 2],
    [2, 3],
    [3, 1],
    [3, 2],
    [3, 3],
    [4, 1],
    [4, 3],
  ],
  runs: [
    run(4, [2, 2], [2, 3]),
    run(6, [3, 1], [3, 2], [3, 3]),
    run(6, [1, 2], [2, 2], [3, 2]),
    run(6, [2, 3], [3, 3], [4, 3]),
    run(4, [3, 1], [4, 1]),
  ],
  terms: [
    { r: 1, c: 2, i: 'S', e: 'W' },
    { r: 4, c: 1, i: 'N', e: 'W' },
    { r: 4, c: 3, i: 'N', e: 'E' },
  ],
};
/** 赤の頂点・出る辺つき：ヒントの 4 を 3 にする。左下の端子は {1, 2} */
export const RED_OUT: Piece = swapSums(RED_IN, { 4: 3 });

/**
 * 黄の頂点（V2）・入る辺つき（Figure 11b）。左下の端子は {1, 2}（使わない／赤から入る）。
 */
export const YELLOW_IN: Piece = {
  cells: [
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 2],
    [2, 3],
    [2, 4],
    [3, 1],
    [3, 2],
  ],
  runs: [
    run(6, [1, 1], [1, 2], [1, 3]),
    run(6, [2, 2], [2, 3], [2, 4]),
    run(3, [3, 1], [3, 2]),
    run(6, [1, 2], [2, 2], [3, 2]),
    run(3, [1, 3], [2, 3]),
  ],
  terms: [
    { r: 1, c: 1, i: 'E', e: 'N' },
    { r: 3, c: 1, i: 'E', e: 'S' },
    { r: 2, c: 4, i: 'W', e: 'S' },
  ],
};
/** 黄の頂点・出る辺つき：ヒントの 3 を 4 にする。左下の端子は {1, 3} */
export const YELLOW_OUT: Piece = swapSums(YELLOW_IN, { 3: 4 });

// ---- 向きのある辺の部品（Figure 12）。赤→黄は和 3（端子は {1, 2}）、黄→赤は 3 と 4 を入れ替える ----

/** まっすぐな部品（Figure 12a を k 段に伸ばしたもの）。端子 (0,0) から (k,k) へ、和 s の2マスの列が交互に続く */
export function dirStraight(k: number, s: number): Piece {
  const cells: Cell[] = [];
  const runs: Run[] = [];
  for (let j = 0; j < k; j++) {
    cells.push([j, j], [j, j + 1]);
    runs.push(run(s, [j, j], [j, j + 1]), run(s, [j, j + 1], [j + 1, j + 1]));
  }
  cells.push([k, k]);
  return {
    cells,
    runs,
    terms: [
      { r: 0, c: 0, i: 'E', e: 'N' },
      { r: k, c: k, i: 'N', e: 'E' },
    ],
  };
}

/** 曲がり角（Figure 12b） */
export const DIR_TURN: Piece = {
  cells: [
    [1, 2],
    [1, 3],
    [2, 2],
    [2, 3],
    [2, 4],
    [3, 1],
    [3, 2],
    [3, 4],
  ],
  runs: [
    run(3, [1, 2], [1, 3]),
    run(6, [2, 2], [2, 3], [2, 4]),
    run(3, [3, 1], [3, 2]),
    run(6, [1, 2], [2, 2], [3, 2]),
    run(3, [1, 3], [2, 3]),
    run(3, [2, 4], [3, 4]),
  ],
  terms: [
    { r: 3, c: 1, i: 'E', e: 'S' },
    { r: 3, c: 4, i: 'N', e: 'E' },
  ],
};

/** 端子の位置の偶奇を変える部品（Figure 12c） */
export const DIR_PARITY: Piece = {
  cells: [
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 2],
    [2, 3],
    [2, 4],
    [3, 4],
  ],
  runs: [
    run(6, [1, 1], [1, 2], [1, 3]),
    run(6, [2, 2], [2, 3], [2, 4]),
    run(4, [1, 2], [2, 2]),
    run(5, [1, 3], [2, 3]),
    run(3, [2, 4], [3, 4]),
  ],
  terms: [
    { r: 1, c: 1, i: 'E', e: 'N' },
    { r: 3, c: 4, i: 'N', e: 'E' },
  ],
};

// ---- 向きのない辺の部品（Figure 13）。端子は {1, 2, 3} のどれでも、両端で同じ ----

/**
 * まっすぐな部品（Figure 13a）。k > 0 のときは、論文のとおり「向きのある辺のまっすぐな部品と同じ形の所」
 * （右上と左下の2か所の階段）を k 段ずつ伸ばし、右下の部分を (k, k) だけずらす。
 */
export function undStraight(k: number): Piece {
  const fixed: Cell[] = [
    [1, 2],
    [1, 3],
    [1, 4],
    [2, 3],
    [2, 4],
    [2, 5],
    [3, 1],
    [3, 2],
    [3, 3],
    [4, 1],
    [4, 2],
    [5, 2],
  ];
  const moved: Cell[] = [
    [3, 6],
    [4, 6],
    [4, 7],
    [5, 5],
    [5, 6],
    [5, 7],
    [6, 3],
    [6, 4],
    [6, 5],
    [6, 7],
    [7, 4],
    [7, 5],
  ];
  const m = (rc: Cell): Cell => [rc[0] + k, rc[1] + k];
  const runs: Run[] = [
    run(6, [1, 2], [1, 3], [1, 4]),
    run(6, [2, 3], [2, 4], [2, 5]),
    run(6, [3, 1], [3, 2], [3, 3]),
    run(4, [4, 1], [4, 2]),
    run(4, [3, 1], [4, 1]),
    run(6, [3, 2], [4, 2], [5, 2]),
    run(6, [1, 3], [2, 3], [3, 3]),
    run(4, [1, 4], [2, 4]),
    run(4, m([4, 6]), m([4, 7])),
    run(6, m([5, 5]), m([5, 6]), m([5, 7])),
    run(6, m([6, 3]), m([6, 4]), m([6, 5])),
    run(4, m([7, 4]), m([7, 5])),
    run(4, m([6, 4]), m([7, 4])),
    run(6, m([5, 5]), m([6, 5]), m([7, 5])),
    run(6, m([3, 6]), m([4, 6]), m([5, 6])),
    run(6, m([4, 7]), m([5, 7]), m([6, 7])),
  ];
  const cells: Cell[] = [...fixed, ...moved.map(m)];
  // 右上の階段（和 3）：(2,5) から (3+k, 6+k) まで
  for (let j = 0; j <= k; j++) {
    cells.push([3 + j, 5 + j]);
    runs.push(run(3, [2 + j, 5 + j], [3 + j, 5 + j]), run(3, [3 + j, 5 + j], [3 + j, 6 + j]));
    if (j < k) cells.push([3 + j, 6 + j]);
  }
  // 左下の階段（和 4）：(5,2) から (6+k, 3+k) まで
  for (let j = 0; j <= k; j++) {
    cells.push([5 + j, 3 + j]);
    runs.push(run(4, [5 + j, 2 + j], [5 + j, 3 + j]), run(4, [5 + j, 3 + j], [6 + j, 3 + j]));
    if (j < k) cells.push([6 + j, 3 + j]);
  }
  return {
    cells,
    runs,
    terms: [
      { r: 1, c: 2, i: 'E', e: 'N' },
      { r: 6 + k, c: 7 + k, i: 'N', e: 'E' },
    ],
  };
}

/** 曲がり角（Figure 13b） */
export const UND_TURN: Piece = {
  cells: [
    [1, 4],
    [1, 5],
    [2, 4],
    [2, 5],
    [2, 6],
    [3, 2],
    [3, 3],
    [3, 4],
    [3, 6],
    [3, 7],
    [4, 1],
    [4, 2],
    [4, 3],
    [4, 7],
    [4, 8],
    [5, 3],
    [5, 4],
    [5, 6],
    [5, 7],
    [5, 8],
    [6, 4],
    [6, 5],
    [6, 6],
    [6, 8],
    [7, 5],
    [7, 6],
  ],
  runs: [
    run(3, [1, 4], [1, 5]),
    run(6, [2, 4], [2, 5], [2, 6]),
    run(6, [3, 2], [3, 3], [3, 4]),
    run(3, [3, 6], [3, 7]),
    run(6, [4, 1], [4, 2], [4, 3]),
    run(4, [4, 7], [4, 8]),
    run(4, [5, 3], [5, 4]),
    run(6, [5, 6], [5, 7], [5, 8]),
    run(6, [6, 4], [6, 5], [6, 6]),
    run(4, [7, 5], [7, 6]),
    run(4, [3, 2], [4, 2]),
    run(6, [3, 3], [4, 3], [5, 3]),
    run(6, [1, 4], [2, 4], [3, 4]),
    run(4, [5, 4], [6, 4]),
    run(3, [1, 5], [2, 5]),
    run(4, [6, 5], [7, 5]),
    run(3, [2, 6], [3, 6]),
    run(6, [5, 6], [6, 6], [7, 6]),
    run(6, [3, 7], [4, 7], [5, 7]),
    run(6, [4, 8], [5, 8], [6, 8]),
  ],
  terms: [
    { r: 4, c: 1, i: 'E', e: 'S' },
    { r: 6, c: 8, i: 'N', e: 'E' },
  ],
};

// ---- 回転・裏返し ----

/** 8通りの対称：(r, c) → (a·r + b·c, c'·r + d·c) */
export type Sym = readonly [number, number, number, number];
export const SYMS: readonly Sym[] = [
  [1, 0, 0, 1],
  [0, -1, 1, 0],
  [-1, 0, 0, -1],
  [0, 1, -1, 0],
  [1, 0, 0, -1],
  [-1, 0, 0, 1],
  [0, 1, 1, 0],
  [0, -1, -1, 0],
];

const DIRS: Dir[] = ['N', 'E', 'S', 'W'];
export const applySym = (s: Sym, [r, c]: Cell): Cell => [s[0] * r + s[1] * c, s[2] * r + s[3] * c];
export function symDir(s: Sym, d: Dir): Dir {
  const [r, c] = applySym(s, STEP[d]);
  return DIRS.find((x) => STEP[x][0] === r && STEP[x][1] === c) as Dir;
}

/** 対称 s で写し、(dr, dc) だけずらす */
export function place(p: Piece, s: Sym, dr: number, dc: number): Piece {
  const t = (rc: Cell): Cell => {
    const [r, c] = applySym(s, rc);
    return [r + dr, c + dc];
  };
  return {
    cells: p.cells.map(t),
    runs: p.runs.map((x) => ({ sum: x.sum, cells: x.cells.map(t) })),
    terms: p.terms.map((x) => {
      const [r, c] = t([x.r, x.c]);
      return { r, c, i: symDir(s, x.i), e: symDir(s, x.e) };
    }),
  };
}
