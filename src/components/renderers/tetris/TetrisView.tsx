'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { PAPER_NAME, columnId, pieceId, replay, type PieceType, type Placement, type TetrisInstance } from '@/core/problems/tetris';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { ParamChip } from '../ParamChip';
import { emphasisOf, isVisible, type Emphasis, type RendererProps } from '../types';

/** 駒の種類ごとの色（色だけに頼らないよう、駒の列の欄には名前も書く） */
const PIECE_COLOR: Record<PieceType, string> = {
  I: 'hsl(190 70% 45%)',
  O: 'hsl(45 85% 50%)',
  T: 'hsl(285 45% 55%)',
  J: 'hsl(220 65% 55%)',
  L: 'hsl(25 85% 52%)',
  S: 'hsl(140 50% 42%)',
  Z: 'hsl(355 65% 55%)',
};

const css = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim() || '#888';

/** 駒の列を短く書く。同じ並びのくり返しは (…)×n にまとめる */
function compress(types: PieceType[]): string {
  const names = types.map((t) => PAPER_NAME[t]);
  const out: string[] = [];
  for (let i = 0; i < names.length; ) {
    let done = false;
    for (const len of [5, 1]) {
      const unit = names.slice(i, i + len);
      if (unit.length < len) continue;
      let n = 1;
      while (names.slice(i + n * len, i + (n + 1) * len).join() === unit.join()) n++;
      if (n >= 3) {
        out.push(len === 1 ? `${unit[0]}×${n}` : `(${unit.join(' ')})×${n}`);
        i += n * len;
        done = true;
        break;
      }
    }
    if (!done) out.push(names[i++]);
  }
  return out.join(' ');
}

const chipClass = (em: Emphasis): string => {
  if (em === 'src') return 'bg-hl-src-soft outline-2 outline-hl-src';
  if (em === 'fresh') return 'bg-hl-new-soft outline-2 outline-dashed outline-hl-new fig-new';
  return 'bg-surface';
};

/**
 * テトリスの盤面（canvas、縦にスクロール）と駒の列。
 * 解を重ねると、置いた駒の数をつまみで選んで、その時点の盤面を駒の色で描く。
 */
