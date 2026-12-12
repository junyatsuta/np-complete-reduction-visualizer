import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import { numberlinkCellId, type NumberlinkCertificate, type NumberlinkInstance } from '../../problems/numberlink';
import { step } from '../helpers';
import { GADGET_H, GADGET_W, SPLIT, SPLIT3 } from './gadgets';
import { assemble, buildBoard, readAssignment, type NumberlinkBoard } from './layout';

/** 盤面の大きさ：高さ 30n + 31、幅 24ℓ + 16n + 2（n = 変数の数、ℓ = リテラルの数） */
export const numberlinkBoardSize = (f: Cnf) => {
  const literals = f.clauses.reduce((s, c) => s + c.length, 0);
  return (30 * f.numVars + 31) * (24 * literals + 16 * f.numVars + 2);
};

/** マスを「変数の行」(-1)「節 i の木」(i)「残りの壁」(-2) に分ける */
export function cellGroups(board: NumberlinkBoard): Map<number, ElementRef[]> {
  const { instance } = board;
  const W = instance.cols;
  const owner = new Int32Array(instance.rows * W).fill(-2); // -1 変数、i ≥ 0 節 i、-2 壁
  const mark = (c: number, who: number) => (owner[c] = who);
  const rect = (y0: number, x0: number, h: number, w: number, who: number) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) mark(y * W + x, who);
  };
  board.gadgets.forEach((row) => row.forEach((g) => rect(g.y0, g.x0, GADGET_H, GADGET_W, -1)));
  for (const arc of board.arcs.flat()) {
    arc.cells.forEach((c) => mark(c, -1));
    arc.fillers.forEach(({ a, b }) => (mark(a, -1), mark(b, -1)));
  }
  for (const t of board.trees) {
    mark(t.top, t.clause);
    mark(t.bottom, t.clause);
    const width = t.cols.length === 2 ? SPLIT[0].length : SPLIT3[0].length;
    t.splits?.forEach((p) => rect(p.y0, p.x0, SPLIT.length, width, t.clause));
    t.corridors?.flat().forEach((cor) => {
      cor.cells.forEach((c) => mark(c, t.clause));
      cor.fillers.forEach(({ a, b }) => (mark(a, t.clause), mark(b, t.clause)));
    });
  }
  const groups = new Map<number, ElementRef[]>();
  owner.forEach((who, c) => {
    const list = groups.get(who) ?? [];
    list.push({ kind: 'cell', id: numberlinkCellId(Math.floor(c / W), c % W) });
    groups.set(who, list);
  });
  return groups;
}

/** トレース：マスを「変数の行」「節の木」「残りの壁」に分ける */
function traceOf(f: Cnf, board: NumberlinkBoard) {
  const groups = cellGroups(board);
  const clauses = board.trees.map((t) => t.clause);
  const shown = clauses.slice(0, 7);
  const rest = clauses.slice(7);
  return [
    step(
      { ja: '変数ごとに部品を横に並べ、輪にする', en: 'Lay out one row of crossings per variable and close it into a loop' },
      {
        ja: '変数ごとに、式のリテラルの数だけ交差の部品（Fig. 5）を横に並べる。変数の線は部品の中の数字を順につなぎ、6 行目（偽）か 14 行目（真）を通る。右端から盤面の上を回って左端に戻る通路は偽と真で別なので、変数の値は1つに決まる。リテラルの列では、その変数の値で節の線をふさぐ組を足す（Fig. 6）。',
        en: 'For each variable, place one crossing gadget (Fig. 5) per literal of the formula in a row. The variable path threads the gadgets along row 6 (false) or row 14 (true). Separate return corridors for false and true run over the top from the right end back to the left end, so the variable takes one value. In the column of its own literal, a blocking pair (Fig. 6) closes the clause path for the falsifying value.',
      },
      Array.from({ length: f.numVars }, (_, i) => varRef(i + 1)),
      groups.get(-1) ?? [],
    ),
    ...shown.map((clause, i) =>
      step(
        { ja: '節の線を通す', en: 'Route the clause path' },
        {
          ja: '節の数字 c′ を上に、c″ を下に置く。線は分かれ道（Fig. 7）でリテラルの列の1つを選び、部品を縦に通り抜ける。ふさがれていない列、つまり真のリテラルの列しか通れない。',
          en: 'Put the clause terminals c′ above and c″ below. A split (Fig. 7) sends the path into one literal column, and it must pass straight through the gadgets. Only columns of true literals are open.',
        },
        [clause, ...(i === shown.length - 1 ? rest : [])].flatMap((c) => clauseWithLiterals(f, c + 1)),
        [clause, ...(i === shown.length - 1 ? rest : [])].flatMap((c) => groups.get(c) ?? []),
      ),
    ),
    step(
      { ja: '残りのマスを壁で埋める', en: 'Fill the rest with walls' },
      {
        ja: '通路の使われないマスは、通路に沿わせた数字の組が回り込んで埋める。それ以外のマスは、隣り合う数字の組をまっすぐ結ぶ壁にする。',
        en: 'Pairs of numbers placed along each corridor detour through it when it is unused. Every other cell becomes part of a wall: an adjacent pair joined directly.',
      },
      [],
      groups.get(-2) ?? [],
    ),
  ];
}

