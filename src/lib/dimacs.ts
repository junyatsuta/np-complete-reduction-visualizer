/** DIMACS CNF 形式の読み書き */
import type { Cnf } from '@/core/shared/cnf';

export type DimacsError =
  | { code: 'missing-header' }
  | { code: 'bad-header'; line: number }
  | { code: 'bad-token'; line: number; token: string }
  | { code: 'literal-out-of-range'; line: number; literal: number }
  | { code: 'clause-count-mismatch'; expected: number; actual: number }
  | { code: 'unterminated-clause' }
  | { code: 'too-large' };

export type DimacsResult = { ok: true; formula: Cnf } | { ok: false; error: DimacsError };

/** 入力文字列の長さの上限（巨大な貼り付けでUIを固めない） */
export const MAX_DIMACS_LENGTH = 20_000;

export function parseDimacs(text: string): DimacsResult {
  if (text.length > MAX_DIMACS_LENGTH) return { ok: false, error: { code: 'too-large' } };
  const lines = text.split(/\r?\n/);
  let numVars = -1;
  let numClauses = -1;
  const clauses: number[][] = [];
  let current: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === '' || line.startsWith('c')) continue;
    if (line.startsWith('%')) break; // SATLIB 形式の終端
    if (line.startsWith('p')) {
      const m = /^p\s+cnf\s+(\d+)\s+(\d+)$/.exec(line);
      if (!m || numVars >= 0) return { ok: false, error: { code: 'bad-header', line: i + 1 } };
      numVars = Number(m[1]);
      numClauses = Number(m[2]);
      if (numVars > 10_000 || numClauses > 100_000) return { ok: false, error: { code: 'too-large' } };
      continue;
    }
    if (numVars < 0) return { ok: false, error: { code: 'missing-header' } };
    for (const token of line.split(/\s+/)) {
      if (!/^-?\d+$/.test(token)) return { ok: false, error: { code: 'bad-token', line: i + 1, token: token.slice(0, 20) } };
      const lit = Number(token);
      if (lit === 0) {
        clauses.push(current);
        current = [];
      } else if (Math.abs(lit) > numVars) {
        return { ok: false, error: { code: 'literal-out-of-range', line: i + 1, literal: lit } };
      } else {
        current.push(lit);
      }
    }
  }
  if (numVars < 0) return { ok: false, error: { code: 'missing-header' } };
  if (current.length > 0) return { ok: false, error: { code: 'unterminated-clause' } };
  if (clauses.length !== numClauses)
    return { ok: false, error: { code: 'clause-count-mismatch', expected: numClauses, actual: clauses.length } };
  return { ok: true, formula: { numVars: Math.max(numVars, 0), clauses } };
}

export function formatDimacs(f: Cnf): string {
  return [`p cnf ${f.numVars} ${f.clauses.length}`, ...f.clauses.map((c) => `${c.join(' ')} 0`)].join('\n');
}
