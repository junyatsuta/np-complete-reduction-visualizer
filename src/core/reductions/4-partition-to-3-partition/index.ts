import type { ElementRef, ReductionDef } from '../../types';
import type { PartitionCertificate, PartitionInstance } from '../../problems/partition-common';
import type { SubsetSumItem } from '../../problems/subset-sum';
import { REFS, param, step } from '../helpers';

const wId = (i: number): string => `w${i + 1}`;
const uId = (i: number, j: number): string => `u${i + 1}_${j + 1}`;
const ubarId = (i: number, j: number): string => `v${i + 1}_${j + 1}`;
const fillerId = (k: number): string => `f${k + 1}`;

/** 組 (i, j)（i < j）をすべて列挙 */
function pairs(n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]);
  return out;
}

/**
 * Garey & Johnson 1979 Theorem 4.4 の構成。4m 個の数 a_i と B から：
 * w_i = 4(5B + a_i) + 1、組 (i, j) ごとに u = 4(6B − a_i − a_j) + 2 と ū = 4(5B + a_i + a_j) + 2、
 * 詰め物 u* = 20B を 8m² − 3m 個、目標 B' = 64B + 4。
 */
function build(a: PartitionInstance): PartitionInstance {
  const B = a.target;
  const v = a.items.map((i) => i.value);
  const n = v.length;
  const m = n / 4;
  const items: SubsetSumItem[] = v.map((x, i) => ({ id: wId(i), value: 4n * (5n * B + x) + 1n }));
  for (const [i, j] of pairs(n)) {
    items.push({ id: uId(i, j), value: 4n * (6n * B - v[i] - v[j]) + 2n });
    items.push({ id: ubarId(i, j), value: 4n * (5n * B + v[i] + v[j]) + 2n });
  }
  for (let k = 0; k < 8 * m * m - 3 * m; k++) items.push({ id: fillerId(k), value: 20n * B });
  return { items, target: 64n * B + 4n };
}

const refs = (ids: string[]): ElementRef[] => ids.map((id) => ({ kind: 'item', id }));

export const fourPartitionTo3Partition: ReductionDef<PartitionInstance, PartitionCertificate, PartitionInstance, PartitionCertificate> = {
  id: '4-partition-to-3-partition',
  from: '4-partition',
  to: '3-partition',
  name: { ja: '4分割 → 3分割', en: '4-Partition → 3-Partition' },
  summary: {
    ja: '数ごとに w を、2つの数の組ごとに u と ū を作る。4つ組 {a, b, c, d} は、3つ組 {w_a, w_b, u_ab} と {w_c, w_d, ū_ab} の2つになる。使わなかった組の u と ū は、詰め物 u* と3つ組になる。',
    en: 'Each number gives a w and each pair of numbers a u and a ū. A quadruple {a, b, c, d} becomes the triples {w_a, w_b, u_ab} and {w_c, w_d, ū_ab}; unused pairs pair their u and ū with a filler u*.',
  },
  blowup: { ja: '数 24m² − 3m 個（4m 個の数から）', en: '24m² − 3m numbers from 4m' },
  references: [{ ...REFS.gareyJohnson1979, locator: '§4.2.2, Theorem 4.4' }],
  reduce(a) {
    const out = build(a);
    const n = a.items.length;
    const m = n / 4;
    const ps = pairs(n);
    const srcItems = refs(a.items.map((i) => i.id));
    return {
      instance: out,
      trace: [
        step(
          { ja: '数ごとに w を作る', en: 'A w for each number' },
          {
            ja: '各数 a_i に w_i = 4(5B + a_i) + 1 を作ります。4 で割った余りが 1 なのは w だけです。',
            en: 'Each a_i gives w_i = 4(5B + a_i) + 1 — the only numbers that are 1 mod 4.',
          },
          srcItems,
          refs(a.items.map((_, i) => wId(i))),
        ),
        step(
          { ja: '2つの数の組ごとに u と ū を作る', en: 'A u and a ū for each pair' },
          {
            ja: `組 (i, j) ごとに u = 4(6B − a_i − a_j) + 2 と ū = 4(5B + a_i + a_j) + 2 を作ります（${ps.length} 組）。w_i + w_j + u_ij はいつでも B' = 64B + 4 になり、w_k + w_l + ū_ij が B' になるのは a_i + a_j + a_k + a_l = B のときだけです。`,
            en: `Each pair (i, j) gives u = 4(6B − a_i − a_j) + 2 and ū = 4(5B + a_i + a_j) + 2 (${ps.length} pairs). w_i + w_j + u_ij always equals B' = 64B + 4, while w_k + w_l + ū_ij does only when a_i + a_j + a_k + a_l = B.`,
          },
          srcItems,
          refs(ps.flatMap(([i, j]) => [uId(i, j), ubarId(i, j)])),
        ),
        step(
          { ja: '詰め物と、目標 B\'', en: 'Fillers and the target B\'' },
          {
            ja: `使わなかった組の u と ū は、u_ij + ū_ij + u* = B' となる詰め物 u* = 20B と3つ組にします。使わない組は C(4m, 2) − m = ${8 * m * m - 3 * m} 個なので、詰め物も同じ数だけ作ります。目標は B' = 64B + 4 = ${out.target} です。`,
            en: `Unused pairs team their u and ū with a filler u* = 20B (u_ij + ū_ij + u* = B'). There are C(4m, 2) − m = ${8 * m * m - 3 * m} unused pairs, so as many fillers. The target is B' = 64B + 4 = ${out.target}.`,
          },
          [param('target')],
          [...refs(Array.from({ length: 8 * m * m - 3 * m }, (_, k) => fillerId(k))), param('target')],
        ),
      ],
    };
  },
  liftCertificate(a, _b, cb) {
    // {w_i, w_j, u_ij} と {w_k, w_l, ū_ij} の組から、4つ組 {a_i, a_j, a_k, a_l} を戻す
    const ws = (g: string[]) => g.filter((id) => /^w\d+$/.test(id)).map((id) => Number(id.slice(1)) - 1);
    const out: string[][] = [];
    for (const g of cb) {
      const u = g.find((id) => id.startsWith('u'));
      const w = ws(g);
      if (!u || w.length !== 2) continue;
      const partner = cb.find((h) => h.includes(`v${u.slice(1)}`));
      const w2 = partner ? ws(partner) : [];
      if (w2.length !== 2) continue;
      out.push([...w, ...w2].map((i) => a.items[i].id));
    }
    return out;
  },
  pushCertificate(a, _b, ca) {
    const index = new Map(a.items.map((it, i) => [it.id, i]));
    const used = new Set<string>();
    const out: string[][] = [];
    for (const g of ca) {
      const [i, j, k, l] = g.map((id) => index.get(id) as number);
      const [p, q] = i < j ? [i, j] : [j, i];
      out.push([wId(i), wId(j), uId(p, q)], [wId(k), wId(l), ubarId(p, q)]);
      used.add(`${p},${q}`);
    }
    let f = 0;
    for (const [i, j] of pairs(a.items.length)) if (!used.has(`${i},${j}`)) out.push([uId(i, j), ubarId(i, j), fillerId(f++)]);
    return out;
  },
};
