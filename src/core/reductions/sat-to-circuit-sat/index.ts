import type { ElementRef, ReductionDef } from '../../types';
import { clauseRef, clauseWithLiterals, formatLiteral, literalRef, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import { gateWire, inputWire, wireId, type CircuitInstance, type Gate } from '../../problems/circuit-sat';
import { REFS, param, step } from '../helpers';

const vertex = (id: string): ElementRef => ({ kind: 'vertex', id });
const wire = (from: string, to: string): ElementRef => ({ kind: 'edge', id: wireId(from, to) });

interface Built {
  instance: CircuitInstance;
  /** 変数番号 → その否定を作る NOT ゲートの線 */
  notGate: Map<number, string>;
  /** 節番号（1始まり） → OR ゲートの線 */
  orGate: string[];
  andGate: string;
  labels: Record<string, string>;
}

/** リテラルの線：正のリテラルは入力そのもの、負のリテラルは NOT ゲートの出力 */
const literalWire = (b: Pick<Built, 'notGate'>, lit: number): string => (lit > 0 ? inputWire(lit) : b.notGate.get(-lit)!);

export function buildCircuit(f: Cnf): Built {
  const gates: Gate[] = [];
  const labels: Record<string, string> = {};
  const add = (g: Gate, label: string): string => {
    gates.push(g);
    const id = gateWire(gates.length);
    labels[id] = label;
    return id;
  };
  for (let i = 1; i <= f.numVars; i++) labels[inputWire(i)] = `x${i}`;
  // 否定で現れる変数ごとに NOT ゲートを1つ（同じ変数の否定は何度出てきても共有する）
  const negated = [...new Set(f.clauses.flat().filter((l) => l < 0).map((l) => -l))].sort((a, b) => a - b);
  const notGate = new Map<number, string>();
  for (const i of negated) notGate.set(i, add({ op: 'not', inputs: [inputWire(i)] }, `¬x${i}`));
  // 節ごとに OR ゲート。同じリテラルが2回あっても入力は1本
  const orGate = f.clauses.map((c, j) => add({ op: 'or', inputs: [...new Set(c.map((l) => literalWire({ notGate }, l)))] }, `C${j + 1}`));
  const andGate = add({ op: 'and', inputs: orGate }, 'φ');
  return { instance: { numInputs: f.numVars, gates, output: andGate }, notGate, orGate, andGate, labels };
}

export const satToCircuitSat: ReductionDef<Cnf, Assignment, CircuitInstance, boolean[]> = {
  id: 'sat-to-circuit-sat',
  from: 'sat',
  to: 'circuit-sat',
  name: { ja: 'SAT → 回路SAT', en: 'SAT → Circuit-SAT' },
  summary: {
    ja: '論理式をそのまま回路に組む。否定は NOT、節は OR、全体は AND。回路の出力が 1 ⇔ 論理式が真。',
    en: 'Wire the formula up as a circuit: NOT for negations, OR for each clause, AND for the whole. Output 1 ⇔ the formula is true.',
  },
  blowup: { ja: 'ゲート ≤ n + m + 1、配線 ≤ （リテラルの数）+ n + m', en: '≤ n + m + 1 gates, ≤ (literals) + n + m wires' },
  references: [
    { ...REFS.aroraBarakDraft, locator: '§6.7, Definition 6.30 の直後（every CNF formula is in particular a Boolean circuit）' },
    { ...REFS.pitassi2015, locator: 'p. 4（SAT は回路SAT の特別な場合：上に AND、その下に OR、その下にリテラル）' },
    { ...REFS.clrs, locator: '§34.3（CIRCUIT-SAT の定義）' },
  ],
  reduce(f) {
    const b = buildCircuit(f);
    const { instance, notGate, orGate, andGate, labels } = b;
    const m = f.clauses.length;
    const negLits: ElementRef[] = [];
    f.clauses.forEach((c, j) => c.forEach((l, k) => l < 0 && negLits.push(literalRef(j + 1, k + 1))));
    const orStep = (j: number) => [vertex(orGate[j]), ...instance.gates[Number(orGate[j].slice(1)) - 1].inputs.map((w) => wire(w, orGate[j]))];
    const trace = [
      step(
        { ja: '変数を回路の入力にする', en: 'Turn the variables into inputs' },
        {
          ja: `変数 x1 … x${f.numVars} を、そのまま回路の入力にします。入力に 1 を入れることが「真にする」ことに当たります。`,
          en: `The variables x1 … x${f.numVars} become the circuit's inputs. Feeding 1 into an input means making the variable true.`,
        },
        Array.from({ length: f.numVars }, (_, i) => varRef(i + 1)),
        Array.from({ length: f.numVars }, (_, i) => vertex(inputWire(i + 1))),
      ),
      ...(notGate.size > 0
        ? [
            step(
              { ja: '否定のリテラルに NOT ゲート', en: 'A NOT gate for each negated variable' },
              {
                ja: `否定で現れる変数（${[...notGate.keys()].map((i) => formatLiteral(-i)).join('、')}）ごとに NOT ゲートを1つ置きます。同じ否定が何度出てきても、ゲートは共有します。`,
                en: `Place one NOT gate for each variable that appears negated (${[...notGate.keys()].map((i) => formatLiteral(-i)).join(', ')}). Repeated negations share the gate.`,
              },
              [...[...notGate.keys()].map(varRef), ...negLits],
              [...notGate.entries()].flatMap(([i, g]) => [vertex(g), wire(inputWire(i), g)]),
            ),
          ]
        : []),
      step(
        { ja: '節を OR ゲートにする', en: 'Turn a clause into an OR gate' },
        {
          ja: `節 C1 = (${f.clauses[0].map(formatLiteral).join(' ∨ ')}) を、そのリテラルの線を入力にした OR ゲートにします。どれか1本でも 1 なら出力が 1 になり、節が真になることと同じです。`,
          en: `Clause C1 = (${f.clauses[0].map(formatLiteral).join(' ∨ ')}) becomes an OR gate fed by its literals' wires. It outputs 1 exactly when some literal is true.`,
        },
        clauseWithLiterals(f, 1),
        orStep(0),
      ),
      ...(m > 1
        ? [
            step(
              { ja: '残りの節も OR ゲートに', en: 'The remaining clauses too' },
              {
                ja: `節 C2 … C${m} も同じように OR ゲートにします。`,
                en: `Clauses C2 … C${m} become OR gates in the same way.`,
              },
              f.clauses.slice(1).flatMap((_, j) => clauseWithLiterals(f, j + 2)),
              f.clauses.slice(1).flatMap((_, j) => orStep(j + 1)),
            ),
          ]
        : []),
      step(
        { ja: '全部の節を AND でまとめて出力にする', en: 'AND all clauses together as the output' },
        {
          ja: `${m} 個の OR ゲートの出力を AND ゲート φ に入れ、これを回路の出力にします。出力が 1 ⇔ すべての節が真 ⇔ 論理式が真。入力の割り当ては論理式の割り当てとそのまま同じです。`,
          en: `Feed the ${m} OR outputs into an AND gate φ and make it the output. Output 1 ⇔ every clause is true ⇔ the formula is true; the input assignment is the variable assignment itself.`,
        },
        f.clauses.map((_, j) => clauseRef(j + 1)),
        [vertex(andGate), ...orGate.map((g) => wire(g, andGate)), param('output')],
      ),
    ];
    return { instance, trace, layoutHint: { type: 'labels', labels } };
  },
  liftCertificate: (f, _c, a) => Array.from({ length: f.numVars }, (_, i) => a[i] === true),
  pushCertificate: (f, _c, a) => Array.from({ length: f.numVars }, (_, i) => a[i] === true),
};
