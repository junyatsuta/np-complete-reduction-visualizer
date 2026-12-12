import type { ElementRef, ReductionDef } from '../../types';
import { DIMENSIONS, elementId, tripleId, type ThreeDmCertificate, type ThreeDmInstance } from '../../problems/3dm';
import type { PartitionCertificate, PartitionInstance } from '../../problems/partition-common';
import type { SubsetSumItem } from '../../problems/subset-sum';
import { REFS, param, step } from '../helpers';

/** 三つ組 m_l の要素の数の ID（w・x・y の出現）と、三つ組そのものの数の ID */
const occId = (l: number, dim: number): string => `${tripleId(l)}${DIMENSIONS[dim]}`;
const uId = (l: number): string => `u${l + 1}`;

/** どこにも現れない要素があるときの、解のない 4分割（B = 100、どの4つを選んでも 100 にならない） */
const NO_INSTANCE = [21, 21, 21, 21, 21, 31, 32, 32];

interface Built {
  instance: PartitionInstance;
  /** 要素（次元・番号）が最初に現れる三つ組 */
  first: Map<string, number>;
  uncovered: string[];
}

/**
 * Garey & Johnson 1979 Theorem 4.3 の構成（r = 32q）。
 * 要素の最初の出現は 10r⁴ を、2回目以降は w・x が 11r⁴、y が 8r⁴ を持ち、下の桁で番号と種類を表す。
 */
function build(s: ThreeDmInstance): Built {
  const first = new Map<string, number>();
  s.triples.forEach((t, l) => t.forEach((v, d) => first.has(elementId(d, v)) || first.set(elementId(d, v), l)));
  const uncovered = DIMENSIONS.flatMap((_, d) => Array.from({ length: s.q }, (_, i) => elementId(d, i + 1))).filter((e) => !first.has(e));
  if (uncovered.length > 0)
    return { instance: { items: NO_INSTANCE.map((v, i) => ({ id: `z${i + 1}`, value: BigInt(v) })), target: 100n }, first, uncovered };
  const r = BigInt(32 * s.q);
  const r2 = r * r;
  const r3 = r2 * r;
  const r4 = r3 * r;
  const items: SubsetSumItem[] = [];
  s.triples.forEach(([i, j, k], l) => {
    const isFirst = (d: number, v: number) => first.get(elementId(d, v)) === l;
    items.push({ id: occId(l, 0), value: (isFirst(0, i) ? 10n : 11n) * r4 + BigInt(i) * r + 1n });
    items.push({ id: occId(l, 1), value: (isFirst(1, j) ? 10n : 11n) * r4 + BigInt(j) * r2 + 2n });
    items.push({ id: occId(l, 2), value: (isFirst(2, k) ? 10n : 8n) * r4 + BigInt(k) * r3 + 4n });
    items.push({ id: uId(l), value: 10n * r4 - BigInt(k) * r3 - BigInt(j) * r2 - BigInt(i) * r + 8n });
  });
  return { instance: { items, target: 40n * r4 + 15n }, first, uncovered };
}

const items = (ids: string[]): ElementRef[] => ids.map((id) => ({ kind: 'item', id }));

