/**
 * ぬりかべの求解（テスト・デモ用）。
 * 数字のマスごとに「島の形」の候補を列挙し、次の推論で候補を絞りながら、候補の最も少ない数字から順に試す。
 * - 確定した白マス（候補すべてに共通するマス）と、その隣には、ほかの島は入れない
 * - 2×2 の黒マスを作らない：白にできる島が1つしかないブロックでは、その島の候補をブロックを含むものに絞る
 * - 黒マスはつながる：白にならないと確定したマスが、白と確定していないマスを通ってつながること
 */
import { makeBudget } from '../../errors';
import type { NurikabeCertificate, NurikabeInstance } from './index';

const MAX_OPTIONS_PER_CLUE = 5000;

/** 数字のマス s を含む大きさ k の島の候補（ほかの数字のマスもその隣も含まない） */
function islandOptions(inst: NurikabeInstance, sr: number, sc: number, k: number, tick: () => void): number[][] {
  const { rows, cols, clues } = inst;
  const idx = (r: number, c: number) => r * cols + c;
  const isClue = (r: number, c: number) => clues[r][c] !== null;
  /** 置けるマス：盤内・数字なし・自分以外の数字に隣接しない */
  const free = (r: number, c: number) => {
    if (r < 0 || c < 0 || r >= rows || c >= cols || isClue(r, c)) return false;
    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
      if (isClue(nr, nc) && !(nr === sr && nc === sc)) return false;
    }
    return true;
  };
  const start = idx(sr, sc);
  if (k === 1) return [[start]];
  const out = new Map<string, number[]>();
  const grow = (shape: number[], frontier: number[]) => {
    tick();
    if (out.size > MAX_OPTIONS_PER_CLUE) return;
    if (shape.length === k) {
      const sorted = [...shape].sort((a, b) => a - b);
      out.set(sorted.join(','), sorted);
      return;
    }
    // 重複を減らすため、frontier の先頭から順に「使う／もう使わない」を決める
    for (let i = 0; i < frontier.length; i++) {
      const cell = frontier[i];
      const r = Math.floor(cell / cols);
      const c = cell % cols;
      const next = frontier.slice(i + 1);
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (!free(nr, nc)) continue;
        const n = idx(nr, nc);
        if (!shape.includes(n) && !next.includes(n) && !frontier.slice(0, i).includes(n)) next.push(n);
      }
      grow([...shape, cell], next);
    }
  };
  const first: number[] = [];
  for (const [dr, dc] of DIRS) if (free(sr + dr, sc + dc)) first.push(idx(sr + dr, sc + dc));
  grow([start], first);
  return [...out.values()].sort((a, b) => (a.join(',') < b.join(',') ? -1 : 1));
}

const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export interface NurikabeSolveOptions {
  budget?: number;
  /** 数字のマス（行優先の番号）ごとに、島の候補を絞る条件 */
  restrict?: Map<number, (island: readonly number[]) => boolean>;
}

