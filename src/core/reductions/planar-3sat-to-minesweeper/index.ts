import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, formatClause, varRef, type Assignment } from '../../shared/cnf';
import type { Planar3SatInstance } from '../../problems/planar-3sat';
import {
  minesweeperCellId,
  solveMinesweeper,
  type MinesweeperCertificate,
  type MinesweeperInstance,
} from '../../problems/minesweeper';
import { step } from '../helpers';
import { normalizeClause } from '../planar-3sat-to-nurikabe/layout';
import { buildTileLayout, tileKey } from './layout';
import { PORT_CELL, TILE, TILES, type Port } from './tiles';

interface Board {
  instance: MinesweeperInstance;
  /** '0' でないマス → どの部分で作ったか（'var:1'、'clause:0'） */
  owner: Map<number, string>;
  /** 変数 → 入力のタイルの右の出入口の、すぐ右のマス（地雷があれば真） */
  inputs: Map<number, number>;
}

const OPPOSITE: Record<Port, Port> = { N: 'S', S: 'N', E: 'W', W: 'E' };
const STEP: Record<Port, [number, number]> = { N: [-1, 0], S: [1, 0], E: [0, 1], W: [0, -1] };
const isOpen = (art: readonly string[], p: Port) => art[PORT_CELL[p][0]][PORT_CELL[p][1]] === '?';

function buildBoard(f: Planar3SatInstance): Board {
  const { tiles, sources } = buildTileLayout(f.numVars, f.clauses, f.sides);
  if (tiles.size === 0) {
    // 節がない（またはすべて常に真）：開いていないマス1つの盤面
    return { instance: { rows: 1, cols: 1, cells: ['?'] }, owner: new Map([[0, 'var:0']]), inputs: new Map() };
  }
  const all = [...tiles.values()];
  const tr0 = Math.min(...all.map((t) => t.tr));
  const tr1 = Math.max(...all.map((t) => t.tr));
  const tc0 = Math.min(...all.map((t) => t.tc));
  const tc1 = Math.max(...all.map((t) => t.tc));
  const rows = (tr1 - tr0 + 1) * TILE;
  const cols = (tc1 - tc0 + 1) * TILE;
  const grid = Array.from({ length: rows }, () => new Array<string>(cols).fill('0'));
  const owner = new Map<number, string>();
  for (const t of all) {
    const art = TILES[t.name];
    // 出入口は、隣のタイルの向かいの出入口と組になっていなければならない
    for (const p of ['N', 'E', 'S', 'W'] as const) {
      if (!isOpen(art, p)) continue;
      const nb = tiles.get(tileKey(t.tr + STEP[p][0], t.tc + STEP[p][1]));
      if (!nb || !isOpen(TILES[nb.name], OPPOSITE[p])) throw new Error(`minesweeper layout: open port ${p} of ${t.name} at ${t.tr},${t.tc}`);
    }
    const R0 = (t.tr - tr0) * TILE;
    const C0 = (t.tc - tc0) * TILE;
    art.forEach((line, dr) => {
      for (let dc = 0; dc < TILE; dc++) {
        if (line[dc] === '0') continue;
        grid[R0 + dr][C0 + dc] = line[dc];
        owner.set((R0 + dr) * cols + C0 + dc, t.tag);
      }
    });
  }
  const inputs = new Map<number, number>();
  for (const [v, s] of sources) {
    const [r, c] = PORT_CELL.E;
    inputs.set(v, ((s.tr - tr0) * TILE + r) * cols + (s.tc - tc0) * TILE + c + 1);
  }
  return { instance: { rows, cols, cells: grid.map((row) => row.join('')) }, owner, inputs };
}

/** 直前の結果を覚えておく（逆算・押し出しで同じ盤面を作り直さないため。結果は入力だけで決まる） */
const cache: { key: string; board: Board }[] = [];
function boardOf(f: Planar3SatInstance): Board {
  const key = JSON.stringify([f.numVars, f.clauses, f.sides]);
  const hit = cache.find((c) => c.key === key);
  if (hit) return hit.board;
  const board = buildBoard(f);
  cache.unshift({ key, board });
  cache.length = Math.min(cache.length, 4);
  return board;
}

