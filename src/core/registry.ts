/** 問題と帰着の登録 */
import type { ProblemDef, ProblemId, ReductionDef } from './types';
import { satProblem } from './problems/sat';
import { threeSatProblem } from './problems/3sat';
import { planar3SatProblem } from './problems/planar-3sat';
import { independentSetProblem } from './problems/independent-set';
import { vertexCoverProblem } from './problems/vertex-cover';
import { cliqueProblem } from './problems/clique';
import { threeColoringProblem } from './problems/3-coloring';
import { directedHamCycleProblem } from './problems/directed-hamiltonian-cycle';
import { hamCycleProblem } from './problems/hamiltonian-cycle';
import { hamPathProblem } from './problems/hamiltonian-path';
import { subsetSumProblem } from './problems/subset-sum';
import { knapsackProblem } from './problems/knapsack';
import { tripartiteTrianglePartitionProblem } from './problems/tripartite-triangle-partition';
import { latinSquareProblem } from './problems/latin-square-completion';
import { sudokuProblem } from './problems/sudoku';
import { heyawakeProblem } from './problems/heyawake';
import { threeSatToHeyawake } from './reductions/3sat-to-heyawake';
import { nurikabeProblem } from './problems/nurikabe';
import { threeDmProblem } from './problems/3dm';
import { fourPartitionProblem } from './problems/4-partition';
import { threePartitionProblem } from './problems/3-partition';
import { tetrisProblem } from './problems/tetris';
import { circuitSatProblem } from './problems/circuit-sat';
import { zeroOneIlpProblem } from './problems/0-1-integer-programming';
import { satTo3Sat } from './reductions/sat-to-3sat';
import { threeSatToPlanar3Sat } from './reductions/3sat-to-planar-3sat';
import { threeSatToIndependentSet } from './reductions/3sat-to-independent-set';
import { threeSatToClique } from './reductions/3sat-to-clique';
import { independentSetToVertexCover } from './reductions/independent-set-to-vertex-cover';
import { independentSetToClique } from './reductions/independent-set-to-clique';
import { cliqueToIndependentSet } from './reductions/clique-to-independent-set';
import { threeSatToThreeColoring } from './reductions/3sat-to-3-coloring';
import { threeSatToDirectedHamCycle } from './reductions/3sat-to-directed-hamiltonian-cycle';
import { directedToUndirectedHamCycle } from './reductions/directed-hamiltonian-cycle-to-hamiltonian-cycle';
import { hamCycleToHamPath } from './reductions/hamiltonian-cycle-to-hamiltonian-path';
import { threeSatToSubsetSum } from './reductions/3sat-to-subset-sum';
import { subsetSumToKnapsack } from './reductions/subset-sum-to-knapsack';
import { threeSatToTripartiteTrianglePartition } from './reductions/3sat-to-tripartite-triangle-partition';
import { tripartiteTrianglePartitionToLatinSquare } from './reductions/tripartite-triangle-partition-to-latin-square-completion';
import { latinSquareToSudoku } from './reductions/latin-square-completion-to-sudoku';
import { planar3SatToNurikabe } from './reductions/planar-3sat-to-nurikabe';
import { threeSatTo3dm } from './reductions/3sat-to-3dm';
import { threeDmTo4Partition } from './reductions/3dm-to-4-partition';
import { fourPartitionTo3Partition } from './reductions/4-partition-to-3-partition';
import { threePartitionToTetris } from './reductions/3-partition-to-tetris';
import { setPackingProblem } from './problems/set-packing';
import { setCoverProblem } from './problems/set-cover';
import { exactCoverProblem } from './problems/exact-cover';
import { hittingSetProblem } from './problems/hitting-set';
import { chromaticNumberProblem } from './problems/chromatic-number';
import { cliqueCoverProblem } from './problems/clique-cover';
import { feedbackVertexSetProblem } from './problems/feedback-vertex-set';
import { feedbackArcSetProblem } from './problems/feedback-arc-set';
import { steinerTreeProblem } from './problems/steiner-tree';
import { maxCutProblem } from './problems/max-cut';
import { partitionProblem } from './problems/partition';
import { jobSequencingProblem } from './problems/job-sequencing';
import { satToCircuitSat } from './reductions/sat-to-circuit-sat';
import { satToClique } from './reductions/sat-to-clique';
import { satToZeroOneIlp } from './reductions/sat-to-0-1-integer-programming';

