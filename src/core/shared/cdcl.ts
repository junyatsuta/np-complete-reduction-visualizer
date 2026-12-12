/**
 * 小さな CDCL SAT ソルバー（テスト・デモ用）。
 * 2つの見張りリテラル、1UIP の学習、VSIDS、位相の保存、Luby 列による再始動。
 * 決定的（乱数を使わない）。衝突の回数が budget を超えたら TooLargeError を投げる。
 */
import { TooLargeError } from '../errors';

/** リテラルは DIMACS と同じく ±(変数番号, 1始まり)。結果は index i が変数 i+1 の真偽 */
export function solveCdcl(numVars: number, input: readonly (readonly number[])[], budget = 200_000): boolean[] | null {
  const n = numVars;
  const enc = (lit: number): number => 2 * (Math.abs(lit) - 1) + (lit < 0 ? 1 : 0);
  const val = new Int8Array(n); // 0 未定, 1 真, -1 偽
  const level = new Int32Array(n);
  const reason = new Int32Array(n).fill(-1);
  const phase = new Int8Array(n).fill(-1);
  const activity = new Float64Array(n);
  let varInc = 1;
  const clauses: number[][] = [];
  const watches: number[][] = Array.from({ length: 2 * n }, () => []);
  const trail: number[] = [];
  const trailLim: number[] = [];
  let qhead = 0;

  const litVal = (l: number): number => {
    const v = val[l >> 1];
    return l & 1 ? -v : v;
  };

  // ---- 活動度の高い順に変数を取り出すヒープ ----
  const heap: number[] = [];
  const heapPos = new Int32Array(n).fill(-1);
  const less = (a: number, b: number) => activity[a] > activity[b] || (activity[a] === activity[b] && a < b);
  const up = (i: number) => {
    const x = heap[i];
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!less(x, heap[p])) break;
      heap[i] = heap[p];
      heapPos[heap[i]] = i;
      i = p;
    }
    heap[i] = x;
    heapPos[x] = i;
  };
  const down = (i: number) => {
    const x = heap[i];
    for (;;) {
      const l = 2 * i + 1;
      if (l >= heap.length) break;
      const r = l + 1;
      const c = r < heap.length && less(heap[r], heap[l]) ? r : l;
      if (!less(heap[c], x)) break;
      heap[i] = heap[c];
      heapPos[heap[i]] = i;
      i = c;
    }
    heap[i] = x;
    heapPos[x] = i;
  };
  const heapInsert = (v: number) => {
    if (heapPos[v] >= 0) return;
    heap.push(v);
    up(heap.length - 1);
  };
  const heapPop = (): number => {
    const top = heap[0];
    const last = heap.pop() as number;
    heapPos[top] = -1;
    if (heap.length > 0) {
      heap[0] = last;
      heapPos[last] = 0;
      down(0);
    }
    return top;
  };
  for (let v = 0; v < n; v++) heapInsert(v);

  const bump = (v: number) => {
    activity[v] += varInc;
    if (activity[v] > 1e100) {
      for (let i = 0; i < n; i++) activity[i] *= 1e-100;
      varInc *= 1e-100;
    }
    if (heapPos[v] >= 0) up(heapPos[v]);
  };

  const enqueue = (l: number, from: number): void => {
    const v = l >> 1;
    val[v] = l & 1 ? -1 : 1;
    level[v] = trailLim.length;
    reason[v] = from;
    trail.push(l);
  };

  const addClause = (c: number[]): number => {
    const id = clauses.length;
    clauses.push(c);
    watches[c[0]].push(id);
    watches[c[1]].push(id);
    return id;
  };

  // 入力の節を読み込む（重複リテラルを除き、恒真の節は捨てる）
  const units: number[] = [];
  for (const raw of input) {
    const set = new Set<number>();
    let taut = false;
    for (const lit of raw) {
      const l = enc(lit);
      if (set.has(l ^ 1)) taut = true;
      set.add(l);
    }
    if (taut) continue;
    const c = [...set];
    if (c.length === 0) return null;
    if (c.length === 1) units.push(c[0]);
    else addClause(c);
  }
  for (const l of units) {
    const v = litVal(l);
    if (v < 0) return null;
    if (v === 0) enqueue(l, -1);
  }

  /** 単位伝播。衝突した節の番号を返す（なければ -1） */
  const propagate = (): number => {
    while (qhead < trail.length) {
      const p = trail[qhead++];
      const falseLit = p ^ 1;
      const ws = watches[falseLit];
      let i = 0;
      let j = 0;
      while (i < ws.length) {
        const cid = ws[i++];
        const c = clauses[cid];
        if (c[0] === falseLit) {
          c[0] = c[1];
          c[1] = falseLit;
        }
        if (litVal(c[0]) > 0) {
          ws[j++] = cid;
          continue;
        }
        let moved = false;
        for (let k = 2; k < c.length; k++) {
          if (litVal(c[k]) >= 0) {
            c[1] = c[k];
            c[k] = falseLit;
            watches[c[1]].push(cid);
            moved = true;
            break;
          }
        }
        if (moved) continue;
        ws[j++] = cid;
        if (litVal(c[0]) < 0) {
          while (i < ws.length) ws[j++] = ws[i++];
          ws.length = j;
          return cid;
        }
        enqueue(c[0], cid);
      }
      ws.length = j;
    }
    return -1;
  };

  const backtrack = (lvl: number) => {
    if (trailLim.length <= lvl) return;
    const stop = trailLim[lvl];
    for (let i = trail.length - 1; i >= stop; i--) {
      const v = trail[i] >> 1;
      phase[v] = val[v];
      val[v] = 0;
      reason[v] = -1;
      heapInsert(v);
    }
    trail.length = stop;
    trailLim.length = lvl;
    qhead = stop;
  };

  const seen = new Uint8Array(n);
  /** 1UIP の学習節と、戻る先の段を返す */
  const analyze = (confl: number): { learnt: number[]; back: number } => {
    const learnt: number[] = [-1];
    let counter = 0;
    let p = -1;
    let idx = trail.length - 1;
    let cid = confl;
    const cur = trailLim.length;
    for (;;) {
      const c = clauses[cid];
      for (let k = p === -1 ? 0 : 1; k < c.length; k++) {
        const q = c[k];
        const v = q >> 1;
        if (seen[v] || level[v] === 0) continue;
        seen[v] = 1;
        bump(v);
        if (level[v] >= cur) counter++;
        else learnt.push(q);
      }
      while (!seen[trail[idx] >> 1]) idx--;
      p = trail[idx--];
      const v = p >> 1;
      seen[v] = 0;
      counter--;
      if (counter === 0) break;
      cid = reason[v];
      // 理由の節は、伝播したリテラルが先頭にある
      const rc = clauses[cid];
      if (rc[0] !== p) {
        const at = rc.indexOf(p);
        rc[at] = rc[0];
        rc[0] = p;
      }
    }
    learnt[0] = p ^ 1;
    let back = 0;
    let maxAt = 1;
    for (let k = 1; k < learnt.length; k++) {
      const lv = level[learnt[k] >> 1];
      if (lv > back) {
        back = lv;
        maxAt = k;
      }
    }
    if (learnt.length > 1) [learnt[1], learnt[maxAt]] = [learnt[maxAt], learnt[1]];
    for (let k = 1; k < learnt.length; k++) seen[learnt[k] >> 1] = 0;
    return { learnt, back };
  };

  const luby = (i: number): number => {
    let size = 1;
    let seq = 0;
    while (size < i + 1) {
      seq++;
      size = 2 * size + 1;
    }
    let x = i;
    while (size - 1 !== x) {
      size = (size - 1) >> 1;
      seq--;
      x = x % size;
    }
    return 2 ** seq;
  };

  let conflicts = 0;
  let restarts = 0;
  let untilRestart = 100 * luby(0);
  for (;;) {
    const confl = propagate();
    if (confl >= 0) {
      conflicts++;
      if (conflicts > budget) throw new TooLargeError('CDCL: conflict budget exceeded');
      if (trailLim.length === 0) return null;
      const { learnt, back } = analyze(confl);
      backtrack(back);
      if (learnt.length === 1) enqueue(learnt[0], -1);
      else enqueue(learnt[0], addClause(learnt));
      varInc /= 0.95;
      untilRestart--;
      continue;
    }
    if (untilRestart <= 0) {
      restarts++;
      untilRestart = 100 * luby(restarts);
      backtrack(0);
      continue;
    }
    let next = -1;
    while (heap.length > 0) {
      const v = heapPop();
      if (val[v] === 0) {
        next = v;
        break;
      }
    }
    if (next < 0) return Array.from(val, (x) => x > 0);
    trailLim.push(trail.length);
    enqueue(2 * next + (phase[next] > 0 ? 0 : 1), -1);
  }
}
