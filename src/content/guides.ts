/**
 * 読み物のページ（「NP完全とは」「P対NP問題とは」）の本文。
 * 図（figure）は src/components/guides/figures.tsx で描く。
 */
import type { Lang } from '@/core/types';

export type GuideFigure = 'verify' | 'growth' | 'reduction' | 'classes' | 'worlds';
export type GuideId = 'np-complete' | 'p-vs-np';

export interface GuideSection {
  heading: string;
  paragraphs?: string[];
  figure?: GuideFigure;
  /** 図のあとに続く段落 */
  after?: string[];
  list?: string[];
  /** サイト内のページへのリンク（パスは言語なし） */
  links?: { label: string; path: string }[];
}

export interface Guide {
  title: string;
  description: string;
  lead: string;
  sections: GuideSection[];
  references: string[];
}

const NP_COMPLETE_JA: Guide = {
  title: 'NP完全とは',
  description: 'NP完全とは何かを、「答えを確かめる」と「答えを見つける」の違い、多項式時間、帰着の考え方から、例と図で順に説明します。',
  lead: '「NP完全」は、コンピュータにとって難しい問題のグループを指す言葉です。正確な意味を知るには、P、NP、帰着という3つの考え方が要ります。このページでは、それを1つずつ説明します。',
  sections: [
    {
      heading: '確かめるのは簡単、見つけるのは難しい',
      paragraphs: [
        '数独を思い浮かべてください。埋め終わった盤面を渡されたら、各行・各列・各ブロックに同じ数字がないかを見るだけで、正しいかどうかはすぐにわかります。ところが、空いた盤面から答えを見つけるのはずっと大変です。',
      ],
      figure: 'verify',
      after: [
        '「答えを渡されれば簡単に確かめられる問題」の中には、「答えを見つけるのは（おそらく）とても難しい問題」がたくさんあります。NP完全問題は、その中でいちばん難しい問題のグループです。',
      ],
    },
    {
      heading: '「はい」か「いいえ」で答える問題',
      paragraphs: [
        'NP完全かどうかを考えるときは、問題を「はい／いいえ」で答える形（判定問題）にそろえます。たとえば「この論理式を真にする割り当てはあるか」「このグラフに k 頂点のクリークはあるか」です。',
        'いちばん短い巡回路を求める、といった最適化の問題も、「長さ k 以下の巡回路はあるか」と言い換えれば判定問題になります。このサイトで扱う問題も、すべてこの形です。',
      ],
    },
    {
      heading: 'P：速く解ける問題',
      paragraphs: [
        '計算の手間を、入力の大きさ n の式で表します。手間が n² や n³ のように「n の何乗か」で抑えられるとき、多項式時間で解けるといいます。多項式時間で解ける判定問題をすべて集めたものを P と呼びます。',
        'n が大きくなると、多項式と、2ⁿ のような指数の式との差は決定的です。1秒に10億回計算できるとしても、2ⁿ 回の計算は n = 60 で約37年、n = 80 では約3800万年かかります。',
      ],
      figure: 'growth',
      after: ['たとえば、2つの数の最大公約数、地図上の最短経路、2-SAT（各節のリテラルが2個以下の SAT）は P に入ります。'],
    },
    {
      heading: 'NP：答えを速く確かめられる問題',
      paragraphs: [
        'NP は、「答えが『はい』のときは、その証拠（解）を見せてもらえれば多項式時間で確かめられる」判定問題をすべて集めたものです。数独なら埋め終わった盤面、SAT なら変数の割り当て、ハミルトン閉路なら頂点を回る順番が証拠になります。',
        '大事なのは、確かめるのが速ければよく、見つけるのが速い必要はないことです。速く解ける問題は、答えを自分で求めれば確かめられるので、P に入る問題はすべて NP にも入ります。',
        'NP は「Nondeterministic Polynomial time（非決定性多項式時間）」の略です。「Non-Polynomial（多項式時間でない）」の略ではありません。',
      ],
    },
    {
      heading: '帰着：問題を別の問題に作り変える',
      paragraphs: [
        '問題 A のどんな入力も、答え（はい／いいえ）を変えずに、問題 B の入力へ多項式時間で作り変えられるとき、「A は B に帰着できる」といいます。',
        'B を速く解く方法があれば、A の入力を B の入力に作り変えてから B を解けばよいので、A も速く解けます。つまり、A が B に帰着できるなら「B は A と同じか、それ以上に難しい」ということです。',
      ],
      figure: 'reduction',
      after: [
        'このサイトの帰着のページでは、この作り変えを1ステップずつ見られます。たとえば 3-SAT → 独立集合 では、論理式の節が三角形に、互いに矛盾するリテラルの組が辺になります。',
      ],
      links: [
        {
          label: '3-SAT → 独立集合 の帰着を見る',
          path: '/reductions/3sat-to-independent-set',
        },
      ],
    },
    {
      heading: 'NP困難とNP完全',
      paragraphs: [
        'NP に入るすべての問題が帰着できる問題を「NP困難」といいます。NP のどの問題と比べても、同じかそれ以上に難しい問題です。',
        'NP困難で、しかも自分自身も NP に入る問題を「NP完全」といいます。NP完全問題は NP の中でいちばん難しい問題たちで、どの2つもお互いに帰着できます。',
      ],
      figure: 'classes',
      after: ['図は、多くの研究者が信じている「P ≠ NP」の場合の関係です。本当に P ≠ NP かどうかは、まだわかっていません。'],
      links: [{ label: 'P対NP問題とは', path: '/p-vs-np' }],
    },
    {
      heading: '最初のNP完全問題と、帰着の連鎖',
      paragraphs: [
        '1971年に Cook が、1973年に Levin がそれぞれ独立に、SAT（論理式を真にできるかを問う問題）が NP完全であることを示しました（Cook–Levin の定理）。NP のどの問題についても、「証拠を確かめる手順」が動く様子を、そのまま論理式に書き表せることを使います。',
        'ひとたび SAT が NP完全とわかれば、あとは楽です。NP に入る問題 X について、SAT（またはすでに NP完全とわかった問題）から X への帰着を1つ作れば、X も NP完全です。帰着はつなげられるからです。1972年に Karp は、この方法で21個の問題が NP完全であることを示しました。',
        'このサイトのトップページの地図は、この「SAT から始まる帰着の連鎖」を描いたものです。どの問題も、矢印をさかのぼると SAT にたどり着きます。',
      ],
      links: [
        { label: '帰着の地図を見る', path: '/' },
        { label: '問題一覧', path: '/problems' },
      ],
    },
    {
      heading: 'NP完全だとわかると、何がうれしいのか',
      paragraphs: [
        'ある問題が NP完全だとわかると、「どんな入力でも速く正しく解く方法」を見つけることは、P対NP問題を解くのと同じくらい難しいことがわかります。そこで、次のような別の道を考えることになります。',
      ],
      list: [
        '入力が小さいときや、特別な形のときだけ速く解く（たとえば 2-SAT は P に入ります）。',
        'いちばん良い答えでなく、それに近い答えを保証つきで求める（近似アルゴリズム）。',
        '理論上の保証はないが、実際の入力ではよく働く方法を使う（SAT ソルバーなど）。',
      ],
    },
    {
      heading: 'よくある誤解',
      list: [
        '「NP完全問題は解けない」――解けます。総当たりすれば必ず答えが出ます。困るのは、入力が大きくなると時間が爆発的に増えることです。',
        '「NP は多項式時間で解けない問題のこと」――違います。P の問題もすべて NP に入ります。',
        '「NP完全問題はどんな入力でも難しい」――NP完全は、いちばん悪い入力についての話です。実際には、SAT ソルバーが変数を数百万個含む論理式を解くこともあります。',
      ],
    },
  ],
  references: [
    'Stephen A. Cook. The Complexity of Theorem-Proving Procedures. STOC 1971.',
    'Richard M. Karp. Reducibility Among Combinatorial Problems. Complexity of Computer Computations, 1972.',
    'Michael R. Garey, David S. Johnson. Computers and Intractability: A Guide to the Theory of NP-Completeness. W. H. Freeman, 1979.',
    'Michael Sipser. Introduction to the Theory of Computation（第7章）.',
  ],
};

