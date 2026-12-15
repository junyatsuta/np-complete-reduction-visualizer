import type { ProblemId } from '@/core/types';
import { L, type Explainer } from './types';

const T = true;
const F = false;

/** 論理式・回路・整数計画の問題の例 */
export const LOGIC_EXPLAINERS: Partial<Record<ProblemId, Explainer>> = {
  sat: {
    instance: {
      numVars: 3,
      clauses: [
        [1, -2],
        [2, 3],
        [-1, -3],
      ],
    },
    frames: [
      {
        text: L(
          '変数 x₁, x₂, x₃ に、それぞれ真（T）か偽（F）を割り当てます。論理式は「節」（かっこ）を AND でつないだもので、各節はリテラル（x か ¬x）の OR です。',
          'Give each variable x₁, x₂, x₃ the value true (T) or false (F). The formula is an AND of clauses (the brackets), and each clause is an OR of literals (x or ¬x).',
        ),
      },
      {
        text: L(
          'x₁ = T, x₂ = T, x₃ = F なら、どの節にも真のリテラルが1つ以上あります。だから答えは「はい（充足可能）」です。',
          'With x₁ = T, x₂ = T, x₃ = F, every clause has at least one true literal, so the answer is “yes” (satisfiable).',
        ),
        cert: [T, T, F],
        verdict: 'yes',
      },
    ],
  },

  '3sat': {
    instance: {
      numVars: 3,
      clauses: [
        [1, 2, -3],
        [-1, -2, 3],
        [2, 3],
      ],
    },
    frames: [
      {
        text: L(
          'SAT と同じく、すべての節を真にする割り当てを探します。違いは、どの節にもリテラルが3つまでしかないことです。',
          'As in SAT, we look for an assignment that makes every clause true. The difference is that each clause has at most three literals.',
        ),
      },
      {
        text: L(
          'x₁ = F, x₂ = T, x₃ = F なら、3つの節がすべて真になります。節の長さが3までに制限されても、この問題は SAT と同じくらい難しいことが知られています。',
          'With x₁ = F, x₂ = T, x₃ = F, all three clauses are true. Even with clauses limited to three literals, the problem is known to be as hard as SAT.',
        ),
        cert: [F, T, F],
        verdict: 'yes',
      },
    ],
  },

  'planar-3sat': {
    instance: {
      numVars: 3,
      clauses: [
        [1, 2],
        [-1, 3],
        [-2, -3],
      ],
      sides: ['above', 'below', 'above'],
    },
    frames: [
      {
        text: L(
          '3-SAT の論理式を図に描きます。変数を横一列に並べ、各節を線の上側か下側に置いて、節に含まれる変数と線で結びます。',
          'Draw a 3-SAT formula as a picture: the variables sit in a row, each clause is placed above or below that row, and is joined to the variables it contains.',
        ),
      },
      {
        text: L(
          '問うことは 3-SAT と同じで、すべての節を真にできるかです。x₁ = T, x₂ = F, x₃ = T で満たせます。交差がないので、盤面のパズルに埋め込みやすくなります。',
          'The question is the same as 3-SAT: can every clause be made true? Here x₁ = T, x₂ = F, x₃ = T works. With no crossings, such formulas are easy to embed in puzzle boards.',
        ),
        cert: [T, F, T],
        verdict: 'yes',
      },
    ],
  },

  'nae-3sat': {
    instance: {
      numVars: 3,
      clauses: [
        [1, 2, 3],
        [-1, 2, -3],
      ],
    },
    frames: [
      {
        text: L(
          'NAE は Not-All-Equal（全部は同じでない）の略です。各節で、リテラルが全部真でも全部偽でもいけません。',
          'NAE stands for Not-All-Equal: in every clause, the literals may not be all true, and may not be all false.',
        ),
      },
      {
        text: L(
          'x₁ = T, x₂ = F, x₃ = F なら、どちらの節にも真と偽のリテラルが混ざっています。',
          'With x₁ = T, x₂ = F, x₃ = F, both clauses contain a true literal and a false literal.',
        ),
        cert: [T, F, F],
        verdict: 'yes',
      },
    ],
  },

  '1-in-3-sat': {
    instance: {
      numVars: 3,
      clauses: [
        [1, 2, 3],
        [-1, 2, -3],
      ],
    },
    frames: [
      {
        text: L('各節で、真になるリテラルがちょうど1つになるように割り当てる問題です。', 'Assign values so that each clause has exactly one true literal.'),
      },
      {
        text: L(
          'x₁ だけを真にすると、1つ目の節は x₁ だけ、2つ目の節は ¬x₃ だけが真になります。',
          'Making only x₁ true leaves exactly x₁ true in the first clause and exactly ¬x₃ true in the second.',
        ),
        cert: [T, F, F],
        verdict: 'yes',
      },
    ],
  },

  'planar-positive-1-in-3-sat': {
    instance: {
      numVars: 4,
      clauses: [
        [1, 2, 3],
        [2, 3, 4],
      ],
      sides: ['above', 'below'],
    },
    frames: [
      {
        text: L(
          '否定のない変数3つずつの節を、変数の線の上と下に交差なく描けます。各節で、真になる変数がちょうど1つになるように割り当てる問題です。',
          'Each clause has three variables and no negations, and the clauses can be drawn above and below the line of variables without crossing. Assign values so that each clause has exactly one true variable.',
        ),
      },
      {
        text: L(
          'x₁ と x₄ を真にすると、上の節では x₁ だけ、下の節では x₄ だけが真になります（x₂ だけを真にしても答えになります）。',
          'Making x₁ and x₄ true leaves only x₁ true in the upper clause and only x₄ true in the lower one (making only x₂ true also works).',
        ),
        cert: [T, F, F, T],
        verdict: 'yes',
      },
    ],
  },

  'max-2sat': {
    instance: {
      numVars: 2,
      clauses: [
        [1, 2],
        [-1, 2],
        [1, -2],
        [-1, -2],
      ],
      k: 3,
    },
    frames: [
      {
        text: L(
          'どの節もリテラルが2つまでです。全部を真にできなくても、真にできる節の数が k 個以上ならよい、という問題です（ここでは k = 3）。',
          'Every clause has at most two literals. We do not need all of them: the question is whether at least k clauses can be true at once (here k = 3).',
        ),
      },
      {
        text: L(
          'x₁ = T, x₂ = T なら、偽になるのは (¬x₁ ∨ ¬x₂) だけで、3つの節が真です。k = 3 なので答えは「はい」です。',
          'With x₁ = T, x₂ = T only (¬x₁ ∨ ¬x₂) is false, so three clauses are true. Since k = 3, the answer is “yes”.',
        ),
        cert: [T, T],
        verdict: 'yes',
      },
    ],
  },

  'circuit-sat': {
    // g1 = x1 AND x2, g2 = NOT x3, 出力 g3 = g1 AND g2
    instance: {
      numInputs: 3,
      gates: [
        { op: 'and', inputs: ['x1', 'x2'] },
        { op: 'not', inputs: ['x3'] },
        { op: 'and', inputs: ['g1', 'g2'] },
      ],
      output: 'g3',
    },
    frames: [
      {
        text: L(
          '入力 x₁, x₂, x₃ に 0 か 1 を入れると、AND・OR・NOT のゲートを順に通って出力が決まります。',
          'Put 0 or 1 on the inputs x₁, x₂, x₃; the values flow through the AND, OR and NOT gates and decide the output.',
        ),
      },
      {
        text: L('x₁ = 1, x₂ = 1, x₃ = 0 なら、AND が2つとも 1 になり、出力が 1 になります。', 'With x₁ = 1, x₂ = 1, x₃ = 0, both AND gates output 1 and so does the circuit.'),
        cert: [T, T, F],
        verdict: 'yes',
      },
    ],
  },

  '0-1-integer-programming': {
    instance: {
      numVars: 3,
      constraints: [
        { coeffs: [1, 1, 1], rhs: 2 },
        { coeffs: [-1, -1, 0], rhs: -1 },
        { coeffs: [2, -1, 1], rhs: 1 },
      ],
    },
    frames: [
      {
        text: L(
          '変数 x₁, x₂, x₃ に 0 か 1 を選んで、すべての不等式（左辺 ≥ 右辺）を成り立たせる問題です。',
          'Choose 0 or 1 for each of x₁, x₂, x₃ so that every inequality (left side ≥ right side) holds.',
        ),
      },
      {
        text: L('x = (1, 0, 1) なら 3本とも成り立ちます。', 'x = (1, 0, 1) satisfies all three.'),
        cert: [1, 0, 1],
        verdict: 'yes',
      },
    ],
  },

  'integer-programming': {
    instance: {
      numVars: 2,
      constraints: [
        { coeffs: [2, 2], rhs: 3 },
        { coeffs: [-2, -2], rhs: -5 },
        { coeffs: [1, -1], rhs: 0 },
      ],
    },
    frames: [
      {
        text: L(
          '0-1 整数計画と同じく不等式をすべて満たす値を探しますが、変数には 0 と 1 に限らず、どんな整数を選んでもかまいません。',
          'As in 0-1 integer programming, every inequality must hold, but each variable may take any integer value, not just 0 or 1.',
        ),
      },
      {
        text: L('x = (1, 1) なら 3本とも成り立ちます（3本目は x₁ ≥ x₂）。', 'x = (1, 1) satisfies all three (the third says x₁ ≥ x₂).'),
        cert: [1, 1],
        verdict: 'yes',
      },
    ],
  },
};
