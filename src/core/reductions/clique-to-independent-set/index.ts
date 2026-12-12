import { complementReduction } from '../complement';

export const cliqueToIndependentSet = complementReduction('clique-to-independent-set', 'clique', 'independent-set', {
  from: { ja: 'クリーク', en: 'Clique' },
  to: { ja: '独立集合', en: 'Independent Set' },
});
