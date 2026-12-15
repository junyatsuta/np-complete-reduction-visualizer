/**
 * 描画と求解の上限。入力の上限は問題ごとに src/lib/inputs.ts で決める（AGENTS.md 5.5）。
 */

/** これを超える問題は「要約表示」にする（reduction-visualization スキル） */
export const RENDER_LIMITS = {
  /** 3-SAT → 辺の3彩色（変数3・節2）の最大 420 頂点が入るように */
  maxVertices: 440,
  maxEdges: 1500,
  maxItems: 120,
  /** マス目の問題のマスの数（16×16 = 256 まで描く） */
  maxCells: 400,
  /** ぬりかべの盤面のマスの数（canvas で描く。平面3-SAT 変数3・節3で最大 4 万ほど） */
  maxBoardCells: 150_000,
  /** カックロの白マスの数（盤面は斜めに置いた部品なので、ほとんどが黒マス。平面・正の 1-in-3 SAT 節2つで 1.5 万ほど） */
  maxKakuroWhite: 30_000,
  /** 「それでも描画する」で許す上限 */
  hardMaxElements: 6000,
} as const;

/** 逆算表示で変換先を直接解くときの探索手数 */
export const SOLVE_BUDGET = 150_000;