import { cliqueToSetPacking } from './reductions/clique-to-set-packing';
import { cliqueToVertexCover } from './reductions/clique-to-vertex-cover';
import { vertexCoverToSetCover } from './reductions/vertex-cover-to-set-cover';
import { vertexCoverToFeedbackVertexSet } from './reductions/vertex-cover-to-feedback-vertex-set';
import { vertexCoverToFeedbackArcSet } from './reductions/vertex-cover-to-feedback-arc-set';
import { vertexCoverToDirectedHamCycle } from './reductions/vertex-cover-to-directed-hamiltonian-cycle';
import { threeSatToChromaticNumber } from './reductions/3sat-to-chromatic-number';
import { chromaticNumberToCliqueCover } from './reductions/chromatic-number-to-clique-cover';
import { chromaticNumberToExactCover } from './reductions/chromatic-number-to-exact-cover';
import { exactCoverToHittingSet } from './reductions/exact-cover-to-hitting-set';
import { exactCoverToSteinerTree } from './reductions/exact-cover-to-steiner-tree';
import { exactCoverTo3dm } from './reductions/exact-cover-to-3dm';
import { exactCoverToSubsetSum } from './reductions/exact-cover-to-subset-sum';
import { subsetSumToJobSequencing } from './reductions/subset-sum-to-job-sequencing';
import { subsetSumToPartition } from './reductions/subset-sum-to-partition';
import { partitionToMaxCut } from './reductions/partition-to-max-cut';

import { tspProblem } from './problems/tsp';
import { longestPathProblem } from './problems/longest-path';
import { dominatingSetProblem } from './problems/dominating-set';
import { binPackingProblem } from './problems/bin-packing';
import { schedulingProblem } from './problems/multiprocessor-scheduling';
import { x3cProblem } from './problems/x3c';
import { nae3SatProblem } from './problems/nae-3sat';
import { oneInThreeSatProblem } from './problems/1-in-3-sat';
import { max2SatProblem } from './problems/max-2sat';
import { directedHamPathProblem } from './problems/directed-hamiltonian-path';
import { vertexCoverToIndependentSet } from './reductions/vertex-cover-to-independent-set';
import { vertexCoverToClique } from './reductions/vertex-cover-to-clique';
import { threeSatToVertexCover } from './reductions/3sat-to-vertex-cover';
import { hamCycleToTsp } from './reductions/hamiltonian-cycle-to-tsp';
import { hamPathToLongestPath } from './reductions/hamiltonian-path-to-longest-path';
import { vertexCoverToDominatingSet } from './reductions/vertex-cover-to-dominating-set';
import { partitionToBinPacking } from './reductions/partition-to-bin-packing';
import { partitionToScheduling } from './reductions/partition-to-multiprocessor-scheduling';
import { threeDmToX3c } from './reductions/3dm-to-x3c';
import { threeDmToPartition } from './reductions/3dm-to-partition';
import { threeSatToNae3Sat } from './reductions/3sat-to-nae-3sat';
import { threeSatToOneInThreeSat } from './reductions/3sat-to-1-in-3-sat';
import { threeSatToMax2Sat } from './reductions/3sat-to-max-2sat';
import { threeSatToDirectedHamPath } from './reductions/3sat-to-directed-hamiltonian-path';
import { directedToUndirectedHamPath } from './reductions/directed-hamiltonian-path-to-hamiltonian-path';
import { subgraphIsoProblem } from './problems/subgraph-isomorphism';
import { cliqueToSubgraphIsomorphism } from './reductions/clique-to-subgraph-isomorphism';
import { nae3SatToMaxCut } from './reductions/nae-3sat-to-max-cut';
import { planar3ColoringProblem } from './problems/planar-3-coloring';
import { threeColoringToPlanar } from './reductions/3-coloring-to-planar-3-coloring';
import { integerProgrammingProblem } from './problems/integer-programming';
import { zeroOneIlpToIlp } from './reductions/0-1-integer-programming-to-integer-programming';
import { edgeThreeColoringProblem } from './problems/edge-3-coloring';
import { threeSatToEdgeThreeColoring } from './reductions/3sat-to-edge-3-coloring';
import { crosswordProblem } from './problems/crossword';
import { independentSetToCrossword } from './reductions/independent-set-to-crossword';
import { lightUpProblem } from './problems/light-up';
import { planar3SatToLightUp } from './reductions/planar-3sat-to-light-up';
import { minesweeperProblem } from './problems/minesweeper';
import { planar3SatToMinesweeper } from './reductions/planar-3sat-to-minesweeper';
import { numberlinkProblem } from './problems/numberlink';
import { threeSatToNumberlink } from './reductions/3sat-to-numberlink';
import { kurottoProblem } from './problems/kurotto';
import { kakuroProblem } from './problems/kakuro';
import { planarPositiveOneInThreeProblem } from './problems/planar-positive-1-in-3-sat';
import { planar3SatToPlanarPositive1In3Sat } from './reductions/planar-3sat-to-planar-positive-1-in-3-sat';
import { planarPositive1In3SatToKakuro } from './reductions/planar-positive-1-in-3-sat-to-kakuro';
import { planar3SatToKurotto } from './reductions/planar-3sat-to-kurotto';
import { juosanProblem } from './problems/juosan';
import { planar3SatToJuosan } from './reductions/planar-3sat-to-juosan';
import { numberlinkNoncoveringProblem } from './problems/numberlink-noncovering';
import { planar3SatToNumberlinkNoncovering } from './reductions/planar-3sat-to-numberlink-noncovering';
import { wataridoriProblem } from './problems/wataridori';
import { numberlinkNoncoveringToWataridori } from './reductions/numberlink-noncovering-to-wataridori';
import { vertexCoverToHamCycle } from './reductions/vertex-cover-to-hamiltonian-cycle';
import { setSplittingProblem } from './problems/set-splitting';
import { nae3SatToSetSplitting } from './reductions/nae-3sat-to-set-splitting';
import { degreeSpanningTreeProblem } from './problems/degree-constrained-spanning-tree';
import { hamPathToDegreeSpanningTree } from './reductions/hamiltonian-path-to-degree-constrained-spanning-tree';
import { trianglePartitionProblem } from './problems/partition-into-triangles';
import { x3cToTrianglePartition } from './reductions/x3c-to-partition-into-triangles';

