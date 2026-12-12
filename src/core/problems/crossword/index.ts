import { z } from 'zod';
import type { ElementRef, ProblemDef, StatEntry } from '../../types';
import { solveCdcl } from '../../shared/cdcl';

/**
 * クロスワードの穴埋め（語の再利用を認める形）。
 * マス目の上に横の枠（左から右へ読む）と縦の枠（上から下へ読む）があり、語の一覧が与えられる。
 * すべての枠に、長さの合う語を1つずつ入れ、横と縦が交わるマスの文字がそろうようにできるか。
 * 同じ語を何度使ってもよい（Gourvès ほか 2021 の Theorem 4 の形）。
 */
export type SlotDirection = 'across' | 'down';
export interface Slot {
  row: number;
  col: number;
  dir: SlotDirection;
  length: number;
}
export interface CrosswordInstance {
  rows: number;
  cols: number;
  slots: Slot[];
  words: string[];
}
/** 枠 i に入れる語の番号 */
export type CrosswordCertificate = number[];

export const slotId = (i: number): string => `slot${i + 1}`;
export const wordId = (i: number): string => `word${i + 1}`;

const MAX_SIDE = 400;

/** 枠 s の t 文字目のマス */
export const slotCell = (s: Slot, t: number): [number, number] => (s.dir === 'across' ? [s.row, s.col + t] : [s.row + t, s.col]);

export const crosswordSchema = z
  .object({
    rows: z.number().int().min(1).max(MAX_SIDE),
    cols: z.number().int().min(1).max(MAX_SIDE),
    slots: z
      .array(
        z.object({
          row: z.number().int().min(0),
          col: z.number().int().min(0),
          dir: z.enum(['across', 'down']),
          length: z.number().int().min(1).max(MAX_SIDE),
        }),
      )
      .min(1)
      .max(2000),
    words: z.array(z.string().min(1).max(MAX_SIDE)).max(2000),
  })
  .superRefine((c, ctx) => {
    const used = { across: new Set<string>(), down: new Set<string>() };
    c.slots.forEach((s, i) => {
      for (let t = 0; t < s.length; t++) {
        const [r, q] = slotCell(s, t);
        if (r >= c.rows || q >= c.cols) {
          ctx.addIssue({ code: 'custom', message: `slot ${i + 1} leaves the grid` });
          return;
        }
        const key = `${r},${q}`;
        if (used[s.dir].has(key)) {
          ctx.addIssue({ code: 'custom', message: `slot ${i + 1} overlaps another ${s.dir} slot` });
          return;
        }
        used[s.dir].add(key);
      }
    });
  });

export function verifyCrossword(c: CrosswordInstance, cert: CrosswordCertificate): boolean {
  if (!Array.isArray(cert) || cert.length !== c.slots.length) return false;
  const letter = new Map<string, string>();
  for (let i = 0; i < c.slots.length; i++) {
    const w = c.words[cert[i]];
    const s = c.slots[i];
    if (!Number.isInteger(cert[i]) || w === undefined || w.length !== s.length) return false;
    for (let t = 0; t < s.length; t++) {
      const key = slotCell(s, t).join(',');
      const prev = letter.get(key);
      if (prev !== undefined && prev !== w[t]) return false;
      letter.set(key, w[t]);
    }
  }
  return true;
}

/** 論理式に直して CDCL で解く。変数：(枠, 語) と (マス, 文字) */
export function solveCrossword(c: CrosswordInstance, budget?: number): CrosswordCertificate | null {
  const letters = [...new Set(c.words.join(''))];
  let next = 1;
  const pick: number[][] = c.slots.map((s) => c.words.map((w) => (w.length === s.length ? next++ : 0)));
  const cellVar = new Map<string, number>();
  const cellLetter = (key: string, li: number): number => {
    const k = `${key}#${li}`;
    let v = cellVar.get(k);
    if (v === undefined) {
      v = next++;
      cellVar.set(k, v);
    }
    return v;
  };
  const clauses: number[][] = [];
  c.slots.forEach((s, i) => {
    const vs = pick[i].filter((v) => v > 0);
    clauses.push(vs);
    for (let a = 0; a < vs.length; a++) for (let b = a + 1; b < vs.length; b++) clauses.push([-vs[a], -vs[b]]);
    c.words.forEach((w, j) => {
      const v = pick[i][j];
      if (v === 0) return;
      for (let t = 0; t < s.length; t++) clauses.push([-v, cellLetter(slotCell(s, t).join(','), letters.indexOf(w[t]))]);
    });
  });
  // 1つのマスには1文字
  const keys = new Set([...cellVar.keys()].map((k) => k.slice(0, k.lastIndexOf('#'))));
  for (const key of keys) {
    const vs = letters.map((_, li) => cellVar.get(`${key}#${li}`)).filter((v): v is number => v !== undefined);
    for (let a = 0; a < vs.length; a++) for (let b = a + 1; b < vs.length; b++) clauses.push([-vs[a], -vs[b]]);
  }
  const sol = solveCdcl(next - 1, clauses, budget);
  if (!sol) return null;
  return pick.map((row) => row.findIndex((v) => v > 0 && sol[v - 1]));
}

export const crosswordProblem: ProblemDef<CrosswordInstance, CrosswordCertificate> = {
  id: 'crossword',
  name: { ja: 'クロスワードの穴埋め', en: 'Crossword Puzzle Filling' },
  category: 'puzzle',
  shape: 'crossword',
  summary: {
    ja: '語の一覧から、すべての枠に長さの合う語を入れ、交わるマスの文字をそろえられるか（同じ語を何度使ってもよい）',
    en: 'Can every slot get a word of the right length from the list so that crossing cells agree? (Words may be reused.)',
  },
  schema: crosswordSchema,
  verify: verifyCrossword,
  solveSmall: (c, o) => solveCrossword(c, o?.budget),
  size: (c) => c.slots.length + c.words.length,
  refs: (c): ElementRef[] => [
    ...c.slots.map((_, i): ElementRef => ({ kind: 'item', id: slotId(i) })),
    ...c.words.map((_, i): ElementRef => ({ kind: 'item', id: wordId(i) })),
  ],
  stats: (c): StatEntry[] => [
    { label: { ja: '盤面', en: 'Grid' }, value: `${c.rows}×${c.cols}` },
    { label: { ja: '枠', en: 'Slots' }, value: c.slots.length },
    { label: { ja: '語', en: 'Words' }, value: c.words.length },
  ],
};
