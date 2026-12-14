'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { juosanCellId, type JuosanInstance } from '@/core/problems/juosan';
import { useI18n } from '@/i18n/client';
import { ZoomButton } from '../graph/GraphView';
import { emphasisOf, isVisible, type RendererProps } from '../types';

/** 表示の変換：マス (r, c) の左上が画面の (ox + c·s, oy + r·s) */
interface View {
  s: number;
  ox: number;
  oy: number;
}

/** これより大きく表示されたマスには数字と罫線を描く */
const DIGIT_PX = 11;
const LINE_PX = 6;
const PAD = 12;
/** 上は拡大のボタン、下は操作の案内と重ならないように空ける */
const PAD_TOP = 40;
const PAD_BOTTOM = 28;

/** 範囲 [r0, r1) × [c0, c1) を、大きさ w × h の画面にちょうど収める */
function fitTo(w: number, h: number, r0: number, r1: number, c0: number, c1: number, maxS = 48): View {
  const s = Math.min((w - 2 * PAD) / (c1 - c0), (h - PAD_TOP - PAD_BOTTOM) / (r1 - r0), maxS);
  return { s, ox: w / 2 - ((c0 + c1) / 2) * s, oy: PAD_TOP + (h - PAD_TOP - PAD_BOTTOM) / 2 - ((r0 + r1) / 2) * s };
}

const css = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim() || '#888';

/**
 * 縦横さんの盤面。帰着で作る盤面は数万マスになるので canvas に描き、見えている範囲だけを描く。
 * 数字のある領域は薄く塗り、まわりを太線で囲んで、左上に数字を書く。数字のない領域の境目は細い線。
 * 解は、マスの中の縦棒・横棒（解の色）。強調は色に加えて、拡大時は枠線（実線＝変換元、破線＝新しく作られた）でも示す。
 * まだ作られていないステップの領域は、数字のない領域と同じに見せる。
 */
