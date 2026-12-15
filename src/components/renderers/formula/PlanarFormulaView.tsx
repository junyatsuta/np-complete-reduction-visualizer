'use client';

import { useMemo } from 'react';
import { literalValue, type Assignment } from '@/core/shared/cnf';
import type { Planar3SatInstance } from '@/core/problems/planar-3sat';
import { planarLayout, type Side } from '@/core/problems/planar-3sat/layout';
import { useI18n } from '@/i18n/client';
import { useZoomPan } from '../graph/useZoomPan';
import { ZoomButton } from '../graph/GraphView';
import { emphasisOf, isVisible, type Emphasis, type RendererProps } from '../types';

/** 変数の間隔・足を広げる幅・節の高さの刻み（座標単位） */
const UNIT = 26;
const SPREAD = 15;
const LEVEL = 13;
const R = 6.5;

const stroke = (em: Emphasis, sol: boolean | undefined): string =>
  em === 'src' ? 'var(--hl-src)' : em === 'fresh' ? 'var(--hl-new)' : sol ? 'var(--sol)' : 'var(--edge)';

/**
 * 平面3-SATの図。変数を左から番号順に一直線に並べ、節を線の上か下の横棒と、変数へ下ろす足で描く。
 * 否定のリテラルは、足の根元に白い丸を付けて示す（色だけに頼らない）。
 */
export function PlanarFormulaView({
  instance,
  layout,
  view,
  cert,
  title,
  exactlyOne = false,
}: RendererProps<Planar3SatInstance> & { /** 1-in-3：真のリテラルがちょうど1つのとき満たす */ exactlyOne?: boolean }) {
  const { dict } = useI18n();
  const a = Array.isArray(cert) ? (cert as Assignment) : undefined;
  const labels = layout?.type === 'labels' ? layout.labels : undefined;
  const geo = useMemo(() => {
    const pl = planarLayout(instance.clauses, instance.sides);
    const legX = new Map<string, number>();
    let maxAbove = 0;
    let maxBelow = 0;
    for (const side of ['above', 'below'] as Side[]) {
      const { legs, depth } = pl[side];
      for (const [v, list] of legs) {
        const step = list.length > 1 ? SPREAD / (list.length - 1) : 0;
        list.forEach((c, i) => legX.set(`${c}:${v}`, v * UNIT + (list.length > 1 ? -SPREAD / 2 + i * step : 0)));
      }
      for (const d of depth) {
        if (side === 'above') maxAbove = Math.max(maxAbove, d);
        else maxBelow = Math.max(maxBelow, d);
      }
    }
    const depthOf = (c: number) => (instance.sides[c] === 'above' ? pl.above.depth[c] : pl.below.depth[c]);
    return { legX, maxAbove, maxBelow, depthOf };
  }, [instance]);

  const fit = useMemo(
    () => ({
      x: UNIT / 2,
      y: -(geo.maxAbove + 1) * LEVEL,
      w: instance.numVars * UNIT,
      h: (geo.maxAbove + geo.maxBelow + 2) * LEVEL,
    }),
    [geo, instance.numVars],
  );
  const zp = useZoomPan(fit);
  const vars = Array.from({ length: instance.numVars }, (_, i) => i + 1);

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
        {/* 変数を通る線 */}
        <line x1={UNIT / 2} y1={0} x2={(instance.numVars + 0.5) * UNIT} y2={0} stroke="var(--edge-faint)" strokeWidth={1.2} />
        {instance.clauses.map((clause, idx) => {
          const key = `clause:c${idx + 1}`;
          if (!isVisible(view, key)) return null;
          const em = emphasisOf(view, key);
          const dir = instance.sides[idx] === 'above' ? -1 : 1;
          const y = dir * geo.depthOf(idx) * LEVEL;
          const xs = clause.map((lit) => geo.legX.get(`${idx}:${Math.abs(lit)}`) ?? Math.abs(lit) * UNIT);
          const sat = a ? (exactlyOne ? clause.filter((lit) => literalValue(lit, a)).length === 1 : clause.some((lit) => literalValue(lit, a))) : undefined;
          const width = em === 'none' ? 1.3 : 2.2;
          return (
            <g key={key} data-ref={key} className={em === 'fresh' ? 'fig-new' : undefined}>
              <title>{`C${idx + 1}`}</title>
              <line x1={Math.min(...xs)} y1={y} x2={Math.max(...xs)} y2={y} stroke={stroke(em, sat)} strokeWidth={width + 0.6} strokeLinecap="round" />
              {clause.map((lit, k) => {
                const x = xs[k];
                const isTrue = a ? literalValue(lit, a) : undefined;
                const end = -dir * (lit < 0 ? R + 3.2 : R);
                return (
                  <g key={k} data-ref={`literal:c${idx + 1}:l${k + 1}`}>
                    <line x1={x} y1={y} x2={x} y2={end} stroke={stroke(em, isTrue)} strokeWidth={width} strokeDasharray={em === 'fresh' ? '3 2' : undefined} />
                    {lit < 0 && <circle cx={x} cy={-dir * (R + 1.6)} r={1.6} fill="var(--surface)" stroke={stroke(em, isTrue)} strokeWidth={0.9} />}
                  </g>
                );
              })}
              {sat !== undefined && (
                <text x={Math.max(...xs) + 3} y={y} dominantBaseline="central" fontSize={6} fill={sat ? 'var(--sol)' : 'var(--bad)'}>
                  {sat ? '✓' : '✗'}
                </text>
              )}
            </g>
          );
        })}
        {vars.map((i) => {
          const key = `variable:x${i}`;
          if (!isVisible(view, key)) return null;
          const em = emphasisOf(view, key);
          const val = a?.[i - 1];
          const label = labels?.[`x${i}`] ?? `x${i}`;
          return (
            <g key={key} data-ref={key} className={em === 'fresh' ? 'fig-new' : undefined}>
              <title>{`x${i}${label !== `x${i}` ? `（${label}）` : ''}`}</title>
              <circle
                cx={i * UNIT}
                cy={0}
                r={R}
                fill={val === true ? 'var(--sol-soft)' : em === 'src' ? 'var(--hl-src-soft)' : em === 'fresh' ? 'var(--hl-new-soft)' : 'var(--surface)'}
                stroke={em === 'src' ? 'var(--hl-src)' : em === 'fresh' ? 'var(--hl-new)' : 'var(--ink)'}
                strokeWidth={em === 'none' ? 0.9 : 1.6}
                strokeDasharray={em === 'fresh' ? '2.4 1.4' : undefined}
              />
              <text x={i * UNIT} y={0.3} textAnchor="middle" dominantBaseline="central" fontSize={label.length > 2 ? 4.2 : 5} fontWeight={600} fill="var(--ink)">
                {label}
              </text>
              {val !== undefined && (
                <text x={i * UNIT + R - 0.5} y={-R + 0.5} textAnchor="middle" fontSize={3.8} fontWeight={700} fill={val ? 'var(--sol)' : 'var(--muted)'}>
                  {val ? dict.cert.trueV : dict.cert.falseV}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="pointer-events-none absolute top-2 right-2 flex gap-1">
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
