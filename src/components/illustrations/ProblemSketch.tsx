import type { ProblemId } from '@/core/types';
import { getDict, type Dictionary, type Lang } from '@/i18n';

/**
 * 問題のイメージを伝える小さなポンチ絵（装飾。意味は周りの文章で伝える）。
 * 座標は viewBox 120×72 で描く。色はテーマ変数を使い、ダークモードでも読めるようにする。
 */

type Pt = readonly [number, number];

const INK = 'var(--ink)';
const EDGE = 'var(--edge)';
const SURFACE = 'var(--surface)';
const ACCENT = 'var(--accent)';
const SOL = 'var(--sol)';

/** 正五角形の頂点（上から時計回り） */
const PENTA: Pt[] = [0, 1, 2, 3, 4].map((i) => {
  const a = (-90 + 72 * i) * (Math.PI / 180);
  return [60 + 27 * Math.cos(a), 38 + 27 * Math.sin(a)] as const;
});

function Edge({ a, b, strong = false, color = ACCENT }: { a: Pt; b: Pt; strong?: boolean; color?: string }) {
  return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={strong ? color : EDGE} strokeWidth={strong ? 3 : 1.4} strokeLinecap="round" />;
}

/** 有向辺（頂点の円に重ならないよう端を縮める） */
function Arc({ a, b, strong = false }: { a: Pt; b: Pt; strong?: boolean }) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const s: Pt = [a[0] + ux * 7, a[1] + uy * 7];
  const e: Pt = [b[0] - ux * 8, b[1] - uy * 8];
  const color = strong ? ACCENT : EDGE;
  const head = `M${e[0]} ${e[1]} L${e[0] - ux * 6 - uy * 3.5} ${e[1] - uy * 6 + ux * 3.5} L${e[0] - ux * 6 + uy * 3.5} ${e[1] - uy * 6 - ux * 3.5} Z`;
  return (
    <g>
      <line x1={s[0]} y1={s[1]} x2={e[0]} y2={e[1]} stroke={color} strokeWidth={strong ? 2.4 : 1.3} strokeLinecap="round" />
      <path d={head} fill={color} />
    </g>
  );
}

function Node({ p, fill = SURFACE, stroke = INK, label, dash }: { p: Pt; fill?: string; stroke?: string; label?: string; dash?: string }) {
  return (
    <g>
      <circle cx={p[0]} cy={p[1]} r={6.5} fill={fill} stroke={stroke} strokeWidth={1.6} strokeDasharray={dash} />
      {label && (
        <text x={p[0]} y={p[1] + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={7} fontWeight={700} fill={fill === SURFACE ? INK : SURFACE}>
          {label}
        </text>
      )}
    </g>
  );
}

const pairs = (list: [number, number][], pts: Pt[]) => list.map(([i, j]) => [pts[i], pts[j]] as const);

function GraphSketch({ edges, strong = [], filled = [], color = ACCENT }: { edges: [number, number][]; strong?: [number, number][]; filled?: number[]; color?: string }) {
  const key = (i: number, j: number) => (i < j ? `${i}-${j}` : `${j}-${i}`);
  const strongSet = new Set(strong.map(([i, j]) => key(i, j)));
  return (
    <>
      {edges.map(([i, j]) => (
        <Edge key={key(i, j)} a={PENTA[i]} b={PENTA[j]} strong={strongSet.has(key(i, j))} color={color} />
      ))}
      {PENTA.map((p, i) => (
        <Node key={i} p={p} fill={filled.includes(i) ? color : SURFACE} stroke={filled.includes(i) ? color : INK} />
      ))}
    </>
  );
}

const C5: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 0],
];

function Clause({ x, y, w, text }: { x: number; y: number; w: number; text: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={16} rx={8} fill={SURFACE} stroke={EDGE} strokeWidth={1.2} />
      <text x={x + w / 2} y={y + 8.5} textAnchor="middle" dominantBaseline="central" fontSize={8.5} fontFamily="ui-monospace, monospace" fill={INK}>
        {text}
      </text>
    </g>
  );
}

function Chip({ x, y, text, on }: { x: number; y: number; text: string; on: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={30} height={14} rx={4} fill={on ? SOL : SURFACE} stroke={on ? SOL : EDGE} strokeWidth={1.2} />
      <text x={x + 15} y={y + 7.5} textAnchor="middle" dominantBaseline="central" fontSize={8} fontWeight={600} fill={on ? SURFACE : INK}>
        {text}
      </text>
    </g>
  );
}

function Tile({ x, y, n, on }: { x: number; y: number; n: number; on: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={18} height={18} rx={3} fill={on ? ACCENT : SURFACE} stroke={on ? ACCENT : EDGE} strokeWidth={1.3} />
      <text x={x + 9} y={y + 9.5} textAnchor="middle" dominantBaseline="central" fontSize={9} fontWeight={700} fill={on ? SURFACE : INK}>
        {n}
      </text>
    </g>
  );
}

