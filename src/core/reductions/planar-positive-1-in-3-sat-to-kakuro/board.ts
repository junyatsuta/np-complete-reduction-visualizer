/**
 * 部品を盤面に置き、最後に「白マスのつながった列」が、部品で決めた列とちょうど一致するかを確かめて、
 * カックロの盤面（黒マスとヒント）を作る。
 */
import type { KakuroInstance } from '../../problems/kakuro';
import type { Piece } from './pieces';

const key = (r: number, c: number): string => `${r},${c}`;

export class KakuroBoard {
  /** 白マス → 置いた部品の印（どの頂点・辺から作ったか） */
  readonly owner = new Map<string, string>();
  /** 列（マスを並べたキー）→ 和 */
  private readonly runs = new Map<string, { sum: number; cells: [number, number][] }>();

  add(p: Piece, tag: string): void {
    for (const [r, c] of p.cells) {
      const k = key(r, c);
      const prev = this.owner.get(k);
      // 端子のマスだけは2つの部品が共有する（先に置いた方の印を残す）
      if (prev === undefined) this.owner.set(k, tag);
      else if (!p.terms.some((t) => t.r === r && t.c === c)) throw new Error(`kakuro board: cell ${k} used by ${prev} and ${tag}`);
    }
    for (const run of p.runs) {
      const cells = run.cells.map(([r, c]) => [r, c] as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const k = cells.map(([r, c]) => key(r, c)).join('|');
      const prev = this.runs.get(k);
      if (prev && prev.sum !== run.sum) throw new Error(`kakuro board: run ${k} has two sums`);
      this.runs.set(k, { sum: run.sum, cells });
    }
  }

  /**
   * 盤面にする。白マスのつながった列（2マス以上）は、どれも置いた部品の列と一致しなければならない。
   * 1マスだけの並びは列にならない（ヒントも置かない）。
   */
  build(): { instance: KakuroInstance; origin: [number, number]; owners: Map<string, string> } {
    let r0 = Infinity;
    let r1 = -Infinity;
    let c0 = Infinity;
    let c1 = -Infinity;
    for (const k of this.owner.keys()) {
      const [r, c] = k.split(',').map(Number);
      r0 = Math.min(r0, r);
      r1 = Math.max(r1, r);
      c0 = Math.min(c0, c);
      c1 = Math.max(c1, c);
    }
    if (r0 === Infinity) return { instance: { rows: 1, cols: 1, cells: [[[0, 0]]] }, origin: [0, 0], owners: new Map() };
    // 上と左に、ヒントを置く黒マスの1列を空ける
    const R0 = r0 - 1;
    const C0 = c0 - 1;
    const rows = r1 - R0 + 1;
    const cols = c1 - C0 + 1;
    const cells: KakuroInstance['cells'] = Array.from({ length: rows }, () => Array.from({ length: cols }, () => [0, 0] as [number, number]));
    for (const k of this.owner.keys()) {
      const [r, c] = k.split(',').map(Number);
      cells[r - R0][c - C0] = -1;
    }
    const white = (r: number, c: number) => this.owner.has(key(r, c));
    const found = new Set<string>();
    for (const k of this.owner.keys()) {
      const [r, c] = k.split(',').map(Number);
      for (const [dr, dc, slot] of [
        [0, 1, 1],
        [1, 0, 0],
      ] as const) {
        if (white(r - dr, c - dc)) continue;
        const seg: [number, number][] = [];
        for (let rr = r, cc = c; white(rr, cc); rr += dr, cc += dc) seg.push([rr, cc]);
        if (seg.length < 2) continue;
        const sk = seg.map(([a, b]) => key(a, b)).join('|');
        const run = this.runs.get(sk);
        if (!run) throw new Error(`kakuro board: unexpected run ${sk}`);
        found.add(sk);
        const clue = cells[r - dr - R0][c - dc - C0] as [number, number];
        clue[slot] = run.sum;
      }
    }
    for (const k of this.runs.keys()) if (!found.has(k)) throw new Error(`kakuro board: run ${k} is not a whole run`);
    const owners = new Map<string, string>();
    for (const [k, tag] of this.owner) {
      const [r, c] = k.split(',').map(Number);
      owners.set(key(r - R0, c - C0), tag);
    }
    return { instance: { rows, cols, cells }, origin: [R0, C0], owners };
  }
}
