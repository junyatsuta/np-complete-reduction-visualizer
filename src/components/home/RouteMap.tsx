import type { ProblemId } from '@/core/types';
import { REDUCTIONS, getProblem, type AnyReduction } from '@/core/registry';
import { NOT_YET_FROM_SAT } from '@/core/graph';
import { i18nFor, type Lang } from '@/i18n';
import { RouteMapHover } from './RouteMapHover';

/** 帰着グラフの図（トップページ用）。位置は手で決める */
const POS: Record<ProblemId, [number, number]> = {
  sat: [0, 4.4],
  '3sat': [1, 4.4],
  'circuit-sat': [1, 2.2],
  '0-1-integer-programming': [1, 3.3],
  clique: [2, 0],
  'independent-set': [2, 1.1],
  '3-coloring': [2, 2.2],
  'chromatic-number': [2, 4.4],
  'tripartite-triangle-partition': [2, 12],
  'planar-3sat': [2, 13.1],
  heyawake: [2, 14.2],
  'set-packing': [3, 0],
  'vertex-cover': [3, 1.1],
  'clique-cover': [3, 4.4],
  'exact-cover': [3, 5.5],
  'latin-square-completion': [3, 12],
  nurikabe: [3, 13.1],
  'set-cover': [4, 0],
  'feedback-vertex-set': [4, 1.1],
  'feedback-arc-set': [4, 2.2],
  'directed-hamiltonian-cycle': [4, 3.3],
  'hitting-set': [4, 5.5],
  'steiner-tree': [4, 6.6],
  'subset-sum': [4, 7.7],
  '3dm': [4, 10.9],
  sudoku: [4, 12],
  'hamiltonian-cycle': [5, 3.3],
  knapsack: [5, 7.7],
  partition: [5, 8.8],
  'job-sequencing': [5, 9.9],
  '4-partition': [5, 10.9],
  'hamiltonian-path': [6, 3.3],
  'max-cut': [6, 8.8],
  '3-partition': [6, 10.9],
  tetris: [7, 10.9],
  // 教科書・論文のそのほかの帰着。ほかの矢印と重ならない行に置く
  'directed-hamiltonian-path': [5, -2.2],
  'dominating-set': [4, -1.1],
  tsp: [6, 2.2],
  'longest-path': [7, 3.3],
  'multiprocessor-scheduling': [6, 7.7],
  'bin-packing': [6, 9.9],
  x3c: [5, 12],
  'nae-3sat': [2, 15.3],
  '1-in-3-sat': [2, 16.4],
  'max-2sat': [2, 17.5],
  'subgraph-isomorphism': [3, -1.1],
  'planar-3-coloring': [3, 2.2],
  'integer-programming': [2, 3.3],
  'edge-3-coloring': [2, 18.6],
  crossword: [3, 3.3],
  'light-up': [3, 14.2],
  minesweeper: [3, 15.3],
  numberlink: [2, 19.7],
  kurotto: [3, 16.4],
  juosan: [3, 17.5],
  'numberlink-noncovering': [3, 18.6],
  wataridori: [4, 18.6],
  'set-splitting': [3, 19.7],
  'degree-constrained-spanning-tree': [7, 4.4],
  'partition-into-triangles': [6, 12],
  'planar-positive-1-in-3-sat': [3, 20.8],
  kakuro: [4, 20.8],
};

/**
 * 横の線を、目標の行ではなくこの行で走らせる矢印（途中の箱を避けるため）。
 * 行の値は箱の上端を基準にするので、箱（高さ約 0.58 行）とぶつからない値を選ぶ（例：行 r の箱の下なら r + 0.63 以上）。
 * 変換元 → この行 → 変換先の列の手前で目標の行へ、と曲がる
 */
const VIA_ROW: Record<string, number> = {
  '3sat-to-vertex-cover': 3.98,
  '3sat-to-directed-hamiltonian-cycle': 4.14,
  'nae-3sat-to-max-cut': 8.51,
  'vertex-cover-to-hamiltonian-cycle': 2.92,
};

const MAX_ROW = Math.max(...Object.values(POS).map(([, y]) => y));
const MIN_ROW = Math.min(...Object.values(POS).map(([, y]) => y));
const MAX_COL = Math.max(...Object.values(POS).map(([x]) => x));