/** 型を消した問題定義（registry で一括して扱うため） */
export type AnyProblem = ProblemDef<unknown, unknown>;
export type AnyReduction = ReductionDef<unknown, unknown, unknown, unknown>;

export const PROBLEMS: Record<ProblemId, AnyProblem> = {
  sat: satProblem,
  '3sat': threeSatProblem,
  'planar-3sat': planar3SatProblem,
  'independent-set': independentSetProblem,
  'vertex-cover': vertexCoverProblem,
  clique: cliqueProblem,
  '3-coloring': threeColoringProblem,
  'directed-hamiltonian-cycle': directedHamCycleProblem,
  'hamiltonian-cycle': hamCycleProblem,
  'hamiltonian-path': hamPathProblem,
  'subset-sum': subsetSumProblem,
  knapsack: knapsackProblem,
  'tripartite-triangle-partition': tripartiteTrianglePartitionProblem,
  'latin-square-completion': latinSquareProblem,
  sudoku: sudokuProblem,
  nurikabe: nurikabeProblem,
  heyawake: heyawakeProblem,
  '3dm': threeDmProblem,
  '4-partition': fourPartitionProblem,
  '3-partition': threePartitionProblem,
  tetris: tetrisProblem,
  'circuit-sat': circuitSatProblem,
  '0-1-integer-programming': zeroOneIlpProblem,
  'set-packing': setPackingProblem,
  'set-cover': setCoverProblem,
  'feedback-vertex-set': feedbackVertexSetProblem,
  'feedback-arc-set': feedbackArcSetProblem,
  'chromatic-number': chromaticNumberProblem,
  'clique-cover': cliqueCoverProblem,
  'exact-cover': exactCoverProblem,
  'hitting-set': hittingSetProblem,
  'steiner-tree': steinerTreeProblem,
  'job-sequencing': jobSequencingProblem,
  partition: partitionProblem,
  'max-cut': maxCutProblem,
  tsp: tspProblem,
  'longest-path': longestPathProblem,
  'dominating-set': dominatingSetProblem,
  'bin-packing': binPackingProblem,
  'multiprocessor-scheduling': schedulingProblem,
  x3c: x3cProblem,
  'nae-3sat': nae3SatProblem,
  '1-in-3-sat': oneInThreeSatProblem,
  'max-2sat': max2SatProblem,
  'directed-hamiltonian-path': directedHamPathProblem,
  'subgraph-isomorphism': subgraphIsoProblem,
  'planar-3-coloring': planar3ColoringProblem,
  'integer-programming': integerProgrammingProblem,
  'edge-3-coloring': edgeThreeColoringProblem,
  crossword: crosswordProblem,
  'light-up': lightUpProblem,
  minesweeper: minesweeperProblem,
  numberlink: numberlinkProblem,
  kurotto: kurottoProblem,
  juosan: juosanProblem,
  'numberlink-noncovering': numberlinkNoncoveringProblem,
  wataridori: wataridoriProblem,
  'set-splitting': setSplittingProblem,
  'degree-constrained-spanning-tree': degreeSpanningTreeProblem,
  'partition-into-triangles': trianglePartitionProblem,
  'planar-positive-1-in-3-sat': planarPositiveOneInThreeProblem,
  kakuro: kakuroProblem,
} as Record<ProblemId, AnyProblem>;

