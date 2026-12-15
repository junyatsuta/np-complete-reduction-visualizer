import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, varRef, type Assignment } from '../../shared/cnf';
import type { PlanarPositiveOneInThreeInstance } from '../../problems/planar-positive-1-in-3-sat';
import { kakuroCellId, solveKakuro, type KakuroCertificate, type KakuroInstance } from '../../problems/kakuro';
import { step } from '../helpers';
import { convertDrawing } from './convert';
import { expandDrawing, layoutRccp, type RccpDrawing } from './layout';

/** 描画の1目盛りを盤面の何段にするか（小さいと部品が収まらない） */
export const SCALE = 5;

interface Board {
  instance: KakuroInstance;
  /** 盤面の左上の、部品の座標での位置 */
  origin: [number, number];
  /** 白マス（盤面の行・列）→ 部品の印（'v:<頂点>' か 'e:<辺>'） */
  owners: Map<string, string>;
  /** 辺 → 端子のマス（盤面の行・列） */
  edgeCell: Map<string, [number, number]>;
  rccp: RccpDrawing;
}

function buildBoard(f: PlanarPositiveOneInThreeInstance): Board {
  const rccp = layoutRccp(f.numVars, f.clauses, f.sides);
  const conv = convertDrawing(expandDrawing(rccp), SCALE);
  const { instance, origin, owners } = conv.board.build();
  const edgeCell = new Map<string, [number, number]>();
  for (const [id, [r, c]] of conv.edgeCell) edgeCell.set(id, [r - origin[0], c - origin[1]]);
  return { instance, origin, owners, edgeCell, rccp };
}

const cache: { key: string; board: Board }[] = [];
function boardOf(f: PlanarPositiveOneInThreeInstance): Board {
  const key = JSON.stringify([f.numVars, f.clauses, f.sides]);
  const hit = cache.find((c) => c.key === key);
  if (hit) return hit.board;
  const board = buildBoard(f);
  cache.unshift({ key, board });
  cache.length = Math.min(cache.length, 4);
  return board;
}

/** 変数 v が出てくる節への、変数から節へ入る辺（v が真のときだけ使われる） */
function entryEdges(b: Board, v: number): { id: string; inverted: boolean }[] {
  return (b.rccp.occurrences.get(v) ?? []).map((o) => ({ id: `x${v}:c${o.clause + 1}:in`, inverted: o.leg === 2 }));
}

/** 部品の印 → まとまり（'var:3'、'clause:0'） */
function groupOf(tag: string): string {
  const id = tag.slice(2);
  const wire = /^x\d+:c(\d+):(in|out)/.exec(id);
  if (wire) return `clause:${Number(wire[1]) - 1}`;
  const v = /^x(\d+):/.exec(id);
  if (v) return `var:${v[1]}`;
  const c = /^c(\d+):/.exec(id);
  if (c) return `clause:${Number(c[1]) - 1}`;
  return 'other';
}

