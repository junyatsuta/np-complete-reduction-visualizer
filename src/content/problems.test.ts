import { describe, expect, it } from 'vitest';
import { PROBLEM_IDS } from '@/core/registry';
import { PROBLEM_ARTICLES } from './problems';
import { PROBLEM_ARTICLES_EN } from './problems.en';

const JA_CHARS = /[぀-ヿ一-鿿]/;

describe('問題の解説', () => {
  it('すべての問題に日本語と英語の解説がある', () => {
    for (const id of PROBLEM_IDS) {
      expect(PROBLEM_ARTICLES[id], id).toBeDefined();
      expect(PROBLEM_ARTICLES_EN[id], id).toBeDefined();
    }
    expect(Object.keys(PROBLEM_ARTICLES_EN).sort()).toEqual(Object.keys(PROBLEM_ARTICLES).sort());
  });

  it('英語の解説に日本語の文字が混ざっていない', () => {
    for (const [id, a] of Object.entries(PROBLEM_ARTICLES_EN)) {
      const text = [a.description, ...a.definition, ...a.example, a.whyNp, ...a.hardness].join('\n');
      expect(JA_CHARS.test(text), id).toBe(false);
    }
  });
});