export const REDUCTIONS: AnyReduction[] = [
  satTo3Sat,
  satToCircuitSat,
  satToClique,
  satToZeroOneIlp,
  threeSatToIndependentSet,
  threeSatToClique,
  independentSetToVertexCover,
  independentSetToClique,
  cliqueToIndependentSet,
  threeSatToThreeColoring,
  threeSatToDirectedHamCycle,
  directedToUndirectedHamCycle,
  hamCycleToHamPath,
  threeSatToSubsetSum,
  subsetSumToKnapsack,
  threeSatToTripartiteTrianglePartition,
  tripartiteTrianglePartitionToLatinSquare,
  latinSquareToSudoku,
  threeSatToPlanar3Sat,
  planar3SatToNurikabe,
  threeSatToHeyawake,
  threeSatTo3dm,
  threeDmTo4Partition,
  fourPartitionTo3Partition,
  threePartitionToTetris,
  // Karp 1972 の残りの帰着
  cliqueToSetPacking,
  cliqueToVertexCover,
  vertexCoverToSetCover,
  vertexCoverToFeedbackVertexSet,
  vertexCoverToFeedbackArcSet,
  vertexCoverToDirectedHamCycle,
  threeSatToChromaticNumber,
  chromaticNumberToCliqueCover,
  chromaticNumberToExactCover,
  exactCoverToHittingSet,
  exactCoverToSteinerTree,
  exactCoverTo3dm,
  exactCoverToSubsetSum,
  subsetSumToJobSequencing,
  subsetSumToPartition,
  partitionToMaxCut,
  // 教科書（Garey & Johnson・Sipser・CLRS）と論文の、そのほかの帰着
  vertexCoverToIndependentSet,
  vertexCoverToClique,
  threeSatToVertexCover,
  hamCycleToTsp,
  hamPathToLongestPath,
  vertexCoverToDominatingSet,
  partitionToBinPacking,
  partitionToScheduling,
  threeDmToX3c,
  threeDmToPartition,
  threeSatToNae3Sat,
  threeSatToOneInThreeSat,
  threeSatToMax2Sat,
  threeSatToDirectedHamPath,
  directedToUndirectedHamPath,
  cliqueToSubgraphIsomorphism,
  nae3SatToMaxCut,
  threeColoringToPlanar,
  zeroOneIlpToIlp,
  threeSatToEdgeThreeColoring,
  independentSetToCrossword,
  planar3SatToLightUp,
  planar3SatToMinesweeper,
  threeSatToNumberlink,
  planar3SatToKurotto,
  planar3SatToJuosan,
  planar3SatToNumberlinkNoncovering,
  numberlinkNoncoveringToWataridori,
  vertexCoverToHamCycle,
  nae3SatToSetSplitting,
  hamPathToDegreeSpanningTree,
  x3cToTrianglePartition,
  planar3SatToPlanarPositive1In3Sat,
  planarPositive1In3SatToKakuro,
] as AnyReduction[];

export const PROBLEM_IDS = Object.keys(PROBLEMS) as ProblemId[];

export function isProblemId(x: string): x is ProblemId {
  return Object.prototype.hasOwnProperty.call(PROBLEMS, x);
}

export function getProblem(id: ProblemId): AnyProblem {
  return PROBLEMS[id];
}

export function findReduction(id: string): AnyReduction | undefined {
  return REDUCTIONS.find((x) => x.id === id);
}

export function getReduction(id: string): AnyReduction {
  const r = findReduction(id);
  if (!r) throw new Error(`unknown reduction: ${id}`);
  return r;
}
