import type { ElementRef, ReductionDef } from '../../types';
import { numberlinkCellId, numberlinkTerminals, type NumberlinkCertificate, type NumberlinkInstance } from '../../problems/numberlink';
import { wataridoriCellId, type WataridoriCertificate, type WataridoriInstance } from '../../problems/wataridori';
import { step } from '../helpers';
import { emptyArm, emptyBlock, numberBlock, numberExit, pairCircles, type BlockShape, type YX } from './blocks';

/** k = ⌈(p − 1)/2⌉（p = 数字の組の数）。ブロックの一辺は 4k + 5 */
export const wataridoriK = (pairs: number): number => Math.max(0, Math.ceil((pairs - 1) / 2));
/** 数字 i の組の丸に書く数：4k + 2i + 1 */
export const wataridoriLabel = (k: number, i: number): number => 4 * k + 2 * i + 1;

interface Board {
  instance: WataridoriInstance;
  k: number;
  S: number;
  /** 盤面のマス → 元のマス（r·cols + c） */
  blockOf: (x: number) => number;
  /** 角の「1」の丸の組（盤面のマスの番号） */
  onePairs: [number, number][];
}

function buildBoard(g: NumberlinkInstance): Board {
  const p = numberlinkTerminals(g).length;
  const k = wataridoriK(p);
  const nb = numberBlock(k);
  const eb = emptyBlock(k);
  const S = nb.S;
  const rows = g.rows * S;
  const cols = g.cols * S;
  const N = rows * cols;
  const regionOf = new Int32Array(N).fill(-1);
  const circles = Array.from({ length: rows }, () => new Array<number>(cols).fill(-1));
  const corridor = new Uint8Array(N);
  let next = 0;
  const onePairs: [number, number][] = [];
  const pairCache = new Map<BlockShape, [YX, YX][][]>();
  const cornerPairs = (shape: BlockShape) => {
    if (!pairCache.has(shape)) pairCache.set(shape, shape.corners.map((q) => pairCircles(q.circles)));
    return pairCache.get(shape)!;
  };
  for (let R = 0; R < g.rows; R++)
    for (let C = 0; C < g.cols; C++) {
      const v = g.cells[R][C];
      const shape = v > 0 ? nb : eb;
      const at = ([y, x]: YX) => (R * S + y) * cols + C * S + x;
      const region = (cells: readonly YX[]) => {
        for (const c of cells) regionOf[at(c)] = next;
        next++;
      };
      shape.corners.forEach((q, i) => {
        region(q.cells);
        for (const [y, x] of q.circles) circles[R * S + y][C * S + x] = 1;
        for (const [a, b] of cornerPairs(shape)[i]) onePairs.push([at(a), at(b)]);
      });
      for (const arm of shape.arms) for (const row of arm) for (const c of row) region([c]);
      if (shape.center.length) region(shape.center);
      for (const c of shape.corridor) corridor[at(c)] = 1;
      if (v > 0) circles[R * S + shape.M][C * S + shape.M] = wataridoriLabel(k, v);
    }
  // 通路のマスは、つながった部分ごとに1つの領域
  for (let s = 0; s < N; s++) {
    if (!corridor[s] || regionOf[s] >= 0) continue;
    const stack = [s];
    regionOf[s] = next;
    while (stack.length) {
      const x = stack.pop() as number;
      const r = Math.floor(x / cols);
      const c = x % cols;
      for (const [y, z] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
        if (y < 0 || z < 0 || y >= rows || z >= cols) continue;
        const w = y * cols + z;
        if (corridor[w] && regionOf[w] < 0) {
          regionOf[w] = next;
          stack.push(w);
        }
      }
    }
    next++;
  }
  if (regionOf.some((id) => id < 0)) throw new Error('wataridori layout: a cell has no region');
  const regions = Array.from({ length: rows }, (_, r) => Array.from(regionOf.subarray(r * cols, (r + 1) * cols)));
  const blockOf = (x: number) => Math.floor(Math.floor(x / cols) / S) * g.cols + Math.floor((x % cols) / S);
  return { instance: { rows, cols, regions, circles }, k, S, blockOf, onePairs };
}

const cache: { key: string; board: Board }[] = [];
function boardOf(g: NumberlinkInstance): Board {
  const key = JSON.stringify(g.cells);
  const hit = cache.find((c) => c.key === key);
  if (hit) return hit.board;
  const board = buildBoard(g);
  cache.unshift({ key, board });
  cache.length = Math.min(cache.length, 4);
  return board;
}

/** 隣り合う2マス a → b の向き：0 右・1 下・2 左・3 上 */
function direction(cols: number, a: number, b: number): number {
  if (b === a + 1) return 0;
  if (b === a + cols) return 1;
  if (b === a - 1) return 2;
  return 3;
}

