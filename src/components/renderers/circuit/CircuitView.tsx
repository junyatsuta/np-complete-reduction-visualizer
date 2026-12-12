import { gateWire, inputWire, wireId, wireValues, type CircuitInstance, type GateOp } from '@/core/problems/circuit-sat';
import { useI18n } from '@/i18n/client';
import { emphasisOf, isVisible, type Emphasis, type RendererProps } from '../types';

const COL_W = 150;
const ROW_H = 54;
const GATE_W = 64;
const GATE_H = 34;
const IN_R = 17;
const PAD = 28;

const SYMBOL: Record<GateOp, string> = { and: '∧', or: '∨', not: '¬' };

interface Node {
  id: string;
  col: number;
  x: number;
  y: number;
  op?: GateOp;
}

/**
 * 列の位置を決める。入力は左端、ゲートは「出力までの最長の段数」で右から詰める
 * （SAT からの回路なら 入力 → NOT → OR → AND の順にきれいに並ぶ）。
 */
function layout(c: CircuitInstance): Node[] {
  const n = c.gates.length;
  // 各線から出力までの最長距離（出力に届かない線は -1）
  const dist = new Map<string, number>();
  dist.set(c.output, 0);
  for (let j = n; j >= 1; j--) {
    const d = dist.get(gateWire(j));
    if (d === undefined) continue;
    for (const w of c.gates[j - 1].inputs) dist.set(w, Math.max(dist.get(w) ?? -1, d + 1));
  }
  // 出力に届かないゲートは、入力からの段数で置く
  const depth = new Map<string, number>();
  for (let i = 1; i <= c.numInputs; i++) depth.set(inputWire(i), 0);
  c.gates.forEach((g, j) => depth.set(gateWire(j + 1), 1 + Math.max(...g.inputs.map((w) => depth.get(w) ?? 0))));
  const maxDist = Math.max(0, ...dist.values());
  const colOf = (w: string, isInput: boolean): number => {
    if (isInput) return 0;
    const d = dist.get(w);
    return d === undefined ? (depth.get(w) ?? 1) : Math.max(1, maxDist - d);
  };
  const raw: Omit<Node, 'x' | 'y'>[] = [
    ...Array.from({ length: c.numInputs }, (_, i) => ({
      id: inputWire(i + 1),
      col: 0,
    })),
    ...c.gates.map((g, j) => ({
      id: gateWire(j + 1),
      col: colOf(gateWire(j + 1), false),
      op: g.op,
    })),
  ];
  const cols = new Map<number, Omit<Node, 'x' | 'y'>[]>();
  for (const r of raw) cols.set(r.col, [...(cols.get(r.col) ?? []), r]);
  const tallest = Math.max(...[...cols.values()].map((xs) => xs.length));
  const out: Node[] = [];
  for (const [col, xs] of cols)
    xs.forEach((r, k) =>
      out.push({
        ...r,
        x: PAD + IN_R + col * COL_W,
        y: PAD + ((tallest - xs.length) / 2 + k) * ROW_H + GATE_H / 2,
      }),
    );
  // 回路の入力をそのまま反転する NOT ゲートは、その入力の半行下に置く。
  // 入力から先へ伸びる配線が NOT ゲートの上を通らず、すき間を抜けるようにするため
  const byId = new Map(out.map((v) => [v.id, v]));
  const col1 = out.filter((v) => v.col === 1);
  const notOfInput = (v: Node) => v.op === 'not' && /^x/.test(c.gates[Number(v.id.slice(1)) - 1].inputs[0]);
  if (col1.length > 0 && col1.every(notOfInput)) {
    for (const v of col1) v.y = byId.get(c.gates[Number(v.id.slice(1)) - 1].inputs[0])!.y + ROW_H / 2;
  }
  return out;
}

const strokeOf = (em: Emphasis, value: boolean | undefined): { stroke: string; width: number; dash?: string } => {
  if (em === 'src') return { stroke: 'var(--hl-src)', width: 2.6 };
  if (em === 'fresh') return { stroke: 'var(--hl-new)', width: 2.4, dash: '6 4' };
  if (value === true) return { stroke: 'var(--sol)', width: 2.4 };
  if (value === false) return { stroke: 'var(--edge-faint)', width: 1.4 };
  return { stroke: 'var(--edge)', width: 1.4 };
};

const fillOf = (em: Emphasis): string => (em === 'src' ? 'var(--hl-src-soft)' : em === 'fresh' ? 'var(--hl-new-soft)' : 'var(--node)');

