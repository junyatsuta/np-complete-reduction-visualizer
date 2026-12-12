import type { ElementRef, ReductionDef } from '../../types';
import type { ExactCoverInstance } from '../../problems/exact-cover';
import type { HittingSetInstance } from '../../problems/hitting-set';
import { REFS, step } from '../helpers';

export const exactCoverToHittingSet: ReductionDef<ExactCoverInstance, string[], HittingSetInstance, string[]> = {
  id: 'exact-cover-to-hitting-set',
  from: 'exact-cover',
  to: 'hitting-set',
  name: { ja: '完全被覆 → ヒッティング集合', en: 'Exact Cover → Hitting Set' },
  summary: {
    ja: '要素と集合の役割を入れ替える。要素 u_i ごとに「u_i を含む集合 S_j」を集めた集合 U_i を作る。どの U_i とも1回ずつ交わる ⇔ どの要素もちょうど1回覆う。',
    en: 'Swap the roles of elements and sets: each element u_i gives U_i, the sets S_j containing it. Meeting every U_i exactly once ⇔ covering every element exactly once.',
  },
  blowup: { ja: '要素と集合を入れ替えるだけ（大きさは同じ）', en: 'Elements and sets swap roles (same size)' },
  references: [{ ...REFS.karp1972, locator: 'p. 99（EXACT COVER ∝ HITTING SET）' }],
  reduce(ec, inputLayout) {
    const instance: HittingSetInstance = {
      universe: ec.sets.map((s) => s.id),
      sets: ec.universe.map((u) => ({ id: u, members: ec.sets.filter((s) => s.members.includes(u)).map((s) => s.id) })),
    };
    const labels = inputLayout?.type === 'labels' ? inputLayout : undefined;
    return {
      instance,
      layoutHint: labels,
      trace: [
        step(
          { ja: '集合を要素にする', en: 'Sets become elements' },
          { ja: '完全被覆の集合 S_j を、そのまま新しい問題の要素 s_j にします。選ぶものは「どの集合を使うか」です。', en: 'Each set S_j becomes an element s_j: what we choose is which sets to use.' },
          ec.sets.map((s): ElementRef => ({ kind: 'item', id: s.id })),
          ec.sets.map((s): ElementRef => ({ kind: 'vertex', id: s.id })),
        ),
        step(
          { ja: '要素ごとに「それを含む集合」の集まりを作る', en: 'For each element, the sets that contain it' },
          {
            ja: 'U_i = { s_j : u_i ∈ S_j }。選んだ集合が u_i をちょうど1回覆う ⇔ 選んだ要素が U_i とちょうど1つで交わる。',
            en: 'U_i = { s_j : u_i ∈ S_j }. The chosen sets cover u_i exactly once ⇔ the chosen elements meet U_i in exactly one.',
          },
          ec.universe.map((u): ElementRef => ({ kind: 'vertex', id: u })),
          ec.universe.map((u): ElementRef => ({ kind: 'item', id: u })),
        ),
      ],
    };
  },
  liftCertificate: (_ec, _b, w) => [...w],
  pushCertificate: (_ec, _b, ids) => [...ids],
};