export function TetrisView({ instance, layout, view, cert, title }: RendererProps<TetrisInstance>) {
  const { dict } = useI18n();
  const { rows, cols, board, pieces } = instance;
  const hint = layout?.type === 'tetris' ? layout : undefined;
  const placements = Array.isArray(cert) ? (cert as Placement[]) : null;
  // 解があるときの初期値：最後の RG の直前（全部のバケツが同じ高さに埋まった所）
  const rg = pieces.lastIndexOf('L');
  const [upto, setUpto] = useState(rg >= 0 ? rg : pieces.length);
  const wrapRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);

  // 遊ぶ部分の上端（初めから埋まったマスがある、いちばん上の行の1つ上）
  const playTop = useMemo(() => {
    for (let r = rows - 1; r >= 0; r--) if (board[r].includes('#')) return r + 1;
    return 0;
  }, [board, rows]);

  const state = useMemo(() => (placements ? replay(instance, pieces, placements, upto) : null), [instance, pieces, placements, upto]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 行の少ない小さな盤面（問題の説明の例など）は大きく描く。帰着で作る縦長の盤面は 16px まで
  const maxCell = rows <= 12 ? 34 : 16;
  const s = Math.max(3, Math.min(maxCell, Math.floor((Math.min(width, 420) - 4) / cols)));

  // 最初は盤面の下端を見せる
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [s, rows]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0) return;
    const dpr = window.devicePixelRatio || 1;
    const W = cols * s;
    const Hpx = rows * s;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(Hpx * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${Hpx}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const col = {
      surface: css(canvas, '--surface'),
      surface2: css(canvas, '--surface-2'),
      ink: css(canvas, '--ink'),
      edge: css(canvas, '--edge'),
      faint: css(canvas, '--edge-faint'),
      src: css(canvas, '--hl-src'),
      srcSoft: css(canvas, '--hl-src-soft'),
      fresh: css(canvas, '--hl-new'),
      freshSoft: css(canvas, '--hl-new-soft'),
    };
    const y = (r: number) => (rows - 1 - r) * s; // 行 r（下から）の上端
    ctx.fillStyle = col.surface;
    ctx.fillRect(0, 0, W, Hpx);
    for (let c = 0; c < cols; c++) {
      const key = `cell:${columnId(c)}`;
      const em = emphasisOf(view, key);
      if (em !== 'none') {
        ctx.fillStyle = em === 'src' ? col.srcSoft : col.freshSoft;
        ctx.fillRect(c * s, 0, s, Hpx);
      }
      const shown = isVisible(view, key);
      for (let r = 0; r < rows; r++) {
        let fill: string | null = null;
        if (state) {
          const o = state.owner[r * cols + c];
          if (o === -1) fill = col.edge;
          else if (o > 0) fill = PIECE_COLOR[pieces[o - 1]];
        } else if (shown && board[r][c] === '#') fill = col.edge;
        if (!fill) continue;
        ctx.fillStyle = fill;
        ctx.fillRect(c * s, y(r), s, s);
      }
    }
    if (s >= 6) {
      ctx.strokeStyle = col.faint;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = 0; c <= cols; c++) {
        ctx.moveTo(c * s + 0.5, 0);
        ctx.lineTo(c * s + 0.5, Hpx);
      }
      for (let r = 0; r <= rows; r++) {
        ctx.moveTo(0, r * s + 0.5);
        ctx.lineTo(W, r * s + 0.5);
      }
      ctx.stroke();
    }
    // 強調した列の枠（色だけに頼らないため、実線＝変換元、破線＝新しく作られた）
    for (let c = 0; c < cols; c++) {
      const em = emphasisOf(view, `cell:${columnId(c)}`);
      if (em === 'none') continue;
      ctx.strokeStyle = em === 'src' ? col.src : col.fresh;
      ctx.lineWidth = 1.5;
      ctx.setLineDash(em === 'fresh' ? [4, 3] : []);
      ctx.strokeRect(c * s + 1, 1, s - 2, Hpx - 2);
    }
    ctx.setLineDash([]);
    // 駒を動かすための空き行との境目
    ctx.strokeStyle = col.ink;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(0, y(playTop - 1) + 0.5);
    ctx.lineTo(W, y(playTop - 1) + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, 0.75, W - 1.5, Hpx - 1.5);
  }, [width, s, rows, cols, board, view, state, pieces, playTop]);

  const groups = hint?.pieceGroups ?? [{ label: dict.tetris.pieces, from: 0, to: pieces.length }];

  return (
    <div role="img" aria-label={title} className="flex h-full flex-col gap-3 overflow-auto p-3 text-sm lg:flex-row">
      <div ref={wrapRef} className="flex min-w-0 flex-col items-center lg:w-1/2">
        {hint && (
          <div className="flex" style={{ width: cols * s }} aria-hidden="true">
            {hint.columnGroups.map((g) => (
              <span key={g.label} className="truncate border-x border-transparent text-center text-xs font-semibold text-muted" style={{ width: (g.to - g.from) * s }}>
                {g.label}
              </span>
            ))}
          </div>
        )}
        <div ref={scrollRef} className="max-h-[22rem] overflow-y-auto sm:max-h-[26rem] lg:max-h-[27rem]">
          <canvas ref={canvasRef} />
        </div>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <ParamChip refKey="param:goal" view={view} label={fmt(dict.tetris.goal, { goal: instance.goal })} />
        {placements && (
          <label className="block">
            <span className="text-xs font-semibold text-muted">{dict.tetris.replay}</span>
            <input
              type="range"
              min={0}
              max={pieces.length}
              value={upto}
              onChange={(e) => setUpto(Number(e.target.value))}
              className="block w-full accent-[var(--sol)]"
            />
            <span className="font-mono text-xs">{fmt(dict.tetris.replayValue, { n: upto, total: pieces.length, cleared: state?.cleared ?? 0 })}</span>
          </label>
        )}
        <p className="text-xs font-semibold text-muted">{dict.tetris.pieces}</p>
        <ol className="space-y-1">
          {groups.map((g) => {
            const keys = Array.from({ length: g.to - g.from }, (_, k) => `item:${pieceId(g.from + k)}`);
            if (!keys.some((k) => isVisible(view, k))) return null;
            const em: Emphasis = keys.some((k) => emphasisOf(view, k) === 'fresh') ? 'fresh' : keys.some((k) => emphasisOf(view, k) === 'src') ? 'src' : 'none';
            return (
              <li key={g.from} data-ref={keys[0]} className={`rounded-md border border-line px-2 py-1 ${chipClass(em)}`}>
                <span className="mr-2 font-semibold">{g.label === 'end' ? dict.tetris.end : g.label}</span>
                <span className="font-mono text-xs break-words">{compress(pieces.slice(g.from, g.to))}</span>
              </li>
            );
          })}
        </ol>
        <p className="text-xs text-muted">{dict.tetris.names}</p>
      </div>
    </div>
  );
}
