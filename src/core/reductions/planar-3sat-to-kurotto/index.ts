import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, formatClause, varRef, type Assignment } from '../../shared/cnf';
import type { Planar3SatInstance } from '../../problems/planar-3sat';
import { kurottoCellId, solveKurotto, type KurottoCertificate, type KurottoInstance } from '../../problems/kurotto';
import { step } from '../helpers';
import { normalizeClause } from '../planar-3sat-to-nurikabe/layout';
import { buildTileLayout, tileKey } from './layout';
import { PORT_CELL, SEMANTICS, TILE, TILES, tileValue, type Port } from './tiles';

interface Board {
  instance: KurottoInstance;
  /** 丸のマス → どの部分で作ったか（'var:1'、'clause:0'） */
  owner: Map<number, string>;
  /** 変数 → 入力のタイルの、最初の 1 の真上のマス（黒なら真） */
  inputs: Map<number, number>;
}

const OPPOSITE: Record<Port, Port> = { N: 'S', S: 'N', E: 'W', W: 'E' };
const STEP: Record<Port, [number, number]> = { N: [-1, 0], S: [1, 0], E: [0, 1], W: [0, -1] };

function buildBoard(f: Planar3SatInstance): Board {
  const { tiles, sources } = buildTileLayout(f.numVars, f.clauses, f.sides);
  if (tiles.size === 0) {
    // 節がない（またはすべて常に真）：塗れるマス1つの盤面
    return { instance: { rows: 1, cols: 1, cells: [[-1]] }, owner: new Map(), inputs: new Map() };
  }
  const all = [...tiles.values()];
  const tr0 = Math.min(...all.map((t) => t.tr));
  const tr1 = Math.max(...all.map((t) => t.tr));
  const tc0 = Math.min(...all.map((t) => t.tc));
  const tc1 = Math.max(...all.map((t) => t.tc));
  const rows = (tr1 - tr0 + 1) * TILE;
  const cols = (tc1 - tc0 + 1) * TILE;
  const cells = Array.from({ length: rows }, () => new Array<number>(cols).fill(-1));
  const owner = new Map<number, string>();
  for (const t of all) {
    // 出入口は、隣のタイルの向かいの出入口と組になっていなければならない
    for (const p of SEMANTICS[t.name].ports) {
      const nb = tiles.get(tileKey(t.tr + STEP[p][0], t.tc + STEP[p][1]));
      if (!nb || !SEMANTICS[nb.name].ports.includes(OPPOSITE[p])) throw new Error(`kurotto layout: open port ${p} of ${t.name} at ${t.tr},${t.tc}`);
    }
    const R0 = (t.tr - tr0) * TILE;
    const C0 = (t.tc - tc0) * TILE;
    TILES[t.name].forEach((line, dr) => {
      for (let dc = 0; dc < TILE; dc++) {
        const v = tileValue(line[dc]);
        if (v < 0) continue;
        cells[R0 + dr][C0 + dc] = v;
        owner.set((R0 + dr) * cols + C0 + dc, t.tag);
      }
    });
  }
  const inputs = new Map<number, number>();
  for (const [v, s] of sources) {
    const [r] = PORT_CELL.W;
    inputs.set(v, ((s.tr - tr0) * TILE + r) * cols + (s.tc - tc0) * TILE + 6);
  }
  return { instance: { rows, cols, cells }, owner, inputs };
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

export const planar3SatToKurotto: ReductionDef<Planar3SatInstance, Assignment, KurottoInstance, KurottoCertificate> = {
  id: 'planar-3sat-to-kurotto',
  from: 'planar-3sat',
  to: 'kurotto',
  name: { ja: '平面3-SAT → クロット', en: 'Planar 3-SAT → Kurotto' },
  summary: {
    ja: '論理式を、黒マスの並びで真偽を運ぶ「1 2 2」の線・分岐・NOT の部品でできた平面の回路として盤面に描く。節の部品の大きな数字は、つながる線のどれかが真でなければ満たせない。',
    en: 'Draw the formula as a planar circuit of “1 2 2” wires, splitters and NOT gadgets in which the pattern of shaded cells carries a truth value; the large numbers of each clause gadget can only be met if one of its wires is true.',
  },
  experimental: true,
  experimentalNote: {
    ja: '線（1 2 2 の並び）・分岐と曲がり角（1 の丸の鎖）・NOT（3 の丸）は、論文の図のとおりです。12×12 のタイルへの収め方、線の終わり、節の部品の形（論文の 19 の代わりに、通り道の長さ + 1 の丸）、部品の並べ方は、このサイトで決めました。各タイルの働きと、小さな式での正しさはテストで確かめています。',
    en: 'The wire (the 1 2 2 pattern), the splitter and corner (chains of 1-circles) and the NOT (3-circles) follow the paper’s figures, but fitting them into 12×12 tiles, the wire ends, the shape of the clause gadgets (circles holding the channel length + 1 instead of the paper’s 19) and the layout are this site’s own. Each tile and small formulas are checked by tests.',
  },
  blowup: {
    ja: '盤面は 144 · O((n + m)·m) マス（n = 変数の数、m = 節の数）',
    en: '144 · O((n + m)·m) cells (n variables, m clauses)',
  },
  references: [
    {
      authors: 'Chuzo Iwamoto, Tatsuaki Ibusuki',
      title: 'Polynomial-Time Reductions from 3SAT to Kurotto and Juosan Puzzles',
      year: 2020,
      venue: 'IEICE Transactions on Information and Systems E103-D(3), pp. 500–505',
      locator: '§2、図3–7（変数・節・分岐と曲がり角・NOT）',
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
      list.push({ kind: 'cell', id: kurottoCellId(Math.floor(x / instance.cols), x % instance.cols) });
      byTag.set(group, list);
    }
    const used = [...new Set(f.clauses.flat().map(Math.abs))].sort((a, b) => a - b);
    const trace = [
      step(
        { ja: '変数の線を引く', en: 'Draw the variable wires' },
        {
          ja: '変数ごとに、左端が数字のない丸の線を右へ引きます。線は、数字 1 2 2 の並びを、上下の塗れるマスではさんだ帯です。1 は接する黒マスが1つだけ、2 は2つのかたまりを求めます。そのため、上の列が ■□□・下の列が □■■ の並びか、その逆の並びのどちらかが、線全体に続きます。1 の真上が黒なら真です。節へ足を出す所には、1 の丸とマスを交互に並べた鎖で値を分ける分岐を置きます。',
          en: 'Each variable gets a wire to the right that starts at an empty circle. A wire is a band of numbers 1 2 2 between two rows of shadable cells; a 1 wants exactly one shaded cell and a 2 a block of two, so either “■□□ above, □■■ below” or the opposite pattern runs along the whole wire. The variable is true when the cell above each 1 is shaded. A splitter, a chain of 1-circles and cells, copies the value into each leg.',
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
                  `${formatClause(clause)} の各変数から足を${f.sides[j] === 'above' ? '上' : '下'}へ伸ばします（値の向きが合わない足には、3 の丸を使う NOT の部品を入れる）。` +
                  (k === 1
                    ? '足の先は、1 の丸で黒マスを決め、値が「真」でなければ合わない止めにします。'
                    : `足の先を節の部品に集めます。部品の通り道はすべて黒になり、まわりの丸の数字（${k === 2 ? 5 : 7}）に届くには、線の端の「遊び」のマスをちょうど1つ加えなければなりません。遊びのマスは、となりの線のマスが白のとき（リテラルが真のとき）しか塗れません。`),
                en:
                  `Run a leg ${f.sides[j] === 'above' ? 'up' : 'down'} from each variable of ${formatClause(clause)} (through a NOT gadget built from 3-circles where the value points the wrong way). ` +
                  (k === 1
                    ? 'The leg ends in a cap whose 1-circle fixes a shaded cell, which only fits a true value.'
                    : `The legs meet at the clause gadget. Its channel is fully shaded, and to reach the circles’ number (${k === 2 ? 5 : 7}) exactly one spare cell at the end of a wire must be added. A spare cell can only be shaded when the neighbouring wire cell is unshaded, i.e. when its literal is true.`),
              },
          clauseWithLiterals(f, j + 1),
          byTag.get(`clause:${j}`) ?? [],
        ),
      );
    });
    return { instance, trace };
  },
  liftCertificate(f, g, black) {
    const { inputs } = boardOf(f);
    return Array.from({ length: f.numVars }, (_, i) => {
      const x = inputs.get(i + 1);
      return x !== undefined && black[Math.floor(x / g.cols)]?.[x % g.cols] === true;
    });
  },
  pushCertificate(f, g, a) {
    const { inputs } = boardOf(f);
    const fixed = new Map<number, boolean>();
    for (const [v, x] of inputs) fixed.set(x, a[v - 1] === true);
    const sol = solveKurotto(g, { fixed, budget: 2_000_000 });
    if (sol === null) throw new Error('the assignment does not satisfy the formula');
    return sol;
  },
};
