import type { ProblemId } from '@/core/types';
import { L, type Explainer } from './types';

const B = true;
const W = false;

/** ペンシルパズルなど、盤面の問題の例 */
export const PUZZLE_EXPLAINERS: Partial<Record<ProblemId, Explainer>> = {
  'latin-square-completion': {
    instance: {
      order: 5,
      cells: [
        [1, null, null, null, 3],
        [null, null, 4, null, null],
        [null, 5, null, null, null],
        [null, null, null, 1, null],
        [4, null, null, null, 2],
      ],
    },
    frames: [
      {
        text: L(
          'n×n のマスに 1〜n の数を入れて、どの行にもどの列にも同じ数が2度出ないようにします（ラテン方陣）。ここでは n = 5 で、いくつかのマスはもう埋まっています。',
          'Fill an n×n grid with 1…n so that no number repeats in any row or column (a Latin square). Here n = 5, and some cells are already filled.',
        ),
      },
      {
        text: L('このように埋めれば、どの行・列にも 1〜5 が1回ずつ入ります。', 'Filled like this, every row and column contains 1–5 once each.'),
        cert: [
          [1, 2, 5, 4, 3],
          [5, 3, 4, 2, 1],
          [2, 5, 1, 3, 4],
          [3, 4, 2, 1, 5],
          [4, 1, 3, 5, 2],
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
      rows: 5,
      cols: 5,
      clues: [
        [1, null, null, null, null],
        [null, null, null, 2, null],
        [null, 4, null, null, null],
        [null, null, null, null, null],
        [null, null, null, 4, null],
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
        text: L(
          '島はそれぞれ 1・2・4・4 マスで、黒マスは1つにつながり、2×2 の塊もありません。',
          'The islands have 1, 2, 4 and 4 cells, the black cells form one connected group, and there is no 2×2 block.',
        ),
        cert: [
          [W, B, B, B, B],
          [B, B, W, W, B],
          [W, W, B, B, B],
          [W, W, B, W, W],
          [B, B, B, W, W],
        ],
        verdict: 'yes',
      },
    ],
  },

  heyawake: {
    instance: {
      rows: 5,
      cols: 5,
      rooms: [
        { row: 0, col: 0, height: 2, width: 2, clue: 1 },
        { row: 0, col: 2, height: 2, width: 3, clue: 2 },
        { row: 2, col: 0, height: 3, width: 3, clue: 3 },
        { row: 2, col: 3, height: 3, width: 2, clue: 1 },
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
        text: L(
          '黒マスを離して置けば、どの部屋も数字どおりの数になり、白マスもつながったままです。',
          'Spacing the black cells apart gives every room its number of black cells and keeps the white cells connected.',
        ),
        cert: [
          [B, W, B, W, B],
          [W, W, W, W, W],
          [B, W, W, B, W],
          [W, W, B, W, W],
          [B, W, W, W, W],
        ],
        verdict: 'yes',
      },
    ],
  },

  'light-up': {
    instance: { rows: 6, cols: 6, cells: ['..#...', '.....1', '#..2..', '..0..#', '1.....', '...#..'] },
    frames: [
      {
        text: L(
          '白マスに照明を置きます。照明は上下左右に、黒マスか盤の端までまっすぐ照らします。すべての白マスを照らし、照明どうしが照らし合わないようにします。黒マスの数字は、隣に置く照明の数です。',
          'Place lamps on white cells. A lamp lights its row and column until a black cell or the edge. Every white cell must be lit, no lamp may light another, and a number on a black cell counts the lamps next to it.',
        ),
      },
      {
        text: L(
          'この8か所に置けば、すべての白マスが照らされ、照明どうしも照らし合いません。数字の黒マスの隣の照明の数も合っています。',
          'With these eight lamps every white cell is lit, no lamp sees another, and each numbered cell has the right number of lamps next to it.',
        ),
        cert: [
          [B, W, W, W, W, B],
          [W, W, W, B, W, W],
          [W, B, W, W, B, W],
          [B, W, W, W, W, W],
          [W, W, W, B, W, W],
          [W, W, B, W, W, B],
        ],
        verdict: 'yes',
      },
    ],
  },

  minesweeper: {
    instance: { rows: 5, cols: 5, cells: ['11100', '1???1', '1???1', '0???1', '01110'] },
    frames: [
      {
        text: L(
          'マインスイーパの「矛盾のない地雷の置き方があるか」という問題です。数字は周り8マスにある地雷の数です。開いていない真ん中の9マス（?）のどこに地雷を置けば、すべての数字とつじつまが合うかを考えます。',
          'This is Minesweeper consistency: numbers count mines among the 8 surrounding cells. Where can mines be placed among the nine unopened cells (?) in the middle so that every number is right?',
        ),
      },
      {
        text: L('この3か所に地雷を置けば、周りの数字がすべて合います。', 'Mines on these three cells make every number around them correct.'),
        cert: [
          [W, W, W, W, W],
          [W, B, W, W, W],
          [W, W, W, B, W],
          [W, W, B, W, W],
          [W, W, W, W, W],
        ],
        verdict: 'yes',
      },
    ],
  },

  kakuro: {
    instance: {
      rows: 3,
      cols: 3,
      cells: [
        [[0, 0], [4, 0], [3, 0]],
        [[0, 3], -1, -1],
        [[0, 4], -1, -1],
      ],
    },
    frames: [
      {
        text: L(
          '白マスに 1〜9 の数字を入れます。黒マスの斜線の右上の数は右へ続く白マスの和、左下の数は下へ続く白マスの和です。1つの列の中で同じ数字は使えません。',
          'Write a digit from 1 to 9 in each white cell. In a black cell, the number above the diagonal is the sum of the white cells to its right, and the number below it is the sum of the white cells under it. No digit may repeat within one run.',
        ),
      },
      {
        text: L(
          '上の行は 1 + 2 = 3、下の行は 3 + 1 = 4、左の列は 1 + 3 = 4、右の列は 2 + 1 = 3 です。左上を 2 にすると左の列が 2 + 2 になってしまうので、答えはこれだけです。',
          'The top row is 1 + 2 = 3, the bottom row 3 + 1 = 4, the left column 1 + 3 = 4 and the right column 2 + 1 = 3. Putting 2 in the top-left would make the left column 2 + 2, so this is the only answer.',
        ),
        cert: [
          [0, 0, 0],
          [0, 1, 2],
          [0, 3, 1],
        ],
        verdict: 'yes',
      },
    ],
  },

  kurotto: {
    instance: {
      rows: 5,
      cols: 5,
      cells: [
        [-1, -1, -1, -1, -1],
        [-1, 3, -1, -1, -1],
        [-1, -1, -1, 2, -1],
        [1, -1, -1, -1, -1],
        [-1, -1, 4, -1, 0],
      ],
    },
    frames: [
      {
        text: L(
          '丸のないマスのいくつかを黒く塗ります。丸の数字は、その丸に上下左右で接する黒マスのかたまりの、マスの数の合計です。数字のない丸には条件がありません。',
          'Shade some cells without circles. A number in a circle equals the total size of the black groups touching that circle side by side. A circle without a number has no condition.',
        ),
      },
      {
        text: L(
          'このように塗れば、どの丸でも数字が合います。たとえば 4 の丸には、2マスのかたまり1つと1マスのかたまり2つが接しています。',
          'Shaded like this, every number is right. For example, the 4 touches one 2-cell group and two 1-cell groups.',
        ),
        cert: [
          [B, B, B, W, W],
          [W, W, W, W, W],
          [B, W, B, W, W],
          [W, W, B, W, W],
          [W, B, W, B, W],
        ],
        verdict: 'yes',
      },
    ],
  },

  juosan: {
    instance: {
      rows: 4,
      cols: 6,
      regions: [
        [0, 0, 0, 1, 1, 1],
        [0, 0, 0, 1, 1, 1],
        [2, 2, 3, 3, 3, 3],
        [2, 2, 3, 3, 3, 3],
      ],
      numbers: [4, 3, 3, 5],
    },
    frames: [
      {
        text: L(
          'すべてのマスに横棒（−）か縦棒（|）を書きます。数字は、その領域で多いほうの棒の本数です（同じ数ならその数）。横棒は縦に3つ以上、縦棒は横に3つ以上続けてはいけません。',
          'Write a horizontal (−) or vertical (|) bar in every cell. A number tells how many bars of the more common kind its region has (or the count of each, if equal). Horizontal bars may not stack 3 high, and vertical bars may not run 3 wide.',
        ),
      },
      {
        text: L(
          'このように書けば、どの領域でも多いほうの棒の本数が数字と合い、棒が3つ以上続くところもありません。',
          'Written like this, every region’s larger count matches its number, and no bar kind runs three in a row.',
        ),
        cert: [
          [W, W, W, W, W, B],
          [B, B, W, B, W, B],
          [B, W, B, W, B, W],
          [W, W, W, W, W, B],
        ],
        verdict: 'yes',
      },
    ],
  },

  numberlink: {
    instance: {
      rows: 5,
      cols: 5,
      cells: [
        [1, 0, 0, 0, 0],
        [0, 0, 2, 0, 3],
        [0, 0, 0, 0, 0],
        [0, 2, 0, 3, 0],
        [1, 0, 0, 0, 0],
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
        text: L(
          '2 と 3 の線を大きく回り道させれば、交わらずに25マスすべてを線が通ります。',
          'Letting the lines for 2 and 3 take long detours uses all 25 cells without any crossing.',
        ),
        cert: {
          paths: [
            [0, 5, 10, 15, 20],
            [7, 2, 1, 6, 11, 12, 17, 22, 21, 16],
            [9, 4, 3, 8, 13, 14, 19, 24, 23, 18],
          ],
        },
        verdict: 'yes',
      },
    ],
  },

  'numberlink-noncovering': {
    instance: {
      rows: 5,
      cols: 5,
      cells: [
        [1, 0, 2, 0, 0],
        [0, 0, 0, 0, 0],
        [0, 2, 0, 0, 3],
        [0, 0, 0, 0, 0],
        [0, 0, 1, 3, 0],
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
        text: L(
          '1 の線を左の端から回せば、2 や 3 の線とぶつかりません。線の通らないマスが残っていてもかまいません。',
          'Running the line for 1 along the left edge keeps it clear of the lines for 2 and 3. Empty cells are fine.',
        ),
        cert: {
          paths: [
            [0, 5, 10, 15, 20, 21, 22],
            [2, 7, 6, 11],
            [14, 19, 24, 23],
          ],
        },
        verdict: 'yes',
      },
    ],
  },

  wataridori: {
    instance: {
      rows: 5,
      cols: 5,
      regions: [
        [0, 0, 1, 1, 1],
        [0, 0, 1, 1, 1],
        [2, 2, 2, 3, 3],
        [2, 2, 2, 3, 3],
        [4, 4, 4, 4, 4],
      ],
      circles: [
        [3, -1, -1, -1, -1],
        [-1, -1, 2, -1, -1],
        [-1, 2, -1, -1, -1],
        [-1, -1, -1, -1, 3],
        [1, -1, -1, -1, 1],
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
        text: L(
          '3 どうしは右と上を回って3つの領域を通り、2 どうしは2つの領域、下の 1 どうしは1つの領域の中で結べます。',
          'The 3s go around the right and top through three regions, the 2s pass through two regions, and the 1s at the bottom stay inside one region.',
        ),
        cert: {
          paths: [
            [11, 12, 7],
            [19, 14, 9, 4, 3, 2, 1, 0],
            [24, 23, 22, 21, 20],
          ],
        },
        verdict: 'yes',
      },
    ],
  },

  tetris: {
    instance: { rows: 8, cols: 5, board: ['##.##', '#..##', '#...#', '.....', '.....', '.....', '.....', '.....'], pieces: ['T', 'I', 'O'], goal: 2 },
    frames: [
      {
        text: L(
          '落ちてくる駒の順番が最初から全部わかっているテトリスです。駒を回したり左右に動かしたりして落とし、goal 行以上（ここでは 2 行）を消せるかを問います。',
          'Tetris where the whole sequence of pieces is known in advance. Rotate, shift and drop the pieces: can at least goal rows (here 2) be cleared?',
        ),
      },
      {
        text: L(
          '駒の向きと落とす位置をうまく選べば、下のすき間が埋まって2行がそろって消えます。',
          'Choosing each piece’s rotation and drop position well fills the gaps at the bottom and clears two rows.',
        ),
        cert: [
          { o: 1, r: 1, c: 2 },
          { o: 1, r: 2, c: 1 },
          { o: 0, r: 5, c: 1 },
        ],
        verdict: 'yes',
      },
    ],
  },

  crossword: {
    instance: {
      rows: 5,
      cols: 5,
      slots: [
        { row: 0, col: 0, dir: 'across', length: 3 },
        { row: 0, col: 0, dir: 'down', length: 3 },
        { row: 0, col: 2, dir: 'down', length: 3 },
        { row: 2, col: 2, dir: 'across', length: 3 },
        { row: 2, col: 4, dir: 'down', length: 3 },
        { row: 4, col: 2, dir: 'across', length: 3 },
      ],
      words: ['CAT', 'COW', 'DOG', 'TEN', 'NET', 'OWL', 'TOE', 'ACE'],
    },
    frames: [
      {
        text: L(
          '横の枠と縦の枠に、一覧の語を1つずつ入れます（同じ語を何度使ってもかまいません）。横と縦が交わるマスでは文字がそろわなければなりません。',
          'Put a word from the list into each across and down slot (a word may be used more than once). Where an across and a down slot meet, their letters must agree.',
        ),
      },
      {
        text: L(
          'CAT・COW・TEN・NET・TOE・ACE と入れれば、5か所の交わるマスで文字がすべてそろいます。',
          'CAT, COW, TEN, NET, TOE and ACE agree on all five crossing cells.',
        ),
        cert: [0, 1, 3, 4, 6, 7],
        verdict: 'yes',
      },
    ],
  },
};
