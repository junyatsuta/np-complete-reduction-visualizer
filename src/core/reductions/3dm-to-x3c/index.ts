import type { ElementRef, ReductionDef } from '../../types';
import { DIMENSIONS, elementId, tripleId, type ThreeDmInstance } from '../../problems/3dm';
import type { X3cInstance } from '../../problems/x3c';
import { REFS, step } from '../helpers';

export const threeDmToX3c: ReductionDef<ThreeDmInstance, string[], X3cInstance, string[]> = {
  id: '3dm-to-x3c',
  from: '3dm',
  to: 'x3c',
  name: { ja: '3次元マッチング → X3C', en: '3DM → Exact Cover by 3-Sets' },
  summary: {
    ja: 'W・X・Y の要素を1つの全体にまとめ、三つ組 (w, x, y) を集合 {w, x, y} と見る。完全マッチング ⇔ 完全被覆。',
    en: 'Merge W, X, Y into one ground set and read each triple (w, x, y) as the set {w, x, y}. A perfect matching ⇔ an exact cover.',
  },
  blowup: { ja: '要素 3q、集合は三つ組と同じ数', en: '3q elements, one set per triple' },
  references: [{ ...REFS.gareyJohnson1979, locator: '[SP2] EXACT COVER BY 3-SETS（3DM から。3DM は X3C の特別な場合）' }],
  reduce(s) {
    const universe = DIMENSIONS.flatMap((_, d) => Array.from({ length: s.q }, (_, i) => elementId(d, i + 1)));
    const sets = s.triples.map((t, i) => ({ id: tripleId(i), members: t.map((v, d) => elementId(d, v)) }));
    const instance: X3cInstance = { universe, sets };
    const elements: ElementRef[] = universe.map((e) => ({ kind: 'vertex', id: e }));
    const items: ElementRef[] = sets.map((x) => ({ kind: 'item', id: x.id }));
    return {
      instance,
      trace: [
        step(
          { ja: 'W・X・Y の要素を1つの全体にまとめる', en: 'Merge W, X and Y into one ground set' },
          {
            ja: `3つのグループの要素 ${3 * s.q} 個を、区別せずに1つの全体として並べます。`,
            en: `Put all ${3 * s.q} elements of the three groups into one ground set.`,
          },
          elements,
          elements,
        ),
        step(
          { ja: '三つ組を3要素の集合にする', en: 'Each triple becomes a 3-element set' },
          {
            ja: '三つ組 (w, x, y) を集合 {w, x, y} にします。交わらない三つ組を q 個選んで全要素を1回ずつ覆う ⇔ 交わらない集合を選んで全体を覆う。',
            en: 'Triple (w, x, y) becomes the set {w, x, y}. Picking q disjoint triples that cover everything ⇔ picking disjoint sets that cover the ground set.',
          },
          items,
          items,
        ),
      ],
    };
  },
  liftCertificate: (_s, _b, ids) => [...ids],
  pushCertificate: (_s, _b, ids) => [...ids],
};
