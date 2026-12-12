/**
 * 部品のまわりの空きマスを「1」で埋める（背景）。
 *
 * 基本は偶数行・偶数列のマスに 1 を置く格子模様（黒マスは奇数の行と列を通ってつながる）。
 * 部品の白になりうるマスに隣接して 1 を置けない所で 2×2 の黒が残るときだけ、そのまわりを
 * 小さな範囲で総当たりし、次の条件を満たす置き方を探す：
 * - 1 どうし、1 と白になりうるマスが隣り合わない
 * - どの 2×2 にも白が入る
 * - 黒マスが閉じ込められない（置いた 1 の隣の黒マスから、ある程度遠くまで黒マスでたどれる）
 * 決定的に動く（同じ入力からは同じ結果）。
 */

const RADII = [2, 3, 4, 5, 6, 8];
const STEP_LIMIT = 200000;
/** ひとまとまりに解くブロックの範囲（最初のブロックから縦横このマス数まで） */
const CLUSTER_EXTENT = 8;
/** 「閉じ込められていない」とみなす、黒マスでたどれる距離とマスの数 */
const ESCAPE_DIST = 14;
const ESCAPE_CELLS = 60;

export interface FillInput {
  rows: number;
  cols: number;
  /** 部品に含まれるマス */
  gadget: Uint8Array;
  /** 部品の手がかり（0 は数字なし） */
  clue: Int32Array;
}

export class FillError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FillError';
  }
}

