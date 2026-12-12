import type { ElementRef, Point, ReductionDef } from '../../types';
import { clauseWithLiterals, literalValue, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import { aRef, arcId, vRef, type Edge } from '../../shared/graph';
import type { DirectedHamCycleInstance } from '../../problems/directed-hamiltonian-cycle';
import { REFS, firstAndRest, step } from '../helpers';
import { clauseArcs, clauseSlot, clauseVertex, diamondArcs, diamondTop, rowLength, rowVertex } from './gadgets';

export const threeSatToDirectedHamCycle: ReductionDef<Cnf, Assignment, DirectedHamCycleInstance, string[]> = {
  id: '3sat-to-directed-hamiltonian-cycle',
  from: '3sat',
  to: 'directed-hamiltonian-cycle',
  name: { ja: '3-SAT → 有向ハミルトン閉路', en: '3-SAT → Directed Hamiltonian Cycle' },
  summary: {
    ja: '変数ごとに「左右どちら向きにも通れる列」を作り、向きで真偽を表す。節の頂点は、真になる向きで通るときだけ寄り道できる。',
    en: 'Each variable gets a row that can be traversed left-to-right (true) or right-to-left (false). A clause vertex can be visited as a detour only in a direction that makes one of its literals true.',
  },
  blowup: { ja: '頂点 n(3m+2) + m + 1、辺 O(nm)', en: 'n(3m+2) + m + 1 vertices, O(nm) arcs' },
  references: [{ ...REFS.sipser, locator: 'Theorem 7.46（3SAT ≤p HAMPATH）。始点と終点を結んで閉路版にした' }, REFS.karp1972],
  reduce(f) {
    const n = f.numVars;
    const m = f.clauses.length;
    const len = rowLength(m);
    const vertices: string[] = [];
    for (let i = 1; i <= n; i++) {
      vertices.push(diamondTop(i));
      for (let p = 0; p < len; p++) vertices.push(rowVertex(i, p));
    }
    vertices.push(diamondTop(n + 1));
    for (let j = 1; j <= m; j++) vertices.push(clauseVertex(j));

    const dArcs = Array.from({ length: n }, (_, i) => diamondArcs(i + 1, m));
    const closing: Edge = [diamondTop(n + 1), diamondTop(1)];
    const cArcs = f.clauses.map((c, j) => clauseArcs(j + 1, c));
    const instance: DirectedHamCycleInstance = { vertices, arcs: [...dArcs.flat(), closing, ...cArcs.flat()] };

    // レイアウト：ダイヤモンドを縦に積み、節の頂点は右側に並べる
    const positions: Record<string, Point> = {};
    const rowGap = 3;
    for (let i = 1; i <= n + 1; i++) positions[diamondTop(i)] = { x: (len - 1) / 2, y: (i - 1) * rowGap };
    for (let i = 1; i <= n; i++)
      for (let p = 0; p < len; p++) positions[rowVertex(i, p)] = { x: p, y: (i - 1) * rowGap + rowGap / 2 };
    const height = n * rowGap;
    for (let j = 1; j <= m; j++)
      positions[clauseVertex(j)] = { x: len + 2, y: m === 1 ? height / 2 : (height * (j - 1)) / (m - 1) };
    const labels: Record<string, string> = {};
    for (const v of vertices) labels[v] = '';
    labels[diamondTop(1)] = 's';
    labels[diamondTop(n + 1)] = 't';
    for (let j = 1; j <= m; j++) labels[clauseVertex(j)] = `C${j}`;
    const groups = Array.from({ length: n }, (_, i) => ({
      id: `x${i + 1}`,
      label: `x${i + 1}`,
      members: Array.from({ length: len }, (_, p) => rowVertex(i + 1, p)),
    }));

    const arcRefs = (es: Edge[]): ElementRef[] => es.map(([u, v]) => aRef(u, v));
    const diamondRefs = (i: number): ElementRef[] => [
      ...(i === 1 ? [vRef(diamondTop(1))] : []),
      ...Array.from({ length: len }, (_, p) => vRef(rowVertex(i, p))),
      vRef(diamondTop(i + 1)),
      ...arcRefs(dArcs[i - 1]),
    ];
    const clauseRefs = (j: number): ElementRef[] => [vRef(clauseVertex(j)), ...arcRefs(cArcs[j - 1])];
    const [firstVar, restVars] = firstAndRest(Array.from({ length: n }, (_, i) => i + 1));
    const [firstClause, restClauses] = firstAndRest(Array.from({ length: m }, (_, j) => j + 1));
    const trace = [
      step(
        { ja: '変数 x1 のダイヤモンドを作る', en: 'Build the diamond for x1' },
        {
          ja: `上の頂点から下の頂点へ行く途中に、${len} 個の頂点を横一列に並べ、隣どうしを往復の矢印で結びます。左→右に通れば x1 = 真、右→左なら偽を表します。`,
          en: `Between a top and a bottom vertex, place a row of ${len} vertices linked in both directions. Going left→right means x1 = true; right→left means false.`,
        },
        firstVar.map(varRef),
        firstVar.flatMap(diamondRefs),
      ),
    ];
    if (restVars.length > 0)
      trace.push(
        step(
          { ja: '残りの変数のダイヤモンドを縦に積む', en: 'Stack diamonds for the other variables' },
          {
            ja: `x2〜x${n} も同じダイヤモンドを作り、前のダイヤモンドの下の頂点を次の上の頂点として縦につなげます。`,
            en: `x2…x${n} get the same diamond; the bottom of each diamond is the top of the next.`,
          },
          restVars.map(varRef),
          restVars.flatMap(diamondRefs),
        ),
      );
    trace.push(
      step(
        { ja: '最後から最初へ戻る矢印を張る', en: 'Close the loop' },
        {
          ja: '一番下の頂点 t から一番上の頂点 s へ矢印を張り、閉路になれるようにします。',
          en: 'Add an arc from the bottom vertex t back to the top vertex s so the tour can close.',
        },
        [],
        arcRefs([closing]),
      ),
      step(
        { ja: '節 C1 の頂点と寄り道を作る', en: 'Add clause C1 and its detours' },
        {
          ja: `節ごとに頂点を1つ作ります。リテラル xᵢ があれば、xᵢ の列の ${clauseSlot(1).join('・')} 番目の頂点の間で「左→右」に寄り道できる矢印、¬xᵢ なら「右→左」に寄り道できる矢印を張ります。節の頂点を訪れられる ⇔ 節のどれかのリテラルが真。`,
          en: 'Each clause gets one vertex. For a literal xᵢ add a detour usable when row i is traversed left→right; for ¬xᵢ, one usable right→left. The clause vertex can be visited ⇔ one of its literals is true.',
        },
        firstClause.flatMap((j) => clauseWithLiterals(f, j)),
        firstClause.flatMap(clauseRefs),
      ),
    );
    if (restClauses.length > 0)
      trace.push(
        step(
          { ja: '残りの節にも寄り道を作る', en: 'Add the remaining clauses' },
          {
            ja: `C2〜C${m} も同様です。各節は列の中で専用の2頂点を使うので、寄り道どうしがぶつかりません。`,
            en: `C2…C${m} likewise. Each clause owns its own pair of positions in every row, so detours never collide.`,
          },
          restClauses.flatMap((j) => clauseWithLiterals(f, j)),
          restClauses.flatMap(clauseRefs),
        ),
      );
    // t → s の辺は図の中央を縦断するので、列の左側を回す
    const bends = { [arcId(closing[0], closing[1])]: -2 * ((len - 1) / 2 + 2) };
    return { instance, trace, layoutHint: { type: 'positions', positions, labels, groups, bends } };
  },
  liftCertificate(f, _g, order) {
    const pos = new Map(order.map((v, i) => [v, i]));
    return Array.from({ length: f.numVars }, (_, k) => {
      const i = k + 1;
      const at = pos.get(diamondTop(i)) ?? 0;
      return order[(at + 1) % order.length] === rowVertex(i, 0);
    });
  },
  pushCertificate(f, _g, a) {
    const n = f.numVars;
    const m = f.clauses.length;
    const len = rowLength(m);
    // detour.get(`${i}:${p}`) = 列 i の位置 p の直後に訪れる節の頂点
    const detour = new Map<string, string>();
    f.clauses.forEach((clause, idx) => {
      const lit = clause.find((l) => literalValue(l, a));
      if (lit === undefined) return;
      const [pa, pb] = clauseSlot(idx + 1);
      detour.set(`${Math.abs(lit)}:${lit > 0 ? pa : pb}`, clauseVertex(idx + 1));
    });
    const order: string[] = [];
    for (let i = 1; i <= n; i++) {
      order.push(diamondTop(i));
      const ps = Array.from({ length: len }, (_, p) => (a[i - 1] ? p : len - 1 - p));
      for (const p of ps) {
        order.push(rowVertex(i, p));
        const c = detour.get(`${i}:${p}`);
        if (c) order.push(c);
      }
    }
    order.push(diamondTop(n + 1));
    return order;
  },
};
