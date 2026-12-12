import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, formatClause, varRef, type Assignment } from '../../shared/cnf';
import type { Planar3SatInstance } from '../../problems/planar-3sat';
import { nurikabeCellId, type NurikabeCertificate, type NurikabeInstance } from '../../problems/nurikabe';
import { solveNurikabe } from '../../problems/nurikabe/solve';
import { step } from '../helpers';
import { buildLayout, LayoutError, normalizeClause, type LayoutOptions, type PortRef } from './layout';
import { fillBackground, FillError } from './filler';

/** うまく置けない・埋められないときは、間隔を広げてやり直す（決定的） */
const SPACINGS = [
  { gap: 2, slack: 0, margin: 3 },
  { gap: 2, slack: 6, margin: 4 },
  { gap: 2, slack: 12, margin: 6 },
  { gap: 3, slack: 12, margin: 6 },
  { gap: 3, slack: 24, margin: 6 },
  { gap: 4, slack: 48, margin: 8 },
];
/** 部品の置き方に加えて、盤面の外周に空けるマスの数 */
type BoardOptions = LayoutOptions & { margin: number };
/** 置けなかったら次を試す。まず節の探す範囲を狭くして間隔を広げていき、それでもだめなら範囲を広げる（狭いほうが失敗が速い） */
const ATTEMPTS: BoardOptions[] = [12, 40].flatMap((reach) => SPACINGS.map((s) => ({ ...s, reach })));

interface Board {
  instance: NurikabeInstance;
  /** 数字のマス → どの部分で作ったか（'var:1'、'leg:0:2'、'clause:0'、'fill'） */
  owner: Map<number, string>;
  /** 変数 → 入力の部品の出口（2 のマス）と流れの向き */
  inputs: Map<number, PortRef>;
}

function tryBoard(f: Planar3SatInstance, opts: BoardOptions): Board {
  const { items, inputs } = buildLayout(f.numVars, f.clauses, f.sides, opts);
  if (items.length === 0) {
    // 節がない（またはすべて常に真）：1 だけの盤面
    return { instance: { rows: 1, cols: 1, clues: [[1]] }, owner: new Map([[0, 'fill']]), inputs: new Map() };
  }
  const M = opts.margin;
  const r0 = Math.min(...items.map((i) => i.r0)) - M;
  const c0 = Math.min(...items.map((i) => i.c0)) - M;
  const rows = Math.max(...items.map((i) => i.r0 + i.art.length)) + M - r0;
  const cols = Math.max(...items.map((i) => i.c0 + Math.max(...i.art.map((l) => l.length)))) + M - c0;
  const N = rows * cols;
  const gadget = new Uint8Array(N);
  const clue = new Int32Array(N);
  const owner = new Map<number, string>();
  for (const it of items) {
    it.art.forEach((line, dr) => {
      for (let dc = 0; dc < line.length; dc++) {
        const ch = line[dc];
        if (ch === ' ') continue;
        const x = (it.r0 + dr - r0) * cols + (it.c0 + dc - c0);
        gadget[x] = 1;
        if (ch === '.') continue;
        const v = Number(ch);
        if (clue[x] !== 0 && clue[x] !== v) throw new Error('gadgets overlap with different numbers');
        clue[x] = v;
        if (!owner.has(x)) owner.set(x, it.tag);
      }
    });
  }
  for (const x of fillBackground({ rows, cols, gadget, clue })) {
    clue[x] = 1;
    owner.set(x, 'fill');
  }
  const clues = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => (clue[r * cols + c] === 0 ? null : clue[r * cols + c])));
  const shifted = new Map<number, PortRef>();
  for (const [v, p] of inputs) shifted.set(v, { cell: [p.cell[0] - r0, p.cell[1] - c0], dir: p.dir });
  return { instance: { rows, cols, clues }, owner, inputs: shifted };
}

/** 直前の結果を覚えておく（逆算・押し出しで同じ盤面を作り直さないため。結果は入力だけで決まる） */
const cache: { key: string; board: Board }[] = [];

function buildBoard(f: Planar3SatInstance): Board {
  const key = JSON.stringify([f.numVars, f.clauses, f.sides]);
  const hit = cache.find((c) => c.key === key);
  if (hit) return hit.board;
  let last: unknown = null;
  for (const opts of ATTEMPTS) {
    try {
      const board = tryBoard(f, opts);
      cache.unshift({ key, board });
      cache.length = Math.min(cache.length, 4);
      return board;
    } catch (e) {
      if (!(e instanceof LayoutError || e instanceof FillError)) throw e;
      last = e;
    }
  }
  throw last;
}

/** 入力の部品の出口の 2 から見て、流れの後ろ（true）と前（false）のマス */
const DSTEP = { R: [0, 1], L: [0, -1], D: [1, 0], U: [-1, 0] } as const;
const sideCell = (p: PortRef, behind: boolean): [number, number] => {
  const [dr, dc] = DSTEP[p.dir];
  const s = behind ? -1 : 1;
  return [p.cell[0] + s * dr, p.cell[1] + s * dc];
};

