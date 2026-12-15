/**
 * 帰着エンジンの中心となる型。
 * src/core/ 以下は純粋関数のみ（React・DOM・乱数・日時に依存しない）。
 */
import type { ZodType } from 'zod';

export type Lang = 'ja' | 'en';
export interface LocalizedText {
  ja: string;
  en: string;
}

export type ProblemId =
  | 'sat'
  | '3sat'
  | 'planar-3sat'
  | 'independent-set'
  | 'vertex-cover'
  | 'clique'
  | '3-coloring'
  | 'directed-hamiltonian-cycle'
  | 'hamiltonian-cycle'
  | 'hamiltonian-path'
  | 'subset-sum'
  | 'knapsack'
  | 'tripartite-triangle-partition'
  | 'latin-square-completion'
  | 'sudoku'
  | 'nurikabe'
  | 'heyawake'
  | '3dm'
  | '4-partition'
  | '3-partition'
  | 'tetris'
  | 'circuit-sat'
  | '0-1-integer-programming'
  | 'set-packing'
  | 'set-cover'
  | 'feedback-vertex-set'
  | 'feedback-arc-set'
  | 'chromatic-number'
  | 'clique-cover'
  | 'exact-cover'
  | 'hitting-set'
  | 'steiner-tree'
  | 'job-sequencing'
  | 'partition'
  | 'max-cut'
  | 'tsp'
  | 'longest-path'
  | 'dominating-set'
  | 'bin-packing'
  | 'multiprocessor-scheduling'
  | 'x3c'
  | 'nae-3sat'
  | '1-in-3-sat'
  | 'max-2sat'
  | 'directed-hamiltonian-path'
  | 'subgraph-isomorphism'
  | 'planar-3-coloring'
  | 'integer-programming'
  | 'edge-3-coloring'
  | 'crossword'
  | 'light-up'
  | 'minesweeper'
  | 'numberlink'
  | 'kurotto'
  | 'juosan'
  | 'numberlink-noncovering'
  | 'wataridori'
  | 'set-splitting'
  | 'degree-constrained-spanning-tree'
  | 'partition-into-triangles'
  | 'planar-positive-1-in-3-sat'
  | 'kakuro';

export type ProblemCategory = 'logic' | 'graph' | 'number' | 'set' | 'puzzle';

/** 描画の形。UIはこれを見て描画コンポーネントを選ぶ（core はUIを知らない）。 */
export type ProblemShape = 'formula' | 'graph' | 'digraph' | 'numbers' | 'grid' | 'triples' | 'tetris' | 'circuit' | 'ilp' | 'sets' | 'jobs' | 'bins' | 'crossword';

export interface Reference {
  authors: string;
  title: string;
  year: number;
  /** 掲載誌・出版社など */
  venue?: string;
  /** 該当ページ・定理番号など */
  locator?: string;
}

export interface StatEntry {
  label: LocalizedText;
  value: number | string;
}

export interface SolveOptions {
  /** 探索の手数の上限。超えたら TooLargeError */
  budget?: number;
}

export interface ProblemDef<I, C> {
  id: ProblemId;
  name: LocalizedText;
  /**
   * 最適化の形は NP 困難で、しきい値の条件を付けた判定の形が NP 完全な問題の、条件。
   * name は「base（text）」になる（`withCondition` で作る）。帰着の地図では base に ※ を付けて描く。
   */
  condition?: { base: LocalizedText; text: LocalizedText };
  category: ProblemCategory;
  shape: ProblemShape;
  /** 1行の説明（問題選択リスト用） */
  summary: LocalizedText;
  schema: ZodType<I>;
  /** 証拠（解）の検証。多項式時間。NPに属することの実体 */
  verify(instance: I, cert: C): boolean;
  /** 小規模用の総当たり。大きすぎる場合は TooLargeError を投げる。テストとデモ専用 */
  solveSmall?(instance: I, options?: SolveOptions): C | null;
  /** 表示・上限チェック用の大きさ（頂点数＋辺数など） */
  size(instance: I): number;
  /** インスタンスに含まれる要素（ハイライト対象）の一覧。決定的な順序 */
  refs(instance: I): ElementRef[];
  /** 要約表示用の統計 */
  stats(instance: I): StatEntry[];
}

