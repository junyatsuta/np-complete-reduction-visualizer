import type { ElementRef, ReductionDef } from '../../types';
import { eRef, vRef } from '../../shared/graph';
import type { IndependentSetCertificate, IndependentSetInstance } from '../../problems/independent-set';
import { slotId, wordId, type CrosswordCertificate, type CrosswordInstance, type Slot } from '../../problems/crossword';
import { REFS, param, step } from '../helpers';

/**
 * 論文の前提（孤立点がない・辺の数 ≠ k・k ≥ 1）にそろえた形。
 * - 孤立点はいつでも独立集合に入れられるので取り除き、その数だけ k を減らす。
 * - 辺の数と k が等しいときは、離れた三角形を1つ足して k を1増やす（三角形からは1頂点しか選べない）。
 */
interface Prepared {
  vertices: string[];
  edges: [string, string][];
  k: number;
  isolated: string[];
  /** 足した三角形の頂点（足さなければ空） */
  triangle: string[];
  /** k ≤ 孤立点の数なら、いつでも解あり */
  trivial: 'yes' | 'no' | null;
}

function prepare(g: IndependentSetInstance): Prepared {
  const deg = new Map(g.vertices.map((v) => [v, 0]));
  for (const [u, v] of g.edges) {
    deg.set(u, (deg.get(u) ?? 0) + 1);
    deg.set(v, (deg.get(v) ?? 0) + 1);
  }
  const isolated = g.vertices.filter((v) => deg.get(v) === 0);
  const vertices = g.vertices.filter((v) => (deg.get(v) ?? 0) > 0);
  const edges = g.edges.map(([u, v]): [string, string] => [u, v]);
  let k = g.k - isolated.length;
  if (k <= 0) return { vertices, edges, k: 0, isolated, triangle: [], trivial: 'yes' };
  if (edges.length === 0) return { vertices, edges, k, isolated, triangle: [], trivial: 'no' };
  let triangle: string[] = [];
  if (edges.length === k) {
    const taken = new Set(g.vertices);
    let p = 't';
    while ([1, 2, 3].some((i) => taken.has(`${p}${i}`))) p += "'";
    triangle = [1, 2, 3].map((i) => `${p}${i}`);
    vertices.push(...triangle);
    edges.push([triangle[0], triangle[1]], [triangle[1], triangle[2]], [triangle[0], triangle[2]]);
    k += 1;
  }
  return { vertices, edges, k, isolated, triangle, trivial: null };
}

/** 頂点の語：辺 e_i に接していれば 2i−1 文字目（1 始まり）が 1 */
function vertexWord(v: string, edges: [string, string][]): string {
  const cs: string[] = [];
  edges.forEach(([a, b], i) => {
    if (i > 0) cs.push('0');
    cs.push(a === v || b === v ? '1' : '0');
  });
  return cs.join('');
}

/** 縦の枠の語：全部 0 と、2j−1 文字目だけ 1（j = 1..k） */
function columnWords(k: number): string[] {
  const len = 2 * k - 1;
  return [
    '0'.repeat(len),
    ...Array.from({ length: k }, (_, j) => '0'.repeat(2 * j) + '1' + '0'.repeat(len - 2 * j - 1)),
  ];
}

interface Built {
  prep: Prepared;
  instance: CrosswordInstance;
  /** 語の番号 → その語を表す頂点（頂点の語でなければ undefined） */
  wordVertex: (string | undefined)[];
  /** 頂点 → 語の番号 */
  vertexWordIndex: Map<string, number>;
}

