import { z } from 'zod';
import type { ProblemDef } from '../../types';
import { solveHeyawake } from './solve';

const roomSchema = z.object({
  row: z.number().int().nonnegative(),
  col: z.number().int().nonnegative(),
  height: z.number().int().positive(),
  width: z.number().int().positive(),
  clue: z.number().int().nonnegative().nullable(),
});

export type HeyawakeRoom = z.infer<typeof roomSchema>;
export interface HeyawakeInstance {
  rows: number;
  cols: number;
  rooms: HeyawakeRoom[];
}
export type HeyawakeCertificate = boolean[][];

export function roomOwners({ rows, cols, rooms }: HeyawakeInstance): Int32Array {
  const owners = new Int32Array(rows * cols).fill(-1);
  rooms.forEach(({ row, col, height, width }, id) => {
    if (row + height > rows || col + width > cols) throw new Error('Room outside board');
    for (let r = row; r < row + height; r++) {
      for (let c = col; c < col + width; c++) {
        const i = r * cols + c;
        if (owners[i] !== -1) throw new Error('Overlapping rooms');
        owners[i] = id;
      }
    }
  });
  if (owners.includes(-1)) throw new Error('Uncovered cell');
  return owners;
}

export const heyawakeSchema = z.object({
  rows: z.number().int().positive(),
  cols: z.number().int().positive(),
  rooms: z.array(roomSchema).min(1),
}).superRefine((board, ctx) => {
  if (board.rooms.some((room) => room.clue !== null && room.clue > room.height * room.width)) {
    ctx.addIssue({ code: 'custom', message: 'Clue exceeds the room area' });
  }
  // The area is checked before allocating a cell array.
  if (board.rooms.reduce((area, room) => area + room.height * room.width, 0) !== board.rows * board.cols) {
    ctx.addIssue({ code: 'custom', message: 'Room areas do not cover the board' });
    return;
  }
  try {
    roomOwners(board);
  } catch {
    ctx.addIssue({ code: 'custom', message: 'Rooms must partition the board' });
  }
});

export function orthogonal(cell: number, rows: number, cols: number): number[] {
  const adjacent: number[] = [];
  if (cell >= cols) adjacent.push(cell - cols);
  if (cell < (rows - 1) * cols) adjacent.push(cell + cols);
  if (cell % cols > 0) adjacent.push(cell - 1);
  if (cell % cols < cols - 1) adjacent.push(cell + 1);
  return adjacent;
}

export function verifyHeyawake(board: HeyawakeInstance, shading: HeyawakeCertificate): boolean {
  const { rows, cols, rooms } = board;
  if (!Array.isArray(shading) || shading.length !== rows) return false;

  const owners = roomOwners(board);
  const black = new Uint8Array(rows * cols);
  const counts = new Int32Array(rooms.length);
  const vertical = new Uint8Array(cols);
  let white = 0;
  for (let r = 0; r < rows; r++) {
    const row = shading[r];
    if (!Array.isArray(row) || row.length !== cols) return false;
    let horizontal = 0;
    for (let c = 0; c < cols; c++) {
      if (typeof row[c] !== 'boolean') return false;
      const cell = r * cols + c;
      black[cell] = Number(row[c]);
      const left = c > 0 ? cell - 1 : -1;
      const above = r > 0 ? cell - cols : -1;
      if (black[cell]) {
        if (black[left] || black[above]) return false;
        counts[owners[cell]]++;
        horizontal = 0;
        vertical[c] = 0;
      } else {
        white++;
        horizontal = horizontal === 0 ? 1 : horizontal + Number(owners[cell] !== owners[left]);
        vertical[c] = vertical[c] === 0 ? 1 : vertical[c] + Number(owners[cell] !== owners[above]);
        if (horizontal > 2 || vertical[c] > 2) return false;
      }
    }
  }
  if (rooms.some((room, id) => room.clue !== null && room.clue !== counts[id])) return false;

  const first = black.indexOf(0);
  if (first < 0) return true;
  const queue = [first];
  const seen = new Uint8Array(black.length);
  seen[first] = 1;
  for (let i = 0; i < queue.length; i++) {
    for (const next of orthogonal(queue[i], rows, cols)) {
      if (seen[next] || black[next]) continue;
      seen[next] = 1;
      queue.push(next);
    }
  }
  return queue.length === white;
}

export const roomRef = ({ row, col }: HeyawakeRoom) => ({ kind: 'cell' as const, id: `r${row + 1}c${col + 1}` });

export const heyawakeProblem: ProblemDef<HeyawakeInstance, HeyawakeCertificate> = {
  id: 'heyawake',
  name: { ja: 'へやわけ', en: 'Heyawake' },
  category: 'puzzle',
  shape: 'grid',
  summary: {
    ja: '部屋ごとの黒マス数を守り、白マスを一続きにできるか',
    en: 'Can the board be shaded to satisfy the room clues and keep the white cells connected?',
  },
  schema: heyawakeSchema,
  verify: verifyHeyawake,
  solveSmall: (board, options) => solveHeyawake(board, options?.budget),
  size: ({ rows, cols }) => rows * cols,
  refs: ({ rooms }) => rooms.map(roomRef),
  stats: ({ rows, cols, rooms }) => [
    { label: { ja: '盤面', en: 'Board' }, value: `${rows}×${cols}` },
    { label: { ja: '部屋', en: 'Rooms' }, value: rooms.length },
  ],
};
