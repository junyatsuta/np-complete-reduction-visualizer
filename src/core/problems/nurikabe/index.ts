import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { solveNurikabe } from './solve';

/**
 * ぬりかべ。いくつかのマスに数字が書かれた長方形の盤面で、マスを黒く塗り分ける。
 * - 数字のマスは白。白マスのつながり（島）は、ちょうど1つの数字を含み、その数字と同じ数のマスからなる
 * - 黒マスはすべてつながっている
 * - 黒マスが 2×2 に固まらない
 */
export interface NurikabeInstance {
  rows: number;
  cols: number;
  /** 数字（1以上）。数字のないマスは null */
  clues: (number | null)[][];
}
/** 黒く塗るマスを true にした盤面 */
export type NurikabeCertificate = boolean[][];

export const MAX_NURIKABE_SIDE = 400;

export const nurikabeSchema = z
  .object({
    rows: z.number().int().min(1).max(MAX_NURIKABE_SIDE),
    cols: z.number().int().min(1).max(MAX_NURIKABE_SIDE),
    clues: z.array(z.array(z.number().int().min(1).max(99).nullable())),
  })
  .superRefine((p, ctx) => {
    if (p.clues.length !== p.rows || p.clues.some((row) => row.length !== p.cols))
      ctx.addIssue({ code: 'custom', message: 'clues do not match rows × cols' });
  }) as z.ZodType<NurikabeInstance>;

/** マスのID：'r3c5'（1 始まり） */
export const nurikabeCellId = (r: number, c: number): string => `r${r + 1}c${c + 1}`;

export function verifyNurikabe(p: NurikabeInstance, shaded: NurikabeCertificate): boolean {
  const { rows, cols, clues } = p;
  if (!Array.isArray(shaded) || shaded.length !== rows || shaded.some((row) => !Array.isArray(row) || row.length !== cols)) return false;
  const black = (r: number, c: number) => shaded[r][c] === true;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (clues[r][c] !== null && black(r, c)) return false;
      if (r + 1 < rows && c + 1 < cols && black(r, c) && black(r + 1, c) && black(r, c + 1) && black(r + 1, c + 1)) return false;
    }
  const seen = Array.from({ length: rows }, () => new Array<boolean>(cols).fill(false));
  const flood = (sr: number, sc: number, colour: boolean): [number, number][] => {
    const out: [number, number][] = [];
    const stack: [number, number][] = [[sr, sc]];
    seen[sr][sc] = true;
    while (stack.length) {
      const [r, c] = stack.pop() as [number, number];
      out.push([r, c]);
      for (const [nr, nc] of [
        [r + 1, c],
        [r - 1, c],
        [r, c + 1],
        [r, c - 1],
      ]) {
        if (nr < 0 || nc < 0 || nr >= rows || nc >= cols || seen[nr][nc] || black(nr, nc) !== colour) continue;
        seen[nr][nc] = true;
        stack.push([nr, nc]);
      }
    }
    return out;
  };
  let blackRegions = 0;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (seen[r][c]) continue;
      const region = flood(r, c, black(r, c));
      if (black(r, c)) {
        blackRegions++;
        if (blackRegions > 1) return false;
        continue;
      }
      const numbers = region.map(([y, x]) => clues[y][x]).filter((v): v is number => v !== null);
      if (numbers.length !== 1 || numbers[0] !== region.length) return false;
    }
  return true;
}

/** 数字のマスの参照（行優先）。ハイライトの対象 */
export function nurikabeRefs(p: NurikabeInstance): ElementRef[] {
  const refs: ElementRef[] = [];
  p.clues.forEach((row, r) => row.forEach((v, c) => v !== null && refs.push({ kind: 'cell', id: nurikabeCellId(r, c) })));
  return refs;
}

const countClues = (p: NurikabeInstance) => p.clues.reduce((s, row) => s + row.filter((v) => v !== null).length, 0);

export const nurikabeProblem: ProblemDef<NurikabeInstance, NurikabeCertificate> = {
  id: 'nurikabe',
  name: { ja: 'ぬりかべ', en: 'Nurikabe' },
  category: 'puzzle',
  shape: 'grid',
  summary: {
    ja: '数字と同じ大きさの白い島を残し、黒マスを 2×2 に固めずに一続きに塗れるか',
    en: 'Can the board be shaded so each number gets a white island of its size, with all black cells connected and no 2×2 black block?',
  },
  schema: nurikabeSchema,
  verify: verifyNurikabe,
  // ソルバーの1手は盤面全体の推論1回分（マスの数に比例する）。手数の上限が与えられたら、
  // ほかの問題と同じくらいの時間で止まるよう、マス 20 個あたり1手に換算する
  solveSmall: (p, o) =>
    solveNurikabe(p, { budget: o?.budget === undefined ? undefined : Math.max(1, Math.floor((o.budget * 20) / (p.rows * p.cols))) }),
  size: (p) => p.rows * p.cols,
  refs: nurikabeRefs,
  stats: (p) => [
    { label: { ja: '盤面', en: 'Board' }, value: `${p.rows}×${p.cols}` },
    { label: { ja: '数字', en: 'Numbers' }, value: countClues(p) },
  ],
};