const NP_COMPLETE_EN: Guide = {
  title: 'What is NP-complete?',
  description: 'A step-by-step explanation, with examples and diagrams, of what NP-complete means: checking versus finding an answer, polynomial time, and reductions.',
  lead: '“NP-complete” names a group of problems that are hard for computers. To see exactly what it means you need three ideas: P, NP and reductions. This page explains them one at a time.',
  sections: [
    {
      heading: 'Easy to check, hard to find',
      paragraphs: [
        'Think of a sudoku. Given a filled-in grid, you can tell at once whether it is correct: just look for repeated digits in each row, column and box. Finding the answer from a partly empty grid, though, is much harder.',
      ],
      figure: 'verify',
      after: ['Among the problems whose answers are easy to check, many seem very hard to solve. NP-complete problems are the hardest group among them.'],
    },
    {
      heading: 'Questions with a yes-or-no answer',
      paragraphs: [
        'When we ask whether a problem is NP-complete, we state it as a yes-or-no question (a decision problem). For example: “Is there an assignment that makes this formula true?” or “Does this graph have a clique of k vertices?”.',
        'An optimization problem such as finding the shortest tour becomes a decision problem when restated as “Is there a tour of length at most k?”. Every problem on this site is stated this way.',
      ],
    },
    {
      heading: 'P: problems that can be solved fast',
      paragraphs: [
        'We measure the work of a computation as a formula in the input size n. When the work is bounded by a power of n, such as n² or n³, we say the problem is solvable in polynomial time. P is the set of all decision problems solvable in polynomial time.',
        'As n grows, the gap between a polynomial and an exponential such as 2ⁿ becomes enormous. Even at a billion steps per second, 2ⁿ steps take about 37 years for n = 60 and about 38 million years for n = 80.',
      ],
      figure: 'growth',
      after: ['For example, the greatest common divisor of two numbers, shortest paths on a map, and 2-SAT (SAT with at most two literals per clause) are all in P.'],
    },
    {
      heading: 'NP: problems whose answers can be checked fast',
      paragraphs: [
        'NP is the set of decision problems where, whenever the answer is “yes”, there is evidence (a solution) that can be checked in polynomial time. For sudoku the evidence is a filled grid; for SAT, an assignment of the variables; for Hamiltonian cycle, the order in which to visit the vertices.',
        'The point is that checking must be fast, but finding need not be. A problem that can be solved fast can also be checked by solving it, so every problem in P is also in NP.',
        'NP stands for “nondeterministic polynomial time”, not for “non-polynomial”.',
      ],
    },
    {
      heading: 'Reductions: turning one problem into another',
      paragraphs: [
        'If every input of problem A can be turned, in polynomial time, into an input of problem B with the same yes/no answer, we say that A reduces to B.',
        'If there is a fast way to solve B, we can solve A fast as well: turn the input into one for B, then solve B. So when A reduces to B, B is at least as hard as A.',
      ],
      figure: 'reduction',
      after: [
        'The reduction pages on this site show this transformation step by step. In 3-SAT → independent set, for example, each clause becomes a triangle, and each pair of contradicting literals becomes an edge.',
      ],
      links: [
        {
          label: 'See the 3-SAT → independent set reduction',
          path: '/reductions/3sat-to-independent-set',
        },
      ],
    },
    {
      heading: 'NP-hard and NP-complete',
      paragraphs: [
        'A problem to which every problem in NP reduces is called NP-hard. It is at least as hard as any problem in NP.',
        'A problem that is NP-hard and also lies in NP itself is called NP-complete. NP-complete problems are the hardest problems in NP, and any two of them reduce to each other.',
      ],
      figure: 'classes',
      after: ['The diagram shows the picture if P ≠ NP, as most researchers believe. Whether P ≠ NP really holds is still unknown.'],
      links: [{ label: 'What is P vs NP?', path: '/p-vs-np' }],
    },
    {
      heading: 'The first NP-complete problem and the chain of reductions',
      paragraphs: [
        'In 1971 Cook, and independently Levin in 1973, showed that SAT (deciding whether a formula can be made true) is NP-complete; this is the Cook–Levin theorem. The proof writes the run of the “evidence checker” of any problem in NP directly as a formula.',
        'Once SAT is known to be NP-complete, the rest is easier. For a problem X in NP, a single reduction from SAT (or from any problem already known to be NP-complete) to X shows that X is NP-complete, because reductions can be chained. In 1972 Karp used this method to show that 21 problems are NP-complete.',
        'The map on this site’s home page draws this chain of reductions starting from SAT. Follow the arrows back from any problem and you reach SAT.',
      ],
      links: [
        { label: 'See the reduction map', path: '/' },
        { label: 'All problem explanations', path: '/problems' },
      ],
    },
    {
      heading: 'Why it helps to know a problem is NP-complete',
      paragraphs: [
        'Once a problem is known to be NP-complete, finding a method that solves every input fast and correctly is as hard as settling P vs NP. So people take other routes, such as:',
      ],
      list: [
        'solving it fast only for small inputs or inputs of a special form (2-SAT, for example, is in P);',
        'finding an answer that is provably close to the best instead of the best one (approximation algorithms);',
        'using methods with no theoretical guarantee that work well on real inputs (such as SAT solvers).',
      ],
    },
    {
      heading: 'Common misconceptions',
      list: [
        '“NP-complete problems cannot be solved.” They can: trying every possibility always gives the answer. The trouble is that the time explodes as the input grows.',
        '“NP means problems that cannot be solved in polynomial time.” No: every problem in P is in NP too.',
        '“NP-complete problems are hard on every input.” NP-completeness is about the worst inputs. In practice SAT solvers sometimes handle formulas with millions of variables.',
      ],
    },
  ],
  references: [
    'Stephen A. Cook. The Complexity of Theorem-Proving Procedures. STOC 1971.',
    'Richard M. Karp. Reducibility Among Combinatorial Problems. Complexity of Computer Computations, 1972.',
    'Michael R. Garey, David S. Johnson. Computers and Intractability: A Guide to the Theory of NP-Completeness. W. H. Freeman, 1979.',
    'Michael Sipser. Introduction to the Theory of Computation (Chapter 7).',
  ],
};

