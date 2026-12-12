import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, formatClause, varRef, type Assignment } from '../../shared/cnf';
import type { Planar3SatInstance } from '../../problems/planar-3sat';
import { juosanCellId, solveJuosan, type JuosanCertificate, type JuosanInstance } from '../../problems/juosan';
import { step } from '../helpers';
import { normalizeClause } from '../planar-3sat-to-nurikabe/layout';
import { assemble, BLOCK, BLOCK_PROBE, LINK_N, LINK_S, NOT_V, UNIT, type Placed, type Rect } from './gadgets';
import { buildUnitLayout } from './layout';

interface Board {
  instance: JuosanInstance;
  /** 数字のある領域のマス → どの部分で作ったか（'var:1'、'clause:0'） */
  owner: Map<number, string>;
  /** 変数 → 値を読むマス（縦棒なら偽、横棒なら真） */
  inputs: Map<number, number>;
}

function buildBoard(f: Planar3SatInstance): Board {
  const L = buildUnitLayout(f.numVars, f.clauses, f.sides);
  if (L.blocks.length === 0 && L.nots.length === 0) {
    // 節がない（またはすべて常に真）：数字のない1マスの盤面
    return { instance: { rows: 1, cols: 1, regions: [[0]], numbers: [null] }, owner: new Map(), inputs: new Map() };
  }
  const units = [...L.blocks, ...L.nots];
  const stripUnits = L.strips.map((s) => Math.floor(s.row / UNIT));
  const ur0 = Math.min(...units.map((u) => u.ur), ...stripUnits);
  const ur1 = Math.max(...units.map((u) => u.ur), ...stripUnits);
  const uc1 = Math.max(...units.map((u) => u.uc), ...L.strips.map((s) => Math.floor(s.c1 / UNIT)));
  const rows = (ur1 - ur0 + 1) * UNIT;
  const cols = (uc1 + 1) * UNIT;
  const placed: Placed[] = [];
  const put = (xs: readonly Rect[], ur: number, uc: number, tag: string) => {
    for (const x of xs) placed.push({ ...x, r: x.r + (ur - ur0) * UNIT, c: x.c + uc * UNIT, tag });
  };
  for (const b of L.blocks) put(BLOCK, b.ur, b.uc, b.tag);
  for (const b of L.nots) put(NOT_V, b.ur, b.uc, b.tag);
  for (const l of L.links) put((l.dir === 'N' ? LINK_N : LINK_S).rects, l.ur, l.uc, l.tag);
  for (const s of L.strips) placed.push({ r: s.row - ur0 * UNIT, c: s.c0, h: 1, w: s.c1 - s.c0 + 1, k: s.k, tag: s.tag });
  const { regions, numbers, tags } = assemble(rows, cols, placed);
  const owner = new Map<number, string>();
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const tag = tags[regions[r][c]];
      if (tag !== null) owner.set(r * cols + c, tag);
    }
  const inputs = new Map<number, number>();
  for (const [v, s] of L.sources) inputs.set(v, ((s.ur - ur0) * UNIT + BLOCK_PROBE[0]) * cols + s.uc * UNIT + BLOCK_PROBE[1]);
  return { instance: { rows, cols, regions, numbers }, owner, inputs };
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

