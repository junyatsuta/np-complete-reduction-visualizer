/**
 * Ruangwises（2026）の部品。ナンバーリンクの1マスを、ワタリドリの (4k + 5) × (4k + 5) のブロックにする（Fig. 3・Fig. 4）。
 * 座標はブロックの中の (行, 列)。S = 4k + 5、M = 2k + 2（真ん中の行・列）。
 *
 * - 数字のブロック（Fig. 3）：真ん中に数字の丸。そのまわりの十字の5マスが1つの領域（中心）。
 *   中心から上下左右へ、1マスずつの領域を 2 × 2k に並べた腕が風車の形に伸び、腕の先がブロックの辺のまん中のマス（出口）。
 *   残りの4つの角は「1」の丸で縁取った領域で、ほかの線は入れない。
 * - 空きのブロック（Fig. 4）：真ん中の行と列の十字が通路。4つの角は「1」の丸で縁取った領域。
 * - 出口のマスと空きのブロックの通路は、隣のブロックのものとつながった部分ごとに1つの領域になる。
 *   線は通路を通るあいだ1つの領域にいるので、通る領域の数はブロックをいくつ通っても変わらない。
 *
 * 風車の形は 90° 回すと重なるので、左上の角と右の腕だけを書き、残りは回して作る。
 */
export type YX = [number, number];

export interface BlockShape {
  S: number;
  M: number;
  /** 角の領域4つ：マスと、そのうち丸のマス */
  corners: { cells: YX[]; circles: YX[] }[];
  /** 腕のマス（数字のブロックだけ）。arms[t][row][j]：向き t（0 右・1 下・2 左・3 上）、row 0 は真ん中の行側、j は中心から数えて */
  arms: YX[][][];
  /** 中心の領域（数字のブロック：十字の5マス） */
  center: YX[];
  /** 通路（出口、空きのブロックでは十字全体） */
  corridor: YX[];
}

/** 時計回りに t 回、90° 回す */
export const rot = (S: number, [r, c]: YX, t: number): YX => {
  let y = r;
  let x = c;
  for (let i = 0; i < ((t % 4) + 4) % 4; i++) [y, x] = [x, S - 1 - y];
  return [y, x];
};

export function numberBlock(k: number): BlockShape {
  const S = 4 * k + 5;
  const M = 2 * k + 2;
  // 左上の角：M × M から、左の腕の上の行 (M − 1, 1..M − 2) を除いた形。丸のないマスは 1..M − 3 行・1..M − 2 列
  const tl: YX[] = [];
  const tlCircles: YX[] = [];
  for (let r = 0; r < M; r++)
    for (let c = 0; c < M; c++) {
      if (r === M - 1 && c >= 1 && c <= M - 2) continue;
      tl.push([r, c]);
      if (!(r >= 1 && r <= M - 3 && c >= 1 && c <= M - 2)) tlCircles.push([r, c]);
    }
  // 右の腕：行 M（row 0）と M + 1（row 1）、列 M + 2 .. S − 2
  const right: YX[][] = [0, 1].map((row) => Array.from({ length: 2 * k }, (_, j): YX => [M + row, M + 2 + j]));
  return {
    S,
    M,
    corners: [0, 1, 2, 3].map((t) => ({ cells: tl.map((p) => rot(S, p, t)), circles: tlCircles.map((p) => rot(S, p, t)) })),
    arms: [0, 1, 2, 3].map((t) => right.map((row) => row.map((p) => rot(S, p, t)))),
    center: [[M, M], [M - 1, M], [M + 1, M], [M, M - 1], [M, M + 1]],
    corridor: [0, 1, 2, 3].map((t) => rot(S, [M, S - 1], t)),
  };
}

export function emptyBlock(k: number): BlockShape {
  const S = 4 * k + 5;
  const M = 2 * k + 2;
  const tl: YX[] = [];
  const tlCircles: YX[] = [];
  for (let r = 0; r < M; r++)
    for (let c = 0; c < M; c++) {
      tl.push([r, c]);
      if (r === 0 || c === 0 || r === M - 1 || c === M - 1) tlCircles.push([r, c]);
    }
  const corridor: YX[] = [];
  for (let i = 0; i < S; i++) {
    corridor.push([M, i]);
    if (i !== M) corridor.push([i, M]);
  }
  return {
    S,
    M,
    corners: [0, 1, 2, 3].map((t) => ({ cells: tl.map((p) => rot(S, p, t)), circles: tlCircles.map((p) => rot(S, p, t)) })),
    arms: [],
    center: [],
    corridor,
  };
}

/**
 * 角の「1」の丸を、隣り合う2つずつの組に分ける（どの組も1つの領域の中で直接結べる）。図の赤い線と同じ役目。
 * 丸のマスの上で増加道を探す二部マッチング。組にならない丸があれば例外。
 */
export function pairCircles(circles: readonly YX[]): [YX, YX][] {
  const key = ([r, c]: YX) => `${r},${c}`;
  const index = new Map(circles.map((p, i) => [key(p), i]));
  const nb = circles.map(([r, c]) =>
    [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].map(([y, x]) => index.get(`${y},${x}`)).filter((j): j is number => j !== undefined),
  );
  const even = (i: number) => (circles[i][0] + circles[i][1]) % 2 === 0;
  const mate = new Int32Array(circles.length).fill(-1);
  const augment = (i: number, seen: Set<number>): boolean => {
    for (const j of nb[i]) {
      if (seen.has(j)) continue;
      seen.add(j);
      if (mate[j] < 0 || augment(mate[j], seen)) {
        mate[j] = i;
        mate[i] = j;
        return true;
      }
    }
    return false;
  };
  for (let i = 0; i < circles.length; i++) if (even(i) && mate[i] < 0) augment(i, new Set());
  const out: [YX, YX][] = [];
  for (let i = 0; i < circles.length; i++) {
    if (mate[i] < 0) throw new Error('wataridori block: a circle has no partner');
    if (even(i)) out.push([circles[i], circles[mate[i]]]);
  }
  return out;
}

/**
 * 数字のブロックの中心から、向き t の出口までのマスの並び（中心の丸 → 中心の領域 → 腕 → 出口）。
 * 腕は z 回ジグザグする：腕の列を2本ずつ組にし、はじめの z 組では外側の行へ回り込む。通る領域は 2k + 2 + 2z。
 */
export function numberExit(k: number, t: number, z: number): YX[] {
  const S = 4 * k + 5;
  const M = 2 * k + 2;
  const path: YX[] = [[M, M], [M, M + 1]];
  for (let j = 0; j < 2 * k; ) {
    if (j % 2 === 0 && j / 2 < z) {
      path.push([M, M + 2 + j], [M + 1, M + 2 + j], [M + 1, M + 3 + j], [M, M + 3 + j]);
      j += 2;
    } else {
      path.push([M, M + 2 + j]);
      j += 1;
    }
  }
  path.push([M, S - 1]);
  return path.map((p) => rot(S, p, t));
}

/** 空きのブロックの、向き t の出口から真ん中まで（真ん中を含む） */
export function emptyArm(k: number, t: number): YX[] {
  const S = 4 * k + 5;
  const M = 2 * k + 2;
  const path: YX[] = [];
  for (let c = S - 1; c >= M; c--) path.push([M, c]);
  return path.map((p) => rot(S, p, t));
}
