import type { ElementRef, ReductionDef } from '../../types';
import type { LatinSquareCertificate, LatinSquareInstance } from '../../problems/latin-square-completion';
import type { SudokuCertificate, SudokuInstance } from '../../problems/sudoku';
import { cellRef, type GridCells } from '../../shared/grid';
import { step } from '../helpers';

/**
 * Yato–Seta（2003）の構成。位数 n の部分ラテン方陣から、一辺 n² の数独を作る（0 始まりで説明）。
 *
 * - 下地：S(i, j) = (j + (i mod n)·n + ⌊i/n⌋) mod n² + 1 は、数独として正しい盤面。
 * - 一番上の帯（i < n）で、各ブロックの左端の列（j = n·k）を集めた n×n のマスを「埋め込み先」B とする。
 *   B 以外のマスには下地の数字をそのまま書く。
 * - ラテン方陣の (i, k) に s が書かれていれば、B のマス (i, n·k) に n·(s − 1) + 1 を書く。空きマスは空きのまま。
 *
 * B 以外にはすでに「n で割って 1 余る数」（1, n+1, 2n+1, …）以外が入っているので、
 * B のマスに入れられるのはこの n 種類の数だけ。B の行・列の制約が、そのままラテン方陣の行・列の制約になる。
 * 解は1対1に対応する（解の個数を保つ帰着）。
 */
export const baseValue = (n: number, i: number, j: number): number => ((j + (i % n) * n + Math.floor(i / n)) % (n * n)) + 1;
/** ラテン方陣の数字 s（1..n）→ 埋め込み先の数字 */
export const embedSymbol = (n: number, s: number): number => n * (s - 1) + 1;
const inB = (n: number, i: number, j: number): boolean => i < n && j % n === 0;