export const threeDmTo4Partition: ReductionDef<ThreeDmInstance, ThreeDmCertificate, PartitionInstance, PartitionCertificate> = {
  id: '3dm-to-4-partition',
  from: '3dm',
  to: '4-partition',
  name: { ja: '3次元マッチング → 4分割', en: '3-Dimensional Matching → 4-Partition' },
  summary: {
    ja: '三つ組ごとに4つの数を作る。r = 32q 進数の下の桁で「どの要素か」をそろえ、いちばん上の桁で「最初の出現か」を区別する。合計 B の4つ組は、1つの三つ組の数か、同じ要素の「2回目以降」の数だけでできる。',
    en: 'Each triple yields four numbers. Low base-r digits (r = 32q) pin down which elements are meant, and the top digit tells first occurrences from the rest; a quadruple summing to B is either a triple’s own numbers or only repeat occurrences.',
  },
  blowup: { ja: '数 4|M| 個（各数は 11r⁴ 未満、r = 32q）', en: '4|M| numbers, each below 11r⁴ with r = 32q' },
  references: [{ ...REFS.gareyJohnson1979, locator: '§4.2.2, Theorem 4.3' }],
  reduce(s) {
    const b = build(s);
    const elementRefs = (d: number): ElementRef[] => Array.from({ length: s.q }, (_, i) => ({ kind: 'vertex', id: elementId(d, i + 1) }));
    const tripleRefs = s.triples.map((_, l): ElementRef => ({ kind: 'item', id: tripleId(l) }));
    if (b.uncovered.length > 0) {
      return {
        instance: b.instance,
        trace: [
          step(
            { ja: '使われない要素がある', en: 'Some element is never used' },
            {
              ja: `${b.uncovered.join(', ')} はどの三つ組にも入っていないので、マッチングはありません。そこで、解のない4分割（どの4つを選んでも合計が 100 にならない）を出力します。`,
              en: `${b.uncovered.join(', ')} appear in no triple, so there is no matching; we output a 4-partition instance with no solution (no four numbers sum to 100).`,
            },
            b.uncovered.map((id): ElementRef => ({ kind: 'vertex', id })),
            [...items(b.instance.items.map((i) => i.id)), param('target')],
          ),
        ],
      };
    }
    const r = 32 * s.q;
    const ids = (d: number) => s.triples.map((_, l) => occId(l, d));
    return {
      instance: b.instance,
      trace: [
        step(
          { ja: `W の要素の出現を数にする（r = 32q = ${r}）`, en: `Occurrences of W (r = 32q = ${r})` },
          {
            ja: '三つ組に w_i が現れるたびに数を1つ作ります。最初の出現は 10r⁴ + i·r + 1、2回目以降は 11r⁴ + i·r + 1 です。',
            en: 'Each occurrence of w_i in a triple gives a number: 10r⁴ + i·r + 1 for the first, 11r⁴ + i·r + 1 for later ones.',
          },
          elementRefs(0),
          items(ids(0)),
        ),
        step(
          { ja: 'X の要素の出現', en: 'Occurrences of X' },
          { ja: 'x_j の出現は、最初が 10r⁴ + j·r² + 2、2回目以降が 11r⁴ + j·r² + 2 です。', en: 'x_j gives 10r⁴ + j·r² + 2 first, 11r⁴ + j·r² + 2 later.' },
          elementRefs(1),
          items(ids(1)),
        ),
        step(
          { ja: 'Y の要素の出現', en: 'Occurrences of Y' },
          { ja: 'y_k の出現は、最初が 10r⁴ + k·r³ + 4、2回目以降が 8r⁴ + k·r³ + 4 です。', en: 'y_k gives 10r⁴ + k·r³ + 4 first, 8r⁴ + k·r³ + 4 later.' },
          elementRefs(2),
          items(ids(2)),
        ),
        step(
          { ja: '三つ組ごとの数と、目標 B', en: 'One number per triple, and B' },
          {
            ja: '三つ組 (w_i, x_j, y_k) に 10r⁴ − k·r³ − j·r² − i·r + 8 を作り、B = 40r⁴ + 15 とします。下の桁 1 + 2 + 4 + 8 = 15 から、合計 B の4つ組には各種類が1つずつ入り、番号 i, j, k もそろいます。上の桁は「最初の出現3つ（10 + 10 + 10）」か「2回目以降3つ（11 + 11 + 8）」のどちらかです。最初の出現を使う三つ組がマッチングになります。',
            en: 'Triple (w_i, x_j, y_k) gives 10r⁴ − k·r³ − j·r² − i·r + 8, and B = 40r⁴ + 15. The low digits 1 + 2 + 4 + 8 = 15 force one number of each kind with matching i, j, k; the top digits are either three first occurrences (10 + 10 + 10) or three repeats (11 + 11 + 8). Triples using first occurrences form the matching.',
          },
          tripleRefs,
          [...items(s.triples.map((_, l) => uId(l))), param('target')],
        ),
      ],
    };
  },
  liftCertificate(s, b, cb) {
    const built = build(s);
    const value = new Map(b.items.map((i) => [i.id, i.value]));
    const r4 = BigInt(32 * s.q) ** 4n;
    const out: string[] = [];
    for (const g of cb) {
      const u = g.find((id) => /^u\d+$/.test(id));
      const w = g.find((id) => id.endsWith('w'));
      if (!u || !w || built.uncovered.length > 0) continue;
      // 4つ組の w が「最初の出現」（最上位が 10）なら、この三つ組を選ぶ
      if ((value.get(w) ?? 0n) / r4 === 10n) out.push(tripleId(Number(u.slice(1)) - 1));
    }
    return out.sort((x, y) => Number(x.slice(1)) - Number(y.slice(1)));
  },
  pushCertificate(s, _b, ca) {
    const built = build(s);
    const chosen = new Set(ca.map((id) => Number(id.slice(1)) - 1));
    // 要素ごとに、まだ使っていない出現（最初の出現は選んだ三つ組に、ほかは選ばなかった三つ組に）
    const firstOcc = (d: number, v: number) => built.first.get(elementId(d, v)) as number;
    const spare = new Map<string, number[]>();
    s.triples.forEach((t, l) =>
      t.forEach((v, d) => {
        if (firstOcc(d, v) === l) return;
        const key = elementId(d, v);
        spare.set(key, [...(spare.get(key) ?? []), l]);
      }),
    );
    return s.triples.map((t, l) => {
      const parts = t.map((v, d) => {
        const key = elementId(d, v);
        if (chosen.has(l)) return occId(firstOcc(d, v), d);
        return occId(spare.get(key)?.shift() as number, d);
      });
      return [...parts, uId(l)];
    });
  },
};