const P_VS_NP_JA: Guide = {
  title: 'P対NP問題とは',
  description: '「答えを確かめるのが簡単な問題は、答えを見つけるのも簡単か」を問う P対NP問題を、NP完全問題との関係、わかっていること・わかっていないことから説明します。',
  lead: 'P対NP問題は、「答えを速く確かめられる問題は、すべて答えを速く見つけることもできるのか」という問いです。コンピュータ科学で最も有名な未解決問題の1つで、2000年にクレイ数学研究所が100万ドルの懸賞金をかけた7つのミレニアム懸賞問題の1つでもあります。',
  sections: [
    {
      heading: '問いの中身',
      paragraphs: [
        'P は「速く（多項式時間で）解ける」判定問題、NP は「答えが『はい』のとき、証拠を見せてもらえれば速く確かめられる」判定問題の集まりです。速く解ける問題は速く確かめることもできるので、P は NP に含まれます。',
        '問われているのはその逆です。速く確かめられる問題は、すべて速く解けるのでしょうか。つまり P = NP なのか、それとも NP には P に入らない問題があるのか（P ≠ NP）です。',
      ],
      figure: 'worlds',
      links: [
        {
          label: 'P・NP・帰着について、くわしくは「NP完全とは」',
          path: '/np-complete',
        },
      ],
    },
    {
      heading: 'NP完全問題1つで決着がつく',
      paragraphs: [
        'P対NP問題を解くのに、NP のすべての問題を調べる必要はありません。NP完全問題を1つ選んで、それが速く解けるかどうかを決めれば十分です。',
        'もし NP完全問題のどれか1つ、たとえば SAT が多項式時間で解けたとします。NP のどの問題も SAT に帰着できるので、入力を SAT の論理式に作り変えてから解けば、NP のすべての問題が多項式時間で解けます。つまり P = NP です。',
        '逆に、どれか1つの NP完全問題が多項式時間では解けないと証明できれば P ≠ NP で、そのときはすべての NP完全問題が多項式時間では解けません。数独も、ハミルトン閉路も、ナップサックも、運命をともにしているのです。',
      ],
    },
    {
      heading: 'もし P = NP だったら',
      paragraphs: ['もし P = NP で、しかも実用的に速い方法が見つかれば、世界は大きく変わります。答えを確かめるのが簡単なあらゆる問題で、答えを見つけるのも簡単になるからです。'],
      list: [
        '生産計画、配送ルート、時間割など、多くの最適化の問題が効率よく解けるようになります。',
        'インターネットで使われる暗号の多くは、「鍵を知っていれば確かめるのは簡単だが、知らずに見つけるのは難しい」ことを頼りにしています。P = NP なら、この前提が崩れます。',
        '数学の証明は、書かれたものを確かめるのは比較的簡単です。P = NP なら、ある長さ以下の証明を見つけること自体も、機械的に速くできることになります。',
      ],
      after: ['ただし P = NP でも、計算の手間が n¹⁰⁰ のような式なら、実際には役に立たないかもしれません。'],
    },
    {
      heading: '多くの研究者は P ≠ NP だと考えている',
      paragraphs: [
        '50年以上、多くの人が NP完全問題の速い解き方を探してきましたが、見つかっていません。そのため、ほとんどの研究者は P ≠ NP だと考えています。Gasarch が2019年にまとめた研究者へのアンケートでも、9割近くが P ≠ NP と答えました。',
        'それでも証明はまだありません。これまでに知られている証明の方法の多くは、そのままでは P対NP問題に届かないことも示されています。相対化（Baker–Gill–Solovay 1975）、自然な証明（Razborov–Rudich 1997）、代数化（Aaronson–Wigderson 2008）と呼ばれる「壁」です。',
      ],
    },
    {
      heading: 'P でも NP完全でもない問題',
      paragraphs: [
        'P ≠ NP なら、NP の中には P にも入らず NP完全でもない「中間の」問題があることがわかっています（Ladner の定理、1975年）。',
        'その候補とされているのが、大きな数の素因数分解や、2つのグラフが同じ形かどうかを判定するグラフ同型問題です。どちらも速い解き方は知られていませんが、NP完全だとも考えられていません。グラフ同型問題については、2015年に Babai が準多項式時間（多項式よりわずかに遅い）の方法を発表しました。',
      ],
    },
    {
      heading: 'よくある誤解',
      list: [
        '「量子コンピュータなら NP完全問題が速く解ける」――そうとは限りません。量子コンピュータは素因数分解を速く解けます（Shor のアルゴリズム）が、素因数分解は NP完全とは考えられていません。NP完全問題を量子コンピュータで多項式時間で解く方法は知られていません。',
        '「P ≠ NP なら、NP完全問題は実際には解けない」――小さな入力や、実際によく出てくる入力なら、速く解けることも多くあります。P対NP問題が問うのは「どんな入力でも、いちばん悪い場合でも速いか」です。',
        '「P = NP（または P ≠ NP）を証明した」という主張は毎年のように現れますが、これまでのところ、どれも誤りが見つかっています。',
      ],
    },
    {
      heading: 'このサイトで見られること',
      paragraphs: [
        'このサイトでは、NP完全問題どうしの帰着を1つずつ選んで、変換の様子を見られます。トップページの地図の矢印をさかのぼると、どの問題も SAT にたどり着きます。逆に、SAT の論理式は矢印に沿って作り変えれば、地図のどの問題にもなります。ですから、地図のどれか1つの問題でも速く解ければ SAT も速く解け、NP のすべての問題が速く解けることになります。',
      ],
      links: [{ label: '帰着の地図を見る', path: '/' }],
    },
  ],
  references: [
    'Clay Mathematics Institute. P vs NP（ミレニアム懸賞問題）. https://www.claymath.org/millennium/p-vs-np/',
    'Stephen Cook. The P versus NP Problem（クレイ数学研究所の問題解説）.',
    'William I. Gasarch. The Third P =? NP Poll. SIGACT News 50(1), 2019.',
    'Richard E. Ladner. On the Structure of Polynomial Time Reducibility. Journal of the ACM 22(1), 1975.',
    'Lance Fortnow. The Status of the P Versus NP Problem. Communications of the ACM 52(9), 2009.',
  ],
};

