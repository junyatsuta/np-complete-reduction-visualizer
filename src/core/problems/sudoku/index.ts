import { z } from 'zod';
import type { ProblemDef } from '../../types';
import { completeGrid, countBlanks, givensConsistent, gridCellsSchema, gridRefs, verifyFilled, type FilledGrid, type GridCells } from '../../shared/grid';

/**
 * 一般化した数独：box×box のブロックが box×box 個並んだ、一辺 box² の盤面。
 * 通常の数独は box = 3（9×9）。数字は 1..box²、空きマスは null。
 */
export interface SudokuInstance {
  box: number;
  cells: GridCells;
}
export type SudokuCertificate = FilledGrid;

export const MAX_SUDOKU_BOX = 5;

export const sudokuSchema = z
  .object({ box: z.number().int().min(1).max(MAX_SUDOKU_BOX), cells: z.array(z.array(z.number().int().nullable())) })
  .superRefine((s, ctx) => {
    if (!gridCellsSchema(s.box * s.box).safeParse(s.cells).success) ctx.addIssue({ code: 'custom', message: 'cells do not match the box size' });
    else if (!givensConsistent(s.cells, s.box)) ctx.addIssue({ code: 'custom', message: 'a number repeats in a row, column or box' });
  }) as z.ZodType<SudokuInstance>;

export const sudokuProblem: ProblemDef<SudokuInstance, SudokuCertificate> = {
  id: 'sudoku',
  name: { ja: '数独', en: 'Sudoku' },
  category: 'puzzle',
  shape: 'grid',
  summary: {
    ja: 'どの行・列・ブロックにも 1〜n² が1回ずつ入るように、空きマスを埋められるか',
    en: 'Can the empty cells be filled so every row, column and box uses 1..n² once?',
  },
  schema: sudokuSchema,
  verify: (s, cert) => verifyFilled(s.cells, cert, s.box),
  solveSmall: (s, o) => completeGrid(s.cells, s.box, o?.budget),
  size: (s) => s.cells.length * s.cells.length,
  refs: (s) => gridRefs(s.cells),
  stats: (s) => [
    { label: { ja: '盤面', en: 'Board' }, value: `${s.cells.length}×${s.cells.length}` },
    { label: { ja: '空きマス', en: 'Empty cells' }, value: countBlanks(s.cells) },
  ],
};