const CW = 232; // 列の間隔。矢印が主役なので、問題の箱より矢印の区間を広く取る
const RH = 74;
const W = 150;
const H = 44;
const PAD = 10;
const PAD_TOP = 14;
/** 枝分かれする縦の線の位置（変換元の箱の右端から） */
const TRUNK = 22;
const CORNER = 10;
/** ▶ の中心から変換先の箱までの距離 */
const BADGE_GAP = 34;
/** 同じ箱に入る矢印どうしの、到着の高さの差（本数が多いときは箱に収まるよう詰める） */
const ARRIVAL_GAP = 20;
/** ▶ の丸の半径 */
const BADGE_R = 11;
/** 箱の中の文字の大きさ（長い名前は2行に折り返し、それでも入らなければ小さくする） */
const LABEL_SIZE = 15;
/**
 * 地図を縮めて表示するときの下限（SVG の座標 1 に対する画面の px）。
 * これより狭い画面では縮めずに横にスクロールさせ、文字と ▶ を小さくしすぎない
 */
const MIN_SCALE = 0.74;

/** 文字列の幅の目安（文字の大きさ 1 あたり）。全角は 1、半角は 0.58 */
function textWidth(t: string): number {
  let w = 0;
  for (const ch of t) w += ch.charCodeAt(0) > 0x2e7f ? 1 : /[A-Z]/.test(ch) ? 0.72 : 0.6;
  return w;
}

/** 文字の種類（カタカナと漢字の境目で折り返すため） */
function script(ch: string): 'kana' | 'kanji' | 'other' {
  if (/[\u30a0-\u30ff]/.test(ch)) return 'kana';
  if (/[\u4e00-\u9fff]/.test(ch)) return 'kanji';
  return 'other';
}

