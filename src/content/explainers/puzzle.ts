import type { ProblemId } from '@/core/types';
import { L, type Explainer } from './types';

const B = true;
const W = false;

/** ペンシルパズルなど、盤面の問題の例 */
export const PUZZLE_EXPLAINERS: Partial<Record<ProblemId, Explainer>> = {
  'latin-square-completion': {
    instance: {
      order: 3,
      cells: [
        [null, null, 2],
        [1, null, null],
        [null, 3, null],
      ],
    },
    frames: [
      {
        text: L(
          'n×n のマスに 1〜n の数を入れて、どの行にもどの列にも同じ数が2度出ないようにします（ラテン方陣）。いくつかのマスはもう埋まっています。',
          'Fill an n×n grid with 1…n so that no number repeats in any row or column (a Latin square). Some cells are already filled.',
        ),
      },
      {
        text: L('このように埋めれば、どの行・列にも 1, 2, 3 が1回ずつ入ります。', 'Filled like this, every row and column contains 1, 2, 3 once each.'),
        cert: [
          [3, 1, 2],
          [1, 2, 3],
          [2, 3, 1],
        ],
        verdict: 'yes',
      },
    ],
  },

  sudoku: {
    instance: {
      box: 2,
      cells: [
        [1, null, null, 4],
        [null, 4, 1, null],
        [null, 1, 4, null],
        [4, null, null, 1],
      ],
    },
    frames: [
      {
        text: L(
          'ふつうの数独は 9×9 ですが、ここでは 4×4 で説明します。どの行・列・太線のブロックにも 1〜4 を1回ずつ入れます。',
          'Regular Sudoku is 9×9; here is a 4×4 version. Every row, column and thick-lined box must contain 1–4 once each.',
        ),
      },
      {
        text: L(
          'このように埋めれば、行・列・ブロックのすべてで 1〜4 がそろいます。一般の大きさの数独は NP 完全です。',
          'Filled like this, every row, column and box contains 1–4. Sudoku of general size is NP-complete.',
        ),
        cert: [
          [1, 2, 3, 4],
          [3, 4, 1, 2],
          [2, 1, 4, 3],
          [4, 3, 2, 1],
        ],
        verdict: 'yes',
      },
    ],
  },

  nurikabe: {
    instance: {
      rows: 3,
      cols: 3,
      clues: [
        [2, null, null],
        [null, null, null],
        [null, null, 2],
      ],
    },
    frames: [
      {
        text: L(
          'マスを黒く塗ります。数字のマスは白のまま。白マスのかたまり（島）は数字をちょうど1つ含み、その数だけのマスからなります。黒マスは全部つながり、2×2 に固まってはいけません。',
          'Shade cells black. Numbered cells stay white. Each white region (island) contains exactly one number and has that many cells. All black cells must connect, with no 2×2 black block.',
        ),
      },
      {
        text: L('島はどちらも 2 マスで、黒マスは L 字につながり、2×2 の塊もありません。', 'Both islands have 2 cells, the black cells connect, and there is no 2×2 block.'),
        cert: [
          [W, W, B],
          [B, B, B],
          [B, W, W],
        ],
        verdict: 'yes',
      },
    ],
  },

  heyawake: {
    instance: {
      rows: 3,
      cols: 4,
      rooms: [
        { row: 0, col: 0, height: 3, width: 2, clue: 2 },
        { row: 0, col: 2, height: 3, width: 2, clue: 1 },
      ],
    },
    frames: [
      {
        text: L(
          '盤面は太線で部屋に分かれています。数字は、その部屋の黒マスの数です。黒マスは上下左右に隣り合ってはいけず、白マスは全部つながっていなければなりません。',
          'The board is split into rooms. A number tells how many black cells its room has. Black cells may not touch side by side, and all white cells must stay connected.',
        ),
      },
      {
        text: L('黒マスを離して置けば、部屋の数字も合い、白マスもつながったままです。', 'Spacing the black cells apart matches the numbers and keeps the white cells connected.'),
        cert: [
          [B, W, W, W],
          [W, W, W, B],
          [B, W, W, W],
        ],
        verdict: 'yes',
      },
    ],
  },

  'light-up': {
    instance: { rows: 3, cols: 3, cells: ['...', '.2.', '...'] },
    frames: [
      {
        text: L(
          '白マスに照明を置きます。照明は上下左右に、黒マスか盤の端までまっすぐ照らします。すべての白マスを照らし、照明どうしが照らし合わないようにします。黒マスの数字は、隣に置く照明の数です。',
          'Place lamps on white cells. A lamp lights its row and column until a black cell or the edge. Every white cell must be lit, no lamp may light another, and a number on a black cell counts the lamps next to it.',
        ),
      },
      {
        text: L('この3か所なら、2 の隣にちょうど2つあり、照明どうしも照らし合いません。', 'With these three lamps, the 2 has exactly two neighbors lit and no lamp sees another.'),
        cert: [
          [false, true, false],
          [false, false, true],
          [true, false, false],
        ],
        verdict: 'yes',
      },
    ],
  },

  minesweeper: {
    instance: { rows: 2, cols: 3, cells: ['111', '???'] },
    frames: [
      {
        text: L(
          'マインスイーパの「矛盾のない地雷の置き方があるか」という問題です。数字は周り8マスにある地雷の数で、開いていないマス（?）のどこに地雷を置けば数字とつじつまが合うかを考えます。',
          'This is Minesweeper consistency: numbers count mines among the 8 surrounding cells. Can mines be placed on the unopened cells (?) so that every number is right?',
        ),
      },
      {
        text: L('真ん中の下に1つだけ置けば、3つの 1 がすべて合います。', 'A single mine below the middle satisfies all three 1s.'),
        cert: [
          [false, false, false],
          [false, true, false],
        ],
        verdict: 'yes',
      },
    ],
  },

  kurotto: {
    instance: {
      rows: 2,
      cols: 3,
      cells: [
        [-1, 2, -1],
        [-1, -1, -1],
      ],
    },
    frames: [
      {
        text: L(
          '丸のないマスのいくつかを黒く塗ります。丸の数字は、その丸に上下左右で接する黒マスのかたまりの、マスの数の合計です。',
          'Shade some cells without circles. A number in a circle equals the total size of the black groups touching that circle side by side.',
        ),
      },
      {
        text: L('丸の左に2マスのかたまりを作れば、合計は 2 です。', 'A 2-cell group to the left of the circle makes the total 2.'),
        cert: [
          [B, W, W],
          [B, W, W],
        ],
        verdict: 'yes',
      },
    ],
  },

  juosan: {
    instance: {
      rows: 3,
      cols: 3,
      regions: [
        [0, 1, 1],
        [0, 1, 1],
        [0, 1, 1],
      ],
      numbers: [3, 4],
    },
    frames: [
      {
        text: L(
          'すべてのマスに横棒（−）か縦棒（|）を書きます。数字は、その領域で多いほうの棒の本数です。横棒は縦に3つ以上、縦棒は横に3つ以上続けてはいけません。',
          'Write a horizontal (−) or vertical (|) bar in every cell. A number tells how many bars of the more common kind its region has. Horizontal bars may not stack 3 high, and vertical bars may not run 3 wide.',
        ),
      },
      {
        text: L(
          '左の列は縦棒3本、右の領域は横棒4本・縦棒2本にすれば、すべての条件を満たします。',
          'Three vertical bars on the left and four horizontal plus two vertical on the right satisfy every rule.',
        ),
        cert: [
          [true, true, false],
          [true, false, false],
          [true, false, true],
        ],
        verdict: 'yes',
      },
    ],
  },

  numberlink: {
    instance: {
      rows: 3,
      cols: 3,
      cells: [
        [1, 0, 2],
        [0, 0, 0],
        [0, 1, 2],
      ],
    },
    frames: [
      {
        text: L(
          '同じ数字どうしを、上下左右に進む線で結びます。線は交わってはいけません。このページの版では、すべてのマスをどれかの線が通る必要があります。',
          'Connect equal numbers with lines that move up, down, left and right. Lines may not cross. In this version every cell must be used by some line.',
        ),
      },
      {
        text: L('2 どうしを結ぶ線を真ん中の列まで回り道させれば、9マスすべてを線が通ります。', 'Routing the line between the 2s through the middle column uses all nine cells.'),
        cert: {
          paths: [
            [0, 3, 6, 7],
            [2, 1, 4, 5, 8],
          ],
        },
        verdict: 'yes',
      },
    ],
  },

  'numberlink-noncovering': {
    instance: {
      rows: 3,
      cols: 3,
      cells: [
        [1, 0, 2],
        [0, 0, 0],
        [1, 0, 2],
      ],
    },
    frames: [
      {
        text: L(
          'ナンバーリンクと同じく、同じ数字どうしを交わらない線で結びます。ただしこの版では、線の通らないマスが残ってもかまいません。',
          'As in Numberlink, connect equal numbers with lines that do not cross, but here cells may be left empty.',
        ),
      },
      {
        text: L('両側をまっすぐ結べば十分です。真ん中の列は空いたままでかまいません。', 'Straight lines down each side are enough; the middle column can stay empty.'),
        cert: {
          paths: [
            [0, 3, 6],
            [2, 5, 8],
          ],
        },
        verdict: 'yes',
      },
    ],
  },

  wataridori: {
    instance: {
      rows: 3,
      cols: 3,
      regions: [
        [0, 1, 1],
        [0, 1, 1],
        [2, 2, 2],
      ],
      circles: [
        [2, -1, 2],
        [-1, -1, -1],
        [1, -1, 1],
      ],
    },
    frames: [
      {
        text: L(
          '盤面は太線で領域に分かれています。丸を2つずつ線で結びます。結ぶ2つの丸の数字は同じで、その数は線が通る領域の数です。線は交わらず、一度出た領域に戻ってはいけません。',
          'The board is split into regions. Join the circles in pairs with lines. Both circles of a pair show the same number, which equals the number of regions the line passes through. Lines may not cross or re-enter a region.',
        ),
      },
      {
        text: L('上の 2 どうしは2つの領域を通り、下の 1 どうしは1つの領域の中で結べます。', 'The top 2s pass through two regions, and the bottom 1s stay inside one region.'),
        cert: {
          paths: [
            [0, 1, 2],
            [6, 7, 8],
          ],
        },
        verdict: 'yes',
      },
    ],
  },

  tetris: {
    instance: { rows: 6, cols: 4, board: ['##..', '....', '....', '....', '....', '....'], pieces: ['O'], goal: 1 },
    frames: [
      {
        text: L(
          '落ちてくる駒の順番が最初から全部わかっているテトリスです。駒を回したり左右に動かしたりして落とし、goal 行以上（ここでは 1 行）を消せるかを問います。',
          'Tetris where the whole sequence of pieces is known in advance. Rotate, shift and drop the pieces: can at least goal rows (here 1) be cleared?',
        ),
      },
      {
        text: L('正方形の駒を右のすき間に落とせば、いちばん下の行がそろって消えます。', 'Dropping the square piece into the gap on the right completes and clears the bottom row.'),
        cert: [{ o: 0, r: 1, c: 2 }],
        verdict: 'yes',
      },
    ],
  },

  crossword: {
    instance: {
      rows: 3,
      cols: 3,
      slots: [
        { row: 0, col: 0, dir: 'across', length: 3 },
        { row: 0, col: 0, dir: 'down', length: 3 },
      ],
      words: ['CAT', 'COW', 'DOG'],
    },
    frames: [
      {
        text: L(
          '横の枠と縦の枠に、一覧の語を1つずつ入れます。横と縦が交わるマスでは文字がそろわなければなりません。',
          'Put a word from the list into each across and down slot. Where an across and a down slot meet, their letters must agree.',
        ),
      },
      {
        text: L('横に CAT、縦に COW なら、交わるマスがどちらも C でそろいます。', 'CAT across and COW down agree on the shared C.'),
        cert: [0, 1],
        verdict: 'yes',
      },
    ],
  },
};
