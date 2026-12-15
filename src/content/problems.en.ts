import type { ProblemId } from '@/core/types';
import type { ProblemArticleText } from './problems';

/** 問題の解説の英語版（出典は日本語版のものを使う）。 */
export const PROBLEM_ARTICLES_EN: Record<ProblemId, ProblemArticleText> = {
  sat: {
    description: 'What SAT (Boolean satisfiability) is, how to read a CNF formula, and why it became the first NP-complete problem.',
    definition: [
      'Each variable x1, x2, … is given the value true or false. A literal is a variable (x) or its negation (¬x). An OR (∨) of literals is called a clause, and an AND (∧) of clauses is a formula in conjunctive normal form (CNF).',
      'SAT asks whether a given CNF formula has an assignment that makes it true. Every clause must contain at least one true literal.',
    ],
    example: [
      '(x1 ∨ ¬x2) ∧ (x2 ∨ x3) ∧ (¬x1 ∨ ¬x3) is satisfiable: with x1 = true, x2 = true, x3 = false all three clauses are true.',
      'On the other hand, (x1) ∧ (¬x1) is unsatisfiable: whatever you choose, one of the clauses is false.',
    ],
    whyNp: 'Given an assignment, you only need to check that every clause contains a true literal, which takes time proportional to the length of the formula.',
    hardness: [
      'SAT was the first problem shown to be NP-complete (the Cook–Levin theorem). By writing the computation of a nondeterministic Turing machine as a formula, every problem in NP can be reduced to SAT.',
      'On this site SAT is the starting point: arrows of reductions lead from it to every other problem.',
    ],
  },
  '3sat': {
    description: 'What 3-SAT (SAT with at most three literals per clause) is, and how general SAT reduces to it.',
    definition: [
      '3-SAT is SAT restricted so that every clause has at most three literals. (Some texts require exactly three; repeating a literal makes the two versions equivalent.)',
      'On this site a clause never contains the same literal twice.',
    ],
    example: ['(x1 ∨ x2 ∨ ¬x3) ∧ (¬x1 ∨ x3) is a 3-SAT instance. A clause with four or more literals, such as (x1 ∨ x2 ∨ x3 ∨ x4), is not allowed.'],
    whyNp: 'It is a special case of SAT, so an assignment is checked exactly as for SAT.',
    hardness: [
      'A long clause (l1 ∨ l2 ∨ … ∨ lk) can be replaced by a chain (l1 ∨ l2 ∨ y1) ∧ (¬y1 ∨ l3 ∨ y2) ∧ … ∧ (¬yk−3 ∨ lk−1 ∨ lk) using new variables y1, …, yk−3. The whole chain can be made true by choosing the y’s well exactly when the original clause is true.',
      'The replacement is roughly as long as the formula, so this is a polynomial-time reduction from SAT to 3-SAT. Because all its clauses look alike, 3-SAT is a popular starting point for reductions to other problems.',
    ],
  },
  'planar-3sat': {
    description:
      'What planar 3-SAT is (3-SAT whose variables sit on a line and whose clauses can be drawn above and below it without crossings), and how 3-SAT reduces to it with crossover gadgets.',
    definition: [
      'Planar 3-SAT only accepts 3-SAT formulas whose variable–clause relation can be drawn without crossings.',
      'This site uses the stronger form shown by Lichtenstein: the variables x1, x2, … are placed in order on a line, each clause is a horizontal bar above or below the line with legs going down to its variables, and no two clauses on the same side may cross (with bars or legs).',
      'Besides the formula, an instance says on which side each clause is drawn.',
    ],
    example: [
      'With variables x1–x4, drawing (x1 ∨ x4) above and (x2 ∨ ¬x3) above also works: the second clause fits inside the first, so nothing crosses.',
      '(x1 ∨ x3) and (x2 ∨ x4) always cross when drawn on the same side. Moving one of them to the other side makes it a valid planar 3-SAT instance.',
    ],
    whyNp:
      'It is a special case of 3-SAT, so an assignment is checked clause by clause. Whether the drawing is crossing-free can also be checked in polynomial time, pair by pair of clauses.',
    hardness: [
      'Drawing an arbitrary 3-SAT formula, the lines from variables to clauses cross. Lichtenstein showed that each crossing can be replaced by a small formula, a crossover gadget, which keeps the drawing planar and the answer unchanged. Inside the gadget, the horizontal and vertical lines pass their values on through helper variables α, β, γ, δ.',
      'The reduction on this site places copies of the variables in a row, links them with equality clauses (wires), and puts a crossover gadget wherever two neighboring wires need to swap. Each clause is read off where its three wires sit next to each other.',
      'Planarity matters for reductions that draw circuits on a board, such as pencil puzzles, because no gadget for crossing wires is needed.',
    ],
  },
  'independent-set': {
    description: 'What the independent set problem is, and the “triangle” reduction from 3-SAT.',
    definition: [
      'We are given an undirected graph G and an integer k. A set of vertices no two of which are joined by an edge is called an independent set.',
      'The independent set problem asks whether there is an independent set of size at least k.',
    ],
    example: ['In a 4-cycle (a square), two opposite vertices form an independent set. The answer is “yes” for k = 2 and “no” for k = 3.'],
    whyNp: 'Given a set of vertices, check that it has at least k vertices and that no two of them are joined by an edge.',
    hardness: [
      'Turn each 3-SAT clause into a triangle (one vertex per literal) and join every pair of contradictory literals such as x and ¬x. With k equal to the number of clauses, choosing one vertex from each triangle is the same as choosing one true literal per clause without contradictions.',
      'Independent set is two sides of the same coin with clique (take the complement graph) and vertex cover (take the remaining vertices), and serves as the starting point for reductions to them.',
    ],
  },
  'vertex-cover': {
    description: 'What the vertex cover problem is, and how it relates to independent set (by taking the complement set).',
    definition: [
      'We are given an undirected graph G and an integer k. A set of vertices that contains at least one end of every edge is called a vertex cover.',
      'The vertex cover problem asks whether there is a vertex cover of size at most k.',
    ],
    example: ['In a star (edges radiating from a center), the center alone is a vertex cover.'],
    whyNp: 'Given a set of vertices, check that it has at most k vertices and that every edge has an end in the set.',
    hardness: [
      'A set S is independent exactly when the remaining vertices V∖S form a vertex cover: no edge has both ends in S ⇔ every edge has at least one end in V∖S.',
      'So keeping the graph and replacing k by |V| − k reduces independent set to vertex cover.',
    ],
  },
  clique: {
    description: 'What the clique problem is, the reduction from 3-SAT, and its relation to independent set.',
    definition: [
      'We are given an undirected graph G and an integer k. A set of vertices every two of which are joined by an edge is called a clique.',
      'The clique problem asks whether there is a clique of size at least k.',
    ],
    example: ['A triangle (three mutually joined vertices) is a clique of size 3. A square has no clique of size 3.'],
    whyNp: 'Given a set of vertices, check that it has at least k vertices and that every two of them are joined.',
    hardness: [
      'Make a vertex for each literal of a 3-SAT formula and join literals that are in different clauses and do not contradict each other (not x and ¬x). With k equal to the number of clauses, a clique of size k is a choice of one literal per clause that can all be true together.',
      'Karp’s original 1972 reduction builds the same graph from general SAT (clauses of any length). This site offers the reduction from SAT as well.',
      'Taking the complement graph (swapping joined and unjoined pairs) turns cliques into independent sets and vice versa. This site shows both the direct reduction from 3-SAT and the complement-graph reduction from independent set.',
    ],
  },
  '3-coloring': {
    description: 'What graph 3-coloring is, and the reduction from 3-SAT using OR gadgets that behave like logic circuits.',
    definition: ['We are given an undirected graph G. The question is whether every vertex can be painted with one of three colors so that adjacent vertices never share a color.'],
    example: ['A cycle with an odd number of vertices needs three colors; two are not enough. The complete graph on four vertices (K4) cannot be colored with three.'],
    whyNp: 'Given a coloring, check for every edge that its two ends have different colors.',
    hardness: [
      'First join three vertices T, F, B in a triangle and call their colors “true”, “false” and “base”. For each variable, join xᵢ and ¬xᵢ and connect both to B: one of them gets the true color and the other the false color.',
      'Each clause becomes a six-vertex gadget made of two OR gates, whose output is joined to F and B to force the true color. If all input literals have the false color, the output can only be false too, and the coloring fails.',
    ],
  },
  'directed-hamiltonian-cycle': {
    description: 'What the directed Hamiltonian cycle problem is, and the reduction from 3-SAT using diamond-shaped gadgets.',
    definition: ['We are given a directed graph G. The question is whether there is a cycle that follows the arrows, visits every vertex exactly once and returns to its start.'],
    example: ['The graph a→b→c→a has a directed Hamiltonian cycle. With only a→b, b→c, a→c there is none, because you cannot leave c.'],
    whyNp:
      'Given an order of the vertices, check that each vertex appears once and that consecutive vertices (including the last and the first) are joined by an arrow in the right direction.',
    hardness: [
      'Each variable gets a “diamond”: between its top and bottom vertex sits a row of vertices joined by arrows both ways. Traversing the row left to right means true, right to left means false.',
      'Each clause gets a vertex. If the clause contains xᵢ, arrows allow a detour to it only when the row is traversed left to right; for ¬xᵢ, only right to left. All clause vertices can be visited ⇔ every clause has a true literal.',
    ],
  },
  'hamiltonian-cycle': {
    description: 'What the (undirected) Hamiltonian cycle problem is, and the reduction from the directed version (splitting each vertex in three).',
    definition: ['We are given an undirected graph G. The question is whether there is a cycle that visits every vertex exactly once and returns to its start.'],
    example: ['A square has a Hamiltonian cycle. A star (a center with leaves) does not.'],
    whyNp: 'Given an order of the vertices, check that each vertex appears once and that consecutive vertices (including the last and the first) are joined by edges.',
    hardness: [
      'Replace every vertex v of the directed graph by a path of three vertices “in — middle — out”, and each arc u→v by an edge from u’s “out” to v’s “in”.',
      'The middle vertex touches only its “in” and “out”, so a cycle must pass in → middle → out (or the reverse). This keeps the direction information, and cycles of the directed and undirected graphs correspond one to one.',
    ],
  },
  'hamiltonian-path': {
    description: 'What the Hamiltonian path problem is, and the reduction from Hamiltonian cycle (duplicating a vertex and adding dead ends).',
    definition: ['We are given an undirected graph G. The question is whether there is a path (with any start and end) that visits every vertex exactly once.'],
    example: ['A graph shaped like a line (a path) obviously has a Hamiltonian path. A star with three or more leaves does not.'],
    whyNp: 'Given an order of the vertices, check that each vertex appears once and that consecutive vertices are joined by edges.',
    hardness: [
      'Pick a vertex v of the Hamiltonian cycle instance and add a copy v′ joined to the same neighbors. Then add a vertex s joined only to v and a vertex t joined only to v′.',
      'Since s and t have degree 1, they can only be the ends of the path. So the path must look like s → v → … → v′ → t, and its middle corresponds to a Hamiltonian cycle of the original graph leaving v and returning to it.',
    ],
  },
  'subset-sum': {
    description: 'What the subset sum problem is, and the reduction from 3-SAT using decimal digits.',
    definition: ['We are given some nonnegative integers and a target T. The question is whether some of the numbers (each used at most once) add up to exactly T.'],
    example: ['From {3, 34, 4, 12, 5, 2}, choosing 4 and 5 gives 9. The target 1 cannot be reached.'],
    whyNp: 'Given the chosen numbers, add them up and compare with the target, in time proportional to the number of digits.',
    hardness: [
      'Split the decimal digits into “variable digits” and “clause digits”. For each variable xᵢ make two numbers yᵢ (true) and zᵢ (false), both with a 1 in xᵢ’s digit. Also, yᵢ has a 1 in the digit of every clause containing xᵢ, and zᵢ in every clause containing ¬xᵢ.',
      'For each clause add two slack numbers with a 1 in that clause’s digit only, and set the target to 1 in every variable digit and 3 in every clause digit. No digit sums past 5, so there are no carries, and digit by digit the target says “choose exactly one truth value per variable” and “every clause has at least one true literal”.',
      'The numbers themselves can be exponentially large, but they have polynomially many digits, so the reduction runs in polynomial time. Since dynamic programming solves subset sum in time proportional to the size of the numbers, it is called weakly NP-complete.',
    ],
  },
  knapsack: {
    description: 'What the 0-1 knapsack problem (decision version) is, and the reduction from subset sum.',
    definition: [
      'There are items, each with a weight and a value, a capacity W and a target value V.',
      'The question is whether items can be chosen with total weight at most W and total value at least V. (This is the decision form of the optimization problem “maximize the value”. The maximization problem itself is NP-hard; the version with the condition “at least V” is NP-complete.)',
    ],
    example: ['With items (weight, value) = (5, 10), (4, 40), (6, 30), (3, 50) and capacity 10, choosing the second and fourth gives weight 7 and value 90.'],
    whyNp: 'Given the chosen items, add up their weights and values and compare with W and V.',
    hardness: [
      'Turn each number a of subset sum into an item of weight a and value a, and set both the capacity and the target value to the subset sum target T.',
      'Total weight at most T together with total value (the same sum) at least T means the sum is exactly T. So the two answers agree.',
    ],
  },
  'tripartite-triangle-partition': {
    description: 'What triangle partition of tripartite graphs is, and how NP-completeness follows from 3-SAT via Holyer’s lattices.',
    definition: [
      'A graph whose vertices split into three groups, with no edge inside a group, is called tripartite. These are exactly the graphs that can be colored with three colors.',
      'Triangle partition asks whether the edges of the graph can be split, with nothing left over and nothing shared, into triangles (three edges forming a triangle). A vertex may belong to any number of triangles; it is the edges that are split.',
    ],
    example: [
      'The octahedron (two vertices per group, every pair from different groups joined) splits its 12 edges into 4 triangles, in exactly two ways.',
      'The hexagon a–b–c–a–b–c sends one edge from every vertex to each other group, but it contains no triangle at all, so it cannot be split.',
    ],
    whyNp: 'Given a list of triangles, check that each triangle’s three edges are in the graph and that every edge is used exactly once.',
    hardness: [
      'Holyer (1981) used the triangular lattice wrapped on a torus, H₃,ₚ, which can be split only into “all upward triangles” or “all downward triangles”. Using these two splittings as a true/false switch, he reduced 3-SAT to the problem. Lattices are glued by overlapping small parts called patches.',
      'Colbourn (1984) observed that choosing the lattice size p as a multiple of 3 makes the whole graph tripartite, so the problem stays NP-complete for tripartite graphs. It is the stepping stone to the NP-completeness of Latin square completion.',
      'It is a different problem from partitioning the vertices into triangles (GT11 in Garey and Johnson’s book).',
    ],
  },
  'latin-square-completion': {
    description: 'What Latin square completion is, and how NP-completeness follows via triangle partition of tripartite graphs.',
    definition: [
      'An n×n table in which every row and every column contains each of 1 to n exactly once is a Latin square. It is Sudoku without the box rule.',
      'Latin square completion asks: given a table with only some cells filled (a partial Latin square), can the remaining cells be filled to make a Latin square?',
    ],
    example: [
      'A 3×3 table with 2 in row 1 column 3, 1 in row 2 column 1 and 3 in row 3 column 2 can be completed in exactly one way: 3 1 2 / 1 2 3 / 2 3 1.',
      'A table whose first row is 1 2 □ and whose second row has 3 in column 3 cannot be completed: the empty cell of the first row needs a 3, but its column already has one.',
    ],
    whyNp: 'Given the filled table, check that the given numbers are unchanged and that every row and column contains 1 to n once each.',
    hardness: [
      'A Latin square can be seen as a splitting into triangles of the tripartite graph whose three kinds of vertices are rows, columns and symbols: “write s in row r, column c” is the triangle joining row r, column c and symbol s.',
      'Colbourn (1984) showed with Holyer’s (1981) method that triangle partition of tripartite graphs is NP-complete, and embedded any “uniform” tripartite graph into a partial Latin square whose missing part is exactly that graph. Filling the table amounts to splitting the missing part into triangles, so Latin square completion is NP-complete too.',
    ],
  },
  sudoku: {
    description: 'What generalized Sudoku is, and how its NP-completeness follows by reduction from Latin square completion.',
    definition: [
      'The board consists of n×n boxes arranged n by n, so each side has n² cells (ordinary Sudoku is n = 3, a 9×9 board). The question is whether the empty cells can be filled so that every row, column and box contains 1 to n² once each.',
      'Fixing the board at 9×9 fixes its size, so complexity questions are about generalized Sudoku with growing n.',
    ],
    example: ['Sudoku in newspapers and magazines is designed to have exactly one solution. With too few or contradictory givens, there may be several solutions or none.'],
    whyNp: 'Given the filled board, check that the givens are unchanged and that every row, column and box contains 1 to n² once each.',
    hardness: [
      'Yato and Seta (2003) reduced Latin square completion of order n to Sudoku of side n². They start from a solved Sudoku whose numbers are shifted in a regular pattern.',
      'In the top band, the leftmost column of each box (n×n cells in all) holds the Latin square. Because of the numbers in the other cells, only the n values that leave remainder 1 when divided by n can go there. So the Sudoku is solvable exactly when the Latin square can be completed, and the number of solutions is preserved.',
    ],
  },
  heyawake: {
    description: 'The rules of the pencil puzzle Heyawake, and a reduction that expresses a 3-SAT formula with rooms and wires.',
    definition: [
      'A rectangular board is divided into non-overlapping rectangular rooms. In a room with a number, exactly that many cells are shaded black; rooms without a number may have any number of black cells.',
      'Black cells may not touch side by side. The white cells must form one connected area, and no horizontal or vertical run of white cells may span three or more rooms.',
    ],
    example: ['A 3×3 room marked 5 can only have its four corners and center shaded. Its four remaining white cells must then connect through neighboring rooms.'],
    whyNp:
      'Given a shading, count the black cells of each room, check adjacency, and scan rows and columns to count the rooms each white run spans. Connectivity of the white cells is checked by breadth-first search.',
    hardness: [
      'Holzer and Ruepp built wires that carry truth values along chains of rooms whose black cells can sit in two patterns. Horizontal and vertical wires cross independently, and a junction passes a value from one to the other.',
      'Each clause becomes a group of rooms with four inputs. If every input is false, a ring of black cells encloses the central white cell and breaks connectivity; if at least one input is true, the ring has an exit.',
    ],
  },
  nurikabe: {
    description: 'What the pencil puzzle Nurikabe is, and how its NP-completeness follows by drawing wires, splits, NOT and OR gadgets from planar 3-SAT on the board.',
    definition: [
      'Some cells of a rectangular board contain numbers. Some of the unnumbered cells are shaded black.',
      'The unshaded (white) cells fall into connected areas called islands. Every island must contain exactly one number, and its number of cells must equal that number.',
      'Moreover, all black cells must form one connected area, with no 2×2 square of black cells. The question is whether such a shading exists.',
    ],
    example: [
      'A cell with 1 is an island by itself, so its four neighbors are black.',
      'A cell with 2 joins exactly one of its four neighbors to form an island. The reduction on this site represents true and false by which neighbor it joins.',
    ],
    whyNp:
      'Given a shaded board, measure each island and compare with its number, then check that the black cells are connected and contain no 2×2 block. All of this takes time proportional to the number of cells.',
    hardness: [
      'Holzer, Klein and Kutrib (2004) showed that planar logic circuits can be drawn on a Nurikabe board. A row of 2s placed every third cell forms a wire: every 2 pairs with the cell on the same side, so a value is passed along.',
      'There are also gadgets for an input, an output that is solvable only when true, a split into two values, NOT, the OR of two values, and a phase shifter that moves where the 2s sit. A planar 3-SAT formula lets these be placed without crossing wires.',
      'The reduction on this site runs a wire to the right from each variable’s input, and splits it wherever a clause uses the variable, sending a leg up or down. Each clause’s legs are combined with ORs and connected to an output, and the leftover cells are filled with 1s. Even small formulas give boards of thousands to tens of thousands of cells, so zoom in to see the gadgets.',
      'As drawn in the paper, the phase shifter still allows a shading that turns false into true, so this site adds one more 1 (verified by counting all solutions by computer). The placement of gadgets and the background filling were designed for this site.',
    ],
  },
  'light-up': {
    description: 'What the pencil puzzle Light Up is, and how its NP-completeness follows by drawing circuits that carry truth values in the placement of lamps.',
    definition: [
      'We are given a rectangular board of white and black cells. Some black cells carry a number from 0 to 4.',
      'Lamps are placed on some white cells. A lamp shines up, down, left and right until it hits a black cell or the edge of the board.',
      'The question is whether lamps can be placed so that every white cell is lit, no two lamps shine on each other, and every numbered black cell has exactly that many lamps next to it.',
    ],
    example: [
      'Consider a short run of two white cells between two black 1s, with black cells above and below. It can only be lit by a lamp on one of its two cells; lamps on both would light each other.',
      'The reduction on this site uses such “one or the other” choices for true and false. Since the two lamps next to a 1 total one, each choice forces the next one, and the value travels along the wire.',
    ],
    whyNp:
      'Given the lamps, check that each horizontal and vertical run of white cells has at most one lamp, that every white cell shares a run with some lamp, and that the numbers match.',
    hardness: [
      'McPhail (2005) showed that logic circuits can be drawn on a Light Up board. A white corridor between 0s can only hold lamps at its ends, so wires can be stretched as far as needed. A cross around a 2 splits a value into a copy and its negation, two 2s side by side make the OR (and XNOR) of two inputs, and ending a wire at a 0 forces the value reaching it to be true.',
      'The paper reduces from general circuits and builds crossings out of three XOR gadgets. This site reduces from planar 3-SAT, so no crossing is needed: each variable runs a wire to the right, splits it where a clause uses the variable, and sends a leg up or down. Each clause’s legs are combined with ORs, and the output ends at a 0.',
      'The gadgets were refitted into 11×11 tiles, and the corner shapes and placement were designed for this site. Some tiles reverse the value, which is compensated by inserting a NOT at the base of a leg or not. Each tile was verified by computer over every combination of lamps at its ports.',
    ],
  },
  minesweeper: {
    description: 'What the Minesweeper consistency problem is, and how its NP-completeness follows by drawing circuits that carry truth values in the positions of mines.',
    definition: [
      'We are given a board. Some cells are open and show the number of mines among their eight neighbors. Among the unopened cells, flagged cells are known to be mines.',
      'The question is whether mines can be placed (or not) on the remaining unopened cells so that every number is right.',
      'It is also the problem players solve in their heads when deciding which cell is safe to open next.',
    ],
    example: [
      'Suppose three unopened cells lie in a row and all the cells above and below are open and show 1. The 1 above the middle sees all three cells, so exactly one of them is a mine.',
      'If the 1 above the left end sees only the left two cells, the mine is among those two and the right end is safe. Combining numbers like this pins down mines one after another.',
    ],
    whyNp: 'Given the mines, check that flagged cells have mines, open cells do not, and every number equals the count of mines around it.',
    hardness: [
      'Kaye (2000) showed that logic circuits can be drawn on a Minesweeper board. Unopened cells alternating x and x′, enclosed above and below by 1s, force exactly one of each neighboring pair to be a mine, so a value travels along the line. Gadgets for bends, wire ends, splits, NOT and AND let any circuit be drawn.',
      'The paper reduces from general circuits and also builds crossings. This site reduces from planar 3-SAT, so no crossing is needed: each variable runs a wire to the right, splits it where a clause uses the variable, and sends a leg up or down. The ends of a clause’s legs meet at one number that cannot be satisfied by its “slack” cells alone, so the number can be satisfied only when some literal is true.',
      'The gadgets were refitted into 9×9 tiles, and the bends, clause gadget and placement were designed for this site. Where the x and x′ cells around a number are unbalanced, flags are added so that the number holds whatever the assignment. Each tile was verified by computer over every combination of mines at its ports.',
    ],
  },
  kurotto: {
    description: 'What Kurotto is, and how its NP-completeness follows by arranging wires that carry truth values in “1 2 2” rows in the shape of a planar 3-SAT formula.',
    definition: [
      'Some cells of a board contain circles, some with a number and some without. Some cells without circles are shaded black; circle cells cannot be shaded.',
      'For each numbered circle, take the black cells touching it side by side, and add up the sizes of the groups (side-connected black areas) they belong to. The total must equal the number. A group touched from two sides is counted once. Circles without numbers may touch any number of black cells.',
      'The question is whether such a shading exists. Kurotto is one of Nikoli’s pencil puzzles.',
    ],
    example: [
      'Suppose two shadeable cells lie to the right of a circled 1. Shading only the cell next to the 1 makes a group of one cell, which matches. Shading both makes a group of two, which does not.',
      'Suppose a 1 and a 2 face each other across two shadeable cells. Shading the left cell for the 1 and the right cell for the 2 joins them, so the 1 sees a group of two. The right cell alone cannot reach 2, so this board has no solution.',
    ],
    whyNp: 'Given a shading, check that no circle is shaded and, for each numbered circle, follow the black groups touching it and compare their total size with the number.',
    hardness: [
      'Iwamoto and Ibusuki (2020) proved Kurotto NP-complete by reduction from planar 3-SAT. A wire is a strip with shadeable rows above and below a row of circled 1 2 2. Since 1 asks for a group of one cell and 2 for groups of two, either the pattern ■□□ above and □■■ below, or the reverse, runs along the whole strip; this represents true or false.',
      'A chain alternating circled 1s and shadeable cells forces exactly one of each neighboring pair to be shaded, so it can take a value out of one strip and hand it to another; this gives splits and bends. A gadget with two circled 3s inverts the value. The clause gadget is a long corridor surrounded by circles with large numbers: it can reach its number only if the whole corridor is shaded plus exactly one end cell of a wire carrying a true literal.',
      'This site fits the paper’s wires, splits, bends and NOT into 12×12 tiles, and builds clause gadgets with numbers matched to the corridor length (5 for two literals, 7 for three). The tiles are arranged as in the Minesweeper reduction, with a NOT on legs whose value points the wrong way. Each tile was verified by computer over every combination of values at its ports.',
    ],
  },
  juosan: {
    description:
      'What Juosan is, and how its NP-completeness follows by arranging blocks of pinwheel-shaped regions that carry truth values in the shape of a planar 3-SAT formula.',
    definition: [
      'A board is divided into rectangular regions, some of which carry a number. Every cell gets one bar, horizontal “−” or vertical “|”.',
      'A number tells how many bars of the more common kind its region has (if there are equally many of both, that count). Regions without numbers may have any mix.',
      'Horizontal bars may run any length sideways but may not stack three or more vertically. Vertical bars may run any length vertically but may not line up three or more sideways.',
      'The question is whether such a filling exists. Juosan is one of Nikoli’s pencil puzzles.',
    ],
    example: [
      'A 1×2 region with the number 2 has the same bar in both cells. If such a horizontal region is “||”, the cells immediately left and right of it cannot be vertical (that would make three vertical bars in a row). In this way small regions decide each other.',
      'A region of 5 cells in a row with the number 5 has the same bar in all five cells. Vertical bars cannot run three wide, so all of them must be horizontal.',
    ],
    whyNp:
      'Given a filling, check that no horizontal bars stack three high and no vertical bars run three wide, and that in each numbered region the count of the more common bar equals the number.',
    hardness: [
      'Iwamoto and Ibusuki (2020) proved Juosan NP-complete by reduction from planar 3-SAT (in the same paper as Kurotto). The key is a 10×10 block of twenty 1×2 and 2×1 regions with the number 2, arranged like a pinwheel. Fixing one region fixes its neighbor, and so on around the ring, so the whole block has only two fillings: “every horizontal region −−” or “every one ||”. These stand for true and false.',
      'Blocks that share an edge are forced to the same filling, so simply placing blocks gives wires, bends and splits. A gadget of 2×2 regions with the number 4, stacked in two rows between blocks, makes the two sides opposite: this is NOT. A clause is one long row region whose number is smaller than its length by the number of literals minus 1 (39 on 41 cells in the paper). A block carrying a false literal forces, through a connector of regions numbered 2, 2 and 4, the minority bar into one cell of this region, so if every literal is false the number cannot be met.',
      'This site uses the paper’s blocks, NOT, connectors and clause regions as they are. Each variable is a horizontal line of blocks, and legs to the clauses run up or down as columns of blocks. A clause region lies sideways just above (or below) the ends of its legs. Since blocks sharing an edge agree, different lines are kept one block apart. The gadgets, and full solves of small boards matching the formula’s answer, were verified by computer.',
    ],
  },
  numberlink: {
    description: 'What Numberlink (the version that fills every cell) is, and how its NP-completeness follows from 3-SAT by placing crossover gadgets.',
    definition: [
      'Some cells of a board contain numbers, each number appearing exactly twice.',
      'Equal numbers are joined by lines moving up, down, left and right. Lines never cross: no cell is used by two lines.',
      'This site uses the version that also requires every cell to be used by some line (the familiar rule of smartphone games). Lines may bend freely.',
    ],
    example: [
      'On a 2×2 board with 1 in the top-left and bottom-right and 2 in the top-right and bottom-left, the 1-line would have to pass the top-right or bottom-left cell, but those hold 2s. The same holds for the 2-line, so the board has no solution.',
      'A pair of equal numbers side by side is joined by one short straight line. But if a free cell is next to it, the line can also loop around to fill that cell. The reduction uses this choice of looping or not to fill unused corridors.',
    ],
    whyNp: 'Given the lines, check that each joins two equal numbers through adjacent cells without passing other numbered cells, and that every cell is used by exactly one line.',
    hardness: [
      'Adcock et al. (2015) proved this version of Numberlink NP-complete by reduction from 3-SAT. The core is a crossover gadget where a variable line and a clause line cross: the variable line runs along the gadget’s upper row (false) or lower row (true), and the clause line passes through vertically. Some gadgets add pairs of numbers that block the clause line when the variable has the wrong value for the clause’s literal.',
      'This site places one row of crossover gadgets per variable and sends each clause line, through a fork, down one of its literals’ columns. A clause line can pass vertically only through a column whose literal is true.',
      'Checking the gadgets by computer showed that, with the paper’s placement, a variable line can switch from the true row to the false row inside a gadget that no clause line passes. So the variable line is turned into a loop: from the right end it goes back over the top of the board to the left end. The way back has separate corridors for false and true, so after going around through gadgets that cannot switch from false to true, the value is the same from start to finish.',
      'The position of the pairs that block true values and the three-way fork were also designed for this site. The rest of the board is filled with adjacent number pairs. For small formulas the whole board is solved to confirm that unsatisfiable formulas give boards with no solution.',
    ],
  },
  'numberlink-noncovering': {
    description:
      'What the version of Numberlink that need not fill every cell (the wiring problem) is, and how its NP-completeness follows from planar 3-SAT with a chain of rings and clause gadgets.',
    definition: [
      'The rules are those of Numberlink: some cells contain numbers, each appearing exactly twice, equal numbers are joined by lines moving up, down, left and right, and no cell is used by two lines.',
      'The only difference is that cells may be left unused. It has the same form as wiring an electronic circuit: joining terminals with wires that do not cross (the interconnection problem).',
    ],
    example: [
      'On a 2×2 board with 1 in the top-left and bottom-right and 2 in the top-right and bottom-left, there is no solution, for the same reason as in the covering version: even with cells left empty, the 1-line must pass through a cell holding a 2.',
      'A pair of equal numbers side by side, joined straight, is in nobody’s way. Detouring only leaves fewer cells empty, so in this version such pairs act as walls that other lines cannot pass.',
    ],
    whyNp:
      'Given the lines, check that each joins two equal numbers through adjacent cells without passing numbered cells or other lines. With no covering condition there is even less to check than in the covering version.',
    hardness: [
      'Lynch (1975) showed that the wiring problem is as hard as satisfiability (NP-complete). Each variable gets a pair of numbers with a “high road” and a “low road”, and the number pairs of the clauses pass through points for their literals. How to draw it on a grid is shown only in sketches.',
      'This site builds its own gadgets from planar 3-SAT. A variable is a chain of rectangular corridors (rings) overlapping alternately at high and low positions. Each ring’s line goes around the top or the bottom, and since neighboring rings share one corridor cell, they always pick opposite sides.',
      'A clause is a region made of a long corridor and legs reaching down to its variables, holding two pairs of numbers in the order X, Y, X, Y. As they stand, the two lines would cross, so one of them must detour through an open corridor of a ring (a mouth) at the end of some leg. A mouth is open only when its literal is true, so the clause can be solved only when some literal is true.',
      'The remaining cells are filled with adjacent number pairs (walls). For small formulas the whole board is solved to confirm that it has a solution exactly when the formula does.',
    ],
  },
  wataridori: {
    description: 'What the pencil puzzle Wataridori is, and how its NP-completeness follows from the non-covering version of Numberlink by placing large blocks.',
    definition: [
      'The board is divided into regions by thick lines, and some cells contain circles, with or without numbers.',
      'All circles are joined in pairs by lines moving up, down, left and right. Lines never share a cell and never pass through a circle. Cells may be left unused.',
      'A line from a numbered circle passes through exactly that many regions, and may not re-enter a region it has left. A circle without a number can be joined by a line through any number of regions.',
    ],
    example: [
      'On a 1×3 board with a circled 2 at each end, where the left cell and the right two cells are different regions, the straight line passes through two regions, so it works.',
      'If the left circle on the same board shows 1, the line always passes two regions, so there is no solution. In effect, circles with different numbers can never be joined by the same line.',
    ],
    whyNp:
      'Given the lines, check that each follows adjacent cells, that lines do not overlap or pass through circles, that the number of regions crossed matches the numbers at both ends, and that no region is re-entered.',
    hardness: [
      'Ruangwises (2026) proved Wataridori NP-complete by reduction from the non-covering version of Numberlink, presented as a direct reduction from one puzzle to another.',
      'Each cell of the Numberlink board becomes a large (4k + 5)×(4k + 5) block, where k depends on the number of pairs. A numbered cell becomes a block with a numbered circle in the middle and “arm” corridors in four directions; an empty cell becomes a block with just a cross-shaped corridor. Regions packed with circled 1s fill the four corners and block the lines.',
      'The corridors of a block can be bent in a zigzag, and each bend adds two regions to the line. Both circles of pair i get the same number, and by changing the number of zigzags, a line of any length in the Numberlink board can be made to pass exactly that many regions. Circles with different numbers cannot be joined because their region counts never match.',
    ],
  },
  '3dm': {
    description: 'What 3-dimensional matching is, and how its NP-completeness follows from 3-SAT with “variable rings”, “clause triples” and “garbage collection” triples.',
    definition: [
      'We are given three groups W, X, Y of the same size q, and a list M of triples, each taking one element from each group.',
      '3-dimensional matching asks whether q triples can be chosen from M so that every element of W, X and Y is used exactly once. The chosen triples may not share any element.',
      'With only two groups this is perfect matching in a bipartite graph, which is solvable in polynomial time. What makes the problem interesting is that it suddenly becomes hard with three groups.',
    ],
    example: [
      'With W = {w1, w2}, X = {x1, x2}, Y = {y1, y2} and triples (w1, x1, y1), (w2, x2, y2), (w1, x2, y1), choosing the first two uses every element exactly once.',
      'With only (w1, x1, y1), (w1, x2, y2), (w2, x1, y2), using w2 forces (w2, x1, y2), and then both triples with w1 overlap in x1 or y2. There is no matching in this case.',
    ],
    whyNp: 'Given q chosen triples, check that each is in the list and count that every element appears once.',
    hardness: [
      'It is one of Karp’s (1972) 21 problems. Garey and Johnson (1979) explain the reduction from 3-SAT with three kinds of gadgets.',
      'Each variable gets a “ring” of length twice the number of clauses m. The inner elements of the ring can only be covered by the ring’s triples, so one of the two ways of taking every other triple (true or false) is chosen. The outer elements on the side not taken are left over as the variable’s “usable values”.',
      'Each clause gets two elements and one triple per literal. Covering them needs a leftover element from a true literal. Finally, “garbage collection” triples absorb the elements that are bound to be left over, so a perfect matching exists exactly when the formula is satisfiable.',
    ],
  },
  '4-partition': {
    description:
      'What 4-partition is, and how its NP-completeness follows from 3-dimensional matching by building numbers with large digits. It is a stepping stone toward the hardness of 3-partition.',
    definition: [
      'We are given 4m positive integers and a target B. Every number is greater than B/5 and less than B/3, and they add up to exactly m × B.',
      '4-partition asks whether the numbers can be split into m groups of four, each adding up to B. Because of the size bounds, any group that adds up to B must have exactly four numbers.',
    ],
    example: [
      'With B = 40 and 9, 10, 11, 9, 10, 11, 9, 11, the split {9, 10, 10, 11} and {9, 9, 11, 11} works.',
      'With B = 100 and five 21s plus 31, 32, 32, no four numbers add up to 100 (for instance, with both 32s the other two would have to make 36).',
    ],
    whyNp: 'Given the groups, check by addition that each has four numbers adding up to B.',
    hardness: [
      'Garey and Johnson (1979) built four numbers for each triple of a 3-dimensional matching instance. The numbers are written in base r = 32q: the low digits say which element a number stands for, and the top digit says whether it is that element’s first occurrence or a later one.',
      'r is large enough that no digit carries, so a group of four adding up to B is either “the three first-occurrence numbers of one triple plus that triple’s number” or “only later-occurrence numbers of one element”. The triples used in groups of the first kind form a matching.',
      'The numbers are large, but they have polynomially many digits and are themselves bounded by a polynomial in the input size. This NP-completeness “in the strong sense” is what reductions that lay numbers out cell by cell, such as Tetris, need.',
    ],
  },
  '3-partition': {
    description:
      'What 3-partition is, why it is NP-complete in the strong sense, and how 4-partition reduces to it. It is a favorite tool for proving puzzles and games (such as Tetris) hard.',
    definition: [
      'We are given 3m positive integers and a target T. Every number is greater than T/4 and less than T/2, and they add up to exactly m × T.',
      '3-partition asks whether the numbers can be split into m groups of three, each adding up to T. The size bounds force every group adding up to T to have exactly three numbers.',
      'It stays NP-complete even when numbers are written in unary (as that many marks). This is called NP-completeness in the strong sense, and it allows reductions that turn sizes of numbers into lengths on a board.',
    ],
    example: [
      'With T = 10 and 3, 3, 4, 3, 4, 3, the split {3, 3, 4} and {3, 4, 3} works.',
      'With T = 13 and five 4s plus a 6, no split exists: a triple summing to 13 would need something like 4 + 4 + 5, but there is no 5 (4 + 4 + 4 = 12, 4 + 4 + 6 = 14).',
    ],
    whyNp: 'Given the groups, check that each has three numbers adding up to T.',
    hardness: [
      'Garey and Johnson (1979) made a number w_i for each number a_i of 4-partition, numbers u_ij and ū_ij for each pair (i, j), and filled the rest with padding. A group of four {a, b, c, d} splits into the triples {w_a, w_b, u_ab} and {w_c, w_d, ū_ab}.',
      'Each number is multiplied by 4 and increased by 1 or 2, so the remainder mod 4 tells the kinds apart and limits the shapes of triples that reach the target. The u and ū of unused pairs form triples together with the padding.',
      'The number of numbers grows from 4m to 24m² − 3m, but their sizes stay within a constant factor of the originals, so NP-completeness in the strong sense is preserved.',
    ],
  },
  tetris: {
    description: 'What offline Tetris (where all falling pieces are known in advance) is, and how its NP-completeness follows by reduction from 3-partition.',
    definition: [
      'Some cells of a rectangular board are filled from the start. The whole sequence of the seven kinds of pieces (tetrominoes) that will fall is known in advance.',
      'Each piece appears at the top and is shifted and rotated as it falls. When it lands it is fixed; full rows disappear and the rows above move down. If the spot where the next piece appears is blocked, the game is lost.',
      'Offline Tetris asks whether all pieces can be placed without losing while clearing at least a given number of rows. Knowing the sequence removes all luck: it is purely a question of placement.',
    ],
    example: [
      'In this site’s examples, the empty cells of the playing area match the cells of the pieces exactly. Spilling even one cell over the top makes it impossible to clear every row.',
    ],
    whyNp:
      'Given each piece’s placement (rotation and position), simulate the moves one piece at a time and count the cleared rows. This takes time polynomial in the board size and the number of pieces.',
    hardness: [
      'Breukelaar, Demaine, Hohenberger, Hoogeboom, Kosters and Liben-Nowell (2004) reduced 3-partition to it. One six-column “bucket” per group is placed side by side, with a “lock” on the right. Each bucket has sideways notches on its right every six rows.',
      'For each number a, the pieces are a start (I, LG, Sq), a filler (LG, LS, LG, LG, Sq) repeated a times, and an end (Sq, Sq). One filler raises a bucket by exactly six rows. Only certain pieces fit the notches, and splitting one number’s pieces between buckets always leaves holes that cannot be filled.',
      'At the end come one I per group, one L-shaped RG and some more I pieces. Using the RG to clear the two rows above the lock, every I dropped into the lock’s deep shaft clears four rows. All rows are cleared only if every bucket reaches exactly the same height, that is, if the three numbers in each bucket add up to T.',
      'To meet the paper’s conditions (T even, and other subset sums far enough from T), the numbers and T are multiplied by 4s when needed. The examples on this site do the same when the conditions fail, so boards have hundreds of rows.',
    ],
  },
  'circuit-sat': {
    description: 'What circuit satisfiability (circuit SAT) is, and how SAT reduces to it.',
    definition: [
      'We are given a logic circuit of AND, OR and NOT gates joined by wires. It has some input wires and one output wire. Signals flow one way from inputs to output, with no loops.',
      'Circuit SAT asks whether 0s and 1s can be put on the inputs so that the output is 1.',
    ],
    example: [
      'A circuit that feeds x1 and NOT x1 into an AND gate outputs 0 whether x1 is 0 or 1, so the answer is “no”.',
      'A circuit that feeds x1 and NOT x2 into an AND gate outputs 1 for x1 = 1, x2 = 0.',
    ],
    whyNp: 'Given the input values, evaluate the gates one by one in order from the inputs; this checks whether the output is 1 in time proportional to the size of the circuit.',
    hardness: [
      'A CNF formula can be built directly as a circuit: a NOT gate for each negative literal, an OR gate for each clause, and one AND gate for the whole formula, whose output is the circuit’s output. An assignment to the circuit’s inputs is exactly an assignment to the formula’s variables.',
      'There is also a reduction the other way, from circuit SAT to SAT (one new variable per gate, with clauses describing each gate’s input–output relation). Some textbooks prove circuit SAT NP-complete first and continue from there to SAT.',
    ],
  },
  '0-1-integer-programming': {
    description: 'What 0-1 integer programming is, and Karp’s 1972 reduction from SAT.',
    definition: [
      'We are given variables x1, …, xn and some linear inequalities with integer coefficients (for example x1 − x2 + 2x3 ≥ 1).',
      '0-1 integer programming asks whether every variable can be set to 0 or 1 so that all inequalities hold at once. It is stated not as optimization (maximize an objective) but as the question whether a feasible point exists.',
    ],
    example: ['x1 + x2 ≥ 1 and −x1 − x2 ≥ −1 hold when exactly one variable is 1.', 'x1 ≥ 1 and −x1 ≥ 0 cannot both hold: x1 = 1 breaks the second and x1 = 0 breaks the first.'],
    whyNp: 'Given values 0 and 1, compute the left side of each inequality and compare it with the right side.',
    hardness: [
      'Read true as 1 and false as 0. Since ¬x is 1 − x, the clause “x1 ∨ ¬x2 ∨ x3” is true exactly when x1 + (1 − x2) + x3 ≥ 1, i.e. x1 − x2 + x3 ≥ 0. The right side is 1 minus the number of negative literals.',
      'With one such inequality per clause, 0-1 values satisfying all inequalities correspond exactly to satisfying assignments. Restricting the variables to 0 and 1 is essential: linear programming over the reals is solvable in polynomial time.',
    ],
  },
  'set-packing': {
    description: 'What set packing is, and Karp’s 1972 reduction from clique.',
    definition: ['We are given a ground set U, subsets S1, …, Sm of U, and an integer ℓ.', 'Set packing asks whether ℓ sets can be chosen, no two of which share an element.'],
    example: ['With S1 = {1, 2}, S2 = {2, 3}, S3 = {3, 4}, the sets S1 and S3 do not overlap, so the answer for ℓ = 2 is “yes”. All three cannot be chosen.'],
    whyNp: 'Given the chosen sets, check that there are at least ℓ of them and no two share an element.',
    hardness: [
      'In the clique instance, make each pair of non-adjacent vertices an element. For each vertex v, let S_v be the set of non-adjacent pairs containing v.',
      'S_u and S_v overlap only when u and v are not adjacent (both contain the pair {u, v}). So choosing k non-overlapping sets is choosing k pairwise adjacent vertices, that is, a clique of size k.',
    ],
  },
  'set-cover': {
    description: 'What set cover is, and Karp’s 1972 reduction from vertex cover.',
    definition: [
      'We are given a ground set U, subsets S1, …, Sm of U, and an integer k.',
      'Set cover asks whether at most k sets can be chosen that cover every element of U (their union is U).',
    ],
    example: ['With U = {1, 2, 3, 4}, S1 = {1, 2}, S2 = {3}, S3 = {2, 3, 4}, the sets S1 and S3 cover everything, so k = 2 is “yes” and k = 1 is “no”.'],
    whyNp: 'Given the chosen sets, count them and check that each element lies in one of them.',
    hardness: [
      'Make the edges of the vertex cover instance the elements, and for each vertex v the set of edges at v. Choosing vertices is choosing sets, and an edge covered by an endpoint is an element covered by a set.',
      'Karp’s paper calls this problem SET COVERING and reduces NODE COVER (vertex cover) to it.',
    ],
  },
  'feedback-vertex-set': {
    description: 'What feedback vertex set is, and Karp’s 1972 reduction from vertex cover.',
    definition: [
      'We are given a directed graph G and an integer k. A set of vertices R whose removal leaves no directed cycle is called a feedback vertex set.',
      'The problem asks whether there is a feedback vertex set of size at most k.',
    ],
    example: ['The triangle cycle 1 → 2 → 3 → 1 disappears when any one vertex is removed, so k = 1 is “yes”.'],
    whyNp: 'Given a set of vertices, check by topological sorting, in polynomial time, that removing them leaves no directed cycle.',
    hardness: [
      'Replace every edge {u, v} of the vertex cover instance by two opposite arrows u → v and v → u. Each edge becomes a cycle of length 2, and breaking it requires removing one of its ends.',
      'Conversely, removing a vertex cover leaves no arrow between the remaining vertices, hence no cycle. So k stays the same, and vertex covers and feedback vertex sets correspond directly.',
    ],
  },
  'feedback-arc-set': {
    description: 'What feedback arc set is, and Karp’s 1972 reduction from vertex cover.',
    definition: [
      'We are given a directed graph G and an integer k. A set of arrows S whose removal leaves no directed cycle is called a feedback arc set.',
      'The problem asks whether removing at most k arrows can destroy every cycle.',
    ],
    example: ['The cycle 1 → 2 → 3 → 1 disappears when any one arrow is removed, so k = 1 is “yes”.'],
    whyNp: 'Given a set of arrows, count them and check by topological sorting that the remaining graph has no directed cycle.',
    hardness: [
      'Split every vertex u of the vertex cover instance into an entrance (u, 0) and an exit (u, 1), joined by one arrow (u, 0) → (u, 1). Each original edge {u, v} becomes two arrows from exit to entrance: (u, 1) → (v, 0) and (v, 1) → (u, 0).',
      'Every cycle uses some vertex’s “entrance → exit” arrow. Removing those inner arrows for the vertices of a vertex cover breaks every cycle, and conversely any feedback arc set can be turned into a vertex cover no larger. So k stays the same.',
    ],
  },
  'chromatic-number': {
    description: 'What the chromatic number problem (k-coloring) is, and Karp’s 1972 reduction from 3-SAT.',
    definition: [
      'We are given an undirected graph G and an integer k. The question is whether the vertices can be painted with at most k colors so that the two ends of every edge differ.',
      'Fixing k = 3 gives 3-coloring. Karp’s paper treats the version with k as part of the input (CHROMATIC NUMBER).',
    ],
    example: ['A pentagon cannot be colored with two colors but can with three. The complete graph on four vertices (K4) needs four.'],
    whyNp: 'Given each vertex’s color, check that at most k colors are used and that the ends of every edge differ.',
    hardness: [
      'From a 3-SAT formula with variables x1, …, xn, make vertices xi, ¬xi, vi and one vertex Ff per clause. The v’s are all joined to each other, vi is joined to xj and ¬xj for j ≠ i, and xi is joined to ¬xi. Each clause vertex is joined to the literal vertices not in its clause. There are n + 1 colors.',
      'The v’s use up n colors, so one of xi, ¬xi gets vi’s color and the other the one spare color (meaning false). A clause vertex can be colored exactly when some literal of its clause does not have the false color, that is, when the clause is true.',
      'The construction assumes at least four variables, so this site pads formulas with unused variables up to four. Where the paper writes r + 1 colors, we read it as a misprint for n + 1 (explained on the reduction page).',
    ],
  },
  'clique-cover': {
    description: 'What clique cover is, and Karp’s 1972 reduction from chromatic number.',
    definition: [
      'We are given an undirected graph G and an integer ℓ. The question is whether the vertices can be split into at most ℓ groups that are all cliques (every two vertices in a group are joined).',
    ],
    example: ['A 4-cycle (a square) splits into two cliques by taking two opposite edges. It cannot be one clique.'],
    whyNp: 'Given the groups, count them and check that every two vertices inside a group are joined.',
    hardness: [
      'Take the complement graph (swap joined and unjoined pairs). Vertices of the same color in the original graph are pairwise unjoined, so they form a clique in the complement.',
      'Hence coloring the graph with k colors is the same as splitting its complement into k cliques.',
    ],
  },
  'exact-cover': {
    description: 'What exact cover is, and Karp’s 1972 reduction from chromatic number.',
    definition: [
      'We are given a ground set U and subsets S1, …, Sm of U.',
      'Exact cover asks whether some of the sets can be chosen so that every element of U lies in exactly one of them: no gaps and no overlaps.',
    ],
    example: [
      'With U = {1, 2, 3, 4}, S1 = {1, 2}, S2 = {2, 3}, S3 = {3, 4}, the sets S1 and S3 cover U exactly, so the answer is “yes”.',
      'Without S3, only S1 and S2 remain and 4 cannot be covered, so the answer is “no”.',
    ],
    whyNp: 'Given the chosen sets, count that every element appears exactly once.',
    hardness: [
      'It is built from coloring. There are three kinds of elements: “vertex u”, “edge e”, and marks meaning “the end u of edge e has color f”.',
      'There are two kinds of sets. “Color vertex u with f” contains u and all its marks (u, e, f). “Complete edge e” contains e and two marks of colors f1 ≠ f2, filling the marks that were not used.',
      'If every vertex picks one color, an edge whose ends share a color needs the same-color mark twice, which no completing set can supply. So an exact cover exists exactly when a proper coloring does.',
    ],
  },
  'hitting-set': {
    description: 'What hitting set (Karp’s version) is, and the reduction from exact cover.',
    definition: [
      'We are given a ground set U and subsets U1, …, Um of U.',
      'HITTING SET in Karp’s paper asks whether there is a set of elements W that shares exactly one element with every Ui. This differs from the better-known version (“at least one, with at most k elements”), so this site gives it a separate name.',
    ],
    example: ['With U1 = {1, 2} and U2 = {2, 3}, W = {2} shares exactly one element with each, so the answer is “yes”. W = {1, 3} works too.'],
    whyNp: 'Given W, count the size of its intersection with each set and check that all are 1.',
    hardness: [
      'Swap the roles of elements and sets of exact cover: each set Sj becomes a new element, and each original element u becomes a new set (the Sj’s containing u).',
      'The chosen sets cover u exactly once exactly when the chosen elements share exactly one element with the new set {Sj : u ∈ Sj}.',
    ],
  },
  'steiner-tree': {
    description: 'What the Steiner tree problem is, and a corrected version of Karp’s 1972 reduction from exact cover.',
    definition: [
      'We are given an undirected graph with edge weights, a subset R of the vertices (terminals), and an integer k.',
      'The Steiner tree problem asks whether there is a tree connecting all vertices of R whose total weight is at most k. Vertices outside R may be used or not.',
    ],
    example: [
      'If three terminals are each joined to a central vertex by an edge of weight 1, and to each other by edges of weight 2, the tree through the center weighs 3, while the tree on the terminals alone weighs 4.',
    ],
    whyNp: 'Given a set of edges, check that it forms a tree containing all of R with total weight at most k.',
    hardness: [
      'Make a root vertex, one vertex per set Sj, and one vertex per element u. Join the root to Sj by an edge of weight |Sj| and Sj to each u ∈ Sj; the root and the element vertices are the terminals.',
      'With the weights as given in Karp’s paper there is a counterexample in which overlapping sets reach the target weight. This site uses a corrected version where edges between sets and elements weigh t + 1 (t is the number of elements), which forces exactly t element edges, and marks the reduction as experimental.',
    ],
  },
  'job-sequencing': {
    description: 'What job sequencing is, and Karp’s 1972 reduction from subset sum.',
    definition: [
      'Some jobs are processed on one machine. Job i has a processing time Ti, a deadline Di and a penalty Pi if it is late. An integer k is also given.',
      'Job sequencing asks whether the jobs can be processed one by one in an order whose late jobs’ penalties total at most k.',
    ],
    example: [
      'With a job of time 2 and deadline 2 and a job of time 2 and deadline 3, whichever goes second is late. If the penalties are 5 and 1, doing the first one first costs only 1.',
    ],
    whyNp: 'Given the order, add up the finishing times one by one, compare them with the deadlines, and total the penalties of late jobs.',
    hardness: [
      'From subset sum numbers a1, …, an and target b, make jobs whose processing time and penalty are both ai and whose deadlines are all b. Set k = Σai − b.',
      'The jobs finishing on time have total time at most b. The total penalty, Σai minus the total of on-time jobs, is at most k only if some jobs add up to exactly b.',
      'Karp’s paper does not state the value of k in this reduction. This site fills in k as above and therefore marks the reduction as experimental.',
    ],
  },
  partition: {
    description: 'What the partition problem is, and Karp’s 1972 reduction from subset sum.',
    definition: ['We are given a list of integers c1, …, cs.', 'Partition asks whether the numbers can be split into two groups with equal sums.'],
    example: ['{3, 1, 1, 2, 2, 1} splits into {3, 2} and {1, 1, 2, 1}, both summing to 5, so the answer is “yes”. {1, 2, 4} has an odd total, so the answer is “no”.'],
    whyNp: 'Given one group, compute both sums and compare them.',
    hardness: [
      'To the subset sum numbers a1, …, an and target b, add two numbers b + 1 and Σa + 1 − b. The total is 2(Σa + 1), so each half is Σa + 1.',
      'The two added numbers sum to Σa + 2, more than half, so they always land in different groups. The original numbers on the side of b + 1 then sum to Σa − b and those on the other side to b, matching the subset sum answer.',
    ],
  },
  tsp: {
    description: 'What the traveling salesman problem is, and the reduction from Hamiltonian cycle.',
    definition: [
      'We are given some towns, the length of the road between every two towns, and an integer k.',
      'The traveling salesman problem asks whether there is a tour that visits every town exactly once and returns to the start with total length at most k. Finding the shortest tour itself is NP-hard; the NP-complete form is the decision version with the bound “at most k”.',
    ],
    example: [
      'With four towns at the corners of a square, each side of length 1 and each diagonal of length 2, going around the edge gives length 4. A tour that uses a diagonal is longer.',
    ],
    whyNp: 'Given the order of visits, add up the roads between consecutive towns and check that the total is at most k.',
    hardness: [
      'Take the graph of the Hamiltonian cycle instance, make its vertices towns, and join two towns by a road of length 1 if they share an edge and length 2 otherwise. Set k to the number of towns n.',
      'A tour uses n roads, so its length is at least n. It is exactly n only when it uses roads of length 1, that is, only original edges, and then it is a Hamiltonian cycle of the original graph.',
    ],
  },
  'longest-path': {
    description: 'What the longest path problem is, and the reduction from Hamiltonian path.',
    definition: [
      'We are given an undirected graph and an integer k. A path that never visits a vertex twice is called a simple path.',
      'The longest path problem asks whether there is a simple path with at least k edges. Textbooks (Garey & Johnson ND29) fix the start and end and give the edges lengths; this site uses the form without fixed ends. Finding the longest path itself is NP-hard; the NP-complete form is the decision version with “at least k edges”.',
    ],
    example: [
      'In a cycle of 5 vertices, going around and stopping one edge short gives the longest path, with 4 edges. In a star, every path passes the center at most once, so paths have at most 2 edges.',
    ],
    whyNp: 'Given a path, check that no vertex repeats, that consecutive vertices are joined by edges, and that there are at least k edges.',
    hardness: [
      'Use the Hamiltonian path graph as it is and set k to the number of vertices minus 1.',
      'A simple path has one edge fewer than the number of vertices it visits. It can have n − 1 edges only if it visits every vertex, which matches the Hamiltonian path answer. Shortest paths are easy to find, but longest paths are hard in this way.',
    ],
  },
  'integer-programming': {
    description: 'What integer programming is, and the reduction from 0-1 integer programming.',
    definition: [
      'We are given variables x1, …, xn and some inequalities with integer coefficients, of the form c1·x1 + … + cn·xn ≥ d.',
      'Integer programming asks whether every variable can be given an integer value so that all inequalities hold at once. Textbooks (Garey & Johnson MP1) also include an objective; like 0-1 integer programming, this site only asks whether a feasible point exists.',
    ],
    example: [
      '2·x1 ≥ 3 holds for x1 = 2, but not if x1 is limited to 0 or 1. The only difference between integer programming and 0-1 integer programming is the range of values the variables may take.',
    ],
    whyNp:
      'Given the values, compute the left side of each inequality. Because the variables have no upper bound, one must also show that if a solution exists, one with polynomially many digits exists; Papadimitriou (1981) proved this.',
    hardness: [
      'Keep the inequalities of the 0-1 instance and add two more for each variable: xj ≥ 0 and −xj ≥ −1.',
      'The only integers between 0 and 1 are 0 and 1, so the solutions of the new instance are exactly those of the 0-1 instance. 0-1 integer programming is thus a special case of integer programming, which is therefore NP-hard as well.',
    ],
  },
  'planar-3-coloring': {
    description: 'What planar graph 3-coloring is, and the reduction from graph 3-coloring using a crossing gadget.',
    definition: [
      'We are given a graph that can be drawn in the plane without edges crossing (a planar graph). This site also gives a straight-line drawing without crossings (the coordinates of the vertices).',
      'The problem asks whether the vertices can be painted with three colors so that the two ends of every edge differ. With four colors every planar graph can be painted (the four color theorem), so three is the threshold.',
    ],
    example: [
      'A wheel (a center plus a surrounding pentagon) is planar, but the pentagon needs three colors, so the center needs a fourth. With a hexagon around it, three colors suffice.',
    ],
    whyNp: 'Given the colors, check that the ends of each edge differ. That the drawing has no crossing can also be checked in polynomial time by testing every pair of edges.',
    hardness: [
      'Draw a general graph with straight lines and replace each point where edges cross by a 13-vertex “crossing gadget” (Garey, Johnson, Stockmeyer 1976).',
      'In any 3-coloring of the gadget, opposite terminals (left and right, top and bottom) get the same color, and the left–right color and the top–bottom color can be chosen freely. When an edge crosses several times, the gadgets are chained, and the last vertex of the chain is joined to the edge’s end. The chain has the start’s color, so the final edge expresses the original condition “start and end differ”.',
    ],
  },
  crossword: {
    description: 'What the crossword puzzle construction problem is, and the reduction from independent set.',
    definition: [
      'Some across slots and down slots are drawn on a grid, and a list of words is given. Across slots do not overlap each other, nor do down slots, but across and down slots may cross.',
      'The problem asks whether every slot can be filled with a word of the right length from the list so that across and down agree at every crossing cell. This site allows the same word to be used many times.',
    ],
    example: [
      'Take an across slot of three cells, a down slot of two cells starting at its first cell, and the words CAT, DOG and CO. Putting CAT across and CO down makes the shared cell C in both. Putting DOG across fails, because no two-letter word starts with D.',
    ],
    whyNp: 'Given the word in each slot, check the lengths and that crossing cells carry the same letter.',
    hardness: [
      'Garey and Johnson’s book only states that the problem is NP-complete (GP14, crossword puzzle construction). This site uses the reduction from independent set by Gourvès et al. (2021), which uses only the letters 0 and 1.',
      'There are k across slots on every other row and one down slot per edge on every other column. A vertex’s word has 1 exactly in the columns of its edges. A down slot can only take words with at most one 1, so choosing both ends of an edge (or the same vertex twice) leaves some down slot unfillable.',
    ],
  },
  'edge-3-coloring': {
    description: 'What edge 3-coloring is, and Holyer’s reduction from 3-SAT.',
    definition: [
      'We are given an undirected graph. An edge coloring colors the edges so that edges meeting at a vertex get different colors.',
      'Edge 3-coloring asks whether the edges can be colored with three colors. It stays NP-complete even for graphs where every vertex has exactly three edges (cubic graphs).',
    ],
    example: [
      'The complete graph on four vertices can be colored with three colors by giving each pair of opposite edges (edges with no common vertex) the same color. The Petersen graph is cubic but its edges cannot be 3-colored.',
      'The number of colors needed is either the largest number of edges at a vertex, d, or d + 1 (Vizing’s theorem). Telling which one is the hard part of this problem.',
    ],
    whyNp: 'Given the edge colors, check that the edges at each vertex all have different colors.',
    hardness: [
      'When a cubic graph is 3-colored, each vertex uses each color exactly once. From this it follows that, for the edges leaving any set of vertices, the numbers of edges of each color have the same parity (the parity lemma of Isaacs).',
      'Holyer (1981) reads a pair of edges as “true if they have the same color, false otherwise” and builds a 7-vertex component that inverts truth values. Chaining these into rings makes variables, and attaching three to a 7-vertex ring makes a clause that cannot be colored when all inputs are false. Finally the whole thing is duplicated and leftover edge ends are joined to make the graph cubic.',
    ],
  },
  'subgraph-isomorphism': {
    description: 'What subgraph isomorphism is, and the reduction from clique.',
    definition: [
      'We are given two undirected graphs G and H; H is called the pattern.',
      'Subgraph isomorphism asks whether the vertices of H can be mapped to distinct vertices of G so that every two vertices joined in H are joined in G, that is, whether G contains the shape of H. Extra edges in G are allowed.',
    ],
    example: [
      'If H is a triangle, the question is “does G contain a triangle?”; if H is a path of length 4, “does G contain a path of 5 vertices?”. A 4-cycle has no triangle, so for a triangle H the answer is “no”.',
    ],
    whyNp: 'Given the mapping from H to G, check that the images are distinct and that the ends of every edge of H map to joined vertices of G.',
    hardness: [
      'Use the clique instance’s graph as G and let H be the complete graph on k vertices (every two vertices joined).',
      'If G contains the shape of H, those k vertices are pairwise joined, so they form a clique; conversely H can be laid onto any k-clique. Taking H as a path or a cycle makes Hamiltonian path and Hamiltonian cycle special cases of subgraph isomorphism too.',
    ],
  },
  'dominating-set': {
    description: 'What the dominating set problem is, and the reduction from vertex cover.',
    definition: [
      'We are given an undirected graph and an integer k. A set of vertices D is a dominating set if every vertex is in D or adjacent to some vertex of D.',
      'The problem asks whether there is a dominating set of size at most k.',
    ],
    example: ['In a star, the center alone dominates everything. In a cycle of 5 vertices one vertex is not enough; two vertices that are not neighbors are needed.'],
    whyNp: 'Given a set of vertices, check for each vertex that it or a neighbor is in the set.',
    hardness: [
      'In the vertex cover graph, add one new vertex for each edge {u, v}, joined only to u and v.',
      'The new vertex can be dominated only by itself, u or v. Choosing the new vertex can always be swapped for u at no cost, so a small dominating set yields a set touching every edge, that is, a vertex cover. Vertices with no edges can only dominate themselves, so k is increased by their number.',
    ],
  },
  'bin-packing': {
    description: 'What bin packing is, and the reduction from partition.',
    definition: [
      'We are given items of given sizes, a bin capacity B and a number of bins k.',
      'Bin packing asks whether the items can be packed into k bins so that the total size in each bin is at most B. Minimizing the number of bins itself is NP-hard; the NP-complete form is the decision version with “at most k bins”.',
    ],
    example: [
      'Items of sizes 4, 3, 3, 2 fit into two bins of capacity 6 as {4, 2} and {3, 3}. With capacity 5 they do not fit, because the total 12 exceeds the two bins’ capacity 10.',
    ],
    whyNp: 'Given the contents of each bin, check that every item appears exactly once, that each bin’s total is at most B, and that there are at most k bins.',
    hardness: [
      'Use the partition numbers as item sizes, half the total as the capacity, and two bins. The items fit into two bins only if they split exactly in half.',
      'Partition is hard only when the numbers are large, but bin packing is hard even with small numbers (strong NP-completeness), as shown from 3-partition.',
    ],
  },
  'multiprocessor-scheduling': {
    description: 'What multiprocessor scheduling is, and the reduction from partition.',
    definition: [
      'We are given jobs of given lengths, a number of machines m and a deadline D. Each job runs on one machine without interruption, and a machine runs one job at a time.',
      'The problem asks whether the jobs can be assigned to the m machines so that all finish by time D. Minimizing the finishing time itself is NP-hard; the NP-complete form is the decision version with “by time D”.',
    ],
    example: [
      'Jobs of lengths 5, 4, 3, 2 on two machines can be split into {5, 2} and {4, 3}, finishing at time 7. By time 6 is impossible, since two machines cannot process a total of 14.',
    ],
    whyNp: 'Given the assignment, add the job lengths on each machine and check that each total is at most D.',
    hardness: [
      'Use the partition numbers as job lengths, two machines, and half the total as the deadline. The deadline is met only if the jobs split exactly in half.',
      'The structure is the same as bin packing, reading “bin” as “machine” and “capacity” as “deadline”.',
    ],
  },
  x3c: {
    description: 'What exact cover by 3-sets (X3C) is, and the reduction from 3-dimensional matching.',
    definition: [
      'We are given a ground set of 3q elements and a family of sets of exactly three elements each.',
      'X3C asks whether q pairwise disjoint sets can be chosen that cover every element exactly once. It is exact cover with all sets of size 3.',
    ],
    example: ['With ground set {1, …, 6} and sets {1, 2, 3}, {3, 4, 5}, {4, 5, 6}, choosing {1, 2, 3} and {4, 5, 6} covers everything.'],
    whyNp: 'Given the chosen sets, check that they are disjoint and that together they make up the ground set.',
    hardness: [
      'Merge the three groups W, X, Y of 3-dimensional matching into one ground set and read each triple (w, x, y) as the set {w, x, y}.',
      '3-dimensional matching is “X3C with the groups kept apart”, so perfect matchings and exact covers correspond directly. X3C is a source for many reductions, such as crossword puzzle construction.',
    ],
  },
  'nae-3sat': {
    description: 'What NAE-3SAT (Not-All-Equal 3SAT) is, and the reduction from 3-SAT.',
    definition: [
      'We are given a CNF formula whose clauses have at most three literals.',
      'NAE-3SAT asks whether there is an assignment in which every clause has both a true literal and a false literal. The literals of a clause must not be all equal.',
    ],
    example: ['(x1 ∨ x2 ∨ x3) is satisfied with x1 = true, x2 = x3 = false. Making all three true does not work, because there is no false literal.'],
    whyNp: 'Given the assignment, check that each clause has both a true and a false literal.',
    hardness: [
      'Add a new variable z to every clause. An NAE assignment stays NAE when all values are flipped, so we can read it with z false. Then z acts as the constant false, and the remaining condition, “some literal is true”, is the original clause.',
      'A clause with four literals (a ∨ b ∨ c ∨ z) is split with a new variable w into (a, b, w) and (¬w, c, z). Some w makes both NAE exactly when a, b, c, z are not all equal.',
    ],
  },
  '1-in-3-sat': {
    description: 'What 1-in-3 SAT is, and the reduction from 3-SAT.',
    definition: [
      'We are given a CNF formula whose clauses have at most three literals.',
      '1-in-3 SAT asks whether there is an assignment in which every clause has exactly one true literal. No clause may have two or more true literals.',
    ],
    example: [
      'In ordinary SAT, (x1 ∨ x2 ∨ x3) ∧ (¬x1 ∨ x2 ∨ x3) is satisfied by x2 = true. In 1-in-3, x2 = true forces x1 and x3 to be false because of the first clause, and then the second clause has both ¬x1 and x2 true. Checking all 8 assignments, some clause always has zero or at least two true literals, so the answer is “no”.',
    ],
    whyNp: 'Given the assignment, count the true literals in each clause.',
    hardness: [
      'For each 3-SAT clause (x ∨ y ∨ z), take new variables a, b, c, d and replace the clause by (¬x, a, b), (b, y, c) and (c, d, ¬z). If x, y, z are all false, the first clause forces a and b false, the second forces c true, and the third then has both c and ¬z true, which fails. If any of them is true, a to d can be chosen to fit.',
      'A clause with two literals gets a variable G that is always false as its third literal. G is fixed to false by the clause (F, ¬F, G), since one of F and ¬F is always true.',
    ],
  },
  'max-2sat': {
    description: 'What MAX 2-SAT is, and the reduction from 3-SAT (Garey, Johnson, Stockmeyer 1976).',
    definition: [
      'We are given a CNF formula whose clauses have at most two literals, and an integer k.',
      'MAX 2-SAT asks whether some assignment makes at least k clauses true at once. Whether all clauses can be made true (2-SAT) is decidable in polynomial time, but “as many as possible” is hard. Finding the maximum number itself is NP-hard; the NP-complete form is the decision version with “at least k”.',
    ],
    example: ['(x1) ∧ (¬x1) ∧ (x1 ∨ x2) cannot be made entirely true, but x1 = true makes two of the three clauses true.'],
    whyNp: 'Given the assignment, count the true clauses and compare with k.',
    hardness: [
      'For each 3-SAT clause (a ∨ b ∨ c), take a new variable d and make the ten clauses (a)(b)(c)(d)(¬a ∨ ¬b)(¬a ∨ ¬c)(¬b ∨ ¬c)(a ∨ ¬d)(b ∨ ¬d)(c ∨ ¬d).',
      'If any of a, b, c is true, a suitable d makes 7 of the 10 true; if all three are false, at most 6 can be. With k = 7 × the number of clauses, reaching k is the same as making every original clause true.',
    ],
  },
  'directed-hamiltonian-path': {
    description: 'What the directed Hamiltonian path problem is, and the reduction from 3-SAT (Sipser).',
    definition: [
      'We are given a directed graph (edges have directions).',
      'The problem asks whether there is a path following the arrows that visits every vertex exactly once. Textbooks (Sipser’s HAMPATH) fix a start s and an end t; like the undirected Hamiltonian path, this site does not fix the ends.',
    ],
    example: [
      'If the vertices are chained 1 → 2 → 3 → 4, the answer is “yes”. If two vertices have no incoming arrows, both could only be the start of the path, so the answer is “no”.',
    ],
    whyNp: 'Given the order of the vertices, check that each vertex appears once and that each consecutive pair is joined by an arrow in the right direction.',
    hardness: [
      'For each 3-SAT variable, build a row of vertices (a diamond) that can be traversed in either direction, and stack them vertically. Traversing left to right means true; right to left means false.',
      'Make one vertex per clause, with arrows allowing a detour only when the row is traversed in the direction that makes a literal of the clause true. The top vertex has no incoming arrows and the bottom vertex no outgoing ones, so the path runs from top to bottom, and it can detour through every clause vertex exactly when the formula can be satisfied.',
    ],
  },
  'max-cut': {
    description: 'What the maximum cut problem is, and the reduction from partition (Karp 1972).',
    definition: [
      'We are given an undirected graph with edge weights and an integer W. When the vertices are split into two groups, the total weight of the edges crossing between the groups is the weight of the cut.',
      'Max cut asks whether a cut of weight at least W exists. Finding the maximum cut itself is NP-hard; the NP-complete form is the decision version with “at least W”.',
    ],
    example: ['In a triangle with all weights 1, splitting one vertex from the other two crosses two edges, giving a cut of weight 2. Weight 3 is impossible.'],
    whyNp: 'Given the split, add up the weights of the crossing edges and compare with W.',
    hardness: [
      'From the partition numbers c1, …, cs, make a complete graph on s vertices where the edge between i and j weighs ci·cj. W is (Σc)² / 4 rounded up.',
      'If the groups total A and B, the cut weighs A·B. With A + B fixed, A·B is largest when A = B, where it equals (Σc)² / 4. So a cut of weight at least W exists exactly when the numbers split into two equal sums.',
    ],
  },
  'set-splitting': {
    description: 'What set splitting (hypergraph 2-coloring) is, and the reduction from NAE-3SAT.',
    definition: [
      'We are given a ground set U and subsets S1, …, Sm of U.',
      'Set splitting asks whether the elements of U can be split into two groups A and B so that every set Si contains elements of both A and B. Viewing the sets as edges, it asks whether a hypergraph can be 2-colored with no single-colored edge.',
      'Despite the similar name, it is a different problem from partition, which splits numbers into two groups with equal sums.',
    ],
    example: [
      'With S1 = {1, 2}, S2 = {2, 3} and S3 = {1, 3}, any split puts two of the three elements in the same group, and the set made of those two is not split. The answer is “no”. Changing S3 to {1, 3, 4} gives “yes” with A = {1, 3} and B = {2, 4}.',
    ],
    whyNp: 'Given the elements of group A, check for each set that it has an element in A and one outside A.',
    hardness: [
      'For each variable xi of NAE-3SAT, make elements xi and ¬xi and add the set {xi, ¬xi}. Splitting it puts xi and ¬xi in different groups, so A can be read as the group of true literals.',
      'For each clause, add the set of its literals. That set is split ⇔ the clause has both a true and a false literal, which is exactly the NAE condition.',
    ],
  },
  'degree-constrained-spanning-tree': {
    description: 'What the degree-constrained spanning tree problem is, and the reduction from Hamiltonian path.',
    definition: [
      'We are given an undirected graph and an integer k. The question is whether some tree containing every vertex (a spanning tree) has at most k tree edges at every vertex.',
      'A spanning tree is easy to find, but bounding the degree makes the problem hard. Minimizing the largest degree is NP-hard; the decision form with the condition “degree ≤ k” is NP-complete.',
    ],
    example: [
      'In a star where one center is joined to three other vertices, the only spanning tree is the star itself, and the center has degree 3. The answer is “yes” for k = 3 and “no” for k = 2.',
    ],
    whyNp: 'Given a set of edges, check that it has one edge fewer than the vertices and no cycle (so it is a spanning tree), and that every vertex touches at most k of them.',
    hardness: [
      'Take the graph of the Hamiltonian path instance unchanged and set k = 2.',
      'A tree in which every degree is at most 2 has no branching: it is a single path. A single path through all vertices is exactly a Hamiltonian path, so the answers agree.',
    ],
  },
  'partition-into-triangles': {
    description: 'What partition into triangles is, and the reduction from exact cover by 3-sets (X3C).',
    definition: [
      'We are given an undirected graph with 3q vertices.',
      'Partition into triangles asks whether the vertices can be split into q groups of three so that the three vertices of every group are pairwise adjacent (form a triangle).',
    ],
    example: [
      'A graph made of two triangles joined by a single edge splits into the two triangles, so the answer is “yes”. A cycle on six vertices has no triangle at all, so the answer is “no”.',
    ],
    whyNp: 'Given a list of vertex triples, check that every vertex appears exactly once and that each triple has all three edges.',
    hardness: [
      'Make each element of the X3C instance a vertex, and for each 3-element set {x, y, z} attach a gadget of nine new vertices a1–a9 and 18 edges: a small triangle hangs off each of x, y, z, and a3, a6, a9 form a triangle in the middle.',
      'The gadget can be split into triangles in only two ways: take x, y, z into its triangles (the set is chosen), or leave them alone and form three triangles inside the gadget (not chosen). An element vertex can only join the gadget of a set containing it, so the whole graph splits into triangles ⇔ every element lies in exactly one chosen set.',
      'Garey & Johnson call this technique, which replaces each piece (here each set) of the original instance with a small graph doing the same job, “local replacement”.',
    ],
  },
  'planar-positive-1-in-3-sat': {
    description: 'What planar positive 1-in-3 SAT is, and the reduction from planar 3-SAT that rewrites a formula with “exactly one” clauses and no negations (Mulzer–Rote 2008).',
    definition: [
      'We are given a formula in which every clause contains exactly three different variables, none of them negated. Put the variables in a row and each clause above or below the row, joined to its variables by lines; the lines must be drawable without crossings (the same drawing as in planar 3-SAT).',
      'Planar positive 1-in-3 SAT asks whether there is an assignment that makes exactly one variable true in every clause.',
      'Without negations, ordinary SAT is always satisfied by making everything true. The “exactly one” condition rules out both all-true and all-false.',
    ],
    example: [
      'For the two clauses (x1, x2, x3) and (x2, x3, x4), making only x2 true, or making x1 and x4 true, leaves exactly one true variable in each clause.',
      'Take the four clauses (x1, x2, x3), (x1, x2, x4), (x1, x3, x4) and (x2, x3, x4). Whichever single variable is true, the clause without it has no true variable; with two or more true, a clause containing two of them has two. So the answer is “no” (these four clauses can be drawn without crossings, but they exceed this site’s input limit, so they are not a preset).',
    ],
    whyNp: 'Given an assignment, count the true variables among the three in each clause and check that there is exactly one.',
    hardness: [
      'Mulzer and Rote (2008) built this reduction from planar 3-SAT on the way to proving that minimum-weight triangulation is NP-hard. It expresses negation and “at least one” using only “exactly one” clauses, keeping the formula planar.',
      'The key piece is an “inequality”. The four clauses (p, a, s), (a, b, c), (a, c, d), (b, c, d) on helper variables a, b, c, d can only be satisfied with c true and a, b, d false. Then (p, a, s) makes exactly one of p and s true, that is, s = ¬p.',
      'For each variable, a chain x, ¬x, x, ¬x, … linked by inequalities is built, one element per literal that the clauses use. The elements sit next to each other on the variable line, so every clause can use x or ¬x close by without breaking planarity.',
      'Each original clause (X ∨ Y ∨ Z) becomes a few “exactly one” clauses with helper variables, plus inequalities. If one of X, Y, Z is true the helpers can be chosen; if all three are false, some clause always gets the wrong number of true variables. Clauses with one or two literals are padded to three with a variable that is forced false.',
    ],
  },
  kakuro: {
    description: 'What the pencil puzzle Kakuro is, and how its NP-completeness follows from planar positive 1-in-3 SAT through cycle covers with required edges.',
    definition: [
      'The board has white and black cells. A black cell has a diagonal, with the sum of the white cells to its right written above the diagonal and the sum of the white cells below it written under the diagonal.',
      'Write one digit from 1 to 9 in every white cell. Each maximal horizontal or vertical stretch of white cells (a “run”) must add up to the number in the black cell to its left or above it, and no digit may repeat within a run.',
      'Kakuro (Cross Sum) asks whether the digits can be filled in this way. The board may be any size, while the digits stay 1–9.',
    ],
    example: [
      'In a 2×2 block of white cells whose top row sums to 3, bottom row to 4, left column to 4 and right column to 3, the top row is {1, 2}. A 2 in the top-left would force a 2 in the bottom-left as well, repeating the digit, so the answer is unique: 1 and 2 on top, 3 and 1 below.',
      'A two-cell run with sum 2 has no solution, since 1 + 1 repeats a digit. Sum 3 forces {1, 2} and sum 17 forces {8, 9}: sums narrowing down the possible digits is the heart of Kakuro.',
    ],
    whyNp: 'Given a filled board, add up each run, compare it with its clue, and check that no digit appears twice in a run.',
    hardness: [
      'Seta (2002) showed that Kakuro (Cross Sum) is NP-complete, along with the hardness of asking for another solution. This site follows a newer proof by Susukita and Teruyama (2026).',
      'First, planar positive 1-in-3 SAT is reduced to the required-edge cycle cover problem: in a graph with both directed and undirected edges, is there a set of cycles that visits every vertex exactly once and uses all the specified edges? A variable is a ring-shaped gadget covered either by one cycle around the ring (false) or by small cycles, one per clause (true). A clause gadget can be covered only when exactly one of its three variables is true.',
      'Then the graph is drawn on a Kakuro board. A vertex is a T shape of white cells and an edge is a narrow corridor of white cells. The digit in the end cell of an edge is 1 for “not used” and 2 or 3 for “used, in this direction”; the run sums and the no-repeat rule force exactly two used edges at every vertex, so that the cycles pass through it. The board is hundreds of cells across, so this site shows it gadget by gadget.',
    ],
  },
};