function build(g: IndependentSetInstance): Built {
  const prep = prepare(g);
  if (prep.trivial) {
    // 長さ1の枠1つ。解ありなら長さ1の語、解なしなら長さの合わない語だけ
    const words = prep.trivial === 'yes' ? ['0'] : ['00'];
    return {
      prep,
      instance: { rows: 1, cols: 1, slots: [{ row: 0, col: 0, dir: 'across', length: 1 }], words },
      wordVertex: words.map(() => undefined),
      vertexWordIndex: new Map(),
    };
  }
  const { k, edges } = prep;
  const rows = 2 * k - 1;
  const cols = 2 * edges.length - 1;
  const slots: Slot[] = [
    ...Array.from({ length: k }, (_, a): Slot => ({ row: 2 * a, col: 0, dir: 'across', length: cols })),
    ...edges.map((_, i): Slot => ({ row: 0, col: 2 * i, dir: 'down', length: rows })),
  ];
  // 同じ語になる頂点（辺1本だけの成分の両端）は1つにまとめる
  const words: string[] = [];
  const wordVertex: (string | undefined)[] = [];
  const vertexWordIndex = new Map<string, number>();
  for (const v of prep.vertices) {
    const w = vertexWord(v, edges);
    const at = words.indexOf(w);
    if (at >= 0) {
      vertexWordIndex.set(v, at);
      continue;
    }
    vertexWordIndex.set(v, words.length);
    words.push(w);
    wordVertex.push(v);
  }
  for (const w of columnWords(k)) {
    words.push(w);
    wordVertex.push(undefined);
  }
  return { prep, instance: { rows, cols, slots, words }, wordVertex, vertexWordIndex };
}

const slotRefs = (from: number, to: number): ElementRef[] =>
  Array.from({ length: to - from }, (_, i): ElementRef => ({ kind: 'item', id: slotId(from + i) }));
const wordRefs = (from: number, to: number): ElementRef[] =>
  Array.from({ length: to - from }, (_, i): ElementRef => ({ kind: 'item', id: wordId(from + i) }));

