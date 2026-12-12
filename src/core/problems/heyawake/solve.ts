import { TooLargeError } from '../../errors';
import { roomOwners, verifyHeyawake, type HeyawakeCertificate, type HeyawakeInstance } from './index';

interface Constraint {
  cells: number[];
  min: number;
  max: number;
}

/** A bounded solver for demonstrations. Seeds constrain individual cells for certificate construction. */
export function solveHeyawake(
  board: HeyawakeInstance,
  budget = 100_000,
  seeds: ReadonlyMap<number, boolean> = new Map(),
): HeyawakeCertificate | null {
  const { rows, cols, rooms } = board;
  const size = rows * cols;
  if (size > 400 && seeds.size === 0) throw new TooLargeError('Heyawake: board too large for unseeded search');

  const owners = roomOwners(board);
  const constraints: Constraint[] = [];
  const incidents: number[][] = Array.from({ length: size }, () => []);
  const add = (cells: number[], min: number, max: number) => {
    const id = constraints.length;
    constraints.push({ cells, min, max });
    for (const cell of cells) incidents[cell].push(id);
  };

  for (const { row, col, height, width, clue } of rooms) {
    if (clue === null) continue;
    const cells: number[] = [];
    for (let r = row; r < row + height; r++) {
      for (let c = col; c < col + width; c++) cells.push(r * cols + c);
    }
    add(cells, clue, clue);
  }

  // A minimal segment through three rooms must contain a black cell.
  const addLine = (start: number, length: number, stride: number) => {
    let previousBoundary = -1;
    for (let j = 1; j < length; j++) {
      const cell = start + j * stride;
      add([cell - stride, cell], 0, 1);
      if (owners[cell] === owners[cell - stride]) continue;
      if (previousBoundary !== -1) {
        const cells = Array.from({ length: j - previousBoundary + 2 }, (_, k) =>
          start + (previousBoundary - 1 + k) * stride,
        );
        add(cells, 1, cells.length);
      }
      previousBoundary = j;
    }
  };
  for (let r = 0; r < rows; r++) addLine(r * cols, cols, 1);
  for (let c = 0; c < cols; c++) addLine(c, rows, cols);

  const values = new Int8Array(size).fill(-1);
  const unknown = Int32Array.from(constraints, ({ cells }) => cells.length);
  const black = new Int32Array(constraints.length);
  const trail: number[] = [];
  const set = (cell: number, value: number) => {
    values[cell] = value;
    trail.push(cell);
    for (const id of incidents[cell]) {
      unknown[id]--;
      black[id] += value;
    }
  };
  const undo = (mark: number) => {
    while (trail.length > mark) {
      const cell = trail.pop()!;
      for (const id of incidents[cell]) {
        unknown[id]++;
        black[id] -= values[cell];
      }
      values[cell] = -1;
    }
  };
  const propagate = (queue: number[]) => {
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i];
      const { min, max, cells } = constraints[id];
      if (black[id] > max || black[id] + unknown[id] < min) return false;
      if (unknown[id] === 0) continue;
      const forced = black[id] === max ? 0 : black[id] + unknown[id] === min ? 1 : -1;
      if (forced === -1) continue;
      for (const cell of cells) {
        if (values[cell] !== -1) continue;
        set(cell, forced);
        for (const affected of incidents[cell]) queue.push(affected);
      }
    }
    return true;
  };

  const seen = new Uint8Array(size);
  const region = new Int32Array(size);
  const whiteCanConnect = () => {
    const first = values.indexOf(0);
    if (first === -1) return true;
    seen.fill(0);
    seen[first] = 1;
    region[0] = first;
    let end = 1;
    const visit = (cell: number) => {
      if (!seen[cell] && values[cell] !== 1) {
        seen[cell] = 1;
        region[end++] = cell;
      }
    };
    for (let i = 0; i < end; i++) {
      const cell = region[i];
      if (cell >= cols) visit(cell - cols);
      if (cell < size - cols) visit(cell + cols);
      if (cell % cols > 0) visit(cell - 1);
      if (cell % cols < cols - 1) visit(cell + 1);
    }
    return !values.some((value, cell) => value === 0 && !seen[cell]);
  };

  for (const [cell, value] of seeds) set(cell, Number(value));
  if (!propagate(constraints.map((_, id) => id)) || !whiteCanConnect()) return null;
  const needsBlack = constraints.flatMap(({ min }, id) => min > 0 ? [id] : []);
  const branches: { cell: number; mark: number; triedWhite: boolean }[] = [];
  const spend = () => {
    if (--budget < 0) throw new TooLargeError('Heyawake: search budget exceeded');
  };
  while (true) {
    // Prefer an undecided cell in a tight numbered room or white-run constraint.
    let cell = -1;
    let fewest = Infinity;
    for (const id of needsBlack) {
      const { min, cells } = constraints[id];
      if (black[id] >= min || unknown[id] >= fewest) continue;
      fewest = unknown[id];
      cell = cells.find((index) => values[index] === -1)!;
    }
    if (cell === -1) {
      // All room and line constraints tolerate white in every undecided cell.
      const shading = Array.from({ length: rows }, (_, row) =>
        Array.from(values.subarray(row * cols, (row + 1) * cols), (value) => value === 1),
      );
      if (verifyHeyawake(board, shading)) return shading;
      cell = values.indexOf(-1);
    }
    if (cell !== -1) {
      branches.push({ cell, mark: trail.length, triedWhite: false });
      set(cell, 1);
      spend();
      if (propagate([...incidents[cell]]) && whiteCanConnect()) continue;
    }

    let resumed = false;
    while (branches.length > 0) {
      const branch = branches[branches.length - 1];
      undo(branch.mark);
      if (branch.triedWhite) {
        branches.pop();
        continue;
      }
      branch.triedWhite = true;
      spend();
      set(branch.cell, 0);
      if (propagate([...incidents[branch.cell]]) && whiteCanConnect()) {
        resumed = true;
        break;
      }
    }
    if (!resumed) return null;
  }
}
