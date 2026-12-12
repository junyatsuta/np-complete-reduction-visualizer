/** solveSmall などが扱える大きさを超えたときに投げる */
export class TooLargeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TooLargeError';
  }
}

/** 探索の手数に上限を設けるためのカウンタ */
export function makeBudget(limit: number, what: string): () => void {
  let used = 0;
  return () => {
    used += 1;
    if (used > limit) throw new TooLargeError(`${what}: search budget exceeded`);
  };
}
