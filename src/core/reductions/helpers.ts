import type { ElementRef, LocalizedText, Reference, TraceStep } from '../types';

export function step(
  title: LocalizedText,
  description: LocalizedText,
  source: ElementRef[],
  created: ElementRef[],
): TraceStep {
  return { title, description, source, created };
}

export const param = (id: string): ElementRef => ({ kind: 'param', id });

/** 出典（よく使うもの） */
export const REFS = {
  karp1972: {
    authors: 'Richard M. Karp',
    title: 'Reducibility Among Combinatorial Problems',
    year: 1972,
    venue: 'Complexity of Computer Computations, Plenum Press, pp. 85–103',
  },
  gareyJohnson1979: {
    authors: 'Michael R. Garey, David S. Johnson',
    title: 'Computers and Intractability: A Guide to the Theory of NP-Completeness',
    year: 1979,
    venue: 'W. H. Freeman',
  },
  sipser: {
    authors: 'Michael Sipser',
    title: 'Introduction to the Theory of Computation (3rd ed.)',
    year: 2012,
    venue: 'Cengage Learning',
  },
  clrs: {
    authors: 'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein',
    title: 'Introduction to Algorithms (3rd ed.)',
    year: 2009,
    venue: 'MIT Press',
  },
  /** 確かめたのは公開草稿（Web draft 2007-01-08）。出版版（Cambridge University Press, 2009）とは節・定義の番号が違うことがある */
  aroraBarakDraft: {
    authors: 'Sanjeev Arora, Boaz Barak',
    title: 'Computational Complexity: A Modern Approach (Web draft, 2007-01-08)',
    year: 2007,
    venue: 'https://theory.cs.princeton.edu/complexity/',
  },
  pitassi2015: {
    authors: 'Toniann Pitassi (scribe: Shuvomoy Das Gupta)',
    title: 'CS 2401 Introduction to Complexity Theory, Lecture #2',
    year: 2015,
    venue: 'University of Toronto, lecture notes',
  },
  gjs1976: {
    authors: 'Michael R. Garey, David S. Johnson, Larry Stockmeyer',
    title: 'Some simplified NP-complete graph problems',
    year: 1976,
    venue: 'Theoretical Computer Science 1(3), pp. 237–267',
  },
  gourves2021: {
    authors: 'Laurent Gourvès, Ararat Harutyunyan, Michael Lampis, Nikolaos Melissinos',
    title: 'Filling Crosswords is Very Hard',
    year: 2021,
    venue: 'arXiv:2109.11203',
  },
  holyer1981: {
    authors: 'Ian Holyer',
    title: 'The NP-Completeness of Edge-Coloring',
    year: 1981,
    venue: 'SIAM Journal on Computing 10(4), pp. 718–720',
  },
  papadimitriou1994: {
    authors: 'Christos H. Papadimitriou',
    title: 'Computational Complexity',
    year: 1994,
    venue: 'Addison-Wesley',
  },
} satisfies Record<string, Reference>;

/** 「最初の1つを詳しく、残りはまとめて」のための分割 */
export function firstAndRest<T>(xs: T[]): [T[], T[]] {
  return [xs.slice(0, 1), xs.slice(1)];
}

/** 等間隔の格子に並べたときの座標 */
export function gridSlot(index: number, perRow: number, dx: number, dy: number): { x: number; y: number } {
  return { x: (index % perRow) * dx, y: Math.floor(index / perRow) * dy };
}

/** 配置済みの点どうしの最小距離（重ならないようにずらす量の基準） */
export function minDistance(points: { x: number; y: number }[]): number {
  let best = Infinity;
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++) {
      const d = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y);
      if (d > 1e-9 && d < best) best = d;
    }
  return Number.isFinite(best) ? best : 1;
}