export interface ReductionDef<A, CA, B, CB> {
  id: string;
  from: ProblemId;
  to: ProblemId;
  name: LocalizedText;
  /** 帰着の考え方の短い説明 */
  summary: LocalizedText;
  reduce(a: A, inputLayout?: LayoutHint): ReductionResult<B>;
  /** 変換先の解 → 元の問題の解（「逆算」表示に使う） */
  liftCertificate(a: A, b: B, cb: CB): CA;
  /** 元の問題の解 → 変換先の解（デモ・テストで使う） */
  pushCertificate?(a: A, b: B, ca: CA): CB;
  /** 大きさの増え方。UIに表示 */
  blowup: LocalizedText;
  references: Reference[];
  /** 出典のない自作の帰着、または出典にない自作の部分を含む帰着 */
  experimental?: boolean;
  /** experimental のとき、どこが自作かの説明（なければ「出典のない自作の帰着」と表示） */
  experimentalNote?: LocalizedText;
}

export interface ReductionResult<B> {
  instance: B;
  trace: TraceStep[];
  layoutHint?: LayoutHint;
}

export interface TraceStep {
  title: LocalizedText;
  description: LocalizedText;
  /** 元の問題でハイライトする要素 */
  source: ElementRef[];
  /** このステップで作られた変換先の要素 */
  created: ElementRef[];
}

export type ElementKind =
  | 'variable'
  | 'clause'
  | 'literal'
  | 'vertex'
  | 'edge'
  | 'item'
  | 'cell'
  /** k や目標値などの数値パラメータ */
  | 'param';

export interface ElementRef {
  kind: ElementKind;
  /** 決定的に生成すること（例：'c3', 'c3:l1', 'x2'） */
  id: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface LayoutGroup {
  id: string;
  label: string;
  /** どれかが表示されたら枠も出す。rect がなければ、これらを囲む枠にする */
  members: string[];
  /** 枠の位置（座標単位）。指定がなければ members から決める */
  rect?: { x0: number; y0: number; x1: number; y1: number };
}

/** 辺を描く線分（座標単位）。open は to の側が頂点で終わらない短い線（トーラスの折り返しなど） */
export interface LayoutSegment {
  from: Point;
  to: Point;
  open?: boolean;
  /** この要素（refKey）が表示されているときだけ描く */
  visibleWith?: string;
}

/** 同じ頂点を、別の場所にも描く（貼り合わせた頂点を、それぞれの部品の中に描くときなど） */
export interface LayoutGhost {
  vertex: string;
  at: Point;
  /** この要素（refKey）が表示されているときだけ描く */
  visibleWith?: string;
}

/** 帰着側が出す描画のヒント */
export type LayoutHint =
  | {
      type: 'positions';
      /** 頂点ID → 座標（単位は任意。描画側で拡大縮小する） */
      positions: Record<string, Point>;
      /** 頂点ID → 表示ラベル（省略時はID） */
      labels?: Record<string, string>;
      /** ガジェットのまとまり（枠で囲んで表示） */
      groups?: LayoutGroup[];
      /** 辺ID → 曲げる量（座標単位。進行方向の右が正）。他の辺と重なる辺を迂回させる */
      bends?: Record<string, number>;
      /** 辺ID → 線分。指定した辺は、頂点を結ぶ1本の線の代わりにこれらを描く */
      segments?: Record<string, LayoutSegment[]>;
      /** 頂点を、本来の位置のほかにも描く */
      ghosts?: LayoutGhost[];
    }
  | {
      /** 論理式の変数の表示名（変数ID 'x5' → 'x2' や 'α' など）。平面3-SATの図で使う */
      type: 'labels';
      labels: Record<string, string>;
    }
  | {
      /** テトリスの盤面の列のまとまり（バケツ・錠）と、駒の列のまとまり（数ごと）。範囲は [from, to) */
      type: 'tetris';
      columnGroups: { label: string; from: number; to: number }[];
      pieceGroups: { label: string; from: number; to: number }[];
    }
  | {
      type: 'table';
      columnLabels: string[];
      /** 各数値を columnLabels の桁に分けて表示する（基数） */
      base: number;
      /** 各行のラベル（item ID → 表示名） */
      rowLabels?: Record<string, string>;
    };

export const refKey = (r: ElementRef): string => `${r.kind}:${r.id}`;
