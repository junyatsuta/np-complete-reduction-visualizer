import type { ElementRef, Point, ReductionDef } from '../../types';
import { clauseWithLiterals, literalValue, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import { eRef, vRef, type Edge } from '../../shared/graph';
import type { ChromaticNumberInstance, ColoringCertificate } from '../../problems/chromatic-number';
import { REFS, firstAndRest, param, step } from '../helpers';

/** Karp の u_i・ū_i・v_i・D_f */
export const posId = (i: number) => `x${i}`;
export const negId = (i: number) => `nx${i}`;
export const helperId = (i: number) => `v${i}`;
export const clauseNode = (f: number) => `D${f}`;
const litNode = (lit: number) => (lit > 0 ? posId(lit) : negId(-lit));

/** Karp は変数が4個以上と仮定する（どの節にも出てこない変数が必ずあるように）。足りなければ使わない変数を足す */
export const paddedVars = (f: Cnf) => Math.max(f.numVars, 4);

export const threeSatToChromaticNumber: ReductionDef<Cnf, Assignment, ChromaticNumberInstance, ColoringCertificate> = {
  id: '3sat-to-chromatic-number',
  from: '3sat',
  to: 'chromatic-number',
  name: { ja: '3-SAT → 彩色数', en: '3-SAT → Chromatic Number' },
  summary: {
    ja: 'n 個の頂点 v_i を互いに結んで n 色を使わせ、x_i と ¬x_i の一方を色 i（真）、他方を余りの色（偽）にさせる。節の頂点は、自分の外のリテラルと結ぶ。n + 1 色で塗れる ⇔ 充足可能。',
    en: 'n mutually adjacent vertices v_i use up n colors; one of x_i and ¬x_i gets color i (true), the other the spare color (false). A clause vertex is joined to every literal outside it. (n + 1)-colorable ⇔ satisfiable.',
  },
  blowup: { ja: '頂点 3n + m、辺 ≤ n + n(n−1)/2 + 2n(n−1) + 2nm（n ≥ 4）', en: '3n + m vertices, ≤ n + n(n−1)/2 + 2n(n−1) + 2nm edges (n ≥ 4)' },
  references: [{ ...REFS.karp1972, locator: 'p. 99（SATISFIABILITY WITH AT MOST 3 LITERALS PER CLAUSE ∝ CHROMATIC NUMBER）' }],
  reduce(f) {
    const n = paddedVars(f);
    const vars = Array.from({ length: n }, (_, i) => i + 1);
    const litEdges: Edge[] = vars.map((i) => [posId(i), negId(i)]);
    const helperEdges: Edge[] = [];
    for (let i = 1; i <= n; i++) for (let j = i + 1; j <= n; j++) helperEdges.push([helperId(i), helperId(j)]);
    const crossEdges: Edge[] = [];
    for (const i of vars) for (const j of vars) if (i !== j) crossEdges.push([helperId(i), posId(j)], [helperId(i), negId(j)]);
    const clauseEdges: Edge[][] = f.clauses.map((c, idx) => {
      const inside = new Set(c.map(litNode));
      return vars.flatMap((i) => [posId(i), negId(i)].filter((x) => !inside.has(x)).map((x): Edge => [x, clauseNode(idx + 1)]));
    });
    const instance: ChromaticNumberInstance = {
      vertices: [...vars.flatMap((i) => [posId(i), negId(i)]), ...vars.map(helperId), ...f.clauses.map((_, idx) => clauseNode(idx + 1))],
      edges: [...litEdges, ...helperEdges, ...crossEdges, ...clauseEdges.flat()],
      k: n + 1,
    };

    const positions: Record<string, Point> = {};
    const labels: Record<string, string> = {};
    for (const i of vars) {
      positions[posId(i)] = { x: (i - 1) * 2.4, y: 0 };
      positions[negId(i)] = { x: (i - 1) * 2.4 + 1, y: 0 };
      positions[helperId(i)] = { x: (i - 1) * 2.4 + 0.5, y: 3.2 };
      labels[posId(i)] = `x${i}`;
      labels[negId(i)] = `¬x${i}`;
      labels[helperId(i)] = `v${i}`;
    }
    const width = (n - 1) * 2.4 + 1;
    f.clauses.forEach((_, idx) => {
      const m = f.clauses.length;
      positions[clauseNode(idx + 1)] = { x: m === 1 ? width / 2 : (width * idx) / (m - 1), y: -2.6 };
      labels[clauseNode(idx + 1)] = `C${idx + 1}`;
    });
    // v_i どうしの辺は、まっすぐだと間の頂点に重なるので下に曲げる
    const bends: Record<string, number> = {};
    for (const [a, b] of helperEdges) bends[`${a}--${b}`] = -0.5 * (Number(b.slice(1)) - Number(a.slice(1)));

    const er = (es: Edge[]) => es.map(([a, b]) => eRef(a, b));
    const padded = n > f.numVars;
    const [first, rest] = firstAndRest(f.clauses.map((_, idx) => idx));
    const clauseStep = (idx: number): ElementRef[] => [vRef(clauseNode(idx + 1)), ...er(clauseEdges[idx])];
    return {
      instance,
      layoutHint: { type: 'positions', positions, labels, bends },
      trace: [
        step(
          { ja: 'リテラルの頂点を作る', en: 'Literal vertices' },
          {
            ja:
              '変数 x_i ごとに頂点 x_i と ¬x_i を作り、辺で結びます（違う色になる）。' +
              (padded ? `Karp は変数が4個以上と仮定するので、どの節にも出てこない変数を足して ${n} 個にします。` : ''),
            en:
              'For each variable x_i, make vertices x_i and ¬x_i joined by an edge (so they differ).' +
              (padded ? ` Karp assumes at least four variables, so unused variables are added to make ${n}.` : ''),
          },
          Array.from({ length: f.numVars }, (_, i) => varRef(i + 1)),
          [...vars.flatMap((i) => [vRef(posId(i)), vRef(negId(i))]), ...er(litEdges)],
        ),
        step(
          { ja: 'n 個の頂点 v_i を互いに結ぶ', en: 'n mutually adjacent vertices v_i' },
          {
            ja: `v₁ … v${n} はどの2つも隣り合うので、${n} 色すべてを1回ずつ使います。v_i の色を「色 i」と呼びます。使える色は ${n + 1} 色なので、残りの1色が「偽の色」です。`,
            en: `v₁ … v${n} are pairwise adjacent, so they use all ${n} colors once each; call v_i’s color “color i”. With ${n + 1} colors, the one left over is the “false color”.`,
          },
          [],
          [...vars.map((i) => vRef(helperId(i))), ...er(helperEdges)],
        ),
        step(
          { ja: 'v_i をほかの変数のリテラルと結ぶ', en: 'Join v_i to the literals of other variables' },
          {
            ja: 'v_i を、x_j・¬x_j（j ≠ i）とすべて結びます。すると x_i と ¬x_i に使えるのは「色 i」と「偽の色」だけになり、一方が色 i（真）、他方が偽の色（偽）になります。',
            en: 'Join v_i to every x_j and ¬x_j with j ≠ i. Then x_i and ¬x_i can only take color i or the false color: one is color i (true), the other false.',
          },
          [],
          er(crossEdges),
        ),
        step(
          { ja: '節の頂点を作る', en: 'Clause vertices' },
          {
            ja: '節ごとに頂点を作り、その節に入っていないリテラルの頂点とすべて結びます。節には変数が3つまでしかないので、どこにも出てこない変数の x_j・¬x_j の両方と結ばれ、偽の色は使えません。使える色 j は、節の中の真のリテラルの色だけです。',
            en: 'Each clause gets a vertex joined to every literal not in it. A clause mentions at most three variables, so it touches both x_j and ¬x_j of some other j and cannot take the false color. The only colors j it can take come from true literals inside it.',
          },
          first.flatMap((idx) => clauseWithLiterals(f, idx + 1)),
          first.flatMap(clauseStep),
        ),
        ...(rest.length
          ? [
              step(
                { ja: '残りの節も同じように', en: 'The other clauses' },
                { ja: 'どの節の頂点も塗れる ⇔ どの節にも真のリテラルがある。', en: 'Every clause vertex can be colored ⇔ every clause has a true literal.' },
                rest.flatMap((idx) => clauseWithLiterals(f, idx + 1)),
                rest.flatMap(clauseStep),
              ),
            ]
          : []),
        step(
          { ja: '色の数 k を n + 1 にする', en: 'Set k = n + 1' },
          {
            ja: `k = ${n} + 1 = ${n + 1}。論文には k = r + 1 と印刷されていますが、ここでの r は節の数です。上の仕組みが働くのは変数の数 + 1 色のときなので、n + 1 にしています。`,
            en: `k = ${n} + 1 = ${n + 1}. The paper prints k = r + 1, where r is the number of clauses; the argument above needs one more color than variables, so we use n + 1.`,
          },
          [],
          [param('k')],
        ),
      ],
    };
  },
  liftCertificate: (f, b, col) => {
    const n = paddedVars(f);
    const used = new Set(Array.from({ length: n }, (_, i) => col[helperId(i + 1)]));
    // v_i が使わなかった色が「偽の色」
    let falseColor = 0;
    while (used.has(falseColor) && falseColor < b.k) falseColor++;
    return Array.from({ length: f.numVars }, (_, i) => col[posId(i + 1)] !== falseColor);
  },
  pushCertificate: (f, _b, a) => {
    const n = paddedVars(f);
    const col: ColoringCertificate = {};
    for (let i = 1; i <= n; i++) {
      const t = i <= f.numVars ? a[i - 1] : true;
      col[helperId(i)] = i - 1;
      col[posId(i)] = t ? i - 1 : n;
      col[negId(i)] = t ? n : i - 1;
    }
    f.clauses.forEach((c, idx) => {
      const lit = c.find((l) => literalValue(l, a)) ?? c[0];
      col[clauseNode(idx + 1)] = Math.abs(lit) - 1;
    });
    return col;
  },
};