export const latinSquareToSudoku: ReductionDef<LatinSquareInstance, LatinSquareCertificate, SudokuInstance, SudokuCertificate> = {
  id: 'latin-square-completion-to-sudoku',
  from: 'latin-square-completion',
  to: 'sudoku',
  name: { ja: 'ラテン方陣補完 → 数独', en: 'Latin Square Completion → Sudoku' },
  summary: {
    ja: '解き終えた数独の型を用意し、一番上の段の「各ブロックの左端の列」にラテン方陣を埋め込む。そこに入れられる数は n 種類だけなので、数独が解ける ⇔ ラテン方陣を埋められる。',
    en: 'Start from a solved Sudoku pattern and embed the Latin square in the left column of each box in the top band. Only n numbers fit there, so the Sudoku is solvable ⇔ the square can be completed.',
  },
  blowup: { ja: '位数 n → 一辺 n² の盤面（n⁴ マス）。空きマスの数は同じ', en: 'Order n → an n²×n² board (n⁴ cells); the same number of empty cells' },
  references: [
    {
      authors: 'Takayuki Yato, Takahiro Seta',
      title: 'Complexity and Completeness of Finding Another Solution and Its Application to Puzzles',
      year: 2003,
      venue: 'IEICE Transactions on Fundamentals of Electronics, Communications and Computer Sciences E86-A(5), pp. 1052–1060',
      locator: '§3.2（Number Place）',
    },
    {
      authors: 'Charles J. Colbourn',
      title: 'The complexity of completing partial Latin squares',
      year: 1984,
      venue: 'Discrete Applied Mathematics 8(1), pp. 25–30',
      locator: 'ラテン方陣補完が NP 完全であること',
    },
  ],
  reduce(a) {
    const n = a.order;
    const N = n * n;
    const cells: GridCells = Array.from({ length: N }, (_, i) =>
      Array.from({ length: N }, (_, j) => {
        if (!inB(n, i, j)) return baseValue(n, i, j);
        const s = a.cells[i][j / n];
        return s === null ? null : embedSymbol(n, s);
      }),
    );

    const lowerBands: ElementRef[] = [];
    const topRest: ElementRef[] = [];
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        if (i >= n) lowerBands.push(cellRef(i, j));
        else if (!inB(n, i, j)) topRest.push(cellRef(i, j));
      }
    const givenSrc: ElementRef[] = [];
    const givenDst: ElementRef[] = [];
    const blankSrc: ElementRef[] = [];
    const blankDst: ElementRef[] = [];
    for (let i = 0; i < n; i++)
      for (let k = 0; k < n; k++) {
        const given = a.cells[i][k] !== null;
        (given ? givenSrc : blankSrc).push(cellRef(i, k));
        (given ? givenDst : blankDst).push(cellRef(i, n * k));
      }
    const marks = Array.from({ length: n }, (_, s) => embedSymbol(n, s + 1)).join(', ');
    const mapping = Array.from({ length: n }, (_, s) => `${s + 1}→${embedSymbol(n, s + 1)}`).join('、');
    const mappingEn = Array.from({ length: n }, (_, s) => `${s + 1}→${embedSymbol(n, s + 1)}`).join(', ');

    const trace = [
      step(
        { ja: '解き終えた数独の型を用意する（2段目から下）', en: 'Lay down a solved Sudoku pattern (bands 2 and below)' },
        {
          ja: `一辺 ${N} の数独で、規則的に数字をずらして並べると、どの行・列・ブロックにも 1〜${N} が1回ずつ入った盤面ができます。2段目から下は、この型の数字をそのまま書きます。`,
          en: `Shifting the numbers regularly gives a ${N}×${N} board where every row, column and box uses 1..${N} once. Bands 2 and below copy this pattern.`,
        },
        [],
        lowerBands,
      ),
      step(
        { ja: '一番上の段も、埋め込み先以外は型どおりに埋める', en: 'Fill the top band too, except the embedding cells' },
        {
          ja: `一番上の段では、各ブロックの左端の列（${n} 列 × ${n} 行）だけを残して、型の数字を書きます。残した ${n * n} マスには、型では ${marks} しか入っていませんでした。ほかのマスがすでに数字を使っているので、ここに入れられるのはこの ${n} 種類だけです。`,
          en: `In the top band, write the pattern everywhere except the left column of each box (${n} columns × ${n} rows). In the pattern those ${n * n} cells only held ${marks}; every other number is already used nearby, so only these ${n} numbers can go there.`,
        },
        [],
        topRest,
      ),
      step(
        { ja: 'ラテン方陣の数字を埋め込む', en: 'Embed the Latin square' },
        {
          ja: `ラテン方陣の i 行 k 列の数字を、数独の i 行目・k 番目のブロックの左端の列に、${mapping} と読み替えて書きます。埋め込み先の行と列の制約が、そのままラテン方陣の行と列の制約になります。`,
          en: `The number in row i, column k of the Latin square goes to row i, in the left column of the k-th box, renamed ${mappingEn}. Rows and columns of the embedding behave exactly like those of the Latin square.`,
        },
        givenSrc,
        givenDst,
      ),
      step(
        { ja: '空きマスは空きのまま', en: 'Empty cells stay empty' },
        {
          ja: `ラテン方陣の空きマスに対応するマスだけが、数独の空きマスになります（${blankDst.length} マス）。数独の解とラテン方陣の埋め方は1対1に対応します。`,
          en: `Only the cells matching empty cells of the Latin square are empty in the Sudoku (${blankDst.length} cells). Sudoku solutions and completions of the square correspond one to one.`,
        },
        blankSrc,
        blankDst,
      ),
    ];
    return { instance: { box: n, cells }, trace };
  },
  liftCertificate: (a, _b, cb) =>
    Array.from({ length: a.order }, (_, i) => Array.from({ length: a.order }, (_, k) => (cb[i][a.order * k] - 1) / a.order + 1)),
  pushCertificate: (a, b, ca) =>
    b.cells.map((row, i) => row.map((v, j) => (inB(a.order, i, j) ? embedSymbol(a.order, ca[i][j / a.order]) : (v ?? 0)))),
};
