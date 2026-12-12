import { complementReduction } from '../complement';

export const independentSetToClique = complementReduction('independent-set-to-clique', 'independent-set', 'clique', {
  from: { ja: '独立集合', en: 'Independent Set' },
  to: { ja: 'クリーク', en: 'Clique' },
});
