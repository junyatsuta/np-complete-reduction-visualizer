'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { numberlinkCellId, type NumberlinkInstance } from '@/core/problems/numberlink';
import type { WataridoriInstance } from '@/core/problems/wataridori';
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
 * ナンバーリンクの盤面。帰着で作る盤面は数万マスになるので canvas に描き、見えている範囲だけを描く。
 * 数字のマスは一段濃い色にし、拡大すると丸の中に数字を書く（空きマスの通路が白く浮き出る）。
 * 解の線は解の色の太線。強調は色に加えて、拡大時は枠線（実線＝変換元、破線＝新しく作られた）でも示す。
 * まだ作られていないステップのマスは、空きマスとして描く。
 */
export function NumberlinkView({ instance, ...rest }: RendererProps<NumberlinkInstance>) {
  const marks = useMemo(() => instance.cells.map((row) => row.map((v) => (v > 0 ? String(v) : null))), [instance.cells]);
  return <PathBoard rows={instance.rows} cols={instance.cols} marks={marks} shade {...rest} />;
}

/**
 * ワタリドリの盤面：領域の境目を太線で描き、丸（数字のない丸は空の丸）を描く。解の線は解の色の太線。
 */
export function WataridoriView({ instance, ...rest }: RendererProps<WataridoriInstance>) {
  const marks = useMemo(() => instance.circles.map((row) => row.map((v) => (v < 0 ? null : v === 0 ? '' : String(v)))), [instance.circles]);
  return <PathBoard rows={instance.rows} cols={instance.cols} marks={marks} regions={instance.regions} {...rest} />;
}

interface PathBoardProps extends Omit<RendererProps<unknown>, 'instance'> {
  rows: number;
  cols: number;
  /** マスの印：null は何もなし、文字列は丸の中に書く（空文字なら空の丸） */
  marks: (string | null)[][];
  /** 印のあるマスを一段濃く塗るか（ナンバーリンク） */
  shade?: boolean;
  /** 領域の番号（境目を太線で描く） */
  regions?: number[][];
}

