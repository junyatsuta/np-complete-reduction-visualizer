import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, formatClause, varRef, type Assignment } from '../../shared/cnf';
import type { Planar3SatInstance } from '../../problems/planar-3sat';
import { lightUpCellId, solveLightUp, type LightUpCertificate, type LightUpInstance } from '../../problems/light-up';
import { step } from '../helpers';
import { normalizeClause } from '../planar-3sat-to-nurikabe/layout';
import { buildTileLayout, tileKey } from './layout';
import { PORT_CELL, TILE, TILES, type Port } from './tiles';

interface Board {
  instance: LightUpInstance;
  /** 黒でないマス → どの部分で作ったか（'var:1'、'clause:0'） */
  owner: Map<number, string>;
  /** 変数 → 入力のタイルの右の出入口のマス（照明があれば真） */
  inputs: Map<number, number>;
}

const OPPOSITE: Record<Port, Port> = { N: 'S', S: 'N', E: 'W', W: 'E' };
const STEP: Record<Port, [number, number]> = { N: [-1, 0], S: [1, 0], E: [0, 1], W: [0, -1] };
const isOpen = (art: readonly string[], p: Port) => art[PORT_CELL[p][0]][PORT_CELL[p][1]] === '.';

function buildBoard(f: Planar3SatInstance): Board {
  const { tiles, sources } = buildTileLayout(f.numVars, f.clauses, f.sides);
  if (tiles.size === 0) {
    // 節がない（またはすべて常に真）：白マス1つの盤面
    return { instance: { rows: 1, cols: 1, cells: ['.'] }, owner: new Map([[0, 'var:0']]), inputs: new Map() };
  }
  const all = [...tiles.values()];
  const tr0 = Math.min(...all.map((t) => t.tr));
  const tr1 = Math.max(...all.map((t) => t.tr));
  const tc0 = Math.min(...all.map((t) => t.tc));
  const tc1 = Math.max(...all.map((t) => t.tc));
  const rows = (tr1 - tr0 + 1) * TILE;
  const cols = (tc1 - tc0 + 1) * TILE;
  const grid = Array.from({ length: rows }, () => new Array<string>(cols).fill('#'));
  const owner = new Map<number, string>();
  for (const t of all) {
    const art = TILES[t.name];
    // 出入口は、隣のタイルの向かいの出入口と組になっていなければならない
    for (const p of ['N', 'E', 'S', 'W'] as const) {
      if (!isOpen(art, p)) continue;
      const nb = tiles.get(tileKey(t.tr + STEP[p][0], t.tc + STEP[p][1]));
      if (!nb || !isOpen(TILES[nb.name], OPPOSITE[p])) throw new Error(`light-up layout: open port ${p} of ${t.name} at ${t.tr},${t.tc}`);
    }
    const R0 = (t.tr - tr0) * TILE;
    const C0 = (t.tc - tc0) * TILE;
    art.forEach((line, dr) => {
      for (let dc = 0; dc < TILE; dc++) {
        if (line[dc] === '#') continue;
        grid[R0 + dr][C0 + dc] = line[dc];
        owner.set((R0 + dr) * cols + C0 + dc, t.tag);
      }
    });
  }
  const inputs = new Map<number, number>();
  for (const [v, s] of sources) {
    const [r, c] = PORT_CELL.E;
    inputs.set(v, ((s.tr - tr0) * TILE + r) * cols + (s.tc - tc0) * TILE + c);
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

export const planar3SatToLightUp: ReductionDef<Planar3SatInstance, Assignment, LightUpInstance, LightUpCertificate> = {
  id: 'planar-3sat-to-light-up',
  from: 'planar-3sat',
  to: 'light-up',
  name: { ja: '平面3-SAT → 美術館', en: 'Planar 3-SAT → Light Up' },
  summary: {
    ja: '論理式を、照明の置き方で真偽を運ぶ線・分岐・NOT・OR の部品でできた平面の回路として盤面に描く。各節の出力は真でなければ解けない。',
    en: 'Draw the formula as a planar circuit of wire, splitter, NOT and OR gadgets in which the position of a light carries a truth value; every clause output must be true for the board to be solvable.',
  },
  experimental: true,
  experimentalNote: {
    ja: '部品の考え方は論文のもの（論文は回路SATから帰着）ですが、11×11 のタイルへの収め方、曲がり角、部品の並べ方はこのサイトで決めました。平面3-SAT から作る回路は交差しないので、論文の交差の部品は使いません。各タイルの働きと、小さな式での正しさはテストで確かめています。',
    en: 'The gadget ideas are from the paper (which reduces from Circuit-SAT), but fitting them into 11×11 tiles, the corners and the layout are this site’s own. The circuit built from planar 3-SAT has no crossings, so the paper’s crossover is not needed. Each tile and small formulas are checked by tests.',
  },
  blowup: {
    ja: '盤面は 121 · O((n + m)·m) マス（n = 変数の数、m = 節の数）',
    en: '121 · O((n + m)·m) cells (n variables, m clauses)',
  },
  references: [
    {
      authors: 'Brandon McPhail',
      title: 'Light Up is NP-complete',
      year: 2005,
      venue: 'manuscript, Reed College',
      locator: '§5、図2–6（線・曲がり角・分岐/NOT・端の止め方・OR/XNOR）',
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
      list.push({ kind: 'cell', id: lightUpCellId(Math.floor(x / instance.cols), x % instance.cols) });
      byTag.set(group, list);
    }
    const used = [...new Set(f.clauses.flat().map(Math.abs))].sort((a, b) => a - b);
    const trace = [
      step(
        { ja: '変数の線を引く', en: 'Draw the variable wires' },
        {
          ja: '変数ごとに、どちらに照明を置いてもよい2マスの「入力」から右へ線を引きます。線は黒マスの 1 と白マスの並びでできていて、照明が流れの前側の白マスにあれば真、後ろ側にあれば偽です。節へ足を出す所には、2 を中心にした分岐の部品を置きます。',
          en: 'Each variable starts with a two-cell input whose light may go either way, followed by a wire to the right. A wire alternates black 1s and white runs; the light sits on the forward cells for true and the backward cells for false. A splitter built around a 2 sends a copy to each clause.',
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
                    ? '足の先は、照明の位置が「真」でなければ数字を満たせない止めにします。'
                    : '足を OR の部品でまとめ、出力を 0 で止めます。0 のせいで OR の出力は真でなければならず、どれかのリテラルが真のときだけ解けます。'),
                en:
                  `Run a leg ${f.sides[j] === 'above' ? 'up' : 'down'} from each variable of ${formatClause(clause)} (through a NOT gadget where the value points the wrong way). ` +
                  (k === 1
                    ? 'The leg ends in a cap whose number can only be satisfied when the value is true.'
                    : 'The legs meet in OR gadgets whose output is capped with a 0, which forces the OR to be true, so the board is solvable only if some literal is true.'),
              },
          clauseWithLiterals(f, j + 1),
          byTag.get(`clause:${j}`) ?? [],
        ),
      );
    });
    return { instance, trace };
  },
  liftCertificate(f, g, lights) {
    const { inputs } = boardOf(f);
    return Array.from({ length: f.numVars }, (_, i) => {
      const x = inputs.get(i + 1);
      // 入力のタイルの右の出入口：照明があれば真
      return x !== undefined && lights[Math.floor(x / g.cols)]?.[x % g.cols] === true;
    });
  },
  pushCertificate(f, g, a) {
    const { inputs } = boardOf(f);
    const fixed = new Map<number, boolean>();
    for (const [v, x] of inputs) fixed.set(x, a[v - 1] === true);
    const sol = solveLightUp(g, { fixed, budget: 2_000_000 });
    if (sol === null) throw new Error('the assignment does not satisfy the formula');
    return sol;
  },
};
