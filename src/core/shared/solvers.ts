/**
 * テスト・デモ用の小規模ソルバー。指数時間なので手数に上限を設け、
 * 超えたら TooLargeError を投げる。
 */
import { makeBudget } from '../errors';
import { adjacency, outAdjacency, type Digraph, type Graph } from './graph';

const DEFAULT_BUDGET = 2_000_000;

/** 大きさ k 以上の独立集合を探す */
export function findIndependentSet(g: Graph, k: number, budget: number = DEFAULT_BUDGET): string[] | null {
  if (k <= 0) return [];
  const adj = adjacency(g);
  const tick = makeBudget(budget, 'independent set');
  const order = new Map(g.vertices.map((v, i) => [v, i]));

  const search = (remaining: Set<string>, chosen: string[]): string[] | null => {
    tick();
    if (chosen.length >= k) return chosen;
    if (chosen.length + remaining.size < k) return null;
    // 残りの中で次数最小の頂点 v を選ぶ。最大独立集合は N[v] のどれかを含む
    let best: string | null = null;
    let bestDeg = Infinity;
    for (const v of remaining) {
      let d = 0;
      for (const u of adj.get(v) ?? []) if (remaining.has(u)) d++;
      if (d < bestDeg || (d === bestDeg && best !== null && (order.get(v) ?? 0) < (order.get(best) ?? 0))) {
        best = v;
        bestDeg = d;
      }
    }
    if (best === null) return null;
    const closed = [best, ...[...(adj.get(best) ?? [])].filter((u) => remaining.has(u))];
    closed.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    for (const u of closed) {
      const next = new Set(remaining);
      next.delete(u);
      for (const w of adj.get(u) ?? []) next.delete(w);
      const r = search(next, [...chosen, u]);
      if (r) return r;
    }
    return null;
  };
  const r = search(new Set(g.vertices), []);
  return r ? r.slice(0, Math.max(k, 0)) : null;
}

/** 3彩色を探す */
export function findThreeColoring(g: Graph, budget: number = DEFAULT_BUDGET): Record<string, number> | null {
  return findColoring(g, 3, budget);
}

/** k 色での塗り分けを探す（DSATUR風の順序でバックトラック）。色は 0 … k−1 */
export function findColoring(g: Graph, k: number, budget: number = DEFAULT_BUDGET): Record<string, number> | null {
  const adj = adjacency(g);
  const tick = makeBudget(budget, 'coloring');
  const color = new Map<string, number>();
  const n = g.vertices.length;

  const pick = (): string | null => {
    let best: string | null = null;
    let bestSat = -1;
    let bestDeg = -1;
    for (const v of g.vertices) {
      if (color.has(v)) continue;
      const used = new Set<number>();
      for (const u of adj.get(v) ?? []) {
        const c = color.get(u);
        if (c !== undefined) used.add(c);
      }
      const deg = adj.get(v)?.size ?? 0;
      if (used.size > bestSat || (used.size === bestSat && deg > bestDeg)) {
        best = v;
        bestSat = used.size;
        bestDeg = deg;
      }
    }
    return best;
  };

  const search = (): boolean => {
    tick();
    if (color.size === n) return true;
    const v = pick();
    if (v === null) return true;
    // 対称性を崩す：まだ使っていない色は1つだけ試す
    const maxUsed = Math.max(-1, ...color.values());
    for (let c = 0; c < k && c <= maxUsed + 1; c++) {
      let ok = true;
      for (const u of adj.get(v) ?? []) if (color.get(u) === c) ok = false;
      if (!ok) continue;
      color.set(v, c);
      if (search()) return true;
      color.delete(v);
    }
    return false;
  };
  if (!search()) return null;
  return Object.fromEntries(g.vertices.map((v) => [v, color.get(v) ?? 0]));
}

function hamiltonSearch(
  vertices: string[],
  next: Map<string, Set<string>>,
  start: string,
  closeCycle: boolean,
  tick: () => void,
  /** 無向グラフなら、次数による枝刈りも使う */
  undirected = false,
): string[] | null {
  const n = vertices.length;
  const path = [start];
  const visited = new Set([start]);
  // 枝刈り：まだ通っていない頂点がすべて、いまの端から（通っていない頂点だけを通って）届くこと。
  // 閉路なら、さらに出発点へ戻れること。無向なら、通っていない頂点に使える辺が2本（経路なら1つの頂点だけ1本）残っていること
  const hopeless = (last: string): boolean => {
    const seen = new Set<string>();
    const queue = [last];
    let back = false;
    while (queue.length) {
      // 枝刈りの手間も探索の手数に数える（大きなグラフで上限まで探すときの時間を、枝刈りなしと同じ程度に抑える）
      tick();
      const x = queue.pop() as string;
      for (const y of next.get(x) ?? []) {
        if (y === start && x !== last) back = true;
        if (visited.has(y) || seen.has(y)) continue;
        seen.add(y);
        queue.push(y);
      }
    }
    if (seen.size !== n - path.length) return true;
    if (closeCycle && !back) return true;
    if (undirected) {
      let ones = 0;
      for (const w of seen) {
        let free = 0;
        for (const y of next.get(w) ?? []) if (!visited.has(y) || y === last || (closeCycle && y === start)) free++;
        if (free < 2) {
          if (closeCycle || free === 0 || ++ones > 1) return true;
        }
      }
    }
    return false;
  };
  const dfs = (): boolean => {
    tick();
    const last = path[path.length - 1];
    if (path.length === n) return closeCycle ? (next.get(last)?.has(start) ?? false) : true;
    if (path.length > 1 && hopeless(last)) return false;
    for (const u of next.get(last) ?? []) {
      if (visited.has(u)) continue;
      visited.add(u);
      path.push(u);
      if (dfs()) return true;
      path.pop();
      visited.delete(u);
    }
    return false;
  };
  return dfs() ? path : null;
}

