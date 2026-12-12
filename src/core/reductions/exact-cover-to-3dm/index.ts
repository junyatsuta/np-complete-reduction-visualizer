import type { ElementRef, ReductionDef } from '../../types';
import type { ExactCoverInstance } from '../../problems/exact-cover';
import { elementId, tripleId, type ThreeDmInstance } from '../../problems/3dm';
import { REFS, step } from '../helpers';

interface Slots {
  /** T = {⟨i, j⟩ : u_i ∈ S_j}。集合の順、集合の中は要素の順 */
  list: { elem: string; set: string }[];
  /** α(u_i)：u_i を含む最初の札の番号（1 始まり） */
  alpha: Map<string, number>;
  /** π：同じ集合の札を一巡りさせる置換（番号 → 番号） */
  pi: number[];
}

function slots(ec: ExactCoverInstance): Slots {
  const order = new Map(ec.universe.map((u, i) => [u, i]));
  const list: Slots['list'] = [];
  const pi: number[] = [0];
  for (const s of ec.sets) {
    const members = [...s.members].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    const start = list.length + 1;
    members.forEach((u, k) => {
      list.push({ elem: u, set: s.id });
      pi[start + k] = k + 1 < members.length ? start + k + 1 : start;
    });
  }
  const alpha = new Map<string, number>();
  list.forEach((x, i) => !alpha.has(x.elem) && alpha.set(x.elem, i + 1));
  return { list, alpha, pi };
}

const labelOf = (layout: { type: string; labels?: Record<string, string> } | undefined, id: string) =>
  layout?.type === 'labels' ? (layout.labels?.[id] ?? id) : id;

