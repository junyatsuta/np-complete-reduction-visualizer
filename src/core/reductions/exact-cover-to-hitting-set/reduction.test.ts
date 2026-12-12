import { exactCoverToHittingSet } from '.';
import { exactCoverProblem } from '../../problems/exact-cover';
import { hittingSetProblem } from '../../problems/hitting-set';
import { arbExactCover } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import { familySize } from '../../problems/set-family';

describeReduction(exactCoverToHittingSet, exactCoverProblem, hittingSetProblem, arbExactCover(6, 6), {
  numRuns: 300,
  maxSize: familySize,
});