function PathBoard({ rows, cols, marks, shade = false, regions, view, cert, title }: PathBoardProps) {
  const { dict } = useI18n();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [vw, setVw] = useState<View | null>(null);
  const drag = useRef<{ x: number; y: number; v: View; id: number } | null>(null);
  const paths = cert && Array.isArray((cert as { paths?: unknown }).paths) ? (cert as { paths: number[][] }).paths : null;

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
      surface2: css(canvas, '--surface-2'),
      ink: css(canvas, '--ink'),
      muted: css(canvas, '--edge'),
      faint: css(canvas, '--edge-faint'),
      src: css(canvas, '--hl-src'),
      srcSoft: css(canvas, '--hl-src-soft'),
      fresh: css(canvas, '--hl-new'),
      freshSoft: css(canvas, '--hl-new-soft'),
      sol: css(canvas, '--sol'),
      solSoft: css(canvas, '--sol-soft'),
    };
    const { s, ox, oy } = vw;
    ctx.clearRect(0, 0, size.w, size.h);
    const r0 = Math.max(0, Math.floor(-oy / s));
    const r1 = Math.min(rows, Math.ceil((size.h - oy) / s));
    const c0 = Math.max(0, Math.floor(-ox / s));
    const c1 = Math.min(cols, Math.ceil((size.w - ox) / s));
    // 下地（開いたマス）
    ctx.fillStyle = col.surface;
    ctx.fillRect(ox, oy, cols * s, rows * s);
    const shown = (r: number, c: number) => marks[r][c] !== null && isVisible(view, `cell:${numberlinkCellId(r, c)}`);
    // 数字のマスと、強調の塗り
    for (let r = r0; r < r1; r++) {
      for (let c = c0; c < c1; c++) {
        const em = emphasisOf(view, `cell:${numberlinkCellId(r, c)}`);
        if (!(shade && shown(r, c)) && em === 'none') continue;
        let fill: string | null = shade && shown(r, c) ? col.surface2 : null;
        if (em === 'fresh') fill = col.freshSoft;
        else if (em === 'src') fill = col.srcSoft;
        if (fill === null) continue;
        ctx.fillStyle = fill;
        ctx.fillRect(ox + c * s, oy + r * s, s + 0.5, s + 0.5);
      }
    }
    // 罫線
    if (s >= LINE_PX) {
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
    }
    // 領域の境目
    if (regions) {
      ctx.strokeStyle = col.ink;
      ctx.lineWidth = Math.max(1, Math.min(2.5, s * 0.12));
      ctx.lineCap = 'square';
      ctx.beginPath();
      for (let r = r0; r < r1; r++) {
        for (let c = c0; c < c1; c++) {
          if (c + 1 < cols && regions[r][c] !== regions[r][c + 1]) {
            ctx.moveTo(ox + (c + 1) * s, oy + r * s);
            ctx.lineTo(ox + (c + 1) * s, oy + (r + 1) * s);
          }
          if (r + 1 < rows && regions[r][c] !== regions[r + 1][c]) {
            ctx.moveTo(ox + c * s, oy + (r + 1) * s);
            ctx.lineTo(ox + (c + 1) * s, oy + (r + 1) * s);
          }
        }
      }
      ctx.stroke();
    }
    // 解の線（同じ数字を結ぶ線。マスの中心を結ぶ）
    if (paths) {
      ctx.strokeStyle = col.sol;
      ctx.lineWidth = Math.max(1, s * 0.36);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (const path of paths) {
        if (path.length === 0) continue;
        const r = Math.floor(path[0] / cols);
        const c = path[0] % cols;
        if (!isVisible(view, `cell:${numberlinkCellId(r, c)}`)) continue;
        ctx.moveTo(ox + c * s + s / 2, oy + r * s + s / 2);
        for (let i = 1; i < path.length; i++) {
          const x = path[i];
          ctx.lineTo(ox + (x % cols) * s + s / 2, oy + Math.floor(x / cols) * s + s / 2);
        }
      }
      ctx.stroke();
    }
    // 縮小しているときの丸（ワタリドリ）：小さな点
    if (!shade && s < DIGIT_PX) {
      ctx.fillStyle = col.ink;
      for (let r = r0; r < r1; r++)
        for (let c = c0; c < c1; c++)
          if (shown(r, c)) {
            ctx.beginPath();
            ctx.arc(ox + c * s + s / 2, oy + r * s + s / 2, Math.max(0.8, s * 0.3), 0, 2 * Math.PI);
            ctx.fill();
          }
    }
    // 数字（拡大したときだけ。丸の中に書く）
    if (s >= DIGIT_PX) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let r = r0; r < r1; r++) {
        const row = marks[r];
        for (let c = c0; c < c1; c++) {
          const text = row[c];
          if (text === null || !shown(r, c)) continue;
          const cx = ox + c * s + s / 2;
          const cy = oy + r * s + s / 2;
          ctx.fillStyle = col.surface;
          ctx.strokeStyle = col.ink;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, s * 0.42, 0, 2 * Math.PI);
          ctx.fill();
          ctx.stroke();
          if (text === '') continue;
          ctx.fillStyle = col.ink;
          ctx.font = `700 ${Math.round((s * 0.62) / Math.max(1, text.length * 0.55))}px ui-sans-serif, system-ui, sans-serif`;
          ctx.fillText(text, cx, cy + 0.5);
        }
      }
    }
    // 強調の枠（拡大したときだけ。色だけに頼らないため）
    if (s >= LINE_PX) {
      for (let r = r0; r < r1; r++) {
        for (let c = c0; c < c1; c++) {
          const em = emphasisOf(view, `cell:${numberlinkCellId(r, c)}`);
          if (em === 'none') continue;
          ctx.strokeStyle = em === 'src' ? col.src : col.fresh;
          ctx.lineWidth = em === 'src' ? 2 : 1.4;
          ctx.setLineDash(em === 'fresh' ? [3, 2] : []);
          ctx.strokeRect(ox + c * s + 1.5, oy + r * s + 1.5, s - 3, s - 3);
        }
      }
      ctx.setLineDash([]);
    }
    // 外枠
    ctx.strokeStyle = col.ink;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ox, oy, cols * s, rows * s);
  }, [vw, size, rows, cols, marks, shade, regions, view, paths]);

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