export const independentSetToCrossword: ReductionDef<IndependentSetInstance, IndependentSetCertificate, CrosswordInstance, CrosswordCertificate> = {
  id: 'independent-set-to-crossword',
  from: 'independent-set',
  to: 'crossword',
  name: { ja: '独立集合 → クロスワードの穴埋め', en: 'Independent Set → Crossword Puzzle Filling' },
  summary: {
    ja: '横の枠 k 本に「選んだ頂点」を表す語を入れ、辺ごとの縦の枠には 1 を1つまでしか含まない語しかないようにする。辺の両端を選ぶと、その縦の枠が埋まらない。',
    en: 'The k across slots hold words for the chosen vertices; the down slot of each edge only accepts words with at most one 1, so choosing both ends of an edge leaves it unfillable.',
  },
  blowup: { ja: '盤面 (2k−1)×(2m−1)、語 n + k + 1 個', en: '(2k−1)×(2m−1) grid, n + k + 1 words' },
  references: [{ ...REFS.gourves2021, locator: 'Theorem 4（k-Independent Set からの帰着、語の再利用あり）' }],
  reduce(g) {
    const { prep, instance, wordVertex, vertexWordIndex } = build(g);
    if (prep.trivial) {
      const yes = prep.trivial === 'yes';
      return {
        instance,
        trace: [
          step(
            yes ? { ja: '孤立点だけで足りる', en: 'Isolated vertices suffice' } : { ja: '選べる頂点が足りない', en: 'Not enough vertices' },
            yes
              ? {
                  ja: `辺に接していない頂点（${prep.isolated.length} 個）はいつでも選べるので、k 個の独立集合はかならずあります。いつでも埋まる、長さ1の枠1つの盤面を作ります。`,
                  en: `Vertices without edges (${prep.isolated.length}) can always be chosen, so an independent set of size k exists. Output a single 1-cell slot that can always be filled.`,
                }
              : {
                  ja: '孤立点を選んでも k 個に届かず、ほかに頂点がありません。埋められない盤面（長さ1の枠に、長さ2の語しかない）を作ります。',
                  en: 'Even with all isolated vertices we cannot reach k, and no other vertices remain. Output a slot that cannot be filled.',
                },
            [...prep.isolated.map(vRef), param('k')],
            [...slotRefs(0, 1), ...wordRefs(0, instance.words.length)],
          ),
        ],
      };
    }
    const k = prep.k;
    const m = prep.edges.length;
    const nVertexWords = wordVertex.filter((v) => v !== undefined).length;
    const prepNote: { ja: string; en: string } = {
      ja:
        (prep.isolated.length > 0 ? `辺に接していない頂点 ${prep.isolated.length} 個はいつでも選べるので取り除き、k を減らします。` : '') +
        (prep.triangle.length > 0 ? '辺の数と k が等しいと横と縦の枠の長さが同じになるので、離れた三角形を足して k を1増やします。' : ''),
      en:
        (prep.isolated.length > 0 ? `The ${prep.isolated.length} isolated vertices can always be chosen; drop them and lower k. ` : '') +
        (prep.triangle.length > 0 ? 'When the number of edges equals k, the slots would have equal lengths, so add a separate triangle and raise k by one.' : ''),
    };
    // 語の見出し：その語を表す頂点の名前（同じ語になる頂点はまとめて書く）
    const labels: Record<string, string> = {};
    for (const [v, i] of vertexWordIndex) labels[wordId(i)] = labels[wordId(i)] ? `${labels[wordId(i)]}・${v}` : v;
    return {
      instance,
      layoutHint: { type: 'labels', labels },
      trace: [
        step(
          { ja: `横の枠を ${k} 本作る`, en: `Make ${k} across slots` },
          {
            ja: `1行おきに、盤面の幅いっぱいの横の枠を k = ${k} 本置きます。ここに選んだ頂点を表す語を入れます。${prepNote.ja}`,
            en: `Place k = ${k} full-width across slots on every other row. They will hold the words of the chosen vertices. ${prepNote.en}`,
          },
          [param('k'), ...prep.isolated.map(vRef)],
          slotRefs(0, k),
        ),
        step(
          { ja: '辺ごとに縦の枠を作る', en: 'Make a down slot for each edge' },
          {
            ja: `辺 e₁…e${m} に1本ずつ、1列おきに盤面の高さいっぱいの縦の枠を置きます。縦の枠 i は、各横の枠の 2i−1 文字目と交わります。`,
            en: `One full-height down slot per edge e₁…e${m}, on every other column. Down slot i crosses letter 2i−1 of every across slot.`,
          },
          g.edges.map(([u, v]) => eRef(u, v)),
          slotRefs(k, k + m),
        ),
        step(
          { ja: '頂点ごとに語を作る', en: 'Make a word for each vertex' },
          {
            ja: '頂点 v の語は長さ 2m−1 で、v に接する辺 eᵢ の位置（2i−1 文字目）だけが 1、ほかは 0 です。この語を横の枠に入れると、v の辺の縦の枠に 1 が置かれます。',
            en: 'The word of vertex v has length 2m−1, with 1 exactly at position 2i−1 for each edge eᵢ at v. Putting it in an across slot writes a 1 into the down slots of v’s edges.',
          },
          prep.vertices.filter((v) => !prep.triangle.includes(v)).map(vRef),
          wordRefs(0, nVertexWords),
        ),
        step(
          { ja: '縦の枠に入る語を作る', en: 'Make the words for the down slots' },
          {
            ja: `長さ ${2 * k - 1} の語を ${k + 1} 個作ります。全部 0 の語と、横の枠と交わる位置のどれか1つだけが 1 の語です。縦の枠に 1 が2つ来る、つまり辺の両端を選ぶと、入れられる語がありません。同じ頂点を2回選んでも同じことが起きます。`,
            en: `Make ${k + 1} words of length ${2 * k - 1}: all zeros, and those with a single 1 at a crossing position. If a down slot gets two 1s (both ends of an edge chosen, or the same vertex twice), no word fits.`,
          },
          [],
          wordRefs(nVertexWords, instance.words.length),
        ),
      ],
    };
  },
  liftCertificate(g, _c, cert) {
    const { prep, wordVertex } = build(g);
    if (prep.trivial) return prep.isolated.slice(0, Math.max(0, g.k));
    const chosen = cert
      .slice(0, prep.k)
      .map((w) => wordVertex[w])
      .filter((v): v is string => v !== undefined && !prep.triangle.includes(v));
    return [...new Set([...prep.isolated, ...chosen])];
  },
  pushCertificate(g, _c, s) {
    const { prep, instance, vertexWordIndex } = build(g);
    if (prep.trivial) return [0];
    const inS = new Set(s);
    const picked = prep.vertices.filter((v) => inS.has(v)).slice(0, prep.k - (prep.triangle.length > 0 ? 1 : 0));
    if (prep.triangle.length > 0) picked.push(prep.triangle[0]);
    const nVertexWords = instance.words.length - (prep.k + 1);
    const cert: CrosswordCertificate = picked.map((v) => vertexWordIndex.get(v) ?? 0);
    prep.edges.forEach(([a, b]) => {
      const row = picked.findIndex((v) => v === a || v === b);
      cert.push(row < 0 ? nVertexWords : nVertexWords + 1 + row);
    });
    return cert;
  },
};
