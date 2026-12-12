'use client';

import { useId, useMemo } from 'react';
import { roomRef, type HeyawakeCertificate, type HeyawakeInstance } from '@/core/problems/heyawake';
import { useI18n } from '@/i18n/client';
import { ZoomButton } from '../graph/GraphView';
import { useZoomPan } from '../graph/useZoomPan';
import { emphasisOf, isVisible, type RendererProps } from '../types';

export function HeyawakeView({ instance, view, cert, title }: RendererProps<HeyawakeInstance>) {
  const { dict } = useI18n();
  const { rows, cols, rooms } = instance;
  const gridId = useId();
  const shading = Array.isArray(cert) ? cert as HeyawakeCertificate : undefined;
  const zoom = useZoomPan({ x: -1, y: -1, w: cols + 2, h: rows + 2 });
  const blackSquares = useMemo(() => {
    if (!shading) return '';
    const paths: string[] = [];
    shading.forEach((row, r) => row.forEach((black, c) => {
      if (black) paths.push(`M${c} ${r}h1v1h-1z`);
    }));
    return paths.join('');
  }, [shading]);
  const shown = rooms.filter((room) => isVisible(view, `cell:${roomRef(room).id}`));
  const fresh = shown.filter((room) => view.fresh.has(`cell:${roomRef(room).id}`));
  const zoomToStep = () => {
    const bounds = fresh.reduce((box, room) => ({
      x0: Math.min(box.x0, room.col),
      y0: Math.min(box.y0, room.row),
      x1: Math.max(box.x1, room.col + room.width),
      y1: Math.max(box.y1, room.row + room.height),
    }), { x0: cols, y0: rows, x1: 0, y1: 0 });
    zoom.focus({ x: bounds.x0 - 1, y: bounds.y0 - 1, w: bounds.x1 - bounds.x0 + 2, h: bounds.y1 - bounds.y0 + 2 });
  };

  return (
    <div className="relative h-full overflow-hidden">
      <svg ref={zoom.svgRef} role="img" aria-label={title} viewBox={zoom.viewBox}
        className="h-full w-full cursor-grab touch-none active:cursor-grabbing" {...zoom.handlers}>
        <title>{title}</title>
        <defs>
          <pattern id={gridId} width="1" height="1" patternUnits="userSpaceOnUse">
            <path d="M0 1V0H1" fill="none" stroke="var(--line)" strokeWidth="0.04" />
          </pattern>
        </defs>
        <rect width={cols} height={rows} fill="var(--surface)" />
        {shown.map((room) => {
          const key = `cell:${roomRef(room).id}`;
          const emphasis = emphasisOf(view, key);
          const fill = emphasis === 'fresh' ? 'var(--hl-new-soft)' : emphasis === 'src' ? 'var(--hl-src-soft)' : 'none';
          return <rect key={key} x={room.col} y={room.row} width={room.width} height={room.height} fill={fill} />;
        })}
        <rect width={cols} height={rows} fill={`url(#${gridId})`} />
        <path d={blackSquares} fill="var(--ink)" />
        {shown.map((room) => {
          const key = `cell:${roomRef(room).id}`;
          const emphasis = emphasisOf(view, key);
          const black = shading?.[room.row]?.[room.col];
          return (
            <g key={key} data-ref={key}>
              <rect x={room.col} y={room.row} width={room.width} height={room.height} fill="none"
                stroke={emphasis === 'fresh' ? 'var(--hl-new)' : emphasis === 'src' ? 'var(--hl-src)' : 'var(--ink)'}
                strokeWidth={emphasis === 'none' ? 0.13 : 0.22} strokeDasharray={emphasis === 'fresh' ? '0.4 0.15' : undefined} />
              {room.clue !== null && <text x={room.col + 0.19} y={room.row + 0.72} fontSize="0.68"
                fill={black ? 'var(--surface)' : 'var(--ink)'}>{room.clue}</text>}
            </g>
          );
        })}
      </svg>
      <div className="absolute right-2 top-2 flex gap-1">
        {fresh.length > 0 && (
          <button type="button" onClick={zoomToStep}
            className="h-7 rounded-md border border-line bg-surface/90 px-2 text-xs text-muted hover:text-ink">
            {dict.nurikabe.zoomToStep}
          </button>
        )}
        <ZoomButton label={dict.graph.zoomIn} onClick={zoom.zoomIn}>＋</ZoomButton>
        <ZoomButton label={dict.graph.zoomOut} onClick={zoom.zoomOut}>−</ZoomButton>
        <ZoomButton label={dict.graph.reset} onClick={zoom.reset}>↺</ZoomButton>
      </div>
    </div>
  );
}