/** 箱のラベルを1行か2行に分ける。英語は真ん中に近い空白で、日本語は「の」「・」などの後ろか真ん中で切る */
export function splitLabel(label: string, maxWidth: number): string[] {
  if (textWidth(label) <= maxWidth) return [label];
  const chars = [...label];
  const candidates: number[] = [];
  chars.forEach((ch, i) => {
    if (i === 0 || i === chars.length - 1) return;
    if (ch === ' ') candidates.push(i);
    else if (/[の・]/.test(ch)) candidates.push(i + 1);
    else if (/[（(]/.test(ch)) candidates.push(i);
    else if (script(chars[i - 1]) !== script(ch) && script(ch) !== 'other' && script(chars[i - 1]) !== 'other') candidates.push(i);
  });
  const hasSpace = chars.includes(' ');
  const pool = candidates.length > 0 ? candidates : hasSpace ? [] : chars.map((_, i) => i).slice(1);
  if (pool.length === 0) return [label];
  const total = textWidth(label);
  let best = pool[0];
  let bestDiff = Infinity;
  for (const i of pool) {
    const diff = Math.abs(textWidth(chars.slice(0, i).join('')) - total / 2);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  }
  return [chars.slice(0, best).join('').trim(), chars.slice(best).join('').trim()];
}

type Pt = { x: number; y: number };

export function RouteMap({ lang }: { lang: Lang }) {
  const { dict, loc, href } = i18nFor(lang);
  const rowY = (row: number) => (row - MIN_ROW) * RH + PAD_TOP;
  const xy = (id: ProblemId) => ({
    x: POS[id][0] * CW + PAD,
    y: rowY(POS[id][1]),
  });
  const width = MAX_COL * CW + W + PAD * 2;
  const height = (MAX_ROW - MIN_ROW) * RH + H + PAD_TOP + PAD;

  // 同じ問題に横から入る矢印が2本以上あるときは、到着の高さをずらし、遠くから来る矢印の ▶ は線の途中に置く
  const incoming = new Map<ProblemId, AnyReduction[]>();
  for (const r of REDUCTIONS) {
    if (POS[r.from][0] >= POS[r.to][0]) continue;
    incoming.set(r.to, [...(incoming.get(r.to) ?? []), r]);
  }
  for (const rs of incoming.values()) rs.sort((p, q) => POS[p.from][1] - POS[q.from][1] || POS[q.from][0] - POS[p.from][0]);

  const edges = REDUCTIONS.map((r) => {
    const a = xy(r.from);
    const b = xy(r.to);
    let d: string;
    let badge: Pt;
    if (a.x > b.x) {
      // 右から左へ戻る矢印（頂点被覆 → 独立集合 など）。箱の下寄りから出て、変換先の箱の右側へ曲線で入る
      const p0 = { x: a.x, y: a.y + H / 2 + 9 };
      const p3 = { x: b.x + W + 3, y: b.y + H / 2 + 9 };
      const mx = (p0.x + p3.x) / 2;
      d = `M${p0.x} ${p0.y}C${mx} ${p0.y} ${mx} ${p3.y} ${p3.x} ${p3.y}`;
      badge = { x: mx, y: (p0.y + p3.y) / 2 };
    } else if (a.x === b.x) {
      // 同じ列（クリーク ⇄ 独立集合）は左右にずらした縦の矢印
      const dx = r.from === 'clique' ? W * 0.3 : W * 0.7;
      const [y1, y2] = a.y < b.y ? [a.y + H, b.y - 2] : [a.y, b.y + H + 2];
      d = `M${a.x + dx} ${y1}L${a.x + dx} ${y2}`;
      badge = { x: a.x + dx, y: (y1 + y2) / 2 };
    } else {
      // 横 → 縦 → 横の線。▶ は変換先の箱のすぐ手前に置き、どの問題へ向かう矢印かが一目でわかるようにする
      const peers = incoming.get(r.to) ?? [r];
      const slot = peers.indexOf(r);
      const p0 = { x: a.x + W, y: a.y + H / 2 };
      const gap = peers.length > 1 ? Math.min(ARRIVAL_GAP, (H - 10) / (peers.length - 1)) : 0;
      const p3 = {
        x: b.x - 3,
        y: b.y + H / 2 + (slot - (peers.length - 1) / 2) * gap,
      };
      const xm = p0.x + TRUNK;
      const dy = p3.y - p0.y;
      const via = VIA_ROW[r.id];
      if (via !== undefined) {
        // 変換元 → 縦 → 指定の行を横 → 変換先の列の手前で縦 → 変換先
        const yv = rowY(via);
        const xn = b.x - TRUNK;
        const s1 = Math.sign(yv - p0.y);
        const s2 = Math.sign(p3.y - yv);
        const rr = CORNER;
        d = `M${p0.x} ${p0.y}H${xm - rr}Q${xm} ${p0.y} ${xm} ${p0.y + s1 * rr}V${yv - s1 * rr}Q${xm} ${yv} ${xm + rr} ${yv}H${xn - rr}Q${xn} ${yv} ${xn} ${yv + s2 * rr}V${p3.y - s2 * rr}Q${xn} ${p3.y} ${xn + rr} ${p3.y}H${p3.x}`;
      } else if (Math.abs(dy) < 1) d = `M${p0.x} ${p0.y}H${p3.x}`;
      else {
        const sg = Math.sign(dy);
        const rr = Math.min(CORNER, Math.abs(dy) / 2);
        d = `M${p0.x} ${p0.y}H${xm - rr}Q${xm} ${p0.y} ${xm} ${p0.y + sg * rr}V${p3.y - sg * rr}Q${xm} ${p3.y} ${xm + rr} ${p3.y}H${p3.x}`;
      }
      // ほかの矢印より遠くから来るものは、▶ を横の区間の真ん中に置いて、手前の ▶ と重ならないようにする
      const farther = peers.some((q) => q !== r && POS[q.from][0] > POS[r.from][0]);
      badge = via !== undefined ? { x: (xm + b.x - TRUNK) / 2, y: rowY(via) } : farther ? { x: (xm + p3.x) / 2, y: p3.y } : { x: p3.x - BADGE_GAP, y: p3.y };
    }
    const label = `${loc(getProblem(r.from).name)} → ${loc(getProblem(r.to).name)}`;
    return { r, d, badge, label };
  });

  // 箱に書く短い名前：括弧書きを省く。省くと名前がぶつかる問題は省かない
  const stripped = new Map((Object.keys(POS) as ProblemId[]).map((id) => [id, loc(getProblem(id).name).replace(/[（(].*[）)]/, '').trim()]));
  const shortNames = new Map([...stripped].map(([id, n]) => [id, [...stripped.values()].filter((m) => m === n).length > 1 ? loc(getProblem(id).name) : n]));

  // ポンチ絵のカードに添える名前
  const names: Partial<Record<ProblemId, string>> = Object.fromEntries((Object.keys(POS) as ProblemId[]).map((id) => [id, loc(getProblem(id).name)]));

  return (
    <figure>
      {/* 凡例：矢印が帰着で、選ぶと変換が見られることを、図より先に伝える */}
      <figcaption className="flex flex-wrap items-center gap-x-6 gap-y-2 pb-2 text-sm">
        <span className="inline-flex items-center gap-2 font-semibold">
          <svg width="58" height="20" viewBox="0 0 58 20" aria-hidden="true" className="shrink-0">
            <path d="M2 10H52" stroke="var(--accent)" strokeWidth={2.4} markerEnd="url(#rm-arrow-legend)" />
            <defs>
              <marker id="rm-arrow-legend" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                <path d="M0 0L10 5L0 10z" fill="var(--accent)" />
              </marker>
            </defs>
            <circle cx="30" cy="10" r="8" fill="var(--accent)" />
            <path d="M27.5 6.5L34 10L27.5 13.5z" fill="var(--accent-ink)" />
          </svg>
          {dict.home.mapLegendArrow}
        </span>
        <span className="inline-flex items-center gap-2 text-muted">
          <span aria-hidden="true" className="font-semibold text-ink">
            ※
          </span>
          {dict.home.mapLegendCondition}
        </span>
      </figcaption>
      <RouteMapHover names={names} minWidth={Math.round(width * MIN_SCALE)}>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="group" aria-label={dict.home.mapTitle}>
          <defs>
            <marker id="rm-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="var(--accent)" />
            </marker>
          </defs>
          {/* 問題の箱（控えめに）。矢印をこのあとに描いて、上に重ねる */}
          {(Object.keys(POS) as ProblemId[]).map((id) => {
            const { x, y } = xy(id);
            const def = getProblem(id);
            // 条件付きの判定の形で NP 完全な問題は、短い名前に ※ を付ける（条件は凡例とホバーのカードで示す）
            // 括弧書きは省くが、省くとほかの問題と同じ名前になるもの（ナンバーリンクの埋めない版など）は残す
            const label = def.condition ? `${loc(def.condition.base)}※` : (shortNames.get(id) ?? loc(def.name));
            const start = id === 'sat';
            const lines = splitLabel(label, (W - 18) / LABEL_SIZE);
            const size = Math.min(LABEL_SIZE, ...lines.map((l) => (W - 16) / textWidth(l)));
            const lh = size * 1.15;
            return (
              <a key={id} href={href(`/problems/${id}`)} className="rm-node" data-node={id} aria-label={dict.home.mapNodeLabel.replace('{name}', loc(getProblem(id).name))}>
                <rect
                  x={x}
                  y={y}
                  width={W}
                  height={H}
                  rx={2}
                  fill={start ? 'var(--accent-soft)' : 'var(--surface)'}
                  stroke={start ? 'var(--accent)' : 'var(--line-strong)'}
                  className="rm-box"
                />
                <text textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={600} fill="var(--ink)">
                  {lines.map((l, i) => (
                    <tspan key={l} x={x + W / 2} y={y + H / 2 + (i - (lines.length - 1) / 2) * lh}>
                      {l}
                    </tspan>
                  ))}
                </text>
              </a>
            );
          })}
          {/* SAT からの帰着が未実装の問題へは、3-SAT から点線を引く（文献ではつながっている） */}
          {NOT_YET_FROM_SAT.filter((id) => !REDUCTIONS.some((r) => r.to === id)).map((id) => {
            const a = xy('3sat');
            const b = xy(id);
            const x1 = a.x + W / 2;
            const y1 = a.y + H;
            const x2 = b.x - 3;
            const y2 = b.y + H / 2;
            return (
              <g key={`pending-${id}`}>
                <path
                  d={`M${x1} ${y1}V${y2 - 10}Q${x1} ${y2} ${x1 + 10} ${y2}H${x2}`}
                  fill="none"
                  stroke="var(--edge)"
                  strokeWidth={1.4}
                  strokeDasharray="5 4"
                  markerEnd="url(#rm-arrow)"
                />
                <text x={x1 + 8} y={(y1 + y2) / 2} fontSize={14} fill="var(--muted)" dominantBaseline="central">
                  {dict.home.pending}
                </text>
              </g>
            );
          })}
          {/* 矢印＝帰着。線・▶・吹き出しのどこを選んでも、その帰着のページへ移動する */}
          {edges.map(({ r, d }) => (
            <a key={r.id} href={href(`/reductions/${r.id}`)} className="rm-edge" data-edge={r.id} data-from={r.from} data-to={r.to} tabIndex={-1} aria-hidden="true">
              <path d={d} fill="none" stroke="transparent" strokeWidth={16} />
              <path d={d} fill="none" stroke="var(--accent)" strokeWidth={2.4} markerEnd="url(#rm-arrow)" className="rm-line" />
            </a>
          ))}
          {/* ▶ と吹き出しは、どの線よりも上に描く（キーボードではここにフォーカスが来る） */}
          {edges.map(({ r, badge, label }) => {
            const text = dict.home.mapEdgeLabel.replace('{name}', label);
            return (
              <a key={r.id} href={href(`/reductions/${r.id}`)} className="rm-edge rm-badge" data-edge={r.id} data-from={r.from} data-to={r.to} aria-label={text}>
                <circle cx={badge.x} cy={badge.y} r={BADGE_R + 7} fill="transparent" />
                <circle cx={badge.x} cy={badge.y} r={BADGE_R} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2.4} className="rm-dot" />
                <path d={`M${badge.x - 3.4} ${badge.y - 5}L${badge.x + 5.6} ${badge.y}L${badge.x - 3.4} ${badge.y + 5}z`} fill="var(--accent-ink)" />
              </a>
            );
          })}
        </svg>
      </RouteMapHover>
    </figure>
  );
}
