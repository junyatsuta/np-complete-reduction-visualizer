/**
 * 平面3-SATの「線の上下に節を描く」配置。
 * 変数は番号の順に一直線（x 軸）に並べ、各節は上か下に、節の頂点から変数へ足を下ろす星形で描く。
 * 同じ側の2つの節が交差しないことは、次の条件と同値：
 * 一方の節の変数が、もう一方の節の「すき間」（隣り合う2つの変数の間、または両端の外側）に収まる。
 */

export type Side = 'above' | 'below';

/** 節の変数（重複なし・昇順） */
export function clauseVars(clause: readonly number[]): number[] {
  return [...new Set(clause.map(Math.abs))].sort((a, b) => a - b);
}

/** T が S の内側のすき間（隣り合う2変数の間）のどれかに収まるか */
function insideGap(t: readonly number[], s: readonly number[]): number | null {
  for (let i = 0; i + 1 < s.length; i++) {
    if (t.every((v) => s[i] <= v && v <= s[i + 1])) return i;
  }
  return null;
}

/** T が S の外側（左端より左と右端より右）に収まるか */
function outside(t: readonly number[], s: readonly number[]): boolean {
  return t.every((v) => v <= s[0] || v >= s[s.length - 1]);
}

/** 同じ側に描いたとき交差するか（変数の集合で判定） */
export function crosses(a: readonly number[], b: readonly number[]): boolean {
  if (a.length <= 1 || b.length <= 1) return false;
  const fits = (t: readonly number[], s: readonly number[]) => insideGap(t, s) !== null || outside(t, s);
  return !(fits(a, b) || fits(b, a));
}

/** 交差する節の組を1つ返す（なければ null）。節番号は0始まり */
export function findCrossing(clauses: readonly number[][], sides: readonly Side[]): [number, number] | null {
  const vars = clauses.map(clauseVars);
  for (let i = 0; i < clauses.length; i++) {
    for (let j = i + 1; j < clauses.length; j++) {
      if (sides[i] === sides[j] && crosses(vars[i], vars[j])) return [i, j];
    }
  }
  return null;
}

export interface SideLayout {
  /** 節（0始まり）→ 線からの高さ（1以上）。その側にない節は 0 */
  depth: number[];
  /** 変数（1始まり）→ その変数に足を下ろす節（0始まり）を左から順に */
  legs: Map<number, number[]>;
}

export interface PlanarLayout {
  above: SideLayout;
  below: SideLayout;
}

/**
 * 節の高さと、各変数での足の並びを決める。
 * Y が X のすき間に収まるとき Y は X の下（線に近い側）。同じ2変数の節どうしは番号の小さい方を外側にする。
 */
export function planarLayout(clauses: readonly number[][], sides: readonly Side[]): PlanarLayout {
  const vars = clauses.map(clauseVars);
  const build = (side: Side): SideLayout => {
    const ids = clauses.map((_, i) => i).filter((i) => sides[i] === side);
    /** y が x の下にあるか */
    const under = (y: number, x: number): boolean => {
      if (x === y || insideGap(vars[y], vars[x]) === null) return false;
      if (insideGap(vars[x], vars[y]) !== null) return y > x;
      return true;
    };
    const depth = new Array<number>(clauses.length).fill(0);
    const memo = new Map<number, number>();
    const depthOf = (x: number): number => {
      const m = memo.get(x);
      if (m !== undefined) return m;
      let d = 1;
      for (const y of ids) if (under(y, x)) d = Math.max(d, depthOf(y) + 1);
      memo.set(x, d);
      return d;
    };
    for (const i of ids) depth[i] = depthOf(i);

    const legs = new Map<number, number[]>();
    for (const i of ids) {
      for (const v of vars[i]) legs.set(v, [...(legs.get(v) ?? []), i]);
    }
    /**
     * v に下ろす足の並び。左から：
     * 左にだけ伸びる節（内側ほど左）、両側に伸びる節（1つまで）、v だけの節、右にだけ伸びる節（外側ほど左）。
     */
    const rank = (x: number, v: number): number => {
      const left = vars[x].some((u) => u < v);
      const right = vars[x].some((u) => u > v);
      if (left && right) return 1;
      if (left) return 0;
      if (right) return 3;
      return 2;
    };
    for (const [v, list] of legs) {
      list.sort((x, y) => {
        const rx = rank(x, v);
        const ry = rank(y, v);
        if (rx !== ry) return rx - ry;
        if (rx === 0) {
          if (under(x, y)) return -1;
          if (under(y, x)) return 1;
        }
        if (rx === 3) {
          if (under(x, y)) return 1;
          if (under(y, x)) return -1;
        }
        return x - y;
      });
    }
    return { depth, legs };
  };
  return { above: build('above'), below: build('below') };
}