/** 小さなマス目。values の 0 は空き、負の数は「埋めた数字」（強調色） */
function MiniGrid({ x, y, cell, values, box }: { x: number; y: number; cell: number; values: number[][]; box?: number }) {
  const n = values.length;
  return (
    <g>
      {values.map((row, r) =>
        row.map((v, c) => (
          <g key={`${r}-${c}`}>
            <rect x={x + c * cell} y={y + r * cell} width={cell} height={cell} fill={v === 0 ? 'var(--surface-2)' : v < 0 ? 'var(--accent-soft)' : SURFACE} stroke={EDGE} strokeWidth={0.8} />
            {v !== 0 && (
              <text x={x + c * cell + cell / 2} y={y + r * cell + cell / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={cell * 0.58} fontWeight={700} fill={v < 0 ? ACCENT : INK}>
                {Math.abs(v)}
              </text>
            )}
          </g>
        )),
      )}
      {box !== undefined &&
        Array.from({ length: n / box - 1 }, (_, i) => (i + 1) * box * cell).map((p) => (
          <g key={p}>
            <line x1={x + p} y1={y} x2={x + p} y2={y + n * cell} stroke={INK} strokeWidth={1.6} />
            <line x1={x} y1={y + p} x2={x + n * cell} y2={y + p} stroke={INK} strokeWidth={1.6} />
          </g>
        ))}
      <rect x={x} y={y} width={n * cell} height={n * cell} fill="none" stroke={INK} strokeWidth={1.6} />
    </g>
  );
}

function Body({ problem, dict }: { problem: ProblemId; dict: Dictionary }) {
  switch (problem) {
    case 'sat':
      return (
        <>
          <Clause x={4} y={8} w={78} text="x₁∨¬x₂∨x₃∨x₄" />
          <text x={88} y={17} fontSize={10} fill={EDGE}>
            ∧
          </text>
          <Clause x={58} y={28} w={58} text="¬x₁∨x₂" />
          <Chip x={6} y={52} text={`x₁ ${dict.cert.falseV}`} on={false} />
          <Chip x={42} y={52} text={`x₂ ${dict.cert.trueV}`} on />
          <Chip x={78} y={52} text={`x₃ ${dict.cert.falseV}`} on={false} />
        </>
      );
    case '3sat':
      return (
        <>
          <Clause x={4} y={14} w={56} text="x₁∨x₂∨¬x₃" />
          <Clause x={62} y={14} w={54} text="¬x₁∨x₃" />
          <Clause x={4} y={40} w={56} text="¬x₂∨x₃∨x₄" />
          <Clause x={62} y={40} w={54} text="x₁∨¬x₄" />
        </>
      );
    case 'planar-3sat': {
      // 変数を一列に並べ、節を線の上下に交差なく描く
      const xs = [14, 37, 60, 83, 106];
      const bar = (y: number, from: number, to: number, legs: number[], dir: 1 | -1) => (
        <g stroke={ACCENT} strokeWidth={2.2} strokeLinecap="round">
          <line x1={xs[from]} y1={y} x2={xs[to]} y2={y} />
          {legs.map((i) => (
            <line key={i} x1={xs[i]} y1={y} x2={xs[i]} y2={36 + dir * 6} />
          ))}
        </g>
      );
      return (
        <>
          <line x1={4} y1={36} x2={116} y2={36} stroke={EDGE} strokeWidth={1.4} />
          {bar(8, 0, 4, [0, 2, 4], -1)}
          {bar(20, 0, 1, [0, 1], -1)}
          {bar(20, 2, 3, [2, 3], -1)}
          {bar(60, 1, 4, [1, 4], 1)}
          {bar(50, 2, 3, [2, 3], 1)}
          {xs.map((x, i) => (
            <circle key={i} cx={x} cy={36} r={5.5} fill={SURFACE} stroke={INK} strokeWidth={1.6} />
          ))}
        </>
      );
    }
    case 'planar-positive-1-in-3-sat': {
      // 否定のない3変数の節を線の上下に。真の変数（塗った丸）は、どの節にもちょうど1つ
      const xs = [22, 47, 72, 97];
      const bar = (y: number, legs: number[], dir: 1 | -1) => (
        <g stroke={ACCENT} strokeWidth={2.2} strokeLinecap="round">
          <line x1={xs[legs[0]]} y1={y} x2={xs[legs[legs.length - 1]]} y2={y} />
          {legs.map((i) => (
            <line key={i} x1={xs[i]} y1={y} x2={xs[i]} y2={36 + dir * 6} />
          ))}
        </g>
      );
      return (
        <>
          <line x1={6} y1={36} x2={114} y2={36} stroke={EDGE} strokeWidth={1.4} />
          {bar(12, [0, 1, 2], -1)}
          {bar(60, [1, 2, 3], 1)}
          {xs.map((x, i) => (
            <circle key={i} cx={x} cy={36} r={5.5} fill={i === 0 || i === 3 ? SOL : SURFACE} stroke={INK} strokeWidth={1.6} />
          ))}
        </>
      );
    }
    case 'kakuro': {
      // 解説の例と同じ 3×3 の盤面：黒マスの斜線の右上が横の和、左下が縦の和
      const cell = 18;
      const x0 = 33;
      const y0 = 9;
      const clues: Record<string, [number, number]> = { '0,0': [0, 0], '0,1': [4, 0], '0,2': [3, 0], '1,0': [0, 3], '2,0': [0, 4] };
      const digits: Record<string, number> = { '1,1': 1, '1,2': 2, '2,1': 3, '2,2': 1 };
      return (
        <>
          {[0, 1, 2].flatMap((r) =>
            [0, 1, 2].map((q) => {
              const key = `${r},${q}`;
              const x = x0 + q * cell;
              const y = y0 + r * cell;
              const clue = clues[key];
              if (clue) {
                return (
                  <g key={key}>
                    <rect x={x} y={y} width={cell} height={cell} fill={INK} stroke={INK} strokeWidth={0.8} />
                    <line x1={x} y1={y} x2={x + cell} y2={y + cell} stroke={SURFACE} strokeWidth={0.9} />
                    {clue[0] > 0 && (
                      <text x={x + 5} y={y + cell - 4} textAnchor="middle" dominantBaseline="central" fontSize={6.5} fontWeight={700} fill={SURFACE}>
                        {clue[0]}
                      </text>
                    )}
                    {clue[1] > 0 && (
                      <text x={x + cell - 5} y={y + 5} textAnchor="middle" dominantBaseline="central" fontSize={6.5} fontWeight={700} fill={SURFACE}>
                        {clue[1]}
                      </text>
                    )}
                  </g>
                );
              }
              return (
                <g key={key}>
                  <rect x={x} y={y} width={cell} height={cell} fill={SURFACE} stroke={INK} strokeWidth={0.8} />
                  <text x={x + cell / 2} y={y + cell / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={700} fill={SOL}>
                    {digits[key]}
                  </text>
                </g>
              );
            }),
          )}
        </>
      );
    }
    case 'independent-set':
      // どの2つも隣り合わない頂点（0 と 2）を選ぶ
      return <GraphSketch edges={[...C5, [1, 3]]} filled={[0, 2]} />;
    case 'vertex-cover':
      // 選んだ頂点で、すべての辺の端を押さえる
      return <GraphSketch edges={[...C5, [1, 3]]} strong={[...C5, [1, 3]]} filled={[1, 3, 4]} color={SOL} />;
    case 'clique':
      return (
        <GraphSketch
          edges={[...C5, [0, 2], [1, 4], [2, 4]]}
          strong={[
            [0, 1],
            [0, 2],
            [0, 4],
            [1, 2],
            [1, 4],
            [2, 4],
          ]}
          filled={[0, 1, 2, 4]}
        />
      );
    case '3-coloring': {
      const colors = ['var(--c1)', 'var(--c2)', 'var(--c1)', 'var(--c2)', 'var(--c3)'];
      // 隣り合う頂点は別の色（色だけに頼らない説明は周りの文章で行う）
      return (
        <>
          {[...C5, [1, 4] as [number, number]].map(([i, j]) => (
            <Edge key={`${i}-${j}`} a={PENTA[i]} b={PENTA[j]} />
          ))}
          {PENTA.map((p, i) => (
            <Node key={i} p={p} fill={colors[i]} stroke={colors[i]} />
          ))}
        </>
      );
    }
    case 'directed-hamiltonian-cycle':
      return (
        <>
          {C5.map(([i, j]) => (
            <Arc key={`${i}-${j}`} a={PENTA[i]} b={PENTA[j]} strong />
          ))}
          <Arc a={PENTA[3]} b={PENTA[1]} />
          <Arc a={PENTA[0]} b={PENTA[2]} />
          {PENTA.map((p, i) => (
            <Node key={i} p={p} />
          ))}
        </>
      );
    case 'hamiltonian-cycle':
      return (
        <GraphSketch
          edges={[...C5, [1, 3], [2, 4]]}
          strong={[
            [0, 1],
            [1, 3],
            [3, 2],
            [2, 4],
            [4, 0],
          ]}
        />
      );
    case 'hamiltonian-path': {
      const pts: Pt[] = [
        [14, 20],
        [38, 54],
        [60, 20],
        [82, 54],
        [106, 20],
      ];
      return (
        <>
          <Edge a={pts[0]} b={pts[2]} />
          <Edge a={pts[1]} b={pts[3]} />
          {pairs(
            [
              [0, 1],
              [1, 2],
              [2, 3],
              [3, 4],
            ],
            pts,
          ).map(([a, b], i) => (
            <Edge key={i} a={a} b={b} strong />
          ))}
          {pts.map((p, i) => (
            <Node key={i} p={p} label={i === 0 ? 's' : i === 4 ? 't' : undefined} fill={i === 0 || i === 4 ? ACCENT : SURFACE} stroke={i === 0 || i === 4 ? ACCENT : INK} />
          ))}
        </>
      );
    }
    case 'subset-sum': {
      const nums = [3, 8, 5, 7, 2];
      const on = [false, true, true, false, true];
      return (
        <>
          {nums.map((n, i) => (
            <Tile key={i} x={6 + i * 22} y={14} n={n} on={on[i]} />
          ))}
          <text x={60} y={56} textAnchor="middle" fontSize={11} fontWeight={700} fill={INK}>
            8 + 5 + 2 = <tspan fill={ACCENT}>15</tspan>
          </text>
        </>
      );
    }
    case 'tripartite-triangle-partition': {
      // 三角形の格子。上向きの三角形だけで辺を残らず分けた様子（頂点の色は3つのグループ）
      const pt = (a: number, b: number): Pt => [26 + a * 26 + b * 13, 62 - b * 23];
      const ups: [number, number][] = [
        [0, 0],
        [1, 0],
        [2, 0],
        [0, 1],
        [1, 1],
      ];
      const groupColor = ['var(--c1)', 'var(--c2)', 'var(--c3)'];
      const verts: [number, number][] = [
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
        [0, 1],
        [1, 1],
        [2, 1],
        [0, 2],
        [1, 2],
      ];
      return (
        <>
          {ups.map(([a, b]) => {
            const [p, q, r] = [pt(a, b), pt(a + 1, b), pt(a, b + 1)];
            return (
              <polygon
                key={`${a}${b}`}
                points={`${p[0]},${p[1]} ${q[0]},${q[1]} ${r[0]},${r[1]}`}
                fill="var(--sol-soft)"
                stroke={SOL}
                strokeWidth={1.8}
                strokeLinejoin="round"
              />
            );
          })}
          {verts.map(([a, b]) => (
            <circle key={`${a}${b}`} cx={pt(a, b)[0]} cy={pt(a, b)[1]} r={4.2} fill={groupColor[(((a - b) % 3) + 3) % 3]} stroke={INK} strokeWidth={1.1} />
          ))}
        </>
      );
    }
    case 'latin-square-completion':
      return (
        <>
          <MiniGrid
            x={33}
            y={9}
            cell={18}
            values={[
              [-3, -1, 2],
              [1, -2, -3],
              [-2, 3, -1],
            ]}
          />
        </>
      );
    case 'sudoku':
      return (
        <MiniGrid
          x={30}
          y={2}
          cell={17}
          box={2}
          values={[
            [1, 0, -3, 4],
            [0, 4, 1, 0],
            [2, 0, 4, -3],
            [0, 3, 0, 1],
          ]}
        />
      );
    case 'heyawake':
      return (
        <g transform="translate(20 16)">
          <rect width="80" height="40" fill={SURFACE} />
          <rect width="20" height="20" fill={INK} />
          <rect x="60" y="20" width="20" height="20" fill={INK} />
          <path d="M20 0V40M60 0V40M0 20H80" fill="none" stroke={EDGE} strokeWidth="0.8" />
          <rect width="40" height="40" fill="none" stroke={INK} strokeWidth="1.5" />
          <rect x="40" width="40" height="40" fill="none" stroke={INK} strokeWidth="1.5" />
          <text x="4" y="13" fontSize="10" fill={SURFACE}>1</text>
          <text x="44" y="13" fontSize="10" fill={INK}>1</text>
        </g>
      );
    case 'nurikabe': {
      // 解き終えた小さな盤面（# が黒マス）
      const board = ['3..#2', '####.', '1#.##', '##2#1'];
      const cell = 14;
      return (
        <>
          {board.map((row, r) =>
            [...row].map((ch, c) => (
              <g key={`${r}-${c}`}>
                <rect
                  x={25 + c * cell}
                  y={8 + r * cell}
                  width={cell}
                  height={cell}
                  fill={ch === '#' ? INK : SURFACE}
                  fillOpacity={ch === '#' ? 0.85 : 1}
                  stroke={EDGE}
                  strokeWidth={0.8}
                />
                {/\d/.test(ch) && (
                  <text x={25 + c * cell + cell / 2} y={8 + r * cell + cell / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={9} fontWeight={700} fill={INK}>
                    {ch}
                  </text>
                )}
              </g>
            )),
          )}
          <rect x={25} y={8} width={5 * cell} height={4 * cell} fill="none" stroke={INK} strokeWidth={1.4} />
        </>
      );
    }
    case '3dm': {
      // 3列の要素と、選んだ三つ組（太線）・選ばなかった三つ組（細線）
      const y = (i: number) => 14 + i * 22;
      const xs = [18, 60, 102];
      const pick: [number, number, number][] = [
        [0, 1, 2],
        [1, 2, 0],
        [2, 0, 1],
      ];
      const other: [number, number, number][] = [[0, 0, 0]];
      return (
        <>
          {other.map((t, k) => (
            <polyline key={`o${k}`} points={t.map((v, d) => `${xs[d]},${y(v)}`).join(' ')} fill="none" stroke={EDGE} strokeWidth={1.2} strokeDasharray="3 2" />
          ))}
          {pick.map((t, k) => (
            <polyline key={k} points={t.map((v, d) => `${xs[d]},${y(v)}`).join(' ')} fill="none" stroke={ACCENT} strokeWidth={2.4} strokeLinejoin="round" />
          ))}
          {xs.map((x, d) => [0, 1, 2].map((i) => <circle key={`${d}-${i}`} cx={x} cy={y(i)} r={4.2} fill={SURFACE} stroke={INK} strokeWidth={1.2} />))}
        </>
      );
    }
    case '4-partition':
    case '3-partition': {
      // 数のタイルを、同じ長さの棚に詰める
      const k = problem === '3-partition' ? 3 : 4;
      const rowsOf = k === 3 ? [[3, 3, 4], [4, 3, 3]] : [[2, 3, 2, 3], [3, 2, 2, 3]];
      const unit = k === 3 ? 9 : 8;
      return (
        <>
          {rowsOf.map((row, r) => {
            let x = 15;
            return (
              <g key={r}>
                {row.map((n, i) => {
                  const w = n * unit;
                  const el = <rect key={i} x={x} y={12 + r * 26} width={w - 2} height={18} rx={2} fill={(i + r) % 2 ? ACCENT : SURFACE} stroke={INK} strokeWidth={1.1} />;
                  x += w;
                  return el;
                })}
              </g>
            );
          })}
          <line x1={15 + 10 * unit - 1} y1={6} x2={15 + 10 * unit - 1} y2={64} stroke={SOL} strokeWidth={1.6} strokeDasharray="3 2" />
        </>
      );
    }
    case 'tetris': {
      // 2つのバケツが同じ高さに埋まった盤面と、右の錠
      const cell = 6;
      const art = ['.....#.....#..', '##.###.##.###.', '######.######.', '#######.#####.', '##############.'.slice(0, 14)];
      return (
        <>
          {art.map((row, r) =>
            [...row].map((ch, c) =>
              ch === '#' ? <rect key={`${r}-${c}`} x={18 + c * cell} y={36 + r * cell} width={cell - 0.6} height={cell - 0.6} fill={c % 7 < 3 ? ACCENT : EDGE} /> : null,
            ),
          )}
          <rect x={72} y={8} width={cell * 3 - 0.6} height={cell - 0.6} fill={SOL} />
          <rect x={72} y={8 + cell} width={cell - 0.6} height={cell - 0.6} fill={SOL} />
          <rect x={17} y={35} width={14 * cell + 2} height={5 * cell + 2} fill="none" stroke={INK} strokeWidth={1.3} />
        </>
      );
    }
    case 'knapsack':
      return (
        <>
          {/* 品物 */}
          <rect x={6} y={10} width={16} height={16} rx={2} fill={ACCENT} />
          <rect x={26} y={6} width={22} height={20} rx={2} fill={SURFACE} stroke={EDGE} strokeWidth={1.3} />
          <rect x={6} y={32} width={26} height={14} rx={2} fill={ACCENT} />
          <rect x={36} y={32} width={12} height={14} rx={2} fill={SURFACE} stroke={EDGE} strokeWidth={1.3} />
          <path d="M54 36 L66 36" stroke={EDGE} strokeWidth={1.4} />
          <path d="M66 36 l-5 -3 v6 z" fill={EDGE} />
          {/* ナップサック */}
          <path d="M82 18 q0 -8 12 -8 q12 0 12 8" fill="none" stroke={INK} strokeWidth={1.6} />
          <path d="M74 22 h40 l-4 40 h-32 z" fill={SURFACE} stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
          <rect x={82} y={34} width={10} height={10} rx={1.5} fill={ACCENT} />
          <rect x={94} y={40} width={12} height={8} rx={1.5} fill={ACCENT} />
        </>
      );
    case 'circuit-sat': {
      // 入力2本 → NOT → AND → 出力。1 の流れる線を太く
      const gate = (x: number, y: number, sym: string, strong: boolean) => (
        <g>
          <rect x={x - 11} y={y - 8} width={22} height={16} rx={sym === '¬' ? 8 : 3} fill={SURFACE} stroke={strong ? ACCENT : INK} strokeWidth={1.5} />
          <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={700} fill={ACCENT}>
            {sym}
          </text>
        </g>
      );
      return (
        <>
          <path d="M18 22 C40 22 50 30 69 30" fill="none" stroke={SOL} strokeWidth={2.6} />
          <path d="M18 52 H39" fill="none" stroke={EDGE} strokeWidth={1.3} />
          <path d="M61 52 C66 52 64 42 69 42" fill="none" stroke={SOL} strokeWidth={2.6} />
          <path d="M91 36 H108" stroke={SOL} strokeWidth={2.6} />
          <path d="M108 32 l6 4 l-6 4 z" fill={SOL} />
          <Node p={[12, 22]} label="1" fill={SOL} stroke={SOL} />
          <Node p={[12, 52]} label="0" />
          {gate(50, 52, '¬', false)}
          {gate(80, 36, '∧', true)}
        </>
      );
    }
    case 'set-packing':
    case 'set-cover':
    case 'exact-cover':
    case 'hitting-set': {
      // 横に並んだ要素（点）と、それを囲む集合（角丸の枠）。選んだ集合・要素を強調する
      const xs = [16, 34, 52, 70, 88, 106];
      const sets: { from: number; to: number; row: number }[] =
        problem === 'set-cover'
          ? [
              { from: 0, to: 2, row: 0 },
              { from: 2, to: 4, row: 1 },
              { from: 3, to: 5, row: 0 },
            ]
          : [
              { from: 0, to: 1, row: 0 },
              { from: 1, to: 3, row: 1 },
              { from: 2, to: 3, row: 0 },
              { from: 4, to: 5, row: 1 },
            ];
      const chosen =
        problem === 'set-cover' ? [0, 2] : problem === 'exact-cover' ? [0, 2, 3] : problem === 'set-packing' ? [0, 2, 3] : [];
      const picked = problem === 'hitting-set' ? [0, 2, 4] : [];
      const y = (row: number) => 14 + row * 28;
      return (
        <>
          {sets.map((s, i) => (
            <rect
              key={i}
              x={xs[s.from] - 9}
              y={y(s.row)}
              width={xs[s.to] - xs[s.from] + 18}
              height={18}
              rx={9}
              fill={chosen.includes(i) ? 'var(--sol-soft)' : 'none'}
              stroke={chosen.includes(i) ? SOL : EDGE}
              strokeWidth={chosen.includes(i) ? 2.2 : 1.3}
            />
          ))}
          {sets.map((s, i) =>
            xs.slice(s.from, s.to + 1).map((x, j) => (
              <circle key={`${i}-${j}`} cx={x} cy={y(s.row) + 9} r={4} fill={picked.includes(s.from + j) ? ACCENT : SURFACE} stroke={INK} strokeWidth={1.2} />
            )),
          )}
        </>
      );
    }
    case 'degree-constrained-spanning-tree':
      // 五角形と対角線のうち、どの頂点にも2本以下しか接しない木（太線）
      return (
        <GraphSketch
          edges={[...C5, [0, 2], [0, 3]]}
          strong={[
            [1, 2],
            [2, 0],
            [0, 3],
            [3, 4],
          ]}
          color={SOL}
        />
      );
    case 'partition-into-triangles': {
      // 塗った三角形2つと、それをつなぐ細い辺
      const pts: Pt[] = [
        [14, 58],
        [44, 58],
        [29, 16],
        [76, 58],
        [106, 58],
        [91, 16],
      ];
      return (
        <>
          <path d={`M${pts[0]}L${pts[1]}L${pts[2]}Z`} fill="var(--sol-soft)" stroke={SOL} strokeWidth={2.4} strokeLinejoin="round" />
          <path d={`M${pts[3]}L${pts[4]}L${pts[5]}Z`} fill="var(--sol-soft)" stroke={SOL} strokeWidth={2.4} strokeLinejoin="round" />
          <Edge a={pts[1]} b={pts[3]} />
          <Edge a={pts[2]} b={pts[5]} />
          <Edge a={pts[1]} b={pts[5]} />
          {pts.map((p, i) => (
            <Node key={i} p={p} />
          ))}
        </>
      );
    }
    case 'set-splitting': {
      // 要素を2色（2つの組）に塗り分け、どの集合の枠にも両方の色が入る
      const xs = [16, 34, 52, 70, 88, 106];
      const sets = [
        { from: 0, to: 1, row: 0 },
        { from: 1, to: 3, row: 1 },
        { from: 2, to: 3, row: 0 },
        { from: 4, to: 5, row: 1 },
      ];
      const y = (row: number) => 14 + row * 28;
      return (
        <>
          {sets.map((st, i) => (
            <rect key={i} x={xs[st.from] - 9} y={y(st.row)} width={xs[st.to] - xs[st.from] + 18} height={18} rx={9} fill="none" stroke={EDGE} strokeWidth={1.3} />
          ))}
          {sets.map((st, i) =>
            xs.slice(st.from, st.to + 1).map((x, j) => {
              const a = (st.from + j) % 2 === 0;
              return <circle key={`${i}-${j}`} cx={x} cy={y(st.row) + 9} r={4} fill={a ? SOL : ACCENT} stroke={a ? SOL : ACCENT} strokeWidth={1.2} />;
            }),
          )}
        </>
      );
    }
    case 'feedback-vertex-set':
    case 'feedback-arc-set': {
      // 有向閉路を1か所で断つ。頂点版は頂点を外し、辺版は辺を外す
      const cutV = problem === 'feedback-vertex-set' ? 0 : -1;
      return (
        <>
          {C5.map(([i, j]) =>
            problem === 'feedback-arc-set' && i === 0 ? (
              <g key={`${i}-${j}`}>
                <Arc a={PENTA[i]} b={PENTA[j]} />
                <path d={`M${(PENTA[0][0] + PENTA[1][0]) / 2 - 5} ${(PENTA[0][1] + PENTA[1][1]) / 2 - 5} l10 10 m0 -10 l-10 10`} stroke={ACCENT} strokeWidth={2.4} />
              </g>
            ) : (
              <Arc key={`${i}-${j}`} a={PENTA[i]} b={PENTA[j]} strong={problem === 'feedback-arc-set' || (i !== cutV && j !== cutV)} />
            ),
          )}
          <Arc a={PENTA[3]} b={PENTA[1]} />
          {PENTA.map((p, i) => (
            <Node key={i} p={p} fill={i === cutV ? 'var(--accent-soft)' : SURFACE} stroke={i === cutV ? ACCENT : INK} dash={i === cutV ? '2 2' : undefined} />
          ))}
        </>
      );
    }
    case 'chromatic-number': {
      // 4頂点がすべて隣り合うと4色が要る
      const pts: Pt[] = [
        [60, 10],
        [28, 60],
        [92, 60],
        [60, 42],
      ];
      const colors = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)'];
      return (
        <>
          {pairs(
            [
              [0, 1],
              [0, 2],
              [0, 3],
              [1, 2],
              [1, 3],
              [2, 3],
            ],
            pts,
          ).map(([a, b], i) => (
            <Edge key={i} a={a} b={b} />
          ))}
          {pts.map((p, i) => (
            <Node key={i} p={p} fill={colors[i]} stroke={colors[i]} label={String(i + 1)} />
          ))}
        </>
      );
    }
    case 'clique-cover': {
      // 頂点を、どれもクリークになる2つのグループに分ける
      const pts: Pt[] = [
        [18, 20],
        [42, 54],
        [18, 54],
        [78, 18],
        [102, 18],
        [90, 54],
      ];
      return (
        <>
          <rect x={7} y={9} width={46} height={56} rx={14} fill="var(--sol-soft)" stroke={SOL} strokeWidth={1.4} />
          <rect x={67} y={7} width={46} height={58} rx={14} fill="var(--sol-soft)" stroke={SOL} strokeWidth={1.4} />
          {pairs(
            [
              [0, 1],
              [0, 2],
              [1, 2],
              [3, 4],
              [3, 5],
              [4, 5],
              [1, 3],
            ],
            pts,
          ).map(([a, b], i) => (
            <Edge key={i} a={a} b={b} strong={i < 6} color={SOL} />
          ))}
          {pts.map((p, i) => (
            <Node key={i} p={p} />
          ))}
        </>
      );
    }
    case 'steiner-tree': {
      // 四角の端点を、中継点を通る軽い木で結ぶ
      const t: Pt[] = [
        [16, 14],
        [104, 14],
        [60, 64],
      ];
      const hub: Pt = [60, 32];
      return (
        <>
          <Edge a={t[0]} b={t[1]} />
          <Edge a={t[1]} b={t[2]} />
          {t.map((p, i) => (
            <Edge key={i} a={p} b={hub} strong color={SOL} />
          ))}
          <Node p={hub} />
          {t.map((p, i) => (
            <rect key={i} x={p[0] - 6.5} y={p[1] - 6.5} width={13} height={13} rx={2} fill={ACCENT} stroke={ACCENT} />
          ))}
        </>
      );
    }
    case 'job-sequencing': {
      // 時間軸に並べたジョブと締め切り。最後のジョブだけ締め切りを過ぎる
      const jobs = [
        { x: 10, w: 22, d: 36, late: false },
        { x: 32, w: 30, d: 66, late: false },
        { x: 62, w: 40, d: 84, late: true },
      ];
      return (
        <>
          <line x1={8} y1={52} x2={114} y2={52} stroke={INK} strokeWidth={1.3} />
          {jobs.map((j, i) => (
            <g key={i}>
              <rect x={j.x} y={22 + i * 0} width={j.w - 2} height={22} rx={3} fill={j.late ? 'var(--accent-soft)' : SURFACE} stroke={j.late ? ACCENT : INK} strokeWidth={1.3} strokeDasharray={j.late ? '3 2' : undefined} />
              <line x1={j.d} y1={48} x2={j.d} y2={60} stroke={j.late ? ACCENT : SOL} strokeWidth={1.6} />
              <path d={`M${j.d - 3} 63 h6 l-3 -4 z`} fill={j.late ? ACCENT : SOL} />
            </g>
          ))}
        </>
      );
    }
    case 'partition': {
      // 数を、合計の等しい2列に分ける
      const top = [5, 2, 3];
      const bottom = [4, 6];
      return (
        <>
          {top.map((n, i) => (
            <Tile key={`t${i}`} x={8 + i * 22} y={10} n={n} on />
          ))}
          {bottom.map((n, i) => (
            <Tile key={`b${i}`} x={8 + i * 22} y={42} n={n} on={false} />
          ))}
          <text x={112} y={23} textAnchor="end" fontSize={10.5} fontWeight={700} fill={ACCENT}>
            = 10
          </text>
          <text x={112} y={55} textAnchor="end" fontSize={10.5} fontWeight={700} fill={INK}>
            = 10
          </text>
        </>
      );
    }
    case 'tsp': {
      // 町を巡って戻る巡回路（太線）。道には長さがある
      const len: [number, number, string][] = [
        [0, 1, '2'],
        [1, 2, '3'],
        [2, 3, '1'],
        [3, 4, '2'],
        [4, 0, '2'],
      ];
      return (
        <>
          <GraphSketch edges={[...C5, [0, 2], [1, 3], [2, 4], [0, 3], [1, 4]]} strong={C5} />
          {len.map(([i, j, t]) => {
            const mx = (PENTA[i][0] + PENTA[j][0]) / 2;
            const my = (PENTA[i][1] + PENTA[j][1]) / 2;
            const ox = (mx - 60) * 0.32;
            const oy = (my - 38) * 0.32;
            return (
              <text key={t + i} x={mx + ox} y={my + oy + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={8} fontWeight={700} fill={ACCENT}>
                {t}
              </text>
            );
          })}
        </>
      );
    }
    case 'longest-path':
      // いちばん長い、同じ頂点を通らない道（太線）
      return (
        <GraphSketch
          edges={[...C5, [1, 3]]}
          strong={[
            [4, 0],
            [0, 1],
            [1, 3],
            [3, 2],
          ]}
        />
      );
    case 'light-up': {
      // 解いた小さな盤面：照明（丸）がすべての白マスを照らし、数字の黒マスの隣の照明の数が合う
      const board = ['...#..', '.1..2.', '..#...', '#...0.'];
      const lights = new Set(['0,2', '0,4', '1,0', '1,5', '2,3', '3,1']);
      const cell = 12;
      const x0 = 24;
      const y0 = 12;
      return (
        <>
          {board.flatMap((row, r) =>
            row.split('').map((ch, q) => (
              <rect
                key={`${r},${q}`}
                x={x0 + q * cell}
                y={y0 + r * cell}
                width={cell}
                height={cell}
                fill={ch === '.' ? 'var(--sol-soft)' : INK}
                stroke={INK}
                strokeWidth={0.8}
              />
            )),
          )}
          {board.flatMap((row, r) =>
            row.split('').map((ch, q) =>
              ch >= '0' && ch <= '4' ? (
                <text key={`n${r},${q}`} x={x0 + q * cell + cell / 2} y={y0 + r * cell + cell / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={8} fontWeight={700} fill={SURFACE}>
                  {ch}
                </text>
              ) : null,
            ),
          )}
          {[...lights].map((k) => {
            const [r, q] = k.split(',').map(Number);
            return <circle key={`l${k}`} cx={x0 + q * cell + cell / 2} cy={y0 + r * cell + cell / 2} r={3.6} fill={SOL} />;
          })}
        </>
      );
    }
    case 'minesweeper': {
      // 解いた小さな盤面：開いたマスの数字と、開いていないマスに置いた地雷（丸）・旗（三角）
      const board = ['1?1..', '11?11', '..?*1', '..111'];
      const mines = new Set(['0,1', '2,3']);
      const cell = 13;
      const x0 = 28;
      const y0 = 10;
      return (
        <>
          {board.flatMap((row, r) =>
            row.split('').map((ch, q) => (
              <rect
                key={`${r},${q}`}
                x={x0 + q * cell}
                y={y0 + r * cell}
                width={cell}
                height={cell}
                fill={ch === '?' || ch === '*' ? 'var(--surface-2)' : SURFACE}
                stroke={INK}
                strokeWidth={0.8}
              />
            )),
          )}
          {board.flatMap((row, r) =>
            row.split('').map((ch, q) =>
              ch >= '1' && ch <= '8' ? (
                <text key={`n${r},${q}`} x={x0 + q * cell + cell / 2} y={y0 + r * cell + cell / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={8} fontWeight={700} fill={INK}>
                  {ch}
                </text>
              ) : ch === '*' ? (
                <path key={`f${r},${q}`} d={`M${x0 + q * cell + 4} ${y0 + r * cell + 3}l6 2.5l-6 2.5z M${x0 + q * cell + 4} ${y0 + r * cell + 3}v7`} fill={INK} stroke={INK} strokeWidth={0.8} />
              ) : null,
            ),
          )}
          {[...mines].map((k) => {
            const [r, q] = k.split(',').map(Number);
            return <circle key={`m${k}`} cx={x0 + q * cell + cell / 2} cy={y0 + r * cell + cell / 2} r={3.4} fill={SOL} />;
          })}
        </>
      );
    }
    case 'kurotto': {
      // 解いた小さな盤面（論文の線の並び）：数字の丸 1 2 2 と、上下の塗ったマス
      const cell = 13;
      const x0 = 21;
      const y0 = 16;
      const shaded = new Set(['0,0', '0,3', '2,1', '2,2', '2,4', '2,5']);
      return (
        <>
          {[0, 1, 2].flatMap((r) =>
            [0, 1, 2, 3, 4, 5].map((q) => (
              <rect
                key={`${r},${q}`}
                x={x0 + q * cell}
                y={y0 + r * cell}
                width={cell}
                height={cell}
                fill={shaded.has(`${r},${q}`) ? SOL : SURFACE}
                stroke={INK}
                strokeWidth={0.8}
              />
            )),
          )}
          {[1, 2, 2, 1, 2, 2].map((n, q) => (
            <g key={`c${q}`}>
              <circle cx={x0 + q * cell + cell / 2} cy={y0 + cell * 1.5} r={5} fill={SURFACE} stroke={INK} strokeWidth={1} />
              <text x={x0 + q * cell + cell / 2} y={y0 + cell * 1.5 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={7} fontWeight={700} fill={INK}>
                {n}
              </text>
            </g>
          ))}
        </>
      );
    }
    case 'juosan': {
      // 解いた小さな盤面：長方形の領域（太線）と数字、マスの縦棒・横棒
      const cell = 14;
      const x0 = 25;
      const y0 = 12;
      const bars = ['||-|-', '--|--', '||-||'];
      const regions: { r: number; q: number; h: number; w: number; n?: number }[] = [
        { r: 0, q: 0, h: 1, w: 2, n: 2 },
        { r: 1, q: 0, h: 1, w: 2, n: 2 },
        { r: 2, q: 0, h: 1, w: 2, n: 2 },
        { r: 0, q: 2, h: 3, w: 1, n: 2 },
        { r: 0, q: 3, h: 2, w: 2, n: 3 },
        { r: 2, q: 3, h: 1, w: 2 },
      ];
      return (
        <>
          {bars.flatMap((row, r) =>
            [...row].map((b, q) => {
              const cx = x0 + q * cell + cell / 2;
              const cy = y0 + r * cell + cell / 2 + 1;
              return (
                <g key={`${r},${q}`}>
                  <rect x={x0 + q * cell} y={y0 + r * cell} width={cell} height={cell} fill={SURFACE} stroke={INK} strokeWidth={0.4} />
                  <line
                    x1={b === '|' ? cx : cx - 4}
                    y1={b === '|' ? cy - 4 : cy}
                    x2={b === '|' ? cx : cx + 4}
                    y2={b === '|' ? cy + 4 : cy}
                    stroke={SOL}
                    strokeWidth={1.6}
                    strokeLinecap="round"
                  />
                </g>
              );
            }),
          )}
          {regions.map((g) => (
            <g key={`g${g.r},${g.q}`}>
              <rect x={x0 + g.q * cell} y={y0 + g.r * cell} width={g.w * cell} height={g.h * cell} fill="none" stroke={INK} strokeWidth={1.3} />
              {g.n !== undefined && (
                <text x={x0 + g.q * cell + 1.5} y={y0 + g.r * cell + 1.5} dominantBaseline="hanging" fontSize={5} fontWeight={700} fill={INK}>
                  {g.n}
                </text>
              )}
            </g>
          ))}
        </>
      );
    }
    case 'numberlink': {
      // 解いた小さな盤面：数字の丸と、同じ数字を結ぶ線
      const cell = 13;
      const x0 = 28;
      const y0 = 8;
      const pts = (cs: [number, number][]) => cs.map(([r, q]) => `${x0 + q * cell + cell / 2},${y0 + r * cell + cell / 2}`).join(' ');
      const paths: { n: string; cells: [number, number][] }[] = [
        { n: '1', cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 4]] },
        { n: '2', cells: [[1, 0], [2, 0], [3, 0], [3, 1], [3, 2]] },
        { n: '3', cells: [[1, 1], [1, 2], [1, 3], [2, 3], [2, 4], [3, 4], [3, 3]] },
        { n: '4', cells: [[2, 1], [2, 2]] },
      ];
      return (
        <>
          {[0, 1, 2, 3].flatMap((r) =>
            [0, 1, 2, 3, 4].map((q) => (
              <rect key={`${r},${q}`} x={x0 + q * cell} y={y0 + r * cell} width={cell} height={cell} fill={SURFACE} stroke={INK} strokeWidth={0.8} />
            )),
          )}
          {paths.map((p) => (
            <polyline key={`p${p.n}`} points={pts(p.cells)} fill="none" stroke={SOL} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {paths.flatMap((p) =>
            [p.cells[0], p.cells[p.cells.length - 1]].map(([r, q], i) => (
              <g key={`t${p.n}${i}`}>
                <circle cx={x0 + q * cell + cell / 2} cy={y0 + r * cell + cell / 2} r={4.6} fill={SURFACE} stroke={INK} strokeWidth={1} />
                <text x={x0 + q * cell + cell / 2} y={y0 + r * cell + cell / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={6.5} fontWeight={700} fill={INK}>
                  {p.n}
                </text>
              </g>
            )),
          )}
        </>
      );
    }
    case 'numberlink-noncovering': {
      // 埋めない版：線が通らないマスが残ってよい
      const cell = 13;
      const x0 = 28;
      const y0 = 8;
      const pts = (cs: [number, number][]) => cs.map(([r, q]) => `${x0 + q * cell + cell / 2},${y0 + r * cell + cell / 2}`).join(' ');
      const paths: { n: string; cells: [number, number][] }[] = [
        { n: '1', cells: [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]] },
        { n: '2', cells: [[0, 2], [1, 2], [1, 3], [1, 4]] },
        { n: '3', cells: [[2, 2], [2, 3], [3, 3], [3, 4]] },
      ];
      return (
        <>
          {[0, 1, 2, 3].flatMap((r) =>
            [0, 1, 2, 3, 4].map((q) => (
              <rect key={`${r},${q}`} x={x0 + q * cell} y={y0 + r * cell} width={cell} height={cell} fill={SURFACE} stroke={INK} strokeWidth={0.8} />
            )),
          )}
          {paths.map((p) => (
            <polyline key={`p${p.n}`} points={pts(p.cells)} fill="none" stroke={SOL} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {paths.flatMap((p) =>
            [p.cells[0], p.cells[p.cells.length - 1]].map(([r, q], i) => (
              <g key={`t${p.n}${i}`}>
                <circle cx={x0 + q * cell + cell / 2} cy={y0 + r * cell + cell / 2} r={4.6} fill={SURFACE} stroke={INK} strokeWidth={1} />
                <text x={x0 + q * cell + cell / 2} y={y0 + r * cell + cell / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={6.5} fontWeight={700} fill={INK}>
                  {p.n}
                </text>
              </g>
            )),
          )}
        </>
      );
    }
    case 'wataridori': {
      // 太線の領域と丸。「3」の丸どうしを結ぶ線は3つの領域を通り、数字のない丸は何個でもよい
      const cell = 13;
      const x0 = 28;
      const y0 = 8;
      const regions = ['aabbb', 'aabcc', 'ddccc', 'ddeee'];
      const pts = (cs: [number, number][]) => cs.map(([r, q]) => `${x0 + q * cell + cell / 2},${y0 + r * cell + cell / 2}`).join(' ');
      const paths: { ends: [string, string]; cells: [number, number][] }[] = [
        { ends: ['3', '3'], cells: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3], [1, 4]] },
        { ends: ['', '2'], cells: [[2, 0], [3, 0], [3, 1], [3, 2]] },
      ];
      const borders: string[] = [];
      for (let r = 0; r < 4; r++)
        for (let q = 0; q < 5; q++) {
          if (q < 4 && regions[r][q] !== regions[r][q + 1]) borders.push(`M${x0 + (q + 1) * cell},${y0 + r * cell}v${cell}`);
          if (r < 3 && regions[r][q] !== regions[r + 1][q]) borders.push(`M${x0 + q * cell},${y0 + (r + 1) * cell}h${cell}`);
        }
      return (
        <>
          {[0, 1, 2, 3].flatMap((r) =>
            [0, 1, 2, 3, 4].map((q) => (
              <rect key={`${r},${q}`} x={x0 + q * cell} y={y0 + r * cell} width={cell} height={cell} fill={SURFACE} stroke={INK} strokeWidth={0.4} />
            )),
          )}
          <path d={borders.join('')} stroke={INK} strokeWidth={1.6} fill="none" strokeLinecap="square" />
          <rect x={x0} y={y0} width={5 * cell} height={4 * cell} fill="none" stroke={INK} strokeWidth={1.6} />
          {paths.map((p, i) => (
            <polyline key={`p${i}`} points={pts(p.cells)} fill="none" stroke={SOL} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {paths.flatMap((p, k) =>
            [p.cells[0], p.cells[p.cells.length - 1]].map(([r, q], i) => (
              <g key={`t${k}${i}`}>
                <circle cx={x0 + q * cell + cell / 2} cy={y0 + r * cell + cell / 2} r={4.6} fill={SURFACE} stroke={INK} strokeWidth={1} />
                <text x={x0 + q * cell + cell / 2} y={y0 + r * cell + cell / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={6.5} fontWeight={700} fill={INK}>
                  {p.ends[i]}
                </text>
              </g>
            )),
          )}
        </>
      );
    }
    case 'crossword': {
      // 横の枠2本と縦の枠2本が交わる小さな盤面。文字は 0 と 1
      const cell = 13;
      const x0 = 28;
      const y0 = 8;
      const open = new Set(['0,0', '0,1', '0,2', '0,3', '0,4', '2,0', '2,1', '2,2', '2,3', '2,4', '1,0', '1,4']);
      const letters: Record<string, string> = { '0,0': '1', '0,1': '0', '0,2': '0', '0,3': '0', '0,4': '0', '1,0': '0', '1,4': '0', '2,0': '0', '2,1': '0', '2,2': '0', '2,3': '0', '2,4': '1' };
      return (
        <>
          {[0, 1, 2].flatMap((r) =>
            [0, 1, 2, 3, 4].map((q) => (
              <rect
                key={`${r},${q}`}
                x={x0 + q * cell}
                y={y0 + r * cell * 1.4}
                width={cell}
                height={cell}
                fill={open.has(`${r},${q}`) ? SURFACE : EDGE}
                stroke={INK}
                strokeWidth={1}
                opacity={open.has(`${r},${q}`) ? 1 : 0.35}
              />
            )),
          )}
          {Object.entries(letters).map(([k, ch]) => {
            const [r, q] = k.split(',').map(Number);
            return (
              <text key={k} x={x0 + q * cell + cell / 2} y={y0 + r * cell * 1.4 + cell / 2 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize={8} fontWeight={ch === '1' ? 800 : 500} fill={ch === '1' ? SOL : INK}>
                {ch}
              </text>
            );
          })}
        </>
      );
    }
    case 'edge-3-coloring': {
      // 4頂点の完全グラフ：向かい合う2本ずつを同じ色にすると、辺を3色で塗り分けられる
      const t: Pt[] = [
        [60, 8],
        [88, 60],
        [32, 60],
      ];
      const c: Pt = [60, 42];
      const lines: [Pt, Pt, string][] = [
        [t[0], t[1], 'var(--c1)'],
        [t[2], c, 'var(--c1)'],
        [t[1], t[2], 'var(--c2)'],
        [t[0], c, 'var(--c2)'],
        [t[2], t[0], 'var(--c3)'],
        [t[1], c, 'var(--c3)'],
      ];
      return (
        <>
          {lines.map(([a, b, col], i) => (
            <Edge key={i} a={a} b={b} strong color={col} />
          ))}
          {[...t, c].map((p, i) => (
            <Node key={i} p={p} />
          ))}
        </>
      );
    }
    case 'planar-3-coloring': {
      // 交差のない車輪（中心と6角形）を3色で塗る
      const hex: Pt[] = [0, 1, 2, 3, 4, 5].map((i) => {
        const a = (-90 + 60 * i) * (Math.PI / 180);
        return [60 + 28 * Math.cos(a), 36 + 28 * Math.sin(a)] as const;
      });
      const hub: Pt = [60, 36];
      const fills = ['var(--c1)', 'var(--c2)', 'var(--c1)', 'var(--c2)', 'var(--c1)', 'var(--c2)'];
      return (
        <>
          {hex.map((p, i) => (
            <Edge key={`r${i}`} a={p} b={hex[(i + 1) % 6]} />
          ))}
          {hex.map((p, i) => (
            <Edge key={`s${i}`} a={hub} b={p} />
          ))}
          {hex.map((p, i) => (
            <Node key={i} p={p} fill={fills[i]} stroke={INK} />
          ))}
          <Node p={hub} fill="var(--c3)" stroke={INK} />
        </>
      );
    }
    case 'subgraph-isomorphism': {
      // 左のパターン H（三角形）と同じ形が、右のグラフ G の中にある
      const h: Pt[] = [
        [20, 20],
        [8, 50],
        [32, 50],
      ];
      const g: Pt[] = PENTA.map(([x, y]) => [x + 22, y] as const);
      const gEdges: [number, number][] = [...C5, [0, 2], [1, 3]];
      const strong = new Set(['0-1', '1-2', '0-2']);
      return (
        <>
          {[
            [0, 1],
            [1, 2],
            [0, 2],
          ].map(([i, j]) => (
            <Edge key={`h${i}${j}`} a={h[i]} b={h[j]} strong />
          ))}
          {h.map((p, i) => (
            <Node key={`h${i}`} p={p} fill={ACCENT} stroke={ACCENT} />
          ))}
          {gEdges.map(([i, j]) => (
            <Edge key={`g${i}${j}`} a={g[i]} b={g[j]} strong={strong.has(`${Math.min(i, j)}-${Math.max(i, j)}`)} color={SOL} />
          ))}
          {g.map((p, i) => (
            <Node key={`g${i}`} p={p} fill={i <= 2 ? SOL : SURFACE} stroke={i <= 2 ? SOL : INK} />
          ))}
        </>
      );
    }
    case 'dominating-set': {
      // 選んだ2頂点（塗り）と、その隣（太線でつながる頂点）で全体を覆う
      const strong: [number, number][] = [
        [0, 1],
        [4, 0],
        [3, 2],
        [3, 4],
        [1, 3],
      ];
      return <GraphSketch edges={[...C5, [1, 3]]} strong={strong} filled={[0, 3]} color={SOL} />;
    }
    case 'bin-packing': {
      // 容量の決まった箱2つに、品物を積む
      const bins = [
        { x: 18, items: [22, 14, 10] },
        { x: 68, items: [26, 20] },
      ];
      return (
        <>
          {bins.map((b, i) => {
            let y = 64;
            return (
              <g key={i}>
                {b.items.map((h, j) => {
                  y -= h;
                  return <rect key={j} x={b.x + 3} y={y} width={28} height={h - 1.5} rx={2} fill={j % 2 ? 'var(--accent-soft)' : SURFACE} stroke={ACCENT} strokeWidth={1.3} />;
                })}
                <path d={`M${b.x} 12 V66 H${b.x + 34} V12`} fill="none" stroke={INK} strokeWidth={1.8} />
              </g>
            );
          })}
          <line x1={10} y1={14} x2={110} y2={14} stroke={EDGE} strokeWidth={1} strokeDasharray="3 2" />
        </>
      );
    }
    case 'multiprocessor-scheduling': {
      // 機械2台の時間軸に仕事を並べ、締切（縦の線）までに終える
      const lanes = [
        [30, 44],
        [40, 26, 8],
      ];
      return (
        <>
          {lanes.map((jobs, i) => {
            let x = 10;
            return (
              <g key={i}>
                {jobs.map((w, j) => {
                  const r = <rect key={j} x={x} y={16 + i * 24} width={w - 2} height={16} rx={2} fill={j % 2 ? 'var(--accent-soft)' : SURFACE} stroke={ACCENT} strokeWidth={1.3} />;
                  x += w;
                  return r;
                })}
              </g>
            );
          })}
          <line x1={8} y1={10} x2={8} y2={62} stroke={INK} strokeWidth={1.4} />
          <line x1={86} y1={8} x2={86} y2={64} stroke={SOL} strokeWidth={1.8} strokeDasharray="3 2" />
          <text x={90} y={66} fontSize={8} fontWeight={700} fill={SOL}>
            D
          </text>
        </>
      );
    }
    case 'x3c': {
      // 3個ずつの集合から、交わらない2つを選んで6個の要素を覆う
      const xs = [16, 34, 52, 70, 88, 106];
      const sets = [
        { from: 0, row: 0, chosen: true },
        { from: 3, row: 0, chosen: true },
        { from: 2, row: 1, chosen: false },
      ];
      const y = (row: number) => 14 + row * 28;
      return (
        <>
          {sets.map((st, i) => (
            <rect
              key={i}
              x={xs[st.from] - 9}
              y={y(st.row)}
              width={xs[st.from + 2] - xs[st.from] + 18}
              height={18}
              rx={9}
              fill={st.chosen ? 'var(--sol-soft)' : 'none'}
              stroke={st.chosen ? SOL : EDGE}
              strokeWidth={st.chosen ? 2.2 : 1.3}
            />
          ))}
          {sets.map((st, i) =>
            xs.slice(st.from, st.from + 3).map((x, j) => <circle key={`${i}-${j}`} cx={x} cy={y(st.row) + 9} r={4} fill={SURFACE} stroke={INK} strokeWidth={1.2} />),
          )}
        </>
      );
    }
    case 'nae-3sat':
    case '1-in-3-sat':
    case 'max-2sat': {
      // 節ごとに、リテラルの真（塗り）・偽（白）を並べる。NAE は両方、1-in-3 はちょうど1つ、MAX は多くの節
      const rows: { text: string; vals: boolean[] }[] =
        problem === 'nae-3sat'
          ? [
              { text: 'x₁ x₂ x₃', vals: [true, false, true] },
              { text: 'x₂ x₃ x₄', vals: [false, true, false] },
            ]
          : problem === '1-in-3-sat'
            ? [
                { text: 'x₁ x₂ x₃', vals: [false, true, false] },
                { text: 'x₂ x₃ x₄', vals: [true, false, false] },
              ]
            : [
                { text: 'x₁∨x₂', vals: [true, false] },
                { text: '¬x₁∨x₃', vals: [false, true] },
                { text: '¬x₂', vals: [false] },
              ];
      return (
        <>
          {rows.map((r, i) => (
            <g key={i}>
              <Clause x={6} y={6 + i * (problem === 'max-2sat' ? 21 : 30)} w={56} text={r.text} />
              {r.vals.map((v, j) => (
                <circle
                  key={j}
                  cx={74 + j * 14}
                  cy={14 + i * (problem === 'max-2sat' ? 21 : 30)}
                  r={4.5}
                  fill={v ? SOL : SURFACE}
                  stroke={v ? SOL : INK}
                  strokeWidth={1.3}
                />
              ))}
            </g>
          ))}
        </>
      );
    }
    case 'directed-hamiltonian-path': {
      const pts: Pt[] = [
        [14, 20],
        [38, 54],
        [60, 20],
        [82, 54],
        [106, 20],
      ];
      return (
        <>
          <Arc a={pts[2]} b={pts[0]} />
          <Arc a={pts[3]} b={pts[1]} />
          {[0, 1, 2, 3].map((i) => (
            <Arc key={i} a={pts[i]} b={pts[i + 1]} strong />
          ))}
          {pts.map((p, i) => (
            <Node key={i} p={p} />
          ))}
        </>
      );
    }
    case 'max-cut': {
      // 頂点を左右に分け、境目をまたぐ辺（太線）の重みを大きくする
      const l: Pt[] = [
        [24, 16],
        [24, 56],
      ];
      const r: Pt[] = [
        [96, 12],
        [96, 36],
        [96, 60],
      ];
      return (
        <>
          <Edge a={l[0]} b={l[1]} />
          <Edge a={r[0]} b={r[1]} />
          {l.flatMap((a, i) => r.map((b, j) => <Edge key={`${i}-${j}`} a={a} b={b} strong color={SOL} />))}
          <line x1={60} y1={4} x2={60} y2={70} stroke={ACCENT} strokeWidth={1.6} strokeDasharray="4 3" />
          {l.map((p, i) => (
            <Node key={`l${i}`} p={p} fill={ACCENT} stroke={ACCENT} />
          ))}
          {r.map((p, i) => (
            <Node key={`r${i}`} p={p} />
          ))}
        </>
      );
    }
    case 'integer-programming': {
      // 不等式2本と、0・1 に限らない整数のマス
      const rows = ['2x₁ − x₂ ≥ 3', 'x₁ + x₂ + x₃ ≥ 4'];
      return (
        <>
          {rows.map((t, i) => (
            <text key={i} x={8} y={18 + i * 17} fontSize={10.5} fontWeight={600} fill={INK} fontFamily="ui-monospace, monospace">
              {t}
            </text>
          ))}
          {[2, 1, 1].map((v, i) => (
            <g key={i}>
              <rect x={24 + i * 26} y={46} width={20} height={18} rx={3} fill={i === 0 ? ACCENT : SURFACE} stroke={i === 0 ? ACCENT : EDGE} strokeWidth={1.3} />
              <text x={34 + i * 26} y={55.5} textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={700} fill={i === 0 ? SURFACE : INK}>
                {v}
              </text>
            </g>
          ))}
        </>
      );
    }
    case '0-1-integer-programming': {
      // 不等式2本と、0・1 のマス
      const rows = ['x₁ − x₂ + x₃ ≥ 0', '−x₁ − x₃ ≥ −1'];
      return (
        <>
          {rows.map((t, i) => (
            <text key={i} x={8} y={18 + i * 17} fontSize={10.5} fontWeight={600} fill={INK} fontFamily="ui-monospace, monospace">
              {t}
            </text>
          ))}
          {[1, 0, 0].map((v, i) => (
            <g key={i}>
              <rect x={24 + i * 26} y={46} width={20} height={18} rx={3} fill={v ? ACCENT : SURFACE} stroke={v ? ACCENT : EDGE} strokeWidth={1.3} />
              <text x={34 + i * 26} y={55.5} textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={700} fill={v ? SURFACE : INK}>
                {v}
              </text>
            </g>
          ))}
        </>
      );
    }
  }
}

export function ProblemSketch({ lang, problem, className = '' }: { lang: Lang; problem: ProblemId; className?: string }) {
  return (
    <svg viewBox="0 0 120 72" className={className} aria-hidden="true" focusable="false">
      <Body problem={problem} dict={getDict(lang)} />
    </svg>
  );
}