/** 無向ハミルトン閉路（3頂点以上） */
export function findHamiltonianCycle(g: Graph, budget: number = DEFAULT_BUDGET): string[] | null {
  if (g.vertices.length < 3) return null;
  const adj = adjacency(g);
  if ([...adj.values()].some((s) => s.size < 2)) return null;
  return hamiltonSearch(g.vertices, adj, g.vertices[0], true, makeBudget(budget, 'hamiltonian cycle'), true);
}

/** 有向ハミルトン閉路（2頂点以上） */
export function findDirectedHamiltonianCycle(g: Digraph, budget: number = DEFAULT_BUDGET): string[] | null {
  if (g.vertices.length < 2) return null;
  const out = outAdjacency(g);
  const indeg = new Map(g.vertices.map((v) => [v, 0]));
  for (const [, v] of g.arcs) indeg.set(v, (indeg.get(v) ?? 0) + 1);
  if (g.vertices.some((v) => (out.get(v)?.size ?? 0) === 0 || indeg.get(v) === 0)) return null;
  return hamiltonSearch(g.vertices, out, g.vertices[0], true, makeBudget(budget, 'directed hamiltonian cycle'));
}

/** 無向ハミルトン経路（端点は任意） */
export function findHamiltonianPath(g: Graph, budget: number = DEFAULT_BUDGET): string[] | null {
  if (g.vertices.length === 0) return null;
  if (g.vertices.length === 1) return [g.vertices[0]];
  const adj = adjacency(g);
  const tick = makeBudget(budget, 'hamiltonian path');
  const deg1 = g.vertices.filter((v) => (adj.get(v)?.size ?? 0) === 1);
  if (g.vertices.some((v) => (adj.get(v)?.size ?? 0) === 0) || deg1.length > 2) return null;
  // 次数1の頂点があれば、それは必ず端点
  const starts = deg1.length > 0 ? [deg1[0]] : g.vertices;
  for (const s of starts) {
    const r = hamiltonSearch(g.vertices, adj, s, false, tick, true);
    if (r) return r;
  }
  return null;
}

/** 有向ハミルトン経路（端点は任意）。入次数 0 の頂点があれば、それが必ず始点 */
export function findDirectedHamiltonianPath(g: Digraph, budget: number = DEFAULT_BUDGET): string[] | null {
  if (g.vertices.length === 0) return null;
  if (g.vertices.length === 1) return [g.vertices[0]];
  const out = outAdjacency(g);
  const indeg = new Map(g.vertices.map((v) => [v, 0]));
  for (const [, v] of g.arcs) indeg.set(v, (indeg.get(v) ?? 0) + 1);
  const sources = g.vertices.filter((v) => indeg.get(v) === 0);
  const sinks = g.vertices.filter((v) => (out.get(v)?.size ?? 0) === 0);
  if (sources.length > 1 || sinks.length > 1) return null;
  const tick = makeBudget(budget, 'directed hamiltonian path');
  for (const s of sources.length > 0 ? sources : g.vertices) {
    const r = hamiltonSearch(g.vertices, out, s, false, tick);
    if (r) return r;
  }
  return null;
}

/** 部分和：合計がちょうど target になる部分集合（index の配列） */
export function findSubsetSum(values: bigint[], target: bigint, budget: number = DEFAULT_BUDGET): number[] | null {
  const tick = makeBudget(budget, 'subset sum');
  const idx = values.map((_, i) => i).sort((a, b) => (values[b] > values[a] ? 1 : values[b] < values[a] ? -1 : a - b));
  const suffix: bigint[] = new Array<bigint>(idx.length + 1).fill(0n);
  for (let i = idx.length - 1; i >= 0; i--) suffix[i] = suffix[i + 1] + values[idx[i]];
  const chosen: number[] = [];
  const dfs = (i: number, rest: bigint): boolean => {
    tick();
    if (rest === 0n) return true;
    if (i === idx.length || rest < 0n || suffix[i] < rest) return false;
    chosen.push(idx[i]);
    if (dfs(i + 1, rest - values[idx[i]])) return true;
    chosen.pop();
    return dfs(i + 1, rest);
  };
  return dfs(0, target) ? [...chosen].sort((a, b) => a - b) : null;
}

/** 0-1ナップサック：重さ ≤ capacity で価値 ≥ goal の部分集合（index の配列） */
export function findKnapsack(
  items: { weight: bigint; value: bigint }[],
  capacity: bigint,
  goal: bigint,
  budget = DEFAULT_BUDGET,
): number[] | null {
  const tick = makeBudget(budget, 'knapsack');
  const n = items.length;
  const suffixValue: bigint[] = new Array<bigint>(n + 1).fill(0n);
  for (let i = n - 1; i >= 0; i--) suffixValue[i] = suffixValue[i + 1] + items[i].value;
  const chosen: number[] = [];
  const dfs = (i: number, w: bigint, v: bigint): boolean => {
    tick();
    if (v >= goal) return true;
    if (i === n || v + suffixValue[i] < goal) return false;
    if (w + items[i].weight <= capacity) {
      chosen.push(i);
      if (dfs(i + 1, w + items[i].weight, v + items[i].value)) return true;
      chosen.pop();
    }
    return dfs(i + 1, w, v);
  };
  return dfs(0, 0n, 0n) ? [...chosen] : null;
}