export const numberlinkNoncoveringToWataridori: ReductionDef<NumberlinkInstance, NumberlinkCertificate, WataridoriInstance, WataridoriCertificate> = {
  id: 'numberlink-noncovering-to-wataridori',
  from: 'numberlink-noncovering',
  to: 'wataridori',
  name: { ja: 'ナンバーリンク（埋めない版） → ワタリドリ', en: 'Numberlink (non-covering) → Wataridori' },
  summary: {
    ja: 'マスを1つずつブロックに広げ、組ごとに違う数を丸に書く。線は腕でジグザグして通る領域の数を合わせられるので、数が組の結び方を決める。',
    en: 'Each cell becomes a block and each pair gets its own number. A path can zigzag in the arms to match its number, so the numbers force the same pairing.',
  },
  blowup: {
    ja: '盤面は (4k + 5)m × (4k + 5)n マス（m × n は元の盤面、k = ⌈(p − 1)/2⌉、p は数字の組の数）',
    en: '(4k + 5)m × (4k + 5)n cells (m × n is the original board, k = ⌈(p − 1)/2⌉ for p pairs)',
  },
  references: [
    {
      authors: 'Suthee Ruangwises',
      title: 'Wataridori is NP-Complete',
      year: 2026,
      venue: 'arXiv:2601.09345v2',
      locator: '§3、Fig. 3–5',
    },
  ],
  reduce(g) {
    const board = boardOf(g);
    const { k, S, instance } = board;
    const cellRefs = (R: number, C: number): ElementRef[] => {
      const out: ElementRef[] = [];
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) out.push({ kind: 'cell', id: wataridoriCellId(R * S + y, C * S + x) });
      return out;
    };
    const numbered: ElementRef[] = [];
    const numberedBlocks: ElementRef[] = [];
    const empty: ElementRef[] = [];
    const emptyBlocks: ElementRef[] = [];
    g.cells.forEach((row, R) =>
      row.forEach((v, C) => {
        const ref: ElementRef = { kind: 'cell', id: numberlinkCellId(R, C) };
        if (v > 0) {
          numbered.push(ref);
          numberedBlocks.push(...cellRefs(R, C));
        } else {
          empty.push(ref);
          emptyBlocks.push(...cellRefs(R, C));
        }
      }),
    );
    const p = numberlinkTerminals(g).length;
    const labels = Array.from({ length: p }, (_, i) => wataridoriLabel(k, i + 1)).join('、');
    const trace = [
      step(
        { ja: '数字のマスを数字のブロックにする', en: 'Turn each numbered cell into a number block' },
        {
          ja: `数字の組は ${p} 組なので k = ${k}、ブロックは ${S} × ${S} マス（Fig. 3）。真ん中の丸には、数字 i のマスなら 4k + 2i + 1（ここでは ${labels || 'なし'}）を書く。中心から4方向へ1マスずつの領域を 2 × 2k に並べた腕が伸びていて、線は腕の中で 0〜k 回ジグザグでき、そのたびに通る領域が2つ増える。4つの角は「1」の丸で縁取った領域で、ほかの線は入れない。`,
          en: `There are ${p} pairs, so k = ${k} and each block is ${S} × ${S} (Fig. 3). The center circle of a cell labeled i gets 4k + 2i + 1 (here ${labels || 'none'}). Four arms of single-cell regions, 2 × 2k each, lead out from the center. A path may zigzag 0 to k times in an arm, and each zigzag adds two regions. The four corners are regions ringed by circles labeled 1, so no other path can enter them.`,
        },
        numbered,
        numberedBlocks,
      ),
      step(
        { ja: '空きマスを空きのブロックにする', en: 'Turn each empty cell into an empty block' },
        {
          ja: '空きマスは、真ん中の十字が通路のブロックにする（Fig. 4）。通路と数字のブロックの出口は、隣のブロックとつながった部分ごとに1つの領域になる。十字の真ん中は1マスなので、1つのブロックを通れる線は1本だけ。どの線も通路の領域を1つだけ通るので、通る領域の数は 4k + 3 に、ジグザグ1回につき2を足した数になる。',
          en: 'Each empty cell becomes a block whose middle cross is a corridor (Fig. 4). Corridors and the exits of number blocks form one region per connected part. The cross has a single middle cell, so at most one path can use a block. Every path passes through exactly one corridor region, so it visits 4k + 3 regions plus two per zigzag.',
        },
        empty,
        emptyBlocks,
      ),
    ];
    return { instance, trace };
  },
  liftCertificate(g, _w, cert) {
    const board = boardOf(g);
    const { cols } = board.instance;
    const terms = numberlinkTerminals(g);
    const paths: number[][] = terms.map(() => []);
    for (const path of cert.paths) {
      const a = board.instance.circles[Math.floor(path[0] / cols)][path[0] % cols];
      if (a <= 1) continue;
      const i = (a - 1 - 4 * board.k) / 2 - 1;
      const seq: number[] = [];
      for (const x of path) {
        const b = board.blockOf(x);
        if (seq[seq.length - 1] !== b) seq.push(b);
      }
      if (seq[0] !== terms[i][0]) seq.reverse();
      paths[i] = seq;
    }
    return { paths };
  },
  pushCertificate(g, _w, cert) {
    const board = boardOf(g);
    const { k, S } = board;
    const { cols } = board.instance;
    const W = g.cols;
    const terms = numberlinkTerminals(g);
    const out: number[][] = board.onePairs.map(([a, b]) => [a, b]);
    cert.paths.forEach((gp, idx) => {
      const i = idx + 1;
      const seq = gp[0] === terms[idx][0] ? gp : [...gp].reverse();
      const at = (block: number, [y, x]: YX) => (Math.floor(block / W) * S + y) * cols + (block % W) * S + x;
      const z0 = Math.min(i - 1, k);
      const z1 = i - 1 - z0;
      const path: number[] = numberExit(k, direction(W, seq[0], seq[1]), z0).map((c) => at(seq[0], c));
      for (let j = 1; j < seq.length - 1; j++) {
        const inSide = direction(W, seq[j], seq[j - 1]);
        const outSide = direction(W, seq[j], seq[j + 1]);
        path.push(...emptyArm(k, inSide).map((c) => at(seq[j], c)));
        path.push(...emptyArm(k, outSide).reverse().slice(1).map((c) => at(seq[j], c)));
      }
      const last = seq[seq.length - 1];
      path.push(...numberExit(k, direction(W, last, seq[seq.length - 2]), z1).reverse().map((c) => at(last, c)));
      out.push(path);
    });
    return { paths: out };
  },
};
