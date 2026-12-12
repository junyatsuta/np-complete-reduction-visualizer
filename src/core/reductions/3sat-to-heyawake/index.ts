import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import { roomRef, type HeyawakeCertificate, type HeyawakeInstance, type HeyawakeRoom } from '../../problems/heyawake';
import { solveHeyawake } from '../../problems/heyawake/solve';
import { step } from '../helpers';
import { clauseRooms, junctionRooms, negationRooms } from './gadgets';
import { shadingSeeds, type WireGrid } from './signals';

const PITCH = 7;
const BORDER = 2;
const variableColumn = (clauses: number, index: number) => 2 * clauses + 8 + 2 * index;

interface NormalizedClause {
  source: number;
  literals: [number, number, number];
}

function normalize({ numVars, clauses }: Cnf): NormalizedClause[] {
  const u = numVars + 1;
  const v = numVars + 2;
  return clauses.flatMap((literals, source): NormalizedClause[] => {
    if (literals.some((literal) => literals.includes(-literal))) return [];
    const [a, b, c] = literals;
    if (c !== undefined) return [{ source, literals: [a, b, c] }];
    if (b !== undefined) return [u, -u].map((x) => ({ source, literals: [a, b, x] }));
    return [u, -u].flatMap((x) => [v, -v].map((y) => ({ source, literals: [a, x, y] })));
  });
}

interface BuiltBoard {
  board: HeyawakeInstance;
  wiring: ElementRef[];
  clauseRefs: Map<number, ElementRef[]>;
  grid?: WireGrid;
}

function buildBoard(f: Cnf): BuiltBoard {
  if (f.clauses.some((clause) => clause.length === 0)) {
    const room = { row: 0, col: 0, height: 1, width: 2, clue: 2 };
    return { board: { rows: 1, cols: 2, rooms: [room] }, wiring: [], clauseRefs: new Map([[f.clauses.findIndex((clause) => clause.length === 0), [roomRef(room)]]]) };
  }
  const clauses = normalize(f);
  const variables = clauses.reduce(
    (max, { literals: [a, b, c] }) => Math.max(max, Math.abs(a), Math.abs(b), Math.abs(c)),
    f.numVars,
  );
  const horizontal = 10 * clauses.length + 2;
  const vertical = variableColumn(clauses.length, Math.max(variables - 1, 0)) + 2;
  const rows = PITCH * horizontal + 3 + 2 * BORDER;
  const cols = PITCH * vertical + 3 + 2 * BORDER;
  const rooms = new Map<number, HeyawakeRoom>();
  const replacements = new Uint8Array(rows * cols);
  const clauseRefs = new Map<number, ElementRef[]>();
  const grid: WireGrid = { horizontal, vertical, gates: new Map(), junctions: new Set(), negations: new Set() };
  const crossing = (y: number, x: number) => y * vertical + x;

  const roomAt = (row: number, col: number, height: number, width: number, clue: number | null) =>
    ({ row: row + BORDER, col: col + BORDER, height, width, clue });

  const put = (room: HeyawakeRoom) => rooms.set(room.row * cols + room.col, room);
  const patch = (pattern: typeof junctionRooms, y: number, x: number, source: number) => {
    const refs = clauseRefs.get(source) ?? [];
    for (const [row, col, height, width, clue] of pattern) {
      const room = roomAt(y * PITCH + row, x * PITCH + col, height, width, clue);
      put(room);
      refs.push(roomRef(room));
      for (let r = room.row; r < room.row + height; r++) {
        for (let c = room.col; c < room.col + width; c++) {
          const cell = r * cols + c;
          if (r < BORDER || r >= rows - BORDER || c < BORDER || c >= cols - BORDER || replacements[cell]) {
            throw new Error('Heyawake gadgets overlap or reach the border');
          }
          replacements[cell] = 1;
        }
      }
    }
    clauseRefs.set(source, refs);
  };

  clauses.forEach(({ source, literals: [a, b, c] }, i) => {
    const y = 4 + 10 * i;
    const x = 2 + 2 * i;
    patch(clauseRooms, y, x, source);
    grid.gates.set(crossing(y, x), 'nw');
    grid.gates.set(crossing(y, x + 1), 'ne');
    grid.gates.set(crossing(y + 1, x), 'sw');
    grid.gates.set(crossing(y + 1, x + 1), 'se');
    // The two left ports use the vertical column of the gate to leave it above and below.
    grid.junctions.add(crossing(y - 3, x));
    grid.junctions.add(crossing(y + 4, x));
    patch(junctionRooms, y - 3, x, source);
    patch(junctionRooms, y + 4, x, source);
    const routes = [[y - 3, a], [y + 4, a], [y, b], [y + 1, c]];
    for (const [row, literal] of routes) {
      const col = variableColumn(clauses.length, Math.abs(literal) - 1);
      grid.junctions.add(crossing(row, col));
      patch(junctionRooms, row, col, source);
      if (literal < 0) {
        const negationColumn = variableColumn(clauses.length, 0) - 4 + 2 * (row % 2);
        grid.negations.add(crossing(row, negationColumn));
        patch(negationRooms, row, negationColumn, source);
      }
    }
  });

  const wiring: ElementRef[] = [];
  const addWireRoom = (room: HeyawakeRoom) => {
    // Every replacement covers a union of whole base rooms.
    if (replacements[room.row * cols + room.col]) return;
    put(room);
    wiring.push(roomRef(room));
  };
  for (let y = 0; y <= horizontal; y++) {
    for (let x = 0; x <= vertical; x++) {
      const row = y * PITCH;
      const col = x * PITCH;
      addWireRoom(roomAt(row, col, 3, 3, 5));
      if (x < vertical) addWireRoom(roomAt(row, col + 3, 3, 4, 3));
      if (y < horizontal) addWireRoom(roomAt(row + 3, col, 4, 3, 3));
      if (x < vertical && y < horizontal) addWireRoom(roomAt(row + 3, col + 3, 4, 4, 2));
    }
  }

  // Four rectangular rooms meet in a pinwheel around the wire grid.
  for (const room of [
    { row: 0, col: 0, height: rows - 2, width: 2, clue: null },
    { row: 0, col: 2, height: 2, width: cols - 2, clue: null },
    { row: 2, col: cols - 2, height: rows - 2, width: 2, clue: null },
    { row: rows - 2, col: 0, height: 2, width: cols - 2, clue: null },
  ]) {
    put(room);
    wiring.push(roomRef(room));
  }

  return { board: { rows, cols, rooms: [...rooms.values()] }, wiring, clauseRefs, grid };
}

