import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, formatClause, varRef, type Assignment } from '../../shared/cnf';
import type { Planar3SatInstance } from '../../problems/planar-3sat';
import { numberlinkCellId, type NumberlinkCertificate, type NumberlinkInstance } from '../../problems/numberlink';
import { step } from '../helpers';
import { normalizeClause } from '../planar-3sat-to-nurikabe/layout';
import { buildNoncoveringBoard, type NoncoveringBoard } from './layout';

/** 直前の結果を覚えておく（逆算・押し出しで同じ盤面を作り直さないため。結果は入力だけで決まる） */
const cache: { key: string; board: NoncoveringBoard }[] = [];
function boardOf(f: Planar3SatInstance): NoncoveringBoard {
  const key = JSON.stringify([f.numVars, f.clauses, f.sides]);
  const hit = cache.find((c) => c.key === key);
  if (hit) return hit.board;
  const board = buildNoncoveringBoard(f.numVars, f.clauses, f.sides);
  cache.unshift({ key, board });
  cache.length = Math.min(cache.length, 4);
  return board;
}

/** 輪 i が下の道を選ぶか：x が真のとき偶数番目の輪が下 */
const goesLow = (x: boolean, i: number) => x !== (i % 2 === 1);

export const planar3SatToNumberlinkNoncovering: ReductionDef<Planar3SatInstance, Assignment, NumberlinkInstance, NumberlinkCertificate> = {
  id: 'planar-3sat-to-numberlink-noncovering',
  from: 'planar-3sat',
  to: 'numberlink-noncovering',
  name: { ja: '平面3-SAT → ナンバーリンク（埋めない版）', en: 'Planar 3-SAT → Numberlink (non-covering)' },
  summary: {
    ja: '変数は、上回りか下回りかを選ぶ数字の組の「輪」を鎖のようにつなぎ、隣り合う輪は必ず逆を選ぶ。節は2組の数字が、どれかの変数の空いた通り道を回らないと交わってしまう形にする。',
    en: 'A variable is a chain of “rings”, pairs of numbers whose path goes either over or under, and neighbouring rings must choose opposite ways. At a clause, two pairs of numbers would have to cross unless one of them detours through a free passage of some variable.',
  },
  experimental: true,
  experimentalNote: {
    ja: 'Lynch（1975）は、埋めない版のナンバーリンク（配線問題）が NP 完全であることを示しましたが、格子の上の部品は略図しかありません。輪の鎖・節の部品・並べ方はこのサイトで作ったもので、部品の働きと小さな式での正しさはテスト（ソルバーで盤面全体を解く）で確かめています。',
    en: 'Lynch (1975) proved non-covering Numberlink (the interconnection problem) NP-complete, but only sketches gadgets on a grid. The ring chains, the clause gadget and the layout are this site’s own; the gadgets and small formulas are checked by tests that solve whole boards.',
  },
  blowup: {
    ja: '盤面は O(m) × O(n + m) マス（n = 変数の数、m = 節の数。輪は横 12 マスずつ）',
    en: 'O(m) × O(n + m) cells (n variables, m clauses; one ring per 12 columns)',
  },
  references: [
    {
      authors: 'James F. Lynch',
      title: 'The equivalence of theorem proving and the interconnection problem',
      year: 1975,
      venue: 'ACM SIGDA Newsletter 5(3), pp. 31–36',
      locator: 'Theorem I・II（埋めない版のナンバーリンク＝配線問題の NP 完全性）',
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
    const board = boardOf(f);
    const { instance, owner } = board;
    const byTag = new Map<string, ElementRef[]>();
    for (let x = 0; x < instance.rows * instance.cols; x++) {
      const tag = owner.get(x) ?? 'wall';
      const list = byTag.get(tag) ?? [];
      list.push({ kind: 'cell', id: numberlinkCellId(Math.floor(x / instance.cols), x % instance.cols) });
      byTag.set(tag, list);
    }
    const used = [...new Set(board.links.map((l) => l.v))];
    const trace = [
      step(
        { ja: '変数：輪の鎖', en: 'Variables: chains of rings' },
        {
          ja: '変数ごとに、長方形の通路（輪）を高い位置と低い位置に交互に、少しずつ重ねて並べます。輪の左の辺と右の辺に同じ数字があり、その線は上回りか下回りのどちらか。隣り合う輪の通路は、上回りどうし・下回りどうしが1マスずつ交わり、そのマスは数字からの1本道の上にあるので、隣り合う輪は同じ側を選べません。だから輪は交互に上・下を選び、最初の輪が下回りなら x は真とします。',
          en: 'For each variable, rectangular corridors (rings) are placed alternately high and low, overlapping a little. Each ring has the same number on its left and right side, and that path goes either over or under. The over-routes of neighbouring rings share one cell, and so do the under-routes; that cell lies on the single lane leaving a number, so neighbouring rings cannot pick the same side. The rings therefore alternate, and x is true when the first ring goes under.',
        },
        used.map(varRef),
        used.flatMap((v) => byTag.get(`var:${v}`) ?? []),
      ),
    ];
    f.clauses.forEach((clause, j) => {
      const lits = normalizeClause(clause);
      trace.push(
        step(
          { ja: `節 C${j + 1}：2組の数字`, en: `Clause C${j + 1}: two pairs of numbers` },
          lits === null
            ? { ja: `${formatClause(clause)} は x と ¬x を両方含み、常に真なので何も置きません。`, en: `${formatClause(clause)} contains x and ¬x, so it is always true and needs no gadget.` }
            : {
                ja:
                  `${formatClause(clause)} のために、3行の横長の通路と、各変数の輪へ下ろす幅3の足を作ります。足の先のまん中に数字があり、そのすぐ${f.sides[j] === 'above' ? '下' : '上'}は輪の通路（口）です。` +
                  '数字は2組：通路の端の X と、まん中の足の先の X、左の足の先の Y と右の足の先の Y。まわりに X, Y, X, Y の順に並ぶので、そのままでは2本の線が交わります。' +
                  '輪が反対側を回っていて口が空いていれば、線はその口を通って足の先の数字の外側を回れるので、2本とも引けます。口が空くのは、リテラルが真のときになるように輪を選んでいます。',
                en:
                  `For ${formatClause(clause)}, a three-row corridor runs ${f.sides[j] === 'above' ? 'above' : 'below'} the variables, with a leg three cells wide down to a ring of each variable. A number sits in the middle of each leg’s end, right next to the ring’s corridor (the passage). ` +
                  'There are two pairs: X at the corridor’s end and at the middle leg, Y at the left and right legs. Around the region they come in the order X, Y, X, Y, so the two paths would cross. ' +
                  'If the ring goes round the other side, the passage is free and a path can pass outside the number at that leg, so both paths fit. The rings are chosen so that a passage is free exactly when its literal is true.',
              },
          clauseWithLiterals(f, j + 1),
          byTag.get(`clause:${j}`) ?? [],
        ),
      );
    });
    trace.push(
      step(
        { ja: '通路のまわりを壁にする', en: 'Wall in the corridors' },
        {
          ja: '通路と数字に接するマスは、隣り合う同じ数字の組で埋めます。この組はまっすぐ結んでも他の線の邪魔にならないので、通れない壁と同じです。壁の外の空きマスは、どの通路にもつながらない（または1マスで接する行き止まり）ので、線が使う意味はありません。',
          en: 'Cells next to the corridors and numbers are filled with adjacent pairs of equal numbers. Joining such a pair directly never gets in another path’s way, so it acts as a wall. The empty cells beyond the walls reach no corridor (or touch one at a single dead end), so no path gains anything by using them.',
        },
        [],
        byTag.get('wall') ?? [],
      ),
    );
    return { instance, trace };
  },
  liftCertificate(f, _g, cert) {
    const board = boardOf(f);
    const out = new Array<boolean>(f.numVars).fill(false);
    for (const l of board.links) {
      if (l.i !== 0) continue;
      const path = cert.paths[l.label - 1] ?? [];
      out[l.v - 1] = path[1] === l.lower[1];
    }
    return out;
  },
  pushCertificate(f, _g, a) {
    const board = boardOf(f);
    const paths: number[][] = [];
    for (const l of board.links) paths[l.label - 1] = goesLow(a[l.v - 1] === true, l.i) ? l.lower : l.upper;
    for (const c of board.clauses) {
      const leg = c.legs.find((g) => a[Math.abs(g.lit) - 1] === g.lit > 0);
      if (!leg) throw new Error('the assignment does not satisfy the formula');
      const r = c.routes.get(leg.pos) as { X: number[]; Y: number[] };
      paths[c.X - 1] = r.X;
      paths[c.Y - 1] = r.Y;
    }
    const { cells, cols } = board.instance;
    for (let lab = board.wallLabels[0]; lab <= board.wallLabels[1]; lab++) paths[lab - 1] = [];
    cells.forEach((row, r) =>
      row.forEach((v, c) => {
        if (v >= board.wallLabels[0] && v <= board.wallLabels[1]) paths[v - 1].push(r * cols + c);
      }),
    );
    return { paths };
  },
};
