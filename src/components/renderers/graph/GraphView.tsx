'use client';

import { memo, useMemo } from 'react';
import type { LayoutGhost, LayoutSegment, Point } from '@/core/types';
import { arcId, edgeId, type Edge } from '@/core/shared/graph';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { emphasisOf, isVisible, type Emphasis, type RendererProps } from '../types';
import { useZoomPan, type ViewBox } from './useZoomPan';
import { ParamChip } from '../ParamChip';

/** グラフ系の問題のインスタンス（無向・有向・k 付きをまとめて扱う） */
export interface GraphLike {
  vertices: string[];
  edges?: Edge[];
  arcs?: Edge[];
  k?: number | bigint;
  /** 辺の重み（辺ID → 重み）。シュタイナー木・最大カット */
  weights?: Record<string, number | bigint>;
  /** 必ず含める頂点（シュタイナー木の端点）。四角で描く */
  terminals?: string[];
}

/** 解の重ね方 */
export type GraphOverlay =
  | { kind: 'vertex-set'; ids: ReadonlySet<string> }
  | { kind: 'coloring'; colors: Readonly<Record<string, number>>; numbered?: boolean }
  | { kind: 'edge-set'; ids: ReadonlySet<string> }
  | { kind: 'edge-coloring'; colors: Readonly<Record<string, number>> }
  | { kind: 'cut'; side: ReadonlySet<string> }
  | { kind: 'tour'; order: readonly string[]; closed: boolean }
  | { kind: 'triangles'; triangles: readonly (readonly string[])[] };

const UNIT = 44; // レイアウト1単位あたりのSVG座標
const R = 12; // 頂点の半径
const R_DOT = 5.5; // ラベルのない頂点の半径
const MIN_W = 440;
const MIN_H = 320;

const COLOR_VARS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c7)'];
/** 色だけに頼らないよう、彩色は線種も変える（4色以上の問題では色の番号も添える） */
const COLOR_DASH = ['none', '5 3', '1.5 2.5', 'none', '5 3', '1.5 2.5', 'none'];

function circleLayout(vertices: string[]): Record<string, Point> {
  const n = vertices.length;
  const r = Math.max(1.5, n / 5);
  return Object.fromEntries(
    vertices.map((v, i) => [v, { x: r * Math.cos((2 * Math.PI * i) / n - Math.PI / 2), y: r * Math.sin((2 * Math.PI * i) / n - Math.PI / 2) }]),
  );
}

export function overlayFor(problem: string, cert: unknown): GraphOverlay | undefined {
  if (cert === undefined || cert === null) return undefined;
  switch (problem) {
    case 'independent-set':
    case 'vertex-cover':
    case 'clique':
    case 'feedback-vertex-set':
    case 'dominating-set':
      return Array.isArray(cert) ? { kind: 'vertex-set', ids: new Set(cert as string[]) } : undefined;
    case '3-coloring':
    case 'planar-3-coloring':
      return typeof cert === 'object' ? { kind: 'coloring', colors: cert as Record<string, number> } : undefined;
    case 'chromatic-number':
    case 'clique-cover':
      return typeof cert === 'object' ? { kind: 'coloring', colors: cert as Record<string, number>, numbered: true } : undefined;
    case 'feedback-arc-set':
    case 'steiner-tree':
    case 'degree-constrained-spanning-tree':
      return Array.isArray(cert) ? { kind: 'edge-set', ids: new Set(cert as string[]) } : undefined;
    case 'edge-3-coloring':
      return typeof cert === 'object' && !Array.isArray(cert) ? { kind: 'edge-coloring', colors: cert as Record<string, number> } : undefined;
    case 'max-cut':
      return Array.isArray(cert) ? { kind: 'cut', side: new Set(cert as string[]) } : undefined;
    case 'directed-hamiltonian-cycle':
    case 'hamiltonian-cycle':
    case 'tsp':
      return Array.isArray(cert) ? { kind: 'tour', order: cert as string[], closed: true } : undefined;
    case 'hamiltonian-path':
    case 'directed-hamiltonian-path':
    case 'longest-path':
      return Array.isArray(cert) ? { kind: 'tour', order: cert as string[], closed: false } : undefined;
    case 'subgraph-isomorphism': {
      // H の頂点と、対応する G の頂点に同じ番号の色を付ける
      if (typeof cert !== 'object' || Array.isArray(cert)) return undefined;
      const colors: Record<string, number> = {};
      Object.entries(cert as Record<string, string>).forEach(([p, t], i) => {
        colors[p] = i;
        colors[t] = i;
      });
      return { kind: 'coloring', colors, numbered: true };
    }
    case 'tripartite-triangle-partition':
    case 'partition-into-triangles':
      return Array.isArray(cert) ? { kind: 'triangles', triangles: cert as string[][] } : undefined;
    default:
      return undefined;
  }
}