export const exactCoverTo3dm: ReductionDef<ExactCoverInstance, string[], ThreeDmInstance, string[]> = {
  id: 'exact-cover-to-3dm',
  from: 'exact-cover',
  to: '3dm',
  name: { ja: '完全被覆 → 3次元マッチング', en: 'Exact Cover → 3-Dimensional Matching' },
  summary: {
    ja: '「要素 u_i が集合 S_j に入っている」組 ⟨i,j⟩ を札にし、3つの座標をすべて札の集合 T にする。札を集合ごとに一巡りさせる置換 π で、選んだ集合の札を使い切らせる。',
    en: 'Each incidence ⟨i,j⟩ (u_i ∈ S_j) is a token, and all three coordinates range over the tokens T. A permutation π cycling the tokens of each set forces every set to be used entirely or not at all.',
  },
  blowup: { ja: '各グループ |T| = Σ|S_j| 要素、三つ組 |T| + (|T| − t)|T|', en: '|T| = Σ|S_j| per group, |T| + (|T| − t)|T| triples' },
  references: [{ ...REFS.karp1972, locator: 'pp. 99–100（EXACT COVER ∝ 3-DIMENSIONAL MATCHING。Lawler による）' }],
  reduce(ec, inputLayout) {
    const { list, alpha, pi } = slots(ec);
    const uncovered = ec.universe.filter((u) => !alpha.has(u));
    const allElements = (q: number): ElementRef[] =>
      [0, 1, 2].flatMap((d) => Array.from({ length: q }, (_, i): ElementRef => ({ kind: 'vertex', id: elementId(d, i + 1) })));
    // 自明な場合：どの集合にも入らない要素がある（答えは「いいえ」）／要素がない（答えは「はい」）
    if (uncovered.length > 0 || list.length === 0) {
      const yes = uncovered.length === 0;
      const instance: ThreeDmInstance = { q: 1, triples: yes ? [[1, 1, 1]] : [] };
      return {
        instance,
        trace: [
          step(
            yes ? { ja: '覆う要素がない（答えは「はい」）', en: 'Nothing to cover (yes)' } : { ja: 'どの集合にも入らない要素がある（答えは「いいえ」）', en: 'Some element is in no set (no)' },
            {
              ja: '論文の構成の前提（どの要素もどこかの集合に入っている）が成り立たないので、答えが同じになる最小の3次元マッチングを出します。',
              en: 'The construction assumes every element lies in some set. Since that fails here, we output the smallest matching instance with the same answer.',
            },
            uncovered.map((u): ElementRef => ({ kind: 'vertex', id: u })),
            [...allElements(1), ...instance.triples.map((_, i): ElementRef => ({ kind: 'item', id: tripleId(i) }))],
          ),
        ],
      };
    }
    const q = list.length;
    const type1: [number, number, number][] = list.map((x, i) => [alpha.get(x.elem) as number, i + 1, i + 1]);
    const alphaImage = new Set(alpha.values());
    const betas = Array.from({ length: q }, (_, i) => i + 1).filter((b) => !alphaImage.has(b));
    const type2: [number, number, number][] = betas.flatMap((b) => list.map((_, i): [number, number, number] => [b, i + 1, pi[i + 1]]));
    const instance: ThreeDmInstance = { q, triples: [...type1, ...type2] };

    const labels: Record<string, string> = {};
    list.forEach((x, i) => {
      const name = `⟨${labelOf(inputLayout, x.elem)},${labelOf(inputLayout, x.set)}⟩`;
      for (let d = 0; d < 3; d++) labels[elementId(d, i + 1)] = name;
    });
    const triRefs = (from: number, n: number) => Array.from({ length: n }, (_, i): ElementRef => ({ kind: 'item', id: tripleId(from + i) }));
    return {
      instance,
      layoutHint: { type: 'labels', labels },
      trace: [
        step(
          { ja: '「要素がどの集合に入っているか」を札にする', en: 'Incidences become tokens' },
          {
            ja: `u_i ∈ S_j となる組 ⟨i, j⟩ を札にします（${q} 枚）。W・X・Y の3つのグループは、どれもこの札の集合 T です。要素 u_i ごとに、その札の1枚を α(u_i) として決めておきます。`,
            en: `Each pair ⟨i, j⟩ with u_i ∈ S_j is a token (${q} in all). All three groups W, X, Y are this set T. For each element u_i, fix one of its tokens as α(u_i).`,
          },
          ec.sets.map((s): ElementRef => ({ kind: 'item', id: s.id })),
          allElements(q),
        ),
        step(
          { ja: '「u_i を S_j で覆う」三つ組', en: '“Cover u_i by S_j” triples' },
          {
            ja: '札 σ = ⟨i, j⟩ ごとに (α(u_i), σ, σ) を作ります。W の α(u_i) はちょうど1回使うので、要素 u_i を覆う集合がちょうど1つ選ばれます。',
            en: 'For each token σ = ⟨i, j⟩, the triple (α(u_i), σ, σ). Each α(u_i) in W is used exactly once, so exactly one set is chosen to cover u_i.',
          },
          ec.universe.map((u): ElementRef => ({ kind: 'vertex', id: u })),
          triRefs(0, type1.length),
        ),
        step(
          { ja: '残りの札を π で一巡りさせる三つ組', en: 'Triples that cycle the other tokens by π' },
          {
            ja: 'α の値でない札 β と、すべての札 σ について (β, σ, π(σ)) を作ります。π は集合ごとにその札を一巡りさせる置換です。この三つ組で使う札は X と Y で同じ組になるので、π で閉じた組、つまり集合まるごとです。だから選ばれた集合は札を全部使い、選ばれない集合は札を1枚も使いません。',
            en: 'For every token β outside the image of α and every token σ, the triple (β, σ, π(σ)), where π cycles the tokens of each set. The tokens these triples take in X and in Y must be the same, closed under π, hence whole sets. So a chosen set uses all its tokens and an unchosen set none.',
          },
          [],
          triRefs(type1.length, type2.length),
        ),
      ],
    };
  },
  liftCertificate: (ec, b, ids) => {
    const { list, alpha } = slots(ec);
    if (list.length === 0 || ec.universe.some((u) => !alpha.has(u))) return [];
    const image = new Set(alpha.values());
    const byId = new Map(b.triples.map((t, i) => [tripleId(i), t]));
    const used = new Set<string>();
    for (const id of ids) {
      const t = byId.get(id);
      if (t && image.has(t[0])) used.add(list[t[1] - 1].set);
    }
    return ec.sets.filter((s) => used.has(s.id)).map((s) => s.id);
  },
  pushCertificate: (ec, b, chosen) => {
    const { list, alpha, pi } = slots(ec);
    if (list.length === 0 || ec.universe.some((u) => !alpha.has(u))) return b.triples.map((_, i) => tripleId(i));
    const c = new Set(chosen);
    const index = new Map(b.triples.map((t, i) => [t.join(','), tripleId(i)]));
    const out: string[] = [];
    const rest: number[] = [];
    list.forEach((x, i) => {
      if (c.has(x.set)) out.push(index.get([alpha.get(x.elem), i + 1, i + 1].join(',')) as string);
      else rest.push(i + 1);
    });
    const image = new Set(alpha.values());
    const betas = Array.from({ length: list.length }, (_, i) => i + 1).filter((x) => !image.has(x));
    rest.forEach((sigma, k) => out.push(index.get([betas[k], sigma, pi[sigma]].join(',')) as string));
    return out;
  },
};
