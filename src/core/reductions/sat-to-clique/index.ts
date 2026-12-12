import type { ReductionDef } from '../../types';
import type { Assignment, Cnf } from '../../shared/cnf';
import type { CliqueInstance } from '../../problems/clique';
import { REFS } from '../helpers';
import { threeSatToClique } from '../3sat-to-clique';

/**
 * SAT → クリーク（Karp 1972 の元の形）。
 * 構成は 3-SAT → クリークと同じで、節の長さを問わない：
 * 頂点 = 節の中のリテラル1つ1つ、辺 = 別の節にあって x と ¬x の組でない2頂点、k = 節の数。
 */
export const satToClique: ReductionDef<Cnf, Assignment, CliqueInstance, string[]> = {
  ...threeSatToClique,
  id: 'sat-to-clique',
  from: 'sat',
  name: { ja: 'SAT → クリーク', en: 'SAT → Clique' },
  summary: {
    ja: 'リテラルを頂点にし、別の節にあって矛盾しないリテラルどうしを結ぶ。節の数と同じ大きさのクリーク ⇔ 充足割り当て。節の長さは問わない。',
    en: 'Literals become vertices; connect literals from different clauses that do not contradict. A clique as large as the number of clauses ⇔ a satisfying assignment. Clauses may have any length.',
  },
  blowup: { ja: '頂点 L（リテラルの数）、辺 ≤ L²/2', en: 'L vertices (number of literals), ≤ L²/2 edges' },
  references: [{ ...REFS.karp1972, locator: 'Theorem（SATISFIABILITY ∝ CLIQUE）' }, { ...REFS.sipser, locator: 'Theorem 7.32（3SAT の場合）' }],
};