/** 解を1つ返す（なければ null）。手数が budget を超えたら TooLargeError */
export function solveNurikabe(inst: NurikabeInstance, options: NurikabeSolveOptions = {}): NurikabeCertificate | null {
  const { rows, cols, clues } = inst;
  const N = rows * cols;
  const tick = makeBudget(options.budget ?? 2_000_000, 'nurikabe');
  const clueCells: number[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (clues[r][c] !== null) clueCells.push(r * cols + c);
  const K = clueCells.length;
  /** 候補の島（マスの番号の配列）。島 o は数字 clueOf[o] のもの */
  const islands: number[][] = [];
  const clueOf: number[] = [];
  const initial: number[][] = [];
  clueCells.forEach((cell, k) => {
    const r = Math.floor(cell / cols);
    const c = cell % cols;
    let list = islandOptions(inst, r, c, clues[r][c] as number, tick);
    const f = options.restrict?.get(cell);
    if (f) list = list.filter(f);
    initial.push(list.map((shape) => {
      islands.push(shape);
      clueOf.push(k);
      return islands.length - 1;
    }));
  });
  const neighbours = (x: number): number[] => {
    const r = Math.floor(x / cols);
    const c = x % cols;
    const res: number[] = [];
    if (r > 0) res.push(x - cols);
    if (r + 1 < rows) res.push(x + cols);
    if (c > 0) res.push(x - 1);
    if (c + 1 < cols) res.push(x + 1);
    return res;
  };
  const NB: number[][] = Array.from({ length: N }, (_, x) => neighbours(x));
  type State = number[][]; // 数字ごとの残りの候補
  /** マス → そのマスを含む候補を持ちうる数字（重複なし） */
  const cellClues: number[][] = Array.from({ length: N }, () => []);
  initial.forEach((list, k) => {
    for (const o of list)
      for (const x of islands[o]) {
        const l = cellClues[x];
        if (l[l.length - 1] !== k) l.push(k);
      }
  });
  const blocksOf = (x: number): number[] => {
    const r = Math.floor(x / cols);
    const c = x % cols;
    const out: number[] = [];
    for (const [dr, dc] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
      const br = r + dr;
      const bc = c + dc;
      if (br >= 0 && bc >= 0 && br + 1 < rows && bc + 1 < cols) out.push(br * cols + bc);
    }
    return out;
  };

  const owner = new Int32Array(N); // 白と確定したマス → 数字（-1：未確定）
  const halo = new Int32Array(N); // 確定した白とその隣：-1 なし、k：数字 k だけ、-2：複数
  const coverN = new Int32Array(N); // そのマスを白にしうる数字の個数
  const coverSum = new Float64Array(N); // その数字の番号の和（個数が1なら、その数字）

  /** 根で1つに決まった数字の島は、探索中は変わらない（定数として持つ） */
  interface Base {
    owner: Int32Array;
    halo: Int32Array;
    coverN: Int32Array;
    coverSum: Float64Array;
    /** まだ候補が複数ある数字。null ならすべて */
    live: number[] | null;
  }
  let base: Base | null = null;

  /**
   * 推論を回す（変化のあった所だけを見直す）。矛盾したら null
   * - 確定した白とその隣に、ほかの数字の島は入れない
   * - 2×2 のブロックを白にしうる数字が1つだけなら、その数字の島はブロックを含む
   * - 黒マス（白にならないマス）は、白と確定していないマスを通ってつながる
   */
  const propagate = (state: State): State | null => {
    tick();
    const s = state.map((l) => l.slice());
    /** cnt[k]：マス → 数字 k の候補のうち、そのマスを含むものの数 */
    const cnt: (Map<number, number> | undefined)[] = new Array(K);
    if (base === null) {
      owner.fill(-1);
      halo.fill(-1);
      coverN.fill(0);
      coverSum.fill(0);
    } else {
      owner.set(base.owner);
      halo.set(base.halo);
      coverN.set(base.coverN);
      coverSum.set(base.coverSum);
    }
    const live = base?.live ?? Array.from({ length: K }, (_, k) => k);
    const clueQueue: number[] = [];
    const inClueQueue = new Uint8Array(K);
    const blockQueue: number[] = [];
    const inBlockQueue = new Uint8Array(N);
    const pushClue = (k: number) => {
      if (!inClueQueue[k]) {
        inClueQueue[k] = 1;
        clueQueue.push(k);
      }
    };
    const pushBlocks = (x: number) => {
      for (const b of blocksOf(x))
        if (!inBlockQueue[b]) {
          inBlockQueue[b] = 1;
          blockQueue.push(b);
        }
    };
    /** 数字 k の確定した白を書き込む。矛盾したら false */
    const markForced = (k: number): boolean => {
      const m = cnt[k] as Map<number, number>;
      const len = s[k].length;
      for (const [x, n] of m) {
        if (n !== len || owner[x] === k) continue;
        if (owner[x] !== -1) return false;
        owner[x] = k;
        for (const y of [x, ...NB[x]]) {
          const h = halo[y] === -1 || halo[y] === k ? k : -2;
          if (h === halo[y]) continue;
          halo[y] = h;
          for (const j of cellClues[y]) if (j !== k || h === -2) pushClue(j);
        }
      }
      return true;
    };
    /** 数字 k の候補を kept に減らす。矛盾したら false */
    const shrink = (k: number, kept: number[]): boolean => {
      if (kept.length === 0) return false;
      const keep = new Set(kept);
      const m = cnt[k] as Map<number, number>;
      for (const o of s[k]) {
        if (keep.has(o)) continue;
        for (const x of islands[o]) {
          const n = (m.get(x) ?? 0) - 1;
          if (n > 0) m.set(x, n);
          else {
            m.delete(x);
            coverN[x]--;
            coverSum[x] -= k;
            pushBlocks(x);
          }
        }
      }
      s[k] = kept;
      pushBlocks(clueCells[k]);
      return markForced(k);
    };

    for (const k of live) {
      if (s[k].length === 0) return null;
      const m = new Map<number, number>();
      for (const o of s[k]) for (const x of islands[o]) m.set(x, (m.get(x) ?? 0) + 1);
      cnt[k] = m;
      for (const x of m.keys()) {
        coverN[x]++;
        coverSum[x] += k;
      }
    }
    for (const k of live) if (!markForced(k)) return null;
    for (const k of live) pushClue(k);
    if (base === null) {
      for (let b = 0; b < N; b++) {
        const r = Math.floor(b / cols);
        if (r + 1 < rows && (b % cols) + 1 < cols) {
          inBlockQueue[b] = 1;
          blockQueue.push(b);
        }
      }
    } else for (const k of live) for (const x of (cnt[k] as Map<number, number>).keys()) pushBlocks(x);

    while (clueQueue.length > 0 || blockQueue.length > 0) {
      if (clueQueue.length > 0) {
        const k = clueQueue.pop() as number;
        inClueQueue[k] = 0;
        // 根で決まった島は、根の推論でほかの島と両立することを確かめてある
        if (cnt[k] === undefined) continue;
        const kept = s[k].filter((o) => islands[o].every((x) => halo[x] === -1 || halo[x] === k));
        if (kept.length !== s[k].length && !shrink(k, kept)) return null;
        continue;
      }
      const b = blockQueue.pop() as number;
      inBlockQueue[b] = 0;
      const cells = [b, b + 1, b + cols, b + cols + 1];
      if (cells.some((x) => owner[x] !== -1)) continue;
      let who = -1;
      for (const x of cells) {
        if (coverN[x] === 0) continue;
        const v = coverN[x] === 1 ? coverSum[x] : -2;
        if (who === -1) who = v;
        else if (who !== v) who = -2;
      }
      if (who === -1) return null; // 黒の 2×2 が確定
      if (who >= 0 && cnt[who] !== undefined) {
        const kept = s[who].filter((o) => islands[o].some((x) => cells.includes(x)));
        if (kept.length !== s[who].length && !shrink(who, kept)) return null;
      }
    }
    // 黒マスの連結：白にならないマスが、白と確定していないマスを通ってつながるか
    let start = -1;
    let blackCount = 0;
    for (let x = 0; x < N; x++)
      if (coverN[x] === 0) {
        blackCount++;
        if (start === -1) start = x;
      }
    if (start !== -1) {
      const seen = new Uint8Array(N);
      const stack = [start];
      seen[start] = 1;
      let reached = 0;
      while (stack.length) {
        const x = stack.pop() as number;
        if (coverN[x] === 0) reached++;
        for (const y of NB[x]) {
          if (seen[y] || owner[y] !== -1) continue;
          seen[y] = 1;
          stack.push(y);
        }
      }
      if (reached !== blackCount) return null;
    }
    return s;
  };

  const search = (state: State): State | null => {
    tick();
    const s = propagate(state);
    if (s === null) return null;
    let best = -1;
    for (let k = 0; k < K; k++) if (s[k].length > 1 && (best === -1 || s[k].length < s[best].length)) best = k;
    if (best === -1) return s;
    for (const o of s[best]) {
      const next = s.slice();
      next[best] = [o];
      const res = search(next);
      if (res !== null) return res;
    }
    return null;
  };

  // 根で推論し、1つに決まった島を定数にしてから探す
  const root = propagate(initial);
  if (root === null) return null;
  base = {
    owner: new Int32Array(N).fill(-1),
    halo: new Int32Array(N).fill(-1),
    coverN: new Int32Array(N),
    coverSum: new Float64Array(N),
    live: [],
  };
  for (let k = 0; k < K; k++) {
    if (root[k].length > 1) {
      (base.live as number[]).push(k);
      continue;
    }
    const cells = islands[root[k][0]];
    for (const x of cells) {
      base.owner[x] = k;
      base.coverN[x]++;
      base.coverSum[x] += k;
    }
    for (const x of cells) for (const y of [x, ...NB[x]]) base.halo[y] = base.halo[y] === -1 || base.halo[y] === k ? k : -2;
  }
  const res = search(root);
  if (res === null) return null;
  const shaded = Array.from({ length: rows }, () => new Array<boolean>(cols).fill(true));
  for (let k = 0; k < K; k++) for (const x of islands[res[k][0]]) shaded[Math.floor(x / cols)][x % cols] = false;
  return shaded;
}
