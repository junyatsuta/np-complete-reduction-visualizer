import { z } from 'zod';
import type { ProblemDef } from '../../types';
import { completeGrid, countBlanks, givensConsistent, gridCellsSchema, gridRefs, verifyFilled, type FilledGrid, type GridCells } from '../../shared/grid';

/** 位数 order の部分ラテン方陣（空きマスは null、数字は 1..order） */
export interface LatinSquareInstance {
  order: number;
  cells: GridCells;
}
/** 埋め終えたラテン方陣 */
export type LatinSquareCertificate = FilledGrid;

/** 三角形分割からの帰着（頂点 n 個 → 位数 2n）を受けられる大きさ。描画は 20×20 まで */
export const MAX_LATIN_ORDER = 20;

export const latinSquareSchema = z
  .object({ order: z.number().int().min(1).max(MAX_LATIN_ORDER), cells: z.array(z.array(z.number().int().nullable())) })
  .superRefine((s, ctx) => {
    if (!gridCellsSchema(s.order).safeParse(s.cells).success) ctx.addIssue({ code: 'custom', message: 'cells do not match the order' });
    else if (!givensConsistent(s.cells)) ctx.addIssue({ code: 'custom', message: 'a number repeats in a row or column' });
  }) as z.ZodType<LatinSquareInstance>;

export const latinSquareProblem: ProblemDef<LatinSquareInstance, LatinSquareCertificate> = {
  id: 'latin-square-completion',
  name: { ja: 'ラテン方陣補完', en: 'Latin Square Completion' },
  category: 'puzzle',
  shape: 'grid',
  summary: {
    ja: '一部が埋まった n×n の表を、どの行・列にも 1〜n が1回ずつ入るように埋められるか',
    en: 'Can a partly filled n×n table be completed so every row and column uses 1..n once?',
  },
  schema: latinSquareSchema,
  verify: (s, cert) => verifyFilled(s.cells, cert),
  solveSmall: (s, o) => completeGrid(s.cells, undefined, o?.budget),
  size: (s) => s.order * s.order,
  refs: (s) => gridRefs(s.cells),
  stats: (s) => [
    { label: { ja: '盤面', en: 'Board' }, value: `${s.order}×${s.order}` },
    { label: { ja: '空きマス', en: 'Empty cells' }, value: countBlanks(s.cells) },
  ],
};
