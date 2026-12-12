import type { ElementRef, Point, ReductionDef } from '../../types';
import { aRef, eRef, vRef, type Edge } from '../../shared/graph';
import type { DirectedHamPathInstance } from '../../problems/directed-hamiltonian-path';
import type { HamPathInstance } from '../../problems/hamiltonian-path';
import { REFS, step } from '../helpers';
import { inputPositions, vertexLabel } from '../karp-common';

type Part = 'in' | 'mid' | 'out';
/** 頂点 u を3つに分けたもの */
export const part = (u: string, p: Part): string => `${u}/${p}`;
const originOf = (v: string): string => v.slice(0, v.lastIndexOf('/'));
const partOf = (v: string): Part => v.slice(v.lastIndexOf('/') + 1) as Part;

export const directedToUndirectedHamPath: ReductionDef<DirectedHamPathInstance, string[], HamPathInstance, string[]> = {
  id: 'directed-hamiltonian-path-to-hamiltonian-path',
  from: 'directed-hamiltonian-path',
  to: 'hamiltonian-path',
  name: { ja: '有向ハミルトン経路 → ハミルトン経路', en: 'Directed Hamiltonian Path → Hamiltonian Path' },
  summary: {
    ja: '頂点 u を「入口 − 真ん中 − 出口」の3頂点の道にし、矢印 u → v を「u の出口 − v の入口」の辺にする。真ん中の頂点のせいで、道は入口から出口へ（またはその逆へ）一方通行で通るしかない。',
    en: 'Split each vertex u into a path in − mid − out and turn each arc u → v into the edge out(u) − in(v). The middle vertex forces every vertex to be crossed in → out (or all reversed).',
  },
  blowup: { ja: '頂点 3n、辺 2n + (有向辺の数)', en: '3n vertices, 2n + |A| edges' },
  references: [{ ...REFS.sipser, locator: 'Section 7.5, UHAMPATH の NP 完全性（HAMPATH から）' }],
  reduce(g, inputLayout) {
    const vertices = g.vertices.flatMap((u) => [part(u, 'in'), part(u, 'mid'), part(u, 'out')]);
    const inner: Edge[] = g.vertices.flatMap((u): Edge[] => [
      [part(u, 'in'), part(u, 'mid')],
      [part(u, 'mid'), part(u, 'out')],
    ]);
    const links: Edge[] = g.arcs.map(([u, v]): Edge => [part(u, 'out'), part(v, 'in')]);
    const instance: HamPathInstance = { vertices, edges: [...inner, ...links] };

    // 入力の配置を広げ、3頂点を横に並べる（入口が左、出口が右）
    const base = inputPositions(inputLayout, g.vertices);
    const positions: Record<string, Point> = {};
    const labels: Record<string, string> = {};
    for (const u of g.vertices) {
      const p = { x: base[u].x * 2.2, y: base[u].y * 2.2 };
      positions[part(u, 'in')] = { x: p.x - 0.75, y: p.y };
      positions[part(u, 'mid')] = p;
      positions[part(u, 'out')] = { x: p.x + 0.75, y: p.y };
      labels[part(u, 'in')] = '';
      labels[part(u, 'mid')] = vertexLabel(inputLayout, u);
      labels[part(u, 'out')] = '';
    }
    const groups = g.vertices.map((u) => ({ id: u, label: vertexLabel(inputLayout, u), members: [part(u, 'in'), part(u, 'mid'), part(u, 'out')] }));
    const edgeRefs = (es: Edge[]): ElementRef[] => es.map(([u, v]) => eRef(u, v));
    return {
      instance,
      layoutHint: { type: 'positions', positions, labels, groups },
      trace: [
        step(
          { ja: '頂点を「入口 − 真ん中 − 出口」に分ける', en: 'Split each vertex into in − mid − out' },
          {
            ja: '頂点 u ごとに3頂点を作り、入口 − 真ん中 − 出口と辺でつなぎます。真ん中の頂点は入口と出口にしかつながらないので、道は u の3頂点をまとめて通ります。',
            en: 'For every vertex u make three vertices joined in − mid − out. The middle vertex touches only in and out, so a path crosses the three together.',
          },
          g.vertices.map(vRef),
          [...vertices.map(vRef), ...edgeRefs(inner)],
        ),
        step(
          { ja: '矢印 u → v を「u の出口 − v の入口」の辺にする', en: 'Arc u → v becomes the edge out(u) − in(v)' },
          {
            ja: '出口どうし・入口どうしを結ぶ辺はないので、道は「入口 → 真ん中 → 出口 → 次の入口 → …」と、矢印の向きどおりに進むしかありません（全体を逆にたどる場合を除く）。',
            en: 'No edge joins two outs or two ins, so a path must go in → mid → out → next in → …, following the arcs (or the whole thing reversed).',
          },
          g.arcs.map(([u, v]) => aRef(u, v)),
          edgeRefs(links),
        ),
      ],
    };
  },
  liftCertificate(g, _b, path) {
    // 経路の「出口 − 入口」の辺は、もとの矢印に当たる。ふつうは経路を縮めればそのまま有向の経路になるが、
    // 経路の端が「真ん中」の頂点だと、その頂点の入口と出口が離れて通られ、途中で向きが逆になる。
    // それでも、経路が使った矢印（頂点の数より多くても2本多いだけ）だけのグラフに有向ハミルトン経路が含まれるので、それを探す。
    const out = new Map<string, string[]>(g.vertices.map((u) => [u, []]));
    for (let i = 0; i + 1 < path.length; i++) {
      const a = path[i];
      const b = path[i + 1];
      if (originOf(a) === originOf(b)) continue;
      const [x, y] = partOf(a) === 'out' ? [a, b] : [b, a];
      out.get(originOf(x))?.push(originOf(y));
    }
    const n = g.vertices.length;
    const seq: string[] = [];
    const seen = new Set<string>();
    // 枝分かれは、矢印を2本出す頂点（多くても2つ）でしか起きないので、探索はすぐ終わる
    const dfs = (u: string): boolean => {
      seq.push(u);
      seen.add(u);
      if (seq.length === n) return true;
      for (const v of out.get(u) ?? []) if (!seen.has(v) && dfs(v)) return true;
      seq.pop();
      seen.delete(u);
      return false;
    };
    for (const u of g.vertices) if (dfs(u)) return seq;
    return [];
  },
  pushCertificate: (_g, _b, order) => order.flatMap((u) => [part(u, 'in'), part(u, 'mid'), part(u, 'out')]),
};

