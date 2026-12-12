import { cellId, type GridCells } from '@/core/shared/grid';
import { emphasisOf, isVisible, type RendererProps } from '../types';

/** マス目の問題（ラテン方陣・数独）。box を持つものはブロックの太線を引く */
export interface GridLike {
  cells: GridCells;
  box?: number;
}

const CELL = 10;

/**
 * マス目の描画。書かれた数字は濃く、解で埋めた数字は解の色で表示する。
 * 強調は色に加えて枠線の種類（実線＝変換元、破線＝新しく作られた）でも示す。
 */
export function GridView({ instance, view, cert, title }: RendererProps<GridLike>) {
  const { cells, box } = instance;
  const n = cells.length;
  const size = n * CELL;
  const filled = Array.isArray(cert) ? (cert as number[][]) : null;
  const fontSize = n > 9 ? 4.6 : 5.6;
  const pad = 1.2;

  return (
    <div role="img" aria-label={title} className="flex h-full items-center justify-center overflow-auto p-3">
      {/* 小さい盤面が画面いっぱいに拡大されないよう、1マスあたりの大きさに上限を設ける */}
      <svg
        viewBox={`${-pad} ${-pad} ${size + 2 * pad} ${size + 2 * pad}`}
        className="h-full max-h-full w-full"
        style={{ maxWidth: `${n * 4}rem` }}
        preserveAspectRatio="xMidYMid meet"
      >
        {cells.map((row, r) =>
          row.map((v, c) => {
            const key = `cell:${cellId(r, c)}`;
            const show = isVisible(view, key);
            const em = emphasisOf(view, key);
            const solved = v === null && filled?.[r]?.[c] !== undefined ? filled[r][c] : null;
            let fill = 'var(--surface)';
            if (em === 'src') fill = 'var(--hl-src-soft)';
            else if (em === 'fresh') fill = 'var(--hl-new-soft)';
            else if (show && v === null) fill = 'var(--surface-2)';
            return (
              <g key={key} data-ref={key} className={em === 'fresh' ? 'fig-new' : undefined}>
                <rect x={c * CELL} y={r * CELL} width={CELL} height={CELL} fill={fill} stroke="var(--edge-faint)" strokeWidth={0.3} />
                {show && v !== null && (
                  <text x={c * CELL + CELL / 2} y={r * CELL + CELL / 2 + 0.3} textAnchor="middle" dominantBaseline="central" fontSize={fontSize} fontWeight={700} fill="var(--ink)">
                    {v}
                  </text>
                )}
                {show && solved !== null && (
                  <text x={c * CELL + CELL / 2} y={r * CELL + CELL / 2 + 0.3} textAnchor="middle" dominantBaseline="central" fontSize={fontSize} fontWeight={600} fill="var(--sol)">
                    {solved}
                  </text>
                )}
              </g>
            );
          }),
        )}
        {/* ブロックの境目と外枠 */}
        {box !== undefined &&
          Array.from({ length: box - 1 }, (_, i) => (i + 1) * box * CELL).map((p) => (
            <g key={p}>
              <line x1={p} y1={0} x2={p} y2={size} stroke="var(--ink)" strokeWidth={0.7} />
              <line x1={0} y1={p} x2={size} y2={p} stroke="var(--ink)" strokeWidth={0.7} />
            </g>
          ))}
        <rect x={0} y={0} width={size} height={size} fill="none" stroke="var(--ink)" strokeWidth={0.9} />
        {/* 強調の枠は最後に重ねる（隣のマスに隠れないように） */}
        {cells.map((row, r) =>
          row.map((_, c) => {
            const em = emphasisOf(view, `cell:${cellId(r, c)}`);
            if (em === 'none') return null;
            return (
              <rect
                key={`${r}-${c}`}
                x={c * CELL + 0.6}
                y={r * CELL + 0.6}
                width={CELL - 1.2}
                height={CELL - 1.2}
                fill="none"
                stroke={em === 'src' ? 'var(--hl-src)' : 'var(--hl-new)'}
                strokeWidth={em === 'src' ? 1 : 0.6}
                strokeDasharray={em === 'fresh' ? '1.4 1' : undefined}
                rx={0.8}
              />
            );
          }),
        )}
      </svg>
    </div>
  );
}