export const planar3SatToNurikabe: ReductionDef<Planar3SatInstance, Assignment, NurikabeInstance, NurikabeCertificate> = {
  id: 'planar-3sat-to-nurikabe',
  from: 'planar-3sat',
  to: 'nurikabe',
  name: { ja: '平面3-SAT → ぬりかべ', en: 'Planar 3-SAT → Nurikabe' },
  summary: {
    ja: '論理式を、線・分岐・NOT・OR の部品でできた平面の回路として盤面に描く。各節の出力は真でなければ解けない。',
    en: 'Draw the formula as a planar circuit of wire, splitter, NOT and OR gadgets; every clause output must be true for the board to be solvable.',
  },
  experimental: true,
  experimentalNote: {
    ja: '部品は論文のものですが、部品の並べ方と空きマスの埋め方は論文に書かれていないため、このサイトで決めました。小さな式ではテストで正しさを確かめています。',
    en: 'The gadgets are from the paper, but the paper does not say how to lay them out or fill the empty cells; this site’s layout and filling are its own and are checked by tests on small formulas.',
  },
  blowup: {
    ja: '盤面は O((n + m)²) マス（n = 変数の数、m = 節の数）',
    en: 'O((n + m)²) cells (n variables, m clauses)',
  },
  references: [
    {
      authors: 'Markus Holzer, Andreas Klein, Martin Kutrib',
      title: 'On the NP-completeness of the Nurikabe pencil puzzle and variants thereof',
      year: 2004,
      venue: 'Proceedings of the 3rd International Conference on FUN with Algorithms, pp. 77–89',
      locator: '§3、図2–8（線・入力・出力・分岐・NOT・位相・OR の部品）',
    },
    {
      authors: 'David Lichtenstein',
      title: 'Planar formulae and their uses',
      year: 1982,
      venue: 'SIAM Journal on Computing 11(2), pp. 329–343',
      locator: '平面3-SAT の形',
    },
  ],
  reduce(f) {
    const { instance, owner } = buildBoard(f);
    const byTag = new Map<string, ElementRef[]>();
    for (const [x, tag] of [...owner.entries()].sort((a, b) => a[0] - b[0])) {
      const group = tag === 'fill' ? 'fill' : tag.startsWith('var:') ? 'vars' : `clause:${tag.split(':')[1]}`;
      const list = byTag.get(group) ?? [];
      list.push({ kind: 'cell', id: nurikabeCellId(Math.floor(x / instance.cols), x % instance.cols) });
      byTag.set(group, list);
    }
    const used = [...new Set(f.clauses.flat().map(Math.abs))].sort((a, b) => a - b);
    const trace = [
      step(
        { ja: '変数の線を引く', en: 'Draw the variable wires' },
        {
          ja: '変数ごとに「入力」の部品を置き、右へ線を伸ばします。線の上の 2 は左右どちらかのマスと島を作り、流れの後ろ側を白にすると真、前側を白にすると偽です。節へ足を出す所には分岐の部品を置きます。',
          en: 'Each variable gets an input gadget and a wire to the right. Every 2 on the wire joins the cell behind it (true) or ahead of it (false). Splitters send a copy of the value to each clause.',
        },
        used.map(varRef),
        byTag.get('vars') ?? [],
      ),
    ];
    f.clauses.forEach((clause, j) => {
      const cells = byTag.get(`clause:${j}`) ?? [];
      const lits = normalizeClause(clause);
      trace.push(
        step(
          { ja: `節 C${j + 1} を置く`, en: `Place clause C${j + 1}` },
          lits === null
            ? { ja: `${formatClause(clause)} は x と ¬x を両方含み、常に真なので何も置きません。`, en: `${formatClause(clause)} contains x and ¬x, so it is always true and needs no gadget.` }
            : {
                ja: `${formatClause(clause)} の各変数から足を${f.sides[j] === 'above' ? '上' : '下'}へ伸ばし（否定は NOT の部品を通す）、OR の部品でまとめて「出力」の部品につなぎます。出力の部品は入力が真のときしか解けません。足どうしの位相は、位相をずらす部品でそろえます。`,
                en: `Run a leg ${f.sides[j] === 'above' ? 'up' : 'down'} from each variable of ${formatClause(clause)} (through a NOT gadget for a negated literal), join them with OR gadgets and end in an output gadget, which is solvable only when its input is true. Phase shifters keep the wires in step.`,
              },
          clauseWithLiterals(f, j + 1),
          cells,
        ),
      );
    });
    trace.push(
      step(
        { ja: '残りを 1 で埋める', en: 'Fill the rest with 1s' },
        {
          ja: '部品のない所に 1 を置き、黒マスが 2×2 に固まらないようにします。1 は互いに、また部品の白マスと隣り合わないように置くので、黒マスは一続きのままです。',
          en: 'Put 1s in the empty area so no 2×2 block can be all black. The 1s never touch each other or the gadgets’ white cells, so the black cells stay connected.',
        },
        [],
        byTag.get('fill') ?? [],
      ),
    );
    return { instance, trace };
  },
  liftCertificate(f, _g, shaded) {
    const { inputs } = buildBoard(f);
    return Array.from({ length: f.numVars }, (_, i) => {
      const p = inputs.get(i + 1);
      if (p === undefined) return false;
      // 入力の部品の出口の 2：流れの後ろ側のマスが白なら真
      const [r, c] = sideCell(p, true);
      return shaded[r]?.[c] === false;
    });
  },
  pushCertificate(f, instance, a) {
    const { inputs } = buildBoard(f);
    const restrict = new Map<number, (island: readonly number[]) => boolean>();
    for (const [v, p] of inputs) {
      const [r, c] = sideCell(p, a[v - 1] === true);
      const want = r * instance.cols + c;
      restrict.set(p.cell[0] * instance.cols + p.cell[1], (island) => island.includes(want));
    }
    const sol = solveNurikabe(instance, { restrict, budget: 5_000_000 });
    if (sol === null) throw new Error('the assignment does not satisfy the formula');
    return sol;
  },
};
