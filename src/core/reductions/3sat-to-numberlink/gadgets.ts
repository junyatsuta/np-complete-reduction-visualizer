/**
 * Adcock ほか（2015）の部品。図をそのまま写した（PDF の図の座標から読み取った）。
 *
 * マスの文字：
 *   '.' 空きマス
 *   'R' 'L' 'U' 'D' 右・左・上・下のマスと組になる数字（障害の組）
 *   'r' 'l' 'u' 'd' 2つ先のマスと組になる数字（間に空きマスが1つ）
 *   '1' '2' '3' 変数の線の数字。'2' の2つは組。'1' は左どなりの部品の '3' と組になる
 */

/** 交差の部品（Fig. 5）。24 列 × 22 行。変数の線は 6 行目（偽）か 14 行目（真）を通って左右へ、節の線は 9 列目を上下に通る */
export const CROSSOVER: readonly string[] = [
  'RLRLDRLDD.DDRLRLRLRLRLRL',
  'RLRLURLUU.UURLRLRLRLRLRL',
  'RLRLDRLDD.RLRLRLRLRLRLRL',
  'RLRLURLUU.............RL',
  'RLRLDRLDD.RLDDDDDDDRL.DD',
  'RLRLURLUU.RLUUUUUUURL.UU',
  '........................',
  'RL.DDD.RL.DD.RLDRL.DD.RL',
  'RL.UUU.RL.UU.RLURL.UU.DD',
  'RL2r.l1RL.............UU',
  'RL.DDD.DD.RL3RL.RL2RL.DD',
  'RL.UUU.UU.............UU',
  'RL.DDD.RL.DD.DDRLD.RL.DD',
  'RL.UUU.RL.UU.UURLU.RL.UU',
  '........................',
  'RLRLDRLDD.RLRLRLRLRLD.RL',
  'RLRLURLUU.RLRLRLRLRLU.DD',
  'RLRLDRLRL.............UU',
  'RLRLURLDD.DRLRLRLRLRLDRL',
  'RLRLdRLUU.URLRLRLRLRLURL',
  'RLRL.RLDD.RLRLRLRLRLRLRL',
  'RLRLuRLUU.RLRLRLRLRLRLRL',
];
export const GADGET_W = 24;
export const GADGET_H = 22;
/** 変数の線が通る行（偽・真）と、節の線が通る列 */
export const ROW_FALSE = 6;
export const ROW_TRUE = 14;
export const CLAUSE_COL = 9;

/** 交わる変数がこの値のとき節の線を通さない部品（Fig. 6）：9 列目に障害の組を1つ足す */
export function crossingGadget(block: 'true' | 'false' | null): string[] {
  const g = CROSSOVER.map((r) => r.split(''));
  // 偽をふさぐ組は Fig. 6(b) のとおり 4・5 行目。
  // 真をふさぐ組は、Fig. 6(a) の 15・16 行目だと節の線がないときも真の線が通れなくなるので、12・13 行目に置く
  const top = block === 'true' ? 12 : block === 'false' ? 4 : -1;
  if (top >= 0) {
    g[top][CLAUSE_COL] = 'D';
    g[top + 1][CLAUSE_COL] = 'U';
  }
  return g.map((r) => r.join(''));
}

/** 分かれ道の部品（Fig. 7）。9 列 × 5 行。上の (0, 2) から入り、下の (4, 2) か (4, 6) へ出る */
export const SPLIT: readonly string[] = [
  'RL.RLRLRL',
  'RL.RLRLRL',
  'RL.....RL',
  'RL.DDD.RL',
  'RL.UUU.RL',
];

/**
 * 三つ又の分かれ道（本実装で Fig. 7 を広げたもの）。13 列 × 5 行。上の (0, 2) から入り、下の (4, 2)・(4, 6)・(4, 10) のどれかへ出る。
 * 2段の分かれ道にすると、使わない2段目の空きマスが奇数個になって埋まらないので、横棒を伸ばして出口を3つにした。
 */
export const SPLIT3: readonly string[] = [
  'RL.RLRLRLRLRL',
  'RL.RLRLRLRLRL',
  'RL.........RL',
  'RL.DDD.DDD.RL',
  'RL.UUU.UUU.RL',
];
