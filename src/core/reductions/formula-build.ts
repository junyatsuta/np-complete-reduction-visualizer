/** 論理式 → 論理式の帰着で、変換先の節を作りながら、トレース用の参照を集める道具 */
import type { ElementRef } from '../types';
import { clauseRef, literalRef, varRef } from '../shared/cnf';

export class FormulaBuilder {
  readonly clauses: number[][] = [];
  numVars: number;
  /** 変数の表示名（'x5' → 'z' など） */
  readonly labels: Record<string, string> = {};

  constructor(baseVars: number) {
    this.numVars = baseVars;
  }

  /** 新しい変数を足して番号を返す */
  newVar(label: string): number {
    this.numVars += 1;
    this.labels[`x${this.numVars}`] = label;
    return this.numVars;
  }

  /** 節を足し、その節と各リテラルの参照を返す */
  add(clause: number[]): ElementRef[] {
    this.clauses.push(clause);
    const j = this.clauses.length;
    return [clauseRef(j), ...clause.map((_, k) => literalRef(j, k + 1))];
  }
}

export const varRefs = (from: number, to: number): ElementRef[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => varRef(from + i));
