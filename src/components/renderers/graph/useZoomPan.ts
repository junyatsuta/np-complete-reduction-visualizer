'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** SVG の viewBox を操作するズーム・パン（ホイール、ドラッグ、ボタン） */
export function useZoomPan(fit: ViewBox) {
  const [vb, setVb] = useState<ViewBox>(fit);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ px: number; py: number; vb: ViewBox; id: number } | null>(null);
  const fitKey = `${fit.x},${fit.y},${fit.w},${fit.h}`;

  // 図の大きさが変わったら全体表示に戻す
  useEffect(() => {
    setVb(fit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  const zoomAt = useCallback(
    (factor: number, cx?: number, cy?: number) => {
      setVb((v) => {
        const w = Math.min(Math.max(v.w * factor, fit.w / 40), fit.w * 4);
        const h = (w / v.w) * v.h;
        const ax = cx ?? v.x + v.w / 2;
        const ay = cy ?? v.y + v.h / 2;
        return { x: ax - ((ax - v.x) * w) / v.w, y: ay - ((ay - v.y) * h) / v.h, w, h };
      });
    },
    [fit.w],
  );

  const toSvg = (clientX: number, clientY: number, v: ViewBox) => {
    const el = svgRef.current;
    if (!el) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    // preserveAspectRatio="xMidYMid meet" を考慮
    const s = Math.max(v.w / r.width, v.h / r.height);
    const ox = (r.width * s - v.w) / 2;
    const oy = (r.height * s - v.h) / 2;
    return { x: v.x - ox + (clientX - r.left) * s, y: v.y - oy + (clientY - r.top) * s };
  };

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey && !e.shiftKey) return; // 通常のスクロールは妨げない
      e.preventDefault();
      setVb((v) => {
        const p = toSvg(e.clientX, e.clientY, v);
        const factor = Math.exp(e.deltaY * 0.0015);
        const w = Math.min(Math.max(v.w * factor, fit.w / 40), fit.w * 4);
        const h = (w / v.w) * v.h;
        return { x: p.x - ((p.x - v.x) * w) / v.w, y: p.y - ((p.y - v.y) * h) / v.h, w, h };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [fit.w]);

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    drag.current = { px: e.clientX, py: e.clientY, vb, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    const el = svgRef.current;
    if (!d || !el || d.id !== e.pointerId) return;
    const r = el.getBoundingClientRect();
    const s = Math.max(d.vb.w / r.width, d.vb.h / r.height);
    setVb({ ...d.vb, x: d.vb.x - (e.clientX - d.px) * s, y: d.vb.y - (e.clientY - d.py) * s });
  };
  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };

  return {
    svgRef,
    viewBox: `${vb.x} ${vb.y} ${vb.w} ${vb.h}`,
    zoomed: vb.w !== fit.w || vb.x !== fit.x || vb.y !== fit.y,
    zoomIn: () => zoomAt(1 / 1.4),
    zoomOut: () => zoomAt(1.4),
    reset: () => setVb(fit),
    focus: setVb,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}