export const threeSatToNumberlink: ReductionDef<Cnf, Assignment, NumberlinkInstance, NumberlinkCertificate> = {
  id: '3sat-to-numberlink',
  from: '3sat',
  to: 'numberlink',
  name: { ja: '3-SAT → ナンバーリンク', en: '3-SAT → Numberlink' },
  summary: {
    ja: '変数の線が部品の上下どちらの行を通るかで真偽を表し、節の線は真のリテラルの列しか縦に通り抜けられない。',
    en: 'A variable path takes the upper or lower row of each gadget, and a clause path can pass vertically only through a column of a true literal.',
  },
  blowup: {
    ja: '盤面は (30n + 31) × (24ℓ + 16n + 2) マス（n = 変数の数、ℓ = リテラルの数）',
    en: '(30n + 31) × (24ℓ + 16n + 2) cells (n variables, ℓ literals)',
  },
  references: [
    {
      authors: 'Aaron Adcock, Erik D. Demaine, Martin L. Demaine, Michael P. O’Brien, Felix Reidl, Fernando Sánchez Villaamil, Blair D. Sullivan',
      title: 'Zig-Zag Numberlink is NP-Complete',
      year: 2015,
      venue: 'Journal of Information Processing 23(3), pp. 239–245',
      locator: '§3（Theorem 1）、Fig. 4–7',
    },
  ],
  experimental: true,
  experimentalNote: {
    ja: '部品は論文の図のとおり。ただし、論文の並べ方では節の線が通らない部品で変数の線が真から偽へ乗り換えられるので、変数ごとに線を輪にして値を固定した。真をふさぐ組の位置と、3つに分かれる分かれ道も本実装で変えた。',
    en: 'The gadgets follow the figures, but in the paper’s layout a variable path can switch from true to false in a gadget without a clause path, so each variable path is closed into a loop to fix its value. The position of the true-blocking pair and the three-way split are also our own.',
  },
  reduce(f) {
    const board = buildBoard(f);
    const trace = board.trivial
      ? [
          f.clauses.some((c) => c.length === 0)
            ? step(
                { ja: '空の節', en: 'Empty clause' },
                { ja: '空の節は満たせないので、解のない小さな盤面にする。', en: 'An empty clause cannot be satisfied, so output a small board with no solution.' },
                f.clauses.flatMap((c, i) => (c.length === 0 ? clauseWithLiterals(f, i + 1) : [])),
                board.instance.cells.flatMap((row, r) => row.map((_, c): ElementRef => ({ kind: 'cell', id: numberlinkCellId(r, c) }))),
              )
            : step(
                { ja: '節のない式', en: 'No clauses' },
                { ja: '節がなければ式は満たされるので、すぐに結べる盤面にする。', en: 'With no clauses the formula is satisfied, so output a board that is solved at once.' },
                [],
            board.instance.cells.flatMap((row, r) => row.map((_, c): ElementRef => ({ kind: 'cell', id: numberlinkCellId(r, c) }))),
          ),
        ]
      : traceOf(f, board);
    return { instance: board.instance, trace };
  },
  liftCertificate(f, _instance, cert) {
    return readAssignment(buildBoard(f), cert);
  },
  pushCertificate(f, _instance, assignment) {
    const board = buildBoard(f);
    if (board.trivial) {
      if (f.clauses.some((c) => c.length === 0)) throw new Error('Could not extend the 3-SAT assignment');
      return { paths: [[0, 1]] };
    }
    const cert = assemble(board, f, assignment);
    if (!cert) throw new Error('Could not extend the 3-SAT assignment');
    return cert;
  },
};