function GraphViewImpl({ problem, instance, layout, view, cert, title }: RendererProps<GraphLike>) {
  const { dict } = useI18n();
  const directed = instance.arcs !== undefined;
  const links = useMemo(() => instance.arcs ?? instance.edges ?? [], [instance]);
  const overlay = overlayFor(problem, cert);

  const { pos, bends, labels, groups, segments, ghosts } = useMemo(() => {
    const raw = layout?.type === 'positions' ? layout.positions : circleLayout(instance.vertices);
    const pos = new Map<string, Point>();
    for (const v of instance.vertices) {
      const p = raw[v] ?? { x: 0, y: 0 };
      pos.set(v, { x: p.x * UNIT, y: p.y * UNIT });
    }
    const scale = (p: Point): Point => ({ x: p.x * UNIT, y: p.y * UNIT });
    const segs: Record<string, LayoutSegment[]> = {};
    const rawSegs = layout?.type === 'positions' ? (layout.segments ?? {}) : {};
    for (const [id, list] of Object.entries(rawSegs)) segs[id] = list.map((g) => ({ ...g, from: scale(g.from), to: scale(g.to) }));
    const ghosts: LayoutGhost[] = layout?.type === 'positions' ? (layout.ghosts ?? []).map((g) => ({ ...g, at: scale(g.at) })) : [];
    return {
      pos,
      segments: segs,
      ghosts,
      bends: layout?.type === 'positions' ? (layout.bends ?? {}) : {},
      labels: layout?.type === 'positions' ? layout.labels : undefined,
      groups: layout?.type === 'positions' ? (layout.groups ?? []) : [],
    };
  }, [instance.vertices, layout]);

  const fit = useMemo<ViewBox>(() => {
    const xs = [...pos.values()].map((p) => p.x);
    const ys = [...pos.values()].map((p) => p.y);
    for (const g of ghosts) {
      xs.push(g.at.x);
      ys.push(g.at.y);
    }
    for (const g of groups)
      if (g.rect) {
        xs.push(g.rect.x0 * UNIT, g.rect.x1 * UNIT);
        ys.push(g.rect.y0 * UNIT, g.rect.y1 * UNIT);
      }
    // 曲げた辺の頂上（2次ベジェ曲線の中点＝制御点までの半分）も範囲に含める
    for (const [u, v] of links) {
      const b = bends[directed ? arcId(u, v) : edgeId(u, v)];
      const a = pos.get(u);
      const c = pos.get(v);
      if (!b || !a || !c) continue;
      const len = Math.hypot(c.x - a.x, c.y - a.y) || 1;
      const ux = (c.x - a.x) / len;
      const uy = (c.y - a.y) / len;
      xs.push((a.x + c.x) / 2 - (uy * b * UNIT) / 2);
      ys.push((a.y + c.y) / 2 + (ux * b * UNIT) / 2);
    }
    const pad = R * 3.2;
    const toolbar = 34; // 右上のボタンと k の表示に重ならないよう上を空ける
    const x0 = Math.min(...xs) - pad;
    const y0 = Math.min(...ys) - pad - toolbar;
    const x1 = Math.max(...xs) + pad;
    const y1 = Math.max(...ys) + pad;
    // 小さいグラフが拡大されすぎないよう、最小の大きさを決めて中央に置く
    const w = Math.max(x1 - x0, MIN_W);
    const h = Math.max(y1 - y0, MIN_H);
    return { x: (x0 + x1) / 2 - w / 2, y: y0 - (h - (y1 - y0)) / 2, w, h };
  }, [pos, links, bends, directed, ghosts, groups]);
  const zp = useZoomPan(fit);

  const tourEdges = useMemo(() => {
    if (overlay?.kind === 'edge-set') return new Set(overlay.ids);
    if (overlay?.kind === 'cut') {
      const s = new Set<string>();
      for (const [u, v] of links) if (overlay.side.has(u) !== overlay.side.has(v)) s.add(directed ? arcId(u, v) : edgeId(u, v));
      return s;
    }
    if (overlay?.kind !== 'tour') return new Set<string>();
    const s = new Set<string>();
    const o = overlay.order;
    for (let i = 0; i < o.length; i++) {
      if (!overlay.closed && i === o.length - 1) break;
      const a = o[i];
      const b = o[(i + 1) % o.length];
      if (directed) s.add(arcId(a, b));
      else s.add(edgeId(a, b)).add(edgeId(b, a));
    }
    return s;
  }, [overlay, directed, links]);
  const solLinks = overlay?.kind === 'tour' || overlay?.kind === 'edge-set' || overlay?.kind === 'cut';
  const edgeColors = overlay?.kind === 'edge-coloring' ? overlay.colors : undefined;
  const terminals = useMemo(() => new Set(instance.terminals ?? []), [instance.terminals]);
  const weights = instance.weights;

  // 解の三角形を描く位置。頂点が複数の場所に描かれているときは、いちばん小さくまとまる組を選ぶ
  const lattice = ghosts.length > 0 || Object.keys(segments).length > 0;
  const trianglePolys = useMemo(() => {
    if (overlay?.kind !== 'triangles') return [];
    const spots = new Map<string, Point[]>();
    for (const [v, p] of pos) spots.set(v, [p]);
    for (const g of ghosts) spots.get(g.vertex)?.push(g.at);
    const out: Point[][] = [];
    for (const t of overlay.triangles) {
      const [a, b, c] = t.map((v) => spots.get(v) ?? []);
      let best: Point[] | null = null;
      let bestLen = Infinity;
      for (const pa of a)
        for (const pb of b)
          for (const pc of c) {
            const sides = [Math.hypot(pa.x - pb.x, pa.y - pb.y), Math.hypot(pb.x - pc.x, pb.y - pc.y), Math.hypot(pa.x - pc.x, pa.y - pc.y)];
            const len = sides[0] + sides[1] + sides[2];
            // 格子の図では、端で折り返す三角形（辺が長くなる）は描かない
            if (lattice && Math.max(...sides) > 1.6 * UNIT) continue;
            if (len < bestLen) {
              bestLen = len;
              best = [pa, pb, pc];
            }
          }
      if (best) out.push(best);
    }
    return out;
  }, [overlay, pos, ghosts, lattice]);

  const linkSet = useMemo(() => new Set(links.map(([u, v]) => `${u}\u0000${v}`)), [links]);
  const hasLabel = (v: string) => (labels ? (labels[v] ?? v) !== '' : true);
  const labelOf = (v: string) => (labels ? (labels[v] ?? v) : v);
  const radius = (v: string) => (hasLabel(v) ? (labelOf(v).length > 2 ? R + 3 : R) : R_DOT);
  const markerId = `arrow-${problem}`;

  return (
    <div className="relative h-full w-full">
      <svg
        ref={zp.svgRef}
        role="img"
        aria-label={title}
        viewBox={zp.viewBox}
        preserveAspectRatio="xMidYMid meet"
        className="h-full w-full touch-none select-none cursor-grab active:cursor-grabbing"
        {...zp.handlers}
      >
        <title>{title}</title>
        {directed && (
          <defs>
            {(['edge', 'src', 'fresh', 'sol'] as const).map((k) => (
              <marker key={k} id={`${markerId}-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0L10 5L0 10z" fill={k === 'edge' ? 'var(--edge)' : k === 'src' ? 'var(--hl-src)' : k === 'fresh' ? 'var(--hl-new)' : 'var(--sol)'} />
              </marker>
            ))}
          </defs>
        )}

        {groups.map((g) => {
          const members = g.members.filter((m) => pos.has(m) && isVisible(view, `vertex:${m}`));
          if (members.length === 0) return null;
          const ps = members.map((m) => pos.get(m) as Point);
          const x0 = g.rect ? g.rect.x0 * UNIT : Math.min(...ps.map((p) => p.x)) - R * 1.7;
          const y0 = g.rect ? g.rect.y0 * UNIT : Math.min(...ps.map((p) => p.y)) - R * 1.7;
          const x1 = g.rect ? g.rect.x1 * UNIT : Math.max(...ps.map((p) => p.x)) + R * 1.7;
          const y1 = g.rect ? g.rect.y1 * UNIT : Math.max(...ps.map((p) => p.y)) + R * 1.7;
          return (
            <g key={g.id} aria-hidden="true">
              <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={10} fill="var(--surface-2)" stroke="var(--line)" strokeWidth={1} opacity={0.75} />
              <text x={x0 + 6} y={y0 - 5} fontSize={g.rect ? 17 : 10.5} fill="var(--muted)" fontWeight={600}>
                {g.label}
              </text>
            </g>
          );
        })}

        {trianglePolys.length > 0 && (
          <g aria-hidden="true">
            {trianglePolys.map((ps, i) => (
              <polygon
                key={i}
                points={ps.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="var(--sol-soft)"
                stroke="var(--sol)"
                strokeWidth={lattice ? 1.2 : 2.2}
                strokeLinejoin="round"
                opacity={0.9}
              />
            ))}
          </g>
        )}

        <g>
          {links.map(([u, v]) => {
            const id = directed ? arcId(u, v) : edgeId(u, v);
            const key = `edge:${id}`;
            if (!isVisible(view, key)) return null;
            const a = pos.get(u);
            const b = pos.get(v);
            if (!a || !b) return null;
            const em = emphasisOf(view, key);
            const segs = segments[id];
            if (segs)
              return segs.map((sg, i) =>
                sg.visibleWith !== undefined && !isVisible(view, sg.visibleWith) ? null : (
                  <Link
                    key={`${id}#${i}`}
                    dataRef={key}
                    a={sg.from}
                    b={sg.to}
                    ra={radius(u)}
                    rb={sg.open ? 0 : radius(v)}
                    em={em}
                    inTour={false}
                    tourActive={false}
                    directed={false}
                    curved={false}
                    both={false}
                    bend={0}
                    marker={markerId}
                  />
                ),
              );
            const inTour = tourEdges.has(id);
            const twin = directed && linkSet.has(`${v}\u0000${u}`);
            // 往復の辺は、どちらも強調されていなければ両矢印の1本にまとめる
            let both = false;
            if (twin) {
              const rkey = `edge:${arcId(v, u)}`;
              const plain = (k: string, i: string) => emphasisOf(view, k) === 'none' && !tourEdges.has(i) && isVisible(view, k);
              if (plain(key, id) && plain(rkey, arcId(v, u))) {
                if (u > v) return null;
                both = true;
              }
            }
            const curved = twin && !both;
            return (
              <Link
                key={id}
                dataRef={key}
                a={a}
                b={b}
                ra={radius(u)}
                rb={radius(v)}
                em={em}
                inTour={inTour}
                tourActive={solLinks}
                directed={directed}
                curved={curved}
                both={both}
                bend={(bends[id] ?? 0) * UNIT}
                marker={markerId}
                color={edgeColors?.[id]}
              />
            );
          })}
        </g>

        {weights && (
          <g aria-hidden="true">
            {links.map(([u, v]) => {
              const id = directed ? arcId(u, v) : edgeId(u, v);
              const w = weights[id];
              const a = pos.get(u);
              const b = pos.get(v);
              if (w === undefined || !a || !b || !isVisible(view, `edge:${id}`)) return null;
              // 辺の中点はほかの辺と重なりやすい（完全グラフの対角線など）ので、少しずらす
              const t = 0.4;
              const x = a.x + (b.x - a.x) * t;
              const y = a.y + (b.y - a.y) * t;
              const text = w.toString();
              return (
                <g key={`w${id}`}>
                  <rect x={x - 3.5 * text.length - 4} y={y - 8} width={7 * text.length + 8} height={16} rx={4} fill="var(--surface)" opacity={0.92} />
                  <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={10.5} fill="var(--muted)" fontWeight={600}>
                    {text}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        <g>
          {ghosts.map((g, i) => {
            const key = `vertex:${g.vertex}`;
            if (!isVisible(view, key) || (g.visibleWith !== undefined && !isVisible(view, g.visibleWith))) return null;
            return (
              <Vertex
                key={`ghost${i}`}
                dataRef={`ghost:${g.vertex}`}
                p={g.at}
                r={radius(g.vertex)}
                label={labelOf(g.vertex)}
                em={emphasisOf(view, key)}
                overlay={overlay}
                id={g.vertex}
              />
            );
          })}
          {instance.vertices.map((v) => {
            const key = `vertex:${v}`;
            if (!isVisible(view, key)) return null;
            const p = pos.get(v) as Point;
            return (
              <Vertex
                key={v}
                dataRef={key}
                p={p}
                r={radius(v)}
                label={labelOf(v)}
                em={emphasisOf(view, key)}
                overlay={overlay}
                id={v}
                square={terminals.has(v)}
              />
            );
          })}
        </g>
      </svg>

      <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-2">
        <div className="pointer-events-auto">
          {instance.k !== undefined && <ParamChip refKey="param:k" view={view} label={fmt(dict.graph.k, { k: instance.k.toString() })} />}
          {terminals.size > 0 && <p className="mt-1 rounded-md bg-surface/90 px-2 py-0.5 text-xs text-muted">{dict.graph.terminals}</p>}
        </div>
        <div className="pointer-events-auto flex gap-1">
          <ZoomButton label={dict.graph.zoomIn} onClick={zp.zoomIn}>
            ＋
          </ZoomButton>
          <ZoomButton label={dict.graph.zoomOut} onClick={zp.zoomOut}>
            −
          </ZoomButton>
          {zp.zoomed && (
            <ZoomButton label={dict.graph.reset} onClick={zp.reset}>
              ⤢
            </ZoomButton>
          )}
        </div>
      </div>
    </div>
  );
}

export function ZoomButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid h-7 w-7 place-items-center rounded-md border border-line bg-surface/90 text-sm text-muted hover:text-ink"
    >
      {children}
    </button>
  );
}

function Link(props: {
  dataRef: string;
  a: Point;
  b: Point;
  ra: number;
  rb: number;
  em: Emphasis;
  inTour: boolean;
  tourActive: boolean;
  directed: boolean;
  curved: boolean;
  both: boolean;
  /** 指定された曲げ量（SVG座標） */
  bend: number;
  marker: string;
  /** 辺の彩色の解：色の番号（色と線種で区別する） */
  color?: number;
}) {
  const { a, b, ra, rb, em, inTour, tourActive, directed, curved, both } = props;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // 端点を頂点の円の外に出す
  const sx = a.x + ux * (ra + (both ? 1.5 : 0));
  const sy = a.y + uy * (ra + (both ? 1.5 : 0));
  const ex = b.x - ux * (rb + (directed ? 1.5 : 0));
  const ey = b.y - uy * (rb + (directed ? 1.5 : 0));
  const bend = props.bend !== 0 ? props.bend : curved ? Math.min(14, len * 0.18) : 0;
  const mx = (sx + ex) / 2 - uy * bend;
  const my = (sy + ey) / 2 + ux * bend;
  const d = bend !== 0 ? `M${sx} ${sy}Q${mx} ${my} ${ex} ${ey}` : `M${sx} ${sy}L${ex} ${ey}`;

  let stroke = 'var(--edge)';
  let width = 1.3;
  let markerKind = 'edge';
  let cls = '';
  let opacity = tourActive && !inTour ? 0.35 : 0.85;
  if (inTour) {
    stroke = 'var(--sol)';
    width = 3.4;
    markerKind = 'sol';
    opacity = 1;
  }
  let dash: string | undefined;
  if (props.color !== undefined) {
    stroke = COLOR_VARS[props.color % COLOR_VARS.length];
    dash = COLOR_DASH[props.color % COLOR_DASH.length];
    width = 3;
    opacity = 1;
  }
  if (em === 'src') {
    stroke = 'var(--hl-src)';
    width = 3;
    markerKind = 'src';
    opacity = 1;
  } else if (em === 'fresh') {
    stroke = 'var(--hl-new)';
    width = 2.6;
    markerKind = 'fresh';
    cls = 'fig-dash';
    opacity = 1;
  }
  return (
    <path
      data-ref={props.dataRef}
      d={d}
      fill="none"
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      opacity={opacity}
      strokeDasharray={dash === 'none' ? undefined : dash}
      className={cls}
      markerEnd={directed ? `url(#${props.marker}-${markerKind})` : undefined}
      markerStart={both ? `url(#${props.marker}-${markerKind})` : undefined}
    />
  );
}

function Vertex(props: {
  dataRef: string;
  p: Point;
  r: number;
  label: string;
  em: Emphasis;
  overlay?: GraphOverlay;
  id: string;
  square?: boolean;
}) {
  const { p, r, label, em, overlay, id, square } = props;
  let badge: string | undefined;
  let fill = 'var(--node)';
  let stroke = 'var(--line-strong)';
  let width = 1.4;
  let dash: string | undefined;
  let ring = false;
  if ((overlay?.kind === 'vertex-set' && overlay.ids.has(id)) || (overlay?.kind === 'cut' && overlay.side.has(id))) {
    fill = 'var(--sol-soft)';
    stroke = 'var(--sol)';
    width = 2.6;
    ring = true;
  } else if (overlay?.kind === 'coloring') {
    const c = overlay.colors[id];
    if (c !== undefined && c >= 0) {
      fill = COLOR_VARS[c % COLOR_VARS.length];
      stroke = 'var(--ink)';
      width = 1.6;
      const d = COLOR_DASH[c % COLOR_DASH.length];
      dash = d === 'none' ? undefined : d;
      if (overlay.numbered) badge = String(c + 1);
    }
  } else if (overlay?.kind === 'tour' || overlay?.kind === 'edge-set') {
    stroke = 'var(--sol)';
    width = 1.8;
  }
  let cls = '';
  if (em === 'src') {
    fill = overlay ? fill : 'var(--hl-src-soft)';
    stroke = 'var(--hl-src)';
    width = 3.2;
  } else if (em === 'fresh') {
    fill = overlay ? fill : 'var(--hl-new-soft)';
    stroke = 'var(--hl-new)';
    width = 3;
    cls = 'fig-new';
  }
  const textColor = overlay?.kind === 'coloring' ? '#111' : 'var(--ink)';
  return (
    <g data-ref={props.dataRef} className={cls}>
      {ring && <circle cx={p.x} cy={p.y} r={r + 4.5} fill="none" stroke="var(--sol)" strokeWidth={1.5} />}
      {square ? (
        <rect x={p.x - r} y={p.y - r} width={2 * r} height={2 * r} rx={3} fill={fill} stroke={stroke} strokeWidth={width} strokeDasharray={dash} />
      ) : (
        <circle cx={p.x} cy={p.y} r={r} fill={fill} stroke={stroke} strokeWidth={width} strokeDasharray={dash} />
      )}
      {badge !== undefined && (
        <g style={{ pointerEvents: 'none' }}>
          <circle cx={p.x + r * 0.85} cy={p.y - r * 0.85} r={6.5} fill="var(--surface)" stroke="var(--ink)" strokeWidth={1} />
          <text x={p.x + r * 0.85} y={p.y - r * 0.85} textAnchor="middle" dominantBaseline="central" fontSize={8.5} fontWeight={700} fill="var(--ink)">
            {badge}
          </text>
        </g>
      )}
      {label !== '' && (
        <text
          x={p.x}
          y={p.y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={label.length > 3 ? 9 : 10.5}
          fontWeight={600}
          fill={textColor}
          style={{ pointerEvents: 'none' }}
        >
          {label}
        </text>
      )}
    </g>
  );
}

export const GraphView = memo(GraphViewImpl);