export const planar3SatToMinesweeper: ReductionDef<Planar3SatInstance, Assignment, MinesweeperInstance, MinesweeperCertificate> = {
  id: 'planar-3sat-to-minesweeper',
  from: 'planar-3sat',
  to: 'minesweeper',
  name: { ja: '平面3-SAT → マインスイーパ', en: 'Planar 3-SAT → Minesweeper' },
  summary: {
    ja: '論理式を、地雷の位置で真偽を運ぶ線・分岐・NOT の部品でできた平面の回路として盤面に描く。節の部品の数字は、つながる線のどれかが真でなければ満たせない。',
    en: 'Draw the formula as a planar circuit of wire, splitter and NOT gadgets in which the position of a mine carries a truth value; the number in each clause gadget can only be satisfied if one of its wires is true.',
  },
  experimental: true,
  experimentalNote: {
    ja: '線・分岐・NOT・線の止め方の考え方は論文のもの（論文は回路SATから帰着）ですが、9×9 のタイルへの収め方、曲がり角、節の部品、部品の並べ方はこのサイトで決めました。平面3-SAT から作る回路は交差しないので、論文の交差の部品は使いません。各タイルの働きと、小さな式での正しさはテストで確かめています。',
    en: 'The ideas for the wire, splitter, NOT and wire ends come from the paper (which reduces from Circuit-SAT), but fitting them into 9×9 tiles, the corners, the clause gadgets and the layout are this site’s own. The circuit built from planar 3-SAT has no crossings, so the paper’s crossover is not needed. Each tile and small formulas are checked by tests.',
  },
  blowup: {
    ja: '盤面は 81 · O((n + m)·m) マス（n = 変数の数、m = 節の数）',
    en: '81 · O((n + m)·m) cells (n variables, m clauses)',
  },
  references: [
    {
      authors: 'Richard Kaye',
      title: 'Minesweeper is NP-complete',
      year: 2000,
      venue: 'The Mathematical Intelligencer 22(2), pp. 9–15',
      locator: '図6–9（線・曲がり角・線の終わり・分岐・NOT）',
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
    const { instance, owner } = boardOf(f);
    const byTag = new Map<string, ElementRef[]>();
    for (const [x, tag] of [...owner.entries()].sort((a, b) => a[0] - b[0])) {
      const group = tag.startsWith('var:') ? 'vars' : tag;
      const list = byTag.get(group) ?? [];
      list.push({ kind: 'cell', id: minesweeperCellId(Math.floor(x / instance.cols), x % instance.cols) });
      byTag.set(group, list);
    }
    const used = [...new Set(f.clauses.flat().map(Math.abs))].sort((a, b) => a - b);
    const trace = [
      step(
        { ja: '変数の線を引く', en: 'Draw the variable wires' },
        {
          ja: '変数ごとに、旗に囲まれた「入力」のマスから右へ線を引きます。線は開いていないマスと数字の並びでできていて、数字のせいで隣り合うマスの一方だけが地雷になるので、地雷の位置が線に沿って伝わります。入力のすぐ右のマスに地雷があれば真です。節へ足を出す所には分岐の部品を置きます。',
          en: 'Each variable starts with an input cell surrounded by flags, followed by a wire to the right. A wire is a row of unopened cells and numbers; the numbers force exactly one of each neighbouring pair to be a mine, so the position of the mines travels along the wire. The variable is true when the cell just right of the input holds a mine. A splitter sends a copy to each clause.',
        },
        used.map(varRef),
        byTag.get('vars') ?? [],
      ),
    ];
    f.clauses.forEach((clause, j) => {
      const lits = normalizeClause(clause);
      const k = lits?.length ?? 0;
      trace.push(
        step(
          { ja: `節 C${j + 1} を置く`, en: `Place clause C${j + 1}` },
          lits === null
            ? { ja: `${formatClause(clause)} は x と ¬x を両方含み、常に真なので何も置きません。`, en: `${formatClause(clause)} contains x and ¬x, so it is always true and needs no gadget.` }
            : {
                ja:
                  `${formatClause(clause)} の各変数から足を${f.sides[j] === 'above' ? '上' : '下'}へ伸ばします（値の向きが合わない足には NOT の部品を入れる）。` +
                  (k === 1
                    ? '足の先は、地雷の位置が「真」でなければ数字を満たせない止めにします。'
                    : '足の先を節の部品の中央の数字に集めます。この数字は「遊び」のマスだけでは満たせず、リテラルが真の足の先の地雷が1つ以上いるので、どれかのリテラルが真のときだけ解けます。'),
                en:
                  `Run a leg ${f.sides[j] === 'above' ? 'up' : 'down'} from each variable of ${formatClause(clause)} (through a NOT gadget where the value points the wrong way). ` +
                  (k === 1
                    ? 'The leg ends in a cap whose numbers can only be satisfied when the value is true.'
                    : 'The legs end at the central number of the clause gadget. Its spare cells cannot supply enough mines on their own, so at least one leg must bring a true literal.'),
              },
          clauseWithLiterals(f, j + 1),
          byTag.get(`clause:${j}`) ?? [],
        ),
      );
    });
    return { instance, trace };
  },
  liftCertificate(f, g, mines) {
    const { inputs } = boardOf(f);
    return Array.from({ length: f.numVars }, (_, i) => {
      const x = inputs.get(i + 1);
      // 入力のタイルの右の出入口の、すぐ右のマス：地雷があれば真
      return x !== undefined && mines[Math.floor(x / g.cols)]?.[x % g.cols] === true;
    });
  },
  pushCertificate(f, g, a) {
    const { inputs } = boardOf(f);
    const fixed = new Map<number, boolean>();
    for (const [v, x] of inputs) fixed.set(x, a[v - 1] === true);
    const sol = solveMinesweeper(g, { fixed, budget: 2_000_000 });
    if (sol === null) throw new Error('the assignment does not satisfy the formula');
    return sol;
  },
};