export function JuosanView({ instance, view, cert, title }: RendererProps<JuosanInstance>) {
  const { dict } = useI18n();
  const { rows, cols, regions, numbers } = instance;
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [vw, setVw] = useState<View | null>(null);
  const drag = useRef<{ x: number; y: number; v: View; id: number } | null>(null);
  const bars = Array.isArray(cert) ? (cert as boolean[][]) : null;
  /** 領域 → 左上のマス（数字を書く所） */
  const corner = useMemo(() => {
    const out = new Map<number, [number, number]>();
    regions.forEach((row, r) => row.forEach((g, c) => out.has(g) || out.set(g, [r, c])));
    return out;
  }, [regions]);

  // このステップで作られたマスの範囲（「このステップの部分を拡大」に使う）
  const freshBox = useMemo(() => {
    let r0 = Infinity;
    let r1 = -Infinity;
    let c0 = Infinity;
    let c1 = -Infinity;
    for (const key of view.fresh) {
      const m = /^cell:r(\d+)c(\d+)$/.exec(key);
      if (!m) continue;
      const r = Number(m[1]) - 1;
      const c = Number(m[2]) - 1;
      r0 = Math.min(r0, r);
      r1 = Math.max(r1, r + 1);
      c0 = Math.min(c0, c);
      c1 = Math.max(c1, c + 1);
    }
    return r0 === Infinity ? null : { r0, r1, c0, c1 };
  }, [view.fresh]);

  const fitAll = useCallback(() => setVw(fitTo(size.w, size.h, 0, rows, 0, cols)), [size.w, size.h, rows, cols]);

  // 画面の大きさを追う
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 盤面や画面の大きさが変わったら全体表示に戻す
  useEffect(() => {
    if (size.w > 0 && size.h > 0) fitAll();
  }, [fitAll, size.w, size.h]);

  // 描画
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || vw === null || size.w === 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size.w * dpr);
    canvas.height = Math.round(size.h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const col = {
      surface: css(canvas, '--surface'),
      ink: css(canvas, '--ink'),
      muted: css(canvas, '--edge'),
      faint: css(canvas, '--edge-faint'),
      src: css(canvas, '--hl-src'),
      srcSoft: css(canvas, '--hl-src-soft'),
      fresh: css(canvas, '--hl-new'),
      freshSoft: css(canvas, '--hl-new-soft'),
      sol: css(canvas, '--sol'),
    };
    const { s, ox, oy } = vw;
    ctx.clearRect(0, 0, size.w, size.h);
    const r0 = Math.max(0, Math.floor(-oy / s));
    const r1 = Math.min(rows, Math.ceil((size.h - oy) / s));
    const c0 = Math.max(0, Math.floor(-ox / s));
    const c1 = Math.min(cols, Math.ceil((size.w - ox) / s));
    ctx.fillStyle = col.surface;
    ctx.fillRect(ox, oy, cols * s, rows * s);
    const key = (r: number, c: number) => `cell:${juosanCellId(r, c)}`;
    /** 数字のある、作られた領域のマス */
    const shown = (r: number, c: number) => numbers[regions[r][c]] !== null && isVisible(view, key(r, c));
    // 数字のある領域の地の色と、強調の塗り
    for (let r = r0; r < r1; r++)
      for (let c = c0; c < c1; c++) {
        if (!shown(r, c)) continue;
        const em = emphasisOf(view, key(r, c));
        ctx.fillStyle = em === 'fresh' ? col.freshSoft : em === 'src' ? col.srcSoft : col.faint;
        ctx.fillRect(ox + c * s, oy + r * s, s + 0.5, s + 0.5);
      }
    if (s >= LINE_PX) {
      // 罫線
      ctx.strokeStyle = col.faint;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let r = r0; r <= r1; r++) {
        ctx.moveTo(ox + c0 * s, Math.round(oy + r * s) + 0.5);
        ctx.lineTo(ox + c1 * s, Math.round(oy + r * s) + 0.5);
      }
      for (let c = c0; c <= c1; c++) {
        ctx.moveTo(Math.round(ox + c * s) + 0.5, oy + r0 * s);
        ctx.lineTo(Math.round(ox + c * s) + 0.5, oy + r1 * s);
      }
      ctx.stroke();
      // 領域の境目：数字のある領域のまわりは太線、ほかは細い線
      const edges = (thick: boolean) => {
        ctx.beginPath();
        for (let r = r0; r < r1; r++)
          for (let c = c0; c < c1; c++) {
            const g = regions[r][c];
            if (c + 1 < cols && regions[r][c + 1] !== g && (shown(r, c) || shown(r, c + 1)) === thick) {
              const x = Math.round(ox + (c + 1) * s) + 0.5;
              ctx.moveTo(x, oy + r * s);
              ctx.lineTo(x, oy + (r + 1) * s);
            }
            if (r + 1 < rows && regions[r + 1][c] !== g && (shown(r, c) || shown(r + 1, c)) === thick) {
              const y = Math.round(oy + (r + 1) * s) + 0.5;
              ctx.moveTo(ox + c * s, y);
              ctx.lineTo(ox + (c + 1) * s, y);
            }
          }
        ctx.stroke();
      };
      ctx.strokeStyle = col.muted;
      ctx.lineWidth = 1;
      edges(false);
      ctx.strokeStyle = col.ink;
      ctx.lineWidth = Math.max(1.5, s * 0.09);
      edges(true);
    }
    // 数字（領域の左上のマスの左上に小さく）
    if (s >= DIGIT_PX) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = col.ink;
      ctx.font = `600 ${Math.round(s * 0.36)}px ui-sans-serif, system-ui, sans-serif`;
      for (const [g, [r, c]] of corner) {
        const k = numbers[g];
        if (k === null || r < r0 - 1 || r >= r1 || c < c0 - 1 || c >= c1 || !shown(r, c)) continue;
        ctx.fillText(String(k), ox + c * s + s * 0.1, oy + r * s + s * 0.08);
      }
    }
    // 解の棒
    if (bars && s >= 3) {
      ctx.strokeStyle = col.sol;
      ctx.lineWidth = Math.max(1, s * 0.1);
      ctx.lineCap = 'round';
      ctx.beginPath();
      const half = s * 0.28;
      for (let r = r0; r < r1; r++)
        for (let c = c0; c < c1; c++) {
          const v = bars[r]?.[c];
          if (v === undefined) continue;
          const x = ox + c * s + s / 2;
          const y = oy + r * s + s / 2 + (s >= DIGIT_PX ? s * 0.06 : 0);
          if (v) {
            ctx.moveTo(x, y - half);
            ctx.lineTo(x, y + half);
          } else {
            ctx.moveTo(x - half, y);
            ctx.lineTo(x + half, y);
          }
        }
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    // 強調の枠（拡大したときだけ。色だけに頼らないため）
    if (s >= LINE_PX) {
      for (let r = r0; r < r1; r++)
        for (let c = c0; c < c1; c++) {
          if (!shown(r, c)) continue;
          const em = emphasisOf(view, key(r, c));
          if (em === 'none') continue;
          ctx.strokeStyle = em === 'src' ? col.src : col.fresh;
          ctx.lineWidth = em === 'src' ? 2 : 1.4;
          ctx.setLineDash(em === 'fresh' ? [3, 2] : []);
          ctx.strokeRect(ox + c * s + 2.5, oy + r * s + 2.5, s - 5, s - 5);
        }
      ctx.setLineDash([]);
    }
    // 外枠
    ctx.strokeStyle = col.ink;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ox, oy, cols * s, rows * s);
  }, [vw, size, rows, cols, regions, numbers, corner, view, bars]);

  // 拡大・縮小（中心を固定）
  const zoomAt = useCallback(
    (factor: number, cx = size.w / 2, cy = size.h / 2) => {
      setVw((v) => {
        if (v === null) return v;
        const fit = fitTo(size.w, size.h, 0, rows, 0, cols);
        const s = Math.min(Math.max(v.s * factor, fit.s * 0.5), 60);
        return { s, ox: cx - ((cx - v.ox) * s) / v.s, oy: cy - ((cy - v.oy) * s) / v.s };
      });
    },
    [size.w, size.h, rows, cols],
  );

  // Ctrl（⌘）＋ホイールで拡大。通常のスクロールは妨げない
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey && !e.shiftKey) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const fitFresh = () => {
    if (!freshBox) return;
    const { r0, r1, c0, c1 } = freshBox;
    setVw(fitTo(size.w, size.h, r0 - 2, r1 + 2, c0 - 2, c1 + 2, 40));
  };

  return (
    <div ref={wrapRef} className="relative h-full min-h-0 w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={title}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(e) => {
          if (e.button !== 0 || vw === null) return;
          drag.current = { x: e.clientX, y: e.clientY, v: vw, id: e.pointerId };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          setVw({ ...d.v, ox: d.v.ox + e.clientX - d.x, oy: d.v.oy + e.clientY - d.y });
        }}
        onPointerUp={(e) => {
          if (drag.current?.id === e.pointerId) drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      />
      <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-end gap-1">
        <div className="pointer-events-auto flex gap-1">
          {freshBox && (
            <button
              type="button"
              onClick={fitFresh}
              className="h-7 rounded-md border border-line bg-surface/90 px-2 text-xs text-muted hover:text-ink"
            >
              {dict.nurikabe.zoomToStep}
            </button>
          )}
          <ZoomButton label={dict.graph.zoomIn} onClick={() => zoomAt(1.5)}>
            ＋
          </ZoomButton>
          <ZoomButton label={dict.graph.zoomOut} onClick={() => zoomAt(1 / 1.5)}>
            −
          </ZoomButton>
          <ZoomButton label={dict.graph.reset} onClick={fitAll}>
            ⤢
          </ZoomButton>
        </div>
      </div>
      <p className="pointer-events-none absolute inset-x-0 bottom-1.5 text-center">
        <span className="rounded-md bg-surface/90 px-2 py-0.5 text-xs text-muted">{dict.nurikabe.hint}</span>
      </p>
    </div>
  );
}
