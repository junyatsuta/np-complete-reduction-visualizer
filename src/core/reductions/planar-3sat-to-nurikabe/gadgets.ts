/**
 * ぬりかべの部品（Holzer, Klein, Kutrib 2004 の図）。
 * '.' は数字のないマス、数字は手がかり、' ' は部品に含まれないマス。
 *
 * 信号は「2 の島がどちらへ伸びるか」で運ぶ。流れの向きに対して、2 の後ろ側のマスが白なら真、前側が白なら偽。
 * 線（ワイヤ）は 2 が3マスおきに並び、6マスで1周期。部品の出入口（interface）は、上下（または左右）を 1 に
 * はさまれた 2 のマス。
 */

export type Dir = 'R' | 'L' | 'U' | 'D';
export interface Port {
  name: string;
  io: 'in' | 'out';
  /** 信号の流れる向き */
  dir: Dir;
  /** 出入口の 2 のマス（部品の中の行・列） */
  cell: [number, number];
}
export interface Gadget {
  art: string[];
  ports: Port[];
}

const WIRE = ['....1....', '.1.1.1.1.', '.........', '.2..2..2.', '.........', '.1.1.1.1.', '....1....'];
const INPUT = ['1.1.1..', '.....1.', '.1.1...', '.....2.', '.1.1...', '.....1.', '1.1.1..'];
const OUTPUT = ['.......', '.1..2.1', '.......', '.2..2.1', '.......', '.1..2.1', '.......'];
const SPLIT = [
  '  .......',
  '  .1.2.1.',
  '  .......',
  '.........',
  '.1.2.2.2.',
  '.........',
  '.2..2..1.',
  '.........',
  '.1.2.2.2.',
  '.........',
  '  .......',
  '  .1.2.1.',
  '  .......',
];
const NOT = ['...1.....', '.1...1.1.', '...2.....', '.2.....2.', '.....2...', '.1.1...1.', '.....1...'];
/**
 * 位相をずらす部品（論文の図7）。論文の図のままでは、入力が偽で出力が真になる解も残るため、
 * 最下行の e 列に 1 を1つ足している（計算機で全解を数えて確かめた）。
 */
const PHASE = [
  '   ..1.1..    ',
  '....1...1.....',
  '.1.1.2....1.1.',
  '.......2......',
  '.2..2....2..2.',
  '......1.1.....',
  '.1.1.1.1.2..1.',
  '....1.........',
];
const OR = [
  ' .......      ',
  ' .1.2.1.      ',
  ' .......      ',
  '.........1....',
  '1.2.2.2.1.1.1.',
  '..............',
  '.1.1..2..2..2.',
  '..............',
  '1.2.2.2.1.1.1.',
  '.........1....',
  ' .......      ',
  ' .1.2.1.      ',
  ' .......      ',
];

const width = (art: readonly string[]) => Math.max(...art.map((l) => l.length));
const pad = (art: readonly string[]) => {
  const w = width(art);
  return art.map((l) => l.padEnd(w, ' '));
};

/** 時計回りに90°回す */
export function rotate(g: Gadget): Gadget {
  const a = pad(g.art);
  const h = a.length;
  const w = width(a);
  const art = Array.from({ length: w }, (_, c) => Array.from({ length: h }, (_, r) => a[h - 1 - r][c]).join(''));
  const turn: Record<Dir, Dir> = { R: 'D', D: 'L', L: 'U', U: 'R' };
  return { art, ports: g.ports.map((p) => ({ ...p, dir: turn[p.dir], cell: [p.cell[1], h - 1 - p.cell[0]] })) };
}
/** 左右を反転する */
export function mirror(g: Gadget): Gadget {
  const a = pad(g.art);
  const w = width(a);
  const swap: Record<Dir, Dir> = { R: 'L', L: 'R', U: 'U', D: 'D' };
  return { art: a.map((l) => [...l].reverse().join('')), ports: g.ports.map((p) => ({ ...p, dir: swap[p.dir], cell: [p.cell[0], w - 1 - p.cell[1]] })) };
}
/** 上下を反転する */
export function flip(g: Gadget): Gadget {
  const a = pad(g.art);
  const h = a.length;
  const swap: Record<Dir, Dir> = { U: 'D', D: 'U', R: 'R', L: 'L' };
  return { art: [...a].reverse(), ports: g.ports.map((p) => ({ ...p, dir: swap[p.dir], cell: [h - 1 - p.cell[0], p.cell[1]] })) };
}
export function rotations(g: Gadget, k: number): Gadget {
  let out = g;
  for (let i = 0; i < ((k % 4) + 4) % 4; i++) out = rotate(out);
  return out;
}

const port = (name: string, io: 'in' | 'out', dir: Dir, r: number, c: number): Port => ({ name, io, dir, cell: [r, c] });

export const G_WIRE: Gadget = { art: WIRE, ports: [port('in', 'in', 'R', 3, 1), port('out', 'out', 'R', 3, 7)] };
export const G_INPUT: Gadget = { art: INPUT, ports: [port('out', 'out', 'R', 3, 5)] };
export const G_OUTPUT: Gadget = { art: OUTPUT, ports: [port('in', 'in', 'R', 3, 1)] };
/** 線の終わり（真・偽どちらも受け入れる）。入力の部品を左右反転したもの */
export const G_TERM: Gadget = { art: mirror({ art: INPUT, ports: [] }).art, ports: [port('in', 'in', 'R', 3, 1)] };
export const G_SPLIT: Gadget = {
  art: SPLIT,
  ports: [port('in', 'in', 'R', 6, 1), port('up', 'out', 'U', 1, 5), port('down', 'out', 'D', 11, 5)],
};
export const G_NOT: Gadget = { art: NOT, ports: [port('in', 'in', 'R', 3, 1), port('out', 'out', 'R', 3, 7)] };
export const G_PHASE: Gadget = { art: PHASE, ports: [port('in', 'in', 'R', 4, 1), port('out', 'out', 'R', 4, 12)] };
export const G_OR: Gadget = {
  art: OR,
  ports: [port('a', 'in', 'D', 1, 4), port('b', 'in', 'U', 11, 4), port('out', 'out', 'R', 6, 12)],
};

export const findPort = (g: Gadget, name: string): Port => {
  const p = g.ports.find((x) => x.name === name);
  if (!p) throw new Error(`no port ${name}`);
  return p;
};
/** 向き dir の出口（io を指定すればその種類だけ） */
export const portByDir = (g: Gadget, dir: Dir, io?: 'in' | 'out'): Port => {
  const p = g.ports.find((x) => x.dir === dir && (io === undefined || x.io === io));
  if (!p) throw new Error(`no port towards ${dir}`);
  return p;
};