/** 1 を置くマスの一覧（行優先の番号、昇順） */
export function fillBackground({ rows, cols, gadget, clue }: FillInput): number[] {
  const N = rows * cols;
  const nb = (x: number): number[] => {
    const r = Math.floor(x / cols);
    const c = x % cols;
    const out: number[] = [];
    if (r > 0) out.push(x - cols);
    if (r + 1 < rows) out.push(x + cols);
    if (c > 0) out.push(x - 1);
    if (c + 1 < cols) out.push(x + 1);
    return out;
  };
  // 白になりうるマス：数字のマスと、そこから（数字−1）歩以内の部品のマス
  const maybe = new Uint8Array(N);
  for (let x = 0; x < N; x++) {
    if (clue[x] === 0) continue;
    maybe[x] = 1;
    let front = [x];
    for (let s = 1; s < clue[x]; s++) {
      const next: number[] = [];
      for (const y of front)
        for (const z of nb(y))
          if (gadget[z] && clue[z] === 0 && !maybe[z]) {
            maybe[z] = 1;
            next.push(z);
          }
      front = next;
    }
  }
  const latOk = (x: number) => !gadget[x] && nb(x).every((y) => !maybe[y]);
  const F = new Uint8Array(N);
  for (let r = 0; r < rows; r += 2) for (let c = 0; c < cols; c += 2) if (latOk(r * cols + c)) F[r * cols + c] = 1;

  /** ブロック（左上 b）の4マス。盤外にはみ出すなら null */
  const blk = (b: number): number[] | null => {
    const r = Math.floor(b / cols);
    const c = b % cols;
    if (r < 0 || c < 0 || r + 1 >= rows || c + 1 >= cols) return null;
    return [b, b + cols, b + 1, b + cols + 1];
  };
  const needs = (b: number, has: (x: number) => boolean): boolean => {
    const bl = blk(b);
    if (bl === null) return false;
    if (bl.every((x) => gadget[x])) return false;
    if (bl.some((x) => clue[x] !== 0 || has(x))) return false;
    // 部品の白が入りうるブロックで、1 を置けるマスがないものは部品に任せる
    if (bl.some((x) => maybe[x]) && !bl.some(latOk)) return false;
    return true;
  };
  const unc: number[] = [];
  for (let b = 0; b < N; b++) if (needs(b, (x) => F[x] === 1)) unc.push(b);
  if (unc.length === 0) return collect(F);

  // 近いもの（縦横4マス以内）どうしをまとめる
  const rc = (x: number): [number, number] => [Math.floor(x / cols), x % cols];
  const group = (list: number[], extent: number): number[][] => {
    const assigned = new Uint8Array(list.length);
    const out: number[][] = [];
    list.forEach((b, i) => {
      if (assigned[i]) return;
      const comp = [b];
      assigned[i] = 1;
      const stack = [i];
      const [sr, sc] = rc(b);
      while (stack.length) {
        const k = stack.pop() as number;
        const [r1, c1] = rc(list[k]);
        for (let m = 0; m < list.length; m++) {
          if (assigned[m]) continue;
          const [r2, c2] = rc(list[m]);
          if (Math.abs(r2 - sr) > extent || Math.abs(c2 - sc) > extent) continue;
          if (Math.abs(r1 - r2) <= 4 && Math.abs(c1 - c2) <= 4) {
            assigned[m] = 1;
            comp.push(list[m]);
            stack.push(m);
          }
        }
      }
      out.push(comp);
    });
    return out;
  };

  /** 1 を置く候補の順：格子模様（偶数行・偶数列）に近いマスを先に */
  const parityCost = (x: number) => {
    const [r, c] = rc(x);
    return (r % 2) + (c % 2);
  };

  /** まとまり comp のまわりを総当たりで埋める。埋められなければ false（F は変えない） */
  const solveCluster = (comp: number[]): boolean => {
    for (const rad of RADII) {
      // 探す範囲 N：まとめたブロックのまわり rad マス
      const inN = new Set<number>();
      for (const b of comp) {
        const [r, c] = rc(b);
        for (let y = r - rad; y <= r + rad + 1; y++)
          for (let x = c - rad; x <= c + rad + 1; x++) {
            if (y < 0 || x < 0 || y >= rows || x >= cols) continue;
            const z = y * cols + x;
            if (latOk(z)) inN.add(z);
          }
      }
      const F0 = (x: number) => F[x] === 1 && !inN.has(x);
      const blocks = new Set<number>();
      for (const x of inN) for (const b of [x, x - 1, x - cols, x - cols - 1]) if (b >= 0 && needs(b, F0)) blocks.add(b);
      const bl = [...blocks].sort((a, b) => a - b);
      if (bl.some((b) => !(blk(b) as number[]).some((x) => inN.has(x)))) continue;
      const cur = new Set<number>();
      const placed = (x: number) => cur.has(x) || F0(x);
      const ok = (x: number): boolean => {
        if (cur.has(x)) return false;
        for (const y of nb(x)) if (placed(y)) return false;
        // 隣の黒マスを、四方を白に囲まれた1マスにしない
        for (const y of nb(x)) {
          if (placed(y) || clue[y] !== 0) continue;
          if (!nb(y).some((z) => z !== x && !placed(z) && clue[z] === 0)) return false;
        }
        return true;
      };
      const escapes = (start: number): boolean => {
        const [sr, sc] = rc(start);
        const seen = new Set([start]);
        const stack = [start];
        while (stack.length) {
          const x = stack.pop() as number;
          const [r, c] = rc(x);
          if (Math.abs(r - sr) > ESCAPE_DIST || Math.abs(c - sc) > ESCAPE_DIST || seen.size > ESCAPE_CELLS) return true;
          for (const y of nb(x)) {
            if (seen.has(y) || placed(y) || clue[y] !== 0) continue;
            seen.add(y);
            stack.push(y);
          }
        }
        return false;
      };
      const localOk = (x: number) => nb(x).every((y) => placed(y) || clue[y] !== 0 || escapes(y));
      let steps = 0;
      const rec = (): boolean => {
        let best: number[] | null = null;
        for (const b of bl) {
          const cells = blk(b) as number[];
          if (cells.some((x) => cur.has(x))) continue;
          const cand = cells.filter((x) => inN.has(x) && ok(x));
          if (cand.length === 0) return false;
          if (best === null || cand.length < best.length) best = cand;
        }
        if (best === null) return true;
        if (++steps > STEP_LIMIT) return false;
        for (const x of [...best].sort((a, b) => parityCost(a) - parityCost(b) || a - b)) {
          cur.add(x);
          if (localOk(x) && rec()) return true;
          cur.delete(x);
        }
        return false;
      };
      if (rec()) {
        for (const x of inN) F[x] = 0;
        for (const x of cur) F[x] = 1;
        return true;
      }
    }
    return false;
  };

  for (const comp of group(unc, Infinity)) {
    // 線に沿って長く続くまとまりは、まず CLUSTER_EXTENT マスずつ区切って順に解く（速い）。
    // 区切り目で行き詰まったら、元に戻してまとめて解く
    const saved = F.slice();
    if (group(comp, CLUSTER_EXTENT).every(solveCluster)) continue;
    F.set(saved);
    if (!solveCluster(comp)) throw new FillError(`could not fill around cell ${comp[0]}`);
  }

  // 最後に、黒マス（1 でも数字でもないマス）全体が一続きか確かめる
  let start = -1;
  let free = 0;
  for (let x = 0; x < N; x++)
    if (!F[x] && clue[x] === 0) {
      free++;
      if (start === -1) start = x;
    }
  if (start !== -1) {
    const seen = new Uint8Array(N);
    seen[start] = 1;
    const stack = [start];
    let count = 0;
    while (stack.length) {
      const x = stack.pop() as number;
      count++;
      for (const y of nb(x))
        if (!seen[y] && !F[y] && clue[y] === 0) {
          seen[y] = 1;
          stack.push(y);
        }
    }
    if (count !== free) throw new FillError('background leaves a closed pocket');
  }
  return collect(F);
}

function collect(F: Uint8Array): number[] {
  const out: number[] = [];
  for (let x = 0; x < F.length; x++) if (F[x]) out.push(x);
  return out;
}