const P_VS_NP_EN: Guide = {
  title: 'What is P vs NP?',
  description:
    'An explanation of the P vs NP question (“if an answer is easy to check, is it also easy to find?”), its link to NP-complete problems, and what is and is not known.',
  lead: 'P vs NP asks: can every problem whose answers can be checked fast also be solved fast? It is one of the most famous open problems in computer science, and one of the seven Millennium Prize Problems for which the Clay Mathematics Institute offered a million dollars in 2000.',
  sections: [
    {
      heading: 'The question',
      paragraphs: [
        'P is the set of decision problems that can be solved fast (in polynomial time). NP is the set of decision problems where a “yes” answer can be checked fast once someone shows you the evidence. A problem that can be solved fast can also be checked fast, so P is contained in NP.',
        'The question is the converse. Can every problem that can be checked fast also be solved fast? In other words, is P = NP, or does NP contain problems outside P (P ≠ NP)?',
      ],
      figure: 'worlds',
      links: [
        {
          label: 'For more on P, NP and reductions, see “What is NP-complete?”',
          path: '/np-complete',
        },
      ],
    },
    {
      heading: 'One NP-complete problem settles it',
      paragraphs: [
        'To settle P vs NP you do not need to look at every problem in NP. It is enough to pick one NP-complete problem and decide whether it can be solved fast.',
        'Suppose some NP-complete problem, say SAT, could be solved in polynomial time. Every problem in NP reduces to SAT, so we could turn any input into a SAT formula and solve that; every problem in NP would be solvable in polynomial time. That is, P = NP.',
        'Conversely, a proof that one NP-complete problem cannot be solved in polynomial time would show P ≠ NP, and then no NP-complete problem could be solved in polynomial time. Sudoku, Hamiltonian cycle and knapsack all share the same fate.',
      ],
    },
    {
      heading: 'If P = NP',
      paragraphs: [
        'If P = NP and a practically fast method were found, the world would change a great deal, because every problem whose answers are easy to check would also be easy to solve.',
      ],
      list: [
        'Many optimization problems, such as production planning, delivery routes and timetables, could be solved efficiently.',
        'Much of the cryptography used on the internet relies on things that are easy to check with the key but hard to find without it. P = NP would break that assumption.',
        'A written mathematical proof is relatively easy to check. If P = NP, finding proofs up to a given length could also be done mechanically and fast.',
      ],
      after: ['Even if P = NP, though, a method whose work grows like n¹⁰⁰ might be of no practical use.'],
    },
    {
      heading: 'Most researchers believe P ≠ NP',
      paragraphs: [
        'For more than fifty years many people have looked for fast methods for NP-complete problems, without success. So most researchers believe P ≠ NP. In a poll of researchers that Gasarch published in 2019, close to 90 percent answered P ≠ NP.',
        'Still, there is no proof. Many known proof techniques have been shown unable, on their own, to settle the question. These “barriers” are called relativization (Baker–Gill–Solovay 1975), natural proofs (Razborov–Rudich 1997) and algebrization (Aaronson–Wigderson 2008).',
      ],
    },
    {
      heading: 'Problems that are neither in P nor NP-complete',
      paragraphs: [
        'If P ≠ NP, then NP contains “intermediate” problems that are neither in P nor NP-complete (Ladner’s theorem, 1975).',
        'Candidates include factoring large numbers and graph isomorphism (deciding whether two graphs have the same shape). No fast method is known for either, but neither is believed to be NP-complete. For graph isomorphism, Babai announced a quasi-polynomial time method (only slightly slower than polynomial) in 2015.',
      ],
    },
    {
      heading: 'Common misconceptions',
      list: [
        '“Quantum computers can solve NP-complete problems fast.” Not as far as anyone knows. Quantum computers can factor numbers fast (Shor’s algorithm), but factoring is not believed to be NP-complete, and no polynomial-time quantum method for an NP-complete problem is known.',
        '“If P ≠ NP, NP-complete problems cannot be solved in practice.” Small inputs and inputs that come up in practice can often be solved fast. P vs NP asks whether a method is fast on every input, including the worst.',
        '“Someone has proved P = NP (or P ≠ NP).” Such claims appear almost every year, and so far every one has been found to contain an error.',
      ],
    },
    {
      heading: 'What you can see on this site',
      paragraphs: [
        'On this site you can pick reductions between NP-complete problems one at a time and watch the transformation. Follow the arrows on the home page map back from any problem and you reach SAT. Conversely, following the arrows forwards turns a SAT formula into an instance of any problem on the map. So if any one of them could be solved fast, SAT could too, and so could every problem in NP.',
      ],
      links: [{ label: 'See the reduction map', path: '/' }],
    },
  ],
  references: [
    'Clay Mathematics Institute. P vs NP (Millennium Prize Problems). https://www.claymath.org/millennium/p-vs-np/',
    'Stephen Cook. The P versus NP Problem (official problem description for the Clay Mathematics Institute).',
    'William I. Gasarch. The Third P =? NP Poll. SIGACT News 50(1), 2019.',
    'Richard E. Ladner. On the Structure of Polynomial Time Reducibility. Journal of the ACM 22(1), 1975.',
    'Lance Fortnow. The Status of the P Versus NP Problem. Communications of the ACM 52(9), 2009.',
  ],
};

export const GUIDES: Record<GuideId, Record<Lang, Guide>> = {
  'np-complete': { ja: NP_COMPLETE_JA, en: NP_COMPLETE_EN },
  'p-vs-np': { ja: P_VS_NP_JA, en: P_VS_NP_EN },
};