const signalCol = (clauses: number, index: number) => BORDER + PITCH * variableColumn(clauses, index) + 4;

export const threeSatToHeyawake: ReductionDef<Cnf, Assignment, HeyawakeInstance, HeyawakeCertificate> = {
  id: '3sat-to-heyawake',
  from: '3sat',
  to: 'heyawake',
  name: { ja: '3-SAT → へやわけ', en: '3-SAT → Heyawake' },
  summary: {
    ja: '黒マスの並びで真偽を伝える配線を作る。節のすべての入力が偽なら白マスが分断される。',
    en: 'Patterns of black cells transmit Boolean values. A clause with all inputs false disconnects the white cells.',
  },
  blowup: { ja: 'O((n + m + 1)(m + 1)) マス', en: 'O((n + m + 1)(m + 1)) cells' },
  references: [{
    authors: 'Markus Holzer and Oliver Ruepp',
    year: 2007,
    title: 'The Troubles of Interior Design – A Complexity Analysis of the Game Heyawake',
    venue: 'FUN 2007, LNCS 4475, pp. 198–212',
    locator: '§2, Figures 3–8',
  }],
  experimental: true,
  experimentalNote: {
    ja: '部屋の形は論文に従い、節を縦に並べて配線を引き直した。',
    en: 'The rooms follow the paper, with the clauses stacked vertically and the wires routed accordingly.',
  },
  reduce(f) {
    const { board, wiring, clauseRefs } = buildBoard(f);
    const trace = [
      ...(wiring.length > 0 ? [
        step({ ja: '配線の格子を作る', en: 'Build the wire grid' },
          { ja: '縦線に変数の値を持たせる。横線と縦線は交差しても、接点がなければ値を交換しない。',
            en: 'Vertical wires carry variable values. Horizontal and vertical wires cross without exchanging values unless a junction connects them.' },
          Array.from({ length: f.numVars }, (_, i) => varRef(i + 1)), wiring),
      ] : []),
      ...[...clauseRefs].slice(0, 8).map(([source, refs], index) => {
        const rest = index === 7 ? [...clauseRefs].slice(8) : [];
        return step({ ja: '節を部屋で表す', en: 'Encode clauses as rooms' },
          { ja: '配線をつなぎ、負のリテラルは反転する。どの入力も真でなければ白マスが分断される。',
            en: 'Connect the wires and invert negative literals. If no input is true, the white cells become disconnected.' },
          [source, ...rest.map(([id]) => id)].flatMap((id) => clauseWithLiterals(f, id + 1)), [...refs, ...rest.flatMap(([, extra]) => extra)]);
      }),
    ];
    return { instance: board, trace };
  },
  liftCertificate(f, _board, shading) {
    const clauseCount = normalize(f).length;
    return Array.from({ length: f.numVars }, (_, i) => shading[BORDER]?.[signalCol(clauseCount, i)] === true);
  },
  pushCertificate(f, board, assignment) {
    const { grid } = buildBoard(f);
    if (!grid) throw new Error('An empty clause has no certificate');
    const values = [...assignment.slice(0, f.numVars), false, false];
    const clauseCount = normalize(f).length;
    const columns = values.map((value, i) => ({ col: variableColumn(clauseCount, i), phase: Number(value) }));
    const shading = solveHeyawake(board, 2_000, shadingSeeds(board, grid, columns, BORDER, PITCH));
    if (!shading) throw new Error('Could not extend the 3-SAT assignment');
    return shading;
  },
};
