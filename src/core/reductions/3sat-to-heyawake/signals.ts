import type { HeyawakeInstance } from '../../problems/heyawake';

export interface WireGrid {
  horizontal: number;
  vertical: number;
  gates: Map<number, 'nw' | 'ne' | 'sw' | 'se'>;
  junctions: Set<number>;
  negations: Set<number>;
}

/** Determine the checkerboard phase of the undamaged wire rooms. At a regular
 * crossing the value alternates along each axis. A junction couples the axes,
 * and a clause corner couples only the two wire ends outside that clause. */
export function shadingSeeds(
  board: HeyawakeInstance,
  grid: WireGrid,
  columns: { col: number; phase: number }[],
  border: number,
  pitch: number,
): Map<number, boolean> {
  const { horizontal, vertical, gates, junctions, negations } = grid;
  const horizontalCount = horizontal * (vertical + 1);
  const graph: [number, number][][] = Array.from(
    { length: horizontalCount + (horizontal + 1) * vertical },
    () => [],
  );
  const horizontalRoom = (r: number, c: number) => r * (vertical + 1) + c;
  const verticalRoom = (r: number, c: number) => horizontalCount + r * vertical + c;
  const link = (a: number, b: number, flip: number) => {
    graph[a].push([b, flip]);
    graph[b].push([a, flip]);
  };
  for (let r = 0; r < horizontal; r++) {
    for (let c = 0; c < vertical; c++) {
      const crossing = r * vertical + c;
      const west = horizontalRoom(r, c);
      const east = horizontalRoom(r, c + 1);
      const north = verticalRoom(r, c);
      const south = verticalRoom(r + 1, c);
      switch (gates.get(crossing)) {
        case 'nw': link(west, north, 0); break;
        case 'ne': link(east, north, 1); break;
        case 'sw': link(west, south, 1); break;
        case 'se': link(east, south, 0); break;
        default:
          link(west, east, negations.has(crossing) ? 0 : 1);
          link(north, south, 1);
          if (junctions.has(crossing)) link(west, north, 0);
      }
    }
  }

  const phases = new Int8Array(graph.length).fill(-1);
  const propagate = (start: number, phase: number) => {
    if (phases[start] !== -1) {
      if (phases[start] !== phase) throw new Error('Conflicting Heyawake wire phases');
      return;
    }
    phases[start] = phase;
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      for (const [target, flip] of graph[queue[i]]) {
        const value = phases[queue[i]] ^ flip;
        if (phases[target] === value) continue;
        if (phases[target] !== -1) throw new Error('Conflicting Heyawake wire phases');
        phases[target] = value;
        queue.push(target);
      }
    }
  };
  for (const { col, phase } of columns) {
    if (col < vertical) propagate(verticalRoom(0, col), phase);
  }
  for (const key of negations) {
    const row = Math.floor(key / vertical);
    const col = key % vertical;
    // The long vertical wires alongside a negation are unused. Give them
    // the phase that keeps the white cells next to its three-black room connected.
    propagate(verticalRoom(row, col - 1), 1);
    propagate(verticalRoom(row, col), 1);
  }
  for (let i = 0; i < phases.length; i++) if (phases[i] === -1) propagate(i, 0);

  const seeds = new Map<number, boolean>();
  for (const { row, col, height, width, clue } of board.rooms) {
    let paint: ((r: number, c: number) => boolean) | undefined;
    if (height === 3 && width === 3 && clue === 5) {
      paint = (r, c) => (r + c) % 2 === 0;
    } else if (height === 4 && width === 4 && clue === 2) {
      paint = (r, c) => (r === 0 && c === 0) || (r === 3 && c === 3);
    } else if (height === 4 && width === 3 && clue === 3) {
      const phase = phases[horizontalRoom((row - border - 3) / pitch, (col - border) / pitch)];
      paint = (r, c) => r > 0 && r < 3 && (r - 1 + c) % 2 === 1 - phase;
    } else if (height === 3 && width === 4 && clue === 3) {
      const wire = (col - border - 3) / pitch;
      const phase = phases[verticalRoom((row - border) / pitch, wire)];
      paint = (r, c) => c > 0 && c < 3 && (r + c - 1) % 2 === 1 - phase;
    }
    if (!paint) continue;
    for (let r = 0; r < height; r++) {
      for (let c = 0; c < width; c++) {
        seeds.set((row + r) * board.cols + col + c, paint(r, c));
      }
    }
  }
  return seeds;
}