/** 回路の描画。左から右へ信号が流れる。解を重ねると、1 の線を太い実線、0 の線を細い線で描く */
export function CircuitView({ instance: c, layout: hint, view, cert, title }: RendererProps<CircuitInstance>) {
  const { dict } = useI18n();
  const labels = hint?.type === 'labels' ? hint.labels : {};
  const nodes = layout(c);
  const pos = new Map(nodes.map((v) => [v.id, v]));
  const values = Array.isArray(cert) && cert.length === c.numInputs ? wireValues(c, cert as boolean[]) : undefined;
  const right = (v: Node) => v.x + (v.op ? GATE_W / 2 : IN_R);
  const left = (v: Node) => v.x - (v.op ? GATE_W / 2 : IN_R);
  const out = pos.get(c.output);
  const width = Math.max(...nodes.map((v) => v.x)) + GATE_W / 2 + 125;
  const height = Math.max(...nodes.map((v) => v.y)) + GATE_H / 2 + PAD;
  const outKey = 'param:output';

  return (
    <div className="h-full w-full overflow-auto p-2">
      <svg
        role="img"
        aria-label={title}
        viewBox={`0 0 ${width} ${height}`}
        className="h-full max-h-[34rem] w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <title>{title}</title>
        {/* 配線 */}
        {c.gates.flatMap((g, j) => {
          const to = pos.get(gateWire(j + 1))!;
          return g.inputs.map((w, k) => {
            const key = `edge:${wireId(w, gateWire(j + 1))}`;
            if (!isVisible(view, key)) return null;
            const from = pos.get(w)!;
            const x1 = right(from);
            const x2 = left(to);
            // ゲートの左辺に、入力を上から順に少しずつずらして入れる
            const y2 = to.y + (g.inputs.length > 1 ? (k / (g.inputs.length - 1) - 0.5) * (GATE_H - 12) : 0);
            // 列を飛び越す配線は、途中の列を水平に抜けてから、最後の列の手前で曲げる
            const bx = Math.max(x1, x2 - COL_W * 0.55);
            const mx = (bx + x2) / 2;
            const s = strokeOf(emphasisOf(view, key), values?.get(w));
            return (
              <path
                key={key}
                data-ref={key}
                d={`M${x1} ${from.y}H${bx}C${mx} ${from.y} ${mx} ${y2} ${x2} ${y2}`}
                fill="none"
                stroke={s.stroke}
                strokeWidth={s.width}
                strokeDasharray={s.dash}
                className={emphasisOf(view, key) === 'fresh' ? 'fig-new' : undefined}
              />
            );
          });
        })}
        {/* 出力の矢印 */}
        {out && isVisible(view, outKey) && (
          <g data-ref={outKey} className={emphasisOf(view, outKey) === 'fresh' ? 'fig-new' : undefined}>
            <path
              d={`M${right(out)} ${out.y}H${right(out) + 34}`}
              stroke={strokeOf(emphasisOf(view, outKey), values?.get(c.output)).stroke}
              strokeWidth={2.4}
              strokeDasharray={emphasisOf(view, outKey) === 'fresh' ? '6 4' : undefined}
            />
            <path d={`M${right(out) + 34} ${out.y - 5}L${right(out) + 44} ${out.y}L${right(out) + 34} ${out.y + 5}z`} fill="var(--ink)" />
            <text x={right(out) + 48} y={out.y} dominantBaseline="central" fontSize={13} fontWeight={600} fill="var(--ink)">
              {values ? `${dict.circuit.output} = ${values.get(c.output) ? 1 : 0}` : dict.circuit.output}
            </text>
          </g>
        )}
        {/* 入力とゲート */}
        {nodes.map((v) => {
          const key = `vertex:${v.id}`;
          if (!isVisible(view, key)) return null;
          const em = emphasisOf(view, key);
          const s = strokeOf(em, undefined);
          const val = values?.get(v.id);
          const label = labels[v.id] ?? v.id;
          return (
            <g key={key} data-ref={key} className={em === 'fresh' ? 'fig-new' : undefined}>
              {v.op ? (
                <>
                  <rect
                    x={v.x - GATE_W / 2}
                    y={v.y - GATE_H / 2}
                    width={GATE_W}
                    height={GATE_H}
                    rx={v.op === 'not' ? 17 : 8}
                    fill={fillOf(em)}
                    stroke={em === 'none' ? 'var(--line-strong)' : s.stroke}
                    strokeWidth={em === 'none' ? 1.4 : s.width}
                    strokeDasharray={s.dash}
                  />
                  {/* ラベルが「¬x1」のように働きを表しているときは、記号を重ねて書かない */}
                  {!label.startsWith(SYMBOL[v.op]) && (
                    <text
                      x={v.x - GATE_W / 2 + 13}
                      y={v.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={17}
                      fontWeight={700}
                      fill="var(--accent)"
                    >
                      {SYMBOL[v.op]}
                    </text>
                  )}
                  <text
                    x={label.startsWith(SYMBOL[v.op]) ? v.x : v.x + 8}
                    y={v.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={12.5}
                    fontWeight={600}
                    fill="var(--ink)"
                  >
                    {label}
                  </text>
                </>
              ) : (
                <>
                  <circle
                    cx={v.x}
                    cy={v.y}
                    r={IN_R}
                    fill={fillOf(em)}
                    stroke={em === 'none' ? 'var(--line-strong)' : s.stroke}
                    strokeWidth={em === 'none' ? 1.4 : s.width}
                    strokeDasharray={s.dash}
                  />
                  <text x={v.x} y={v.y} textAnchor="middle" dominantBaseline="central" fontSize={13} fontWeight={600} fill="var(--ink)">
                    {label}
                  </text>
                </>
              )}
              {val !== undefined && (
                <g aria-hidden="true">
                  <rect
                    x={v.x + (v.op ? GATE_W / 2 : IN_R) - 10}
                    y={v.y - (v.op ? GATE_H / 2 : IN_R) - 9}
                    width={18}
                    height={16}
                    rx={4}
                    fill={val ? 'var(--sol)' : 'var(--line-strong)'}
                  />
                  <text
                    x={v.x + (v.op ? GATE_W / 2 : IN_R) - 1}
                    y={v.y - (v.op ? GATE_H / 2 : IN_R) - 1}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={11}
                    fontWeight={700}
                    fill={val ? 'var(--accent-ink)' : 'var(--ink)'}
                  >
                    {val ? 1 : 0}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