export const planarPositive1In3SatToKakuro: ReductionDef<PlanarPositiveOneInThreeInstance, Assignment, KakuroInstance, KakuroCertificate> = {
  id: 'planar-positive-1-in-3-sat-to-kakuro',
  from: 'planar-positive-1-in-3-sat',
  to: 'kakuro',
  name: { ja: '平面・正の 1-in-3 SAT → カックロ', en: 'Planar Positive 1-in-3 SAT → Kakuro' },
  summary: {
    ja: '式を「どの頂点もちょうど1つの閉路に乗る」閉路の問題に直し、そのグラフを、辺の使い方を数字 1・2・3 で表すカックロの部品で盤面に描く。',
    en: 'Turn the formula into a cycle-cover problem in which every vertex lies on exactly one cycle, then draw that graph with Kakuro gadgets whose digits 1, 2, 3 tell how each edge is used.',
  },
  experimental: true,
  experimentalNote: {
    ja: '変数・節・「必ず通る辺」の部品（論文の図1–3）と、カックロの頂点・辺の部品（図11–13）は論文のとおりです。論文は部品を「交差なく並べられる」とだけ述べているので、並べ方・線の引き回し・部品の曲げ方は、このサイトで決めました。また論文の図では、節の右の端子だけ頂点の色（二部グラフの側）が変数の部品と合わないので、右の端子につなぐ所では変数の側の出入りを入れ替えています。小さな式で、解の数が変わらないことをテストで確かめています。',
    en: 'The variable, clause and required-edge gadgets (Figures 1–3) and the Kakuro vertex and edge gadgets (Figures 11–13) follow the paper. The paper only states that the gadgets can be placed without interference, so the layout, the routing and the bending of the gadgets are this site’s own. In the paper’s figure the right terminal of the clause gadget has the colours (bipartition sides) the other way round from the variable gadget, so at those terminals the variable side’s in and out are swapped. Tests check on small formulas that the number of solutions is preserved.',
  },
  blowup: {
    ja: '盤面は O((n + m)²) マス（n = 変数の数、m = 節の数）。白マスは節1つで 6 千ほど',
    en: 'O((n + m)²) cells (n variables, m clauses); about 6,000 white cells per clause',
  },
  references: [
    {
      authors: 'Kenichiro Susukita, Ryuhei Teruyama',
      title: 'Required-edge Cycle Cover Problem: an ASP-Completeness Framework for Graph Problems and Puzzles',
      year: 2026,
      venue: 'arXiv:2603.03098',
      locator: 'Theorem 6（図1–2）、Corollary 7（図3）、§5.1 Theorem 15（図11–13）',
    },
    {
      authors: 'Takahiro Seta',
      title: 'The complexities of puzzles, Cross Sum and their another solution problems (ASP)',
      year: 2002,
      venue: 'Senior thesis, University of Tokyo',
      locator: 'カックロ（Cross Sum）の一般化',
    },
  ],
  reduce(f) {
    const b = boardOf(f);
    const { instance } = b;
    const cells = new Map<string, ElementRef[]>();
    const sorted = [...b.owners.entries()]
      .map(([k, tag]) => {
        const [r, c] = k.split(',').map(Number);
        return { r, c, tag };
      })
      .sort((x, y) => x.r - y.r || x.c - y.c);
    for (const { r, c, tag } of sorted) {
      const g = groupOf(tag);
      const list = cells.get(g) ?? [];
      list.push({ kind: 'cell', id: kakuroCellId(r, c) });
      cells.set(g, list);
    }
    const used = [...new Set(f.clauses.flat())].sort((x, y) => x - y);
    const trace = [
      step(
        { ja: '数字の意味を決める', en: 'What the digits mean' },
        {
          ja:
            'まず式を、グラフの「閉路被覆」（どの頂点もちょうど1つの閉路に乗るよう、辺を選んで向きをつける）の問題に直します。グラフの頂点は赤と黄に塗り分けられ、辺は赤と黄を結びます。' +
            'カックロの盤面では、部品どうしが重なる「端子」のマスの数字で辺の状態を表します：1 = 使わない、2 = 赤から黄へ使う、3 = 黄から赤へ使う。' +
            '頂点の部品（赤・黄）は、3つの端子に 1, 2, 3 が1つずつ入る形（＝入る辺・出る辺・使わない辺が1本ずつ）になるよう、列の和を選んであります。辺の部品は、両端の端子が同じ数字になります。',
          en:
            'First the formula is turned into a cycle-cover problem: choose and orient edges so that every vertex lies on exactly one cycle. The vertices are coloured red and yellow, and every edge joins a red and a yellow vertex. ' +
            'On the Kakuro board, the digit in a “terminal” cell shared by two gadgets tells the state of an edge: 1 = unused, 2 = used from red to yellow, 3 = used from yellow to red. ' +
            'The run sums of a vertex gadget (red or yellow) force its three terminals to hold 1, 2 and 3 once each, i.e. one edge in, one edge out and one unused. An edge gadget puts the same digit at both ends.',
        },
        [],
        [],
      ),
      step(
        { ja: '変数の部品（輪）を置く', en: 'Place the variable gadgets (rings)' },
        {
          ja:
            `変数 ${used.map((v) => `x${v}`).join(', ')} ごとに、出てくる節の数だけ「黄 u — 赤 w」の組を輪に並べます（論文の図1）。組の辺は必ず使う辺で、閉路が必ず通るよう、8頂点の部品（図3）で表します。` +
            '輪をひと回りする閉路なら偽、各組が節の部品を回って戻る小さな閉路なら真です。ほかの選び方はできません。',
          en:
            `For each variable ${used.map((v) => `x${v}`).join(', ')}, put one “yellow u — red w” pair per occurrence on a ring (Figure 1 of the paper). The edge of each pair must be used by the cycle cover; an 8-vertex gadget (Figure 3) enforces this. ` +
            'One cycle around the ring means false; small cycles, each running out through a clause gadget and back, mean true. Nothing else is possible.',
        },
        used.map(varRef),
        used.flatMap((v) => cells.get(`var:${v}`) ?? []),
      ),
    ];
    f.clauses.forEach((clause, j) => {
      trace.push(
        step(
          { ja: `節 C${j + 1} の部品を置く`, en: `Place the gadget of clause C${j + 1}` },
          {
            ja:
              `(${clause.map((v) => `x${v}`).join(', ')}) の部品（14頂点、論文の図2）を置き、3つの端子を変数の輪へ足でつなぎます。` +
              'この部品は、3つの端子のうちちょうど2つを自分の閉路で通る覆い方しかできません。残る1つの端子は、真の変数の小さな閉路が通ります。だから真の変数がちょうど1つのときだけ覆えます。' +
              '節の右の端子は頂点の色が逆なので、変数の側も出入りを入れ替えてつなぎます。',
            en:
              `Place the 14-vertex gadget of (${clause.map((v) => `x${v}`).join(', ')}) (Figure 2 of the paper) and wire its three terminals to the variable rings. ` +
              'The gadget can only be covered by passing through exactly two of its terminals itself; the remaining terminal is used by the small cycle of a true variable. So it can be covered exactly when one variable is true. ' +
              'The right terminal has its colours the other way round, so the variable side is wired with in and out swapped there.',
          },
          clauseWithLiterals(f, j + 1),
          cells.get(`clause:${j}`) ?? [],
        ),
      );
    });
    return { instance, trace };
  },
  liftCertificate(f, _g, digits) {
    const b = boardOf(f);
    return Array.from({ length: f.numVars }, (_, i) =>
      entryEdges(b, i + 1).some((e) => {
        const [r, c] = b.edgeCell.get(e.id) as [number, number];
        return digits[r]?.[c] !== 1;
      }),
    );
  },
  pushCertificate(f, g, a) {
    const b = boardOf(f);
    const fixed = new Map<number, number>();
    for (let v = 1; v <= f.numVars; v++) {
      for (const e of entryEdges(b, v)) {
        const [r, c] = b.edgeCell.get(e.id) as [number, number];
        // 変数から節へ入る辺：ふつうは黄 u → 赤（3）、右の端子では赤 w → 黄（2）
        fixed.set(r * g.cols + c, a[v - 1] === true ? (e.inverted ? 2 : 3) : 1);
      }
    }
    const sol = solveKakuro(g, { fixed, budget: 5_000_000 });
    if (sol === null) throw new Error('the assignment does not satisfy the formula');
    return sol;
  },
};