export const planar3SatToJuosan: ReductionDef<Planar3SatInstance, Assignment, JuosanInstance, JuosanCertificate> = {
  id: 'planar-3sat-to-juosan',
  from: 'planar-3sat',
  to: 'juosan',
  name: { ja: '平面3-SAT → 縦横さん', en: 'Planar 3-SAT → Juosan' },
  summary: {
    ja: '数字 2 の小さな領域を風車の形に並べた 10×10 のブロックが、2通りの書き方のどちらかで真偽を表す。ブロックを並べて変数の線と足を作り、NOT の部品で値を反転し、節では長い1行の領域が「どれかの足が真」を求める。',
    en: 'A 10×10 block of 2-regions arranged like a pinwheel can be filled in exactly two ways, which carry a truth value. Rows of blocks form the variable wires and legs, a NOT gadget flips the value, and at each clause a long one-row region demands that some leg be true.',
  },
  experimental: true,
  experimentalNote: {
    ja: 'ブロック（図8）、NOT（図11）、節へのつなぎと「長さ n・数字 n − k + 1」の節の領域（図9。論文は 41 と 39）は論文のとおりですが、節の領域を足の先の上（下）に横向きに置く形と、部品の並べ方はこのサイトで決めました。部品の働きと、小さな式での正しさはテストで確かめています。',
    en: 'The block (Fig. 8), the NOT gadget (Fig. 11), the link and the clause region of length n holding n − k + 1 (Fig. 9; 41 and 39 in the paper) follow the paper, but placing the clause region sideways above (or below) the leg ends and the overall layout are this site’s own. The gadgets and small formulas are checked by tests.',
  },
  blowup: {
    ja: '盤面は 100 · O((n + m)·m) マス（n = 変数の数、m = 節の数）',
    en: '100 · O((n + m)·m) cells (n variables, m clauses)',
  },
  references: [
    {
      authors: 'Chuzo Iwamoto, Tatsuaki Ibusuki',
      title: 'Polynomial-Time Reductions from 3SAT to Kurotto and Juosan Puzzles',
      year: 2020,
      venue: 'IEICE Transactions on Information and Systems E103-D(3), pp. 500–505',
      locator: '§3、図8–11（変数・節・分岐と曲がり角・NOT）',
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
      list.push({ kind: 'cell', id: juosanCellId(Math.floor(x / instance.cols), x % instance.cols) });
      byTag.set(group, list);
    }
    const used = [...new Set(f.clauses.flat().map(Math.abs))].sort((a, b) => a - b);
    const trace = [
      step(
        { ja: '変数の線を引く', en: 'Draw the variable wires' },
        {
          ja: '変数ごとに、10×10 のブロックを横に並べます。ブロックは、数字 2 の 1×2・2×1 の領域（2マスとも同じ棒）20 個を、風車の形に並べたものです。書き方は、横長の領域がすべて −−・縦長がすべて || のもの（真）と、その逆（偽）の2通りしかありません。となり合うブロックは同じ書き方になるので、並べたブロック全体が1つの値を運びます。',
          en: 'Each variable gets a row of 10×10 blocks. A block is twenty 2-regions (1×2 and 2×1, both cells with the same bar) in a pinwheel; it can only be filled with all wide regions −− and all tall ones || (true) or the other way round (false). Neighbouring blocks must agree, so the whole row carries one value.',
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
                  `${formatClause(clause)} の各変数から、ブロックの足を${f.sides[j] === 'above' ? '上' : '下'}へ伸ばします（負のリテラルの足には、数字 4 の 2×2 を並べた NOT の部品を入れる）。` +
                  `足の先には数字 2・2・4 の領域でできたつなぎを付け、その先を1行の長い領域でまとめます。この領域は横棒が多いほうで、数字は「マスの数 − ${k - 1}」なので、縦棒は ${k - 1} 本まで。足が偽だと、つなぎの先のマスに縦棒が必ず入るので、${k} 本の足がすべて偽だと数字に合いません。`,
                en:
                  `Run a leg of blocks ${f.sides[j] === 'above' ? 'up' : 'down'} from each variable of ${formatClause(clause)} (through a NOT gadget of 2×2 4-regions for a negative literal). ` +
                  `Each leg ends in a link of 2-, 2- and 4-regions, and one long one-row region gathers the links. Horizontal bars are its majority and its number is “cells − ${k - 1}”, so it allows at most ${k - 1} vertical bars. A false leg forces a vertical bar into its cell of the region, so if all ${k} legs are false the number cannot be met.`,
              },
          clauseWithLiterals(f, j + 1),
          byTag.get(`clause:${j}`) ?? [],
        ),
      );
    });
    return { instance, trace };
  },
  liftCertificate(f, g, bars) {
    const { inputs } = boardOf(f);
    return Array.from({ length: f.numVars }, (_, i) => {
      const x = inputs.get(i + 1);
      return x !== undefined && bars[Math.floor(x / g.cols)]?.[x % g.cols] === false;
    });
  },
  pushCertificate(f, g, a) {
    const { inputs } = boardOf(f);
    const fixed = new Map<number, boolean>();
    for (const [v, x] of inputs) fixed.set(x, a[v - 1] !== true);
    const sol = solveJuosan(g, { fixed, budget: 2_000_000 });
    if (sol === null) throw new Error('the assignment does not satisfy the formula');
    return sol;
  },
};
