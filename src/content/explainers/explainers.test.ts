import { describe, expect, it } from 'vitest';
import { PROBLEM_IDS, getProblem } from '@/core/registry';
import { refKey } from '@/core/types';
import { EXPLAINERS } from './index';

/**
 * 解説ページのアニメーションの例が正しいこと：
 * インスタンスが問題の形に合う・強調する要素が実在する・コマは「素の状態」と「解」の2つだけで、解は verify を通る。
 */
describe('problem explainers', () => {
  it('every problem has one', () => {
    expect(PROBLEM_IDS.filter((id) => !EXPLAINERS[id])).toEqual([]);
  });
  for (const id of PROBLEM_IDS) {
    const ex = EXPLAINERS[id];
    if (!ex) continue;
    it(id, () => {
      const p = getProblem(id) as unknown as {
        schema: { safeParse(x: unknown): { success: boolean; error?: unknown } };
        verify(i: unknown, c: unknown): boolean;
        refs(i: unknown): { kind: string; id: string }[];
      };
      const parsed = p.schema.safeParse(ex.instance);
      expect(parsed.success, JSON.stringify(parsed.error)).toBe(true);
      const keys = new Set(p.refs(ex.instance).map((r) => refKey(r as never)));
      expect(ex.frames.length).toBe(2);
      expect(ex.frames[0].cert, 'the first frame shows the bare instance').toBeUndefined();
      expect(ex.frames[1].verdict).toBe('yes');
      ex.frames.forEach((f, i) => {
        expect(f.text.ja.length, `frame ${i} ja`).toBeGreaterThan(0);
        expect(f.text.en.length, `frame ${i} en`).toBeGreaterThan(0);
        for (const h of f.highlight ?? []) expect(keys.has(h), `frame ${i}: unknown ref ${h}`).toBe(true);
        if (f.verdict) expect(p.verify(ex.instance, f.cert), `frame ${i} verdict`).toBe(f.verdict === 'yes');
      });
    });
  }
});
