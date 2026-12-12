import { describe, expect, test } from 'vitest';
import { vertexCoverToFeedbackArcSet } from '.';
import { vertexCoverProblem } from '../../problems/vertex-cover';
import { feedbackArcSetProblem } from '../../problems/feedback-arc-set';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import { arcId } from '../../shared/graph';

describeReduction(vertexCoverToFeedbackArcSet, vertexCoverProblem, feedbackArcSetProblem, arbKGraph(0, 7), {
  numRuns: 200,
  maxSize: (g) => 3 * g.vertices.length + 2 * g.edges.length,
});

describe('vertex-cover-to-feedback-arc-set（手で作った例）', () => {
  test('辺の部分の有向辺を選んでも、逆算すると頂点被覆になる', () => {
    const g = { vertices: ['a', 'b', 'c'], edges: [['a', 'b'], ['b', 'c']] as [string, string][], k: 1 };
    const { instance } = vertexCoverToFeedbackArcSet.reduce(g);
    // b の出口 → c の入口、a の出口 → b の入口 の代わりに b の内側 1 本で足りる
    const cert = [arcId('b:0', 'b:1')];
    expect(feedbackArcSetProblem.verify(instance, cert)).toBe(true);
    expect(vertexCoverToFeedbackArcSet.liftCertificate(g, instance, [arcId('a:1', 'b:0')])).toEqual(['b']);
  });
});
