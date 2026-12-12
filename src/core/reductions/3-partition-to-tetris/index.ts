import type { ElementRef, ReductionDef } from '../../types';
import type { PartitionCertificate, PartitionInstance } from '../../problems/partition-common';
import { columnId, pieceId, type TetrisCertificate, type TetrisInstance } from '../../problems/tetris';
import { cellsOf } from '../../problems/tetris/engine';
import { param, step } from '../helpers';
import { buildTetris, intendedPlacements, stagingRows } from './construct';

export const TETRIS_PAPER = {
  authors: 'Ron Breukelaar, Erik D. Demaine, Susan Hohenberger, Hendrik Jan Hoogeboom, Walter A. Kosters, David Liben-Nowell',
  title: 'Tetris is Hard, Even to Approximate',
  year: 2004,
  venue: 'International Journal of Computational Geometry and Applications 14(1–2), pp. 41–68',
};

const range = (from: number, to: number): number[] => Array.from({ length: to - from }, (_, i) => from + i);
const pieceRefs = (from: number, to: number): ElementRef[] => range(from, to).map((i) => ({ kind: 'item', id: pieceId(i) }));
const columnRefs = (from: number, to: number): ElementRef[] => range(from, to).map((c) => ({ kind: 'cell', id: columnId(c) }));

export const threePartitionToTetris: ReductionDef<PartitionInstance, PartitionCertificate, TetrisInstance, TetrisCertificate> = {
  id: '3-partition-to-tetris',
  from: '3-partition',
  to: 'tetris',
  name: { ja: '3分割 → テトリス', en: '3-Partition → Tetris' },
  summary: {
    ja: '組ごとに「バケツ」を作り、各数を決まった駒の列にする。どの数の駒も1つのバケツに入れるしかなく、全バケツが同じ高さになったときだけ、最後の駒で錠が開いて全行が消える。',
    en: 'Each group becomes a bucket and each number a fixed run of pieces. A number’s pieces must all go into one bucket, and only when every bucket reaches the same height do the last pieces open the lock and clear the board.',
  },
  blowup: {
    ja: '盤面 (6T + 22 + 3s + 4) × (6s + 3)、駒 16s + 5sT + 3T/2 + 6 個（T は条件をそろえたあとの値。数を1進数で数えた大きさの多項式）',
    en: 'Board (6T + 22 + 3s + 4) × (6s + 3) and 16s + 5sT + 3T/2 + 6 pieces (T after normalising; polynomial in the unary size)',
  },
  references: [{ ...TETRIS_PAPER, locator: '§3 (reduction), §4 (Theorem 4.1), §5 (Theorem 5.16)' }],
  reduce(a) {
    const b = buildTetris(a);
    const { s, factor, T } = b.norm;
    const items = a.items.map((it): ElementRef => ({ kind: 'item', id: it.id }));
    const [first, ...rest] = b.numberRanges;
    const scaled =
      factor === 1n
        ? { ja: '数はそのままで論文の条件（T が偶数、合計が T でない組は T から 3s 以上離れる）を満たします。', en: 'The numbers already meet the paper’s conditions (T even; every other subset sum is at least 3s away from T).' }
        : {
            ja: `論文の条件（T が偶数、合計が T でない組は T から 3s 以上離れる）をそろえるため、すべての数と T を 4s = ${factor} 倍し、T = ${T} とします。解の有無は変わりません。`,
            en: `To meet the paper’s conditions (T even; other subset sums at least 3s away from T) every number and T are multiplied by 4s = ${factor}, giving T = ${T}. This keeps the answer.`,
          };
    return {
      instance: b.instance,
      layoutHint: {
        type: 'tetris',
        columnGroups: [
          ...range(0, s).map((j) => ({ label: `B${j + 1}`, from: 6 * j, to: 6 * j + 6 })),
          { label: '🔒', from: 6 * s, to: 6 * s + 3 },
        ],
        pieceGroups: [
          ...b.numberRanges.map(([from, to], n) => ({ label: `${a.items[n].id} = ${b.norm.values[n]}`, from, to })),
          { label: 'end', from: b.closing[0], to: b.closing[1] },
        ],
      },
      trace: [
        step(
          { ja: '組の数だけバケツを作る', en: 'One bucket per group' },
          {
            ja: `${scaled.ja} 組の数 s = ${s} だけ、幅6列のバケツを並べます。どのバケツも3列目は空で、4・5列目には6行ごとに横向きの切り込み（notch）があります。盤面の下 6T + 22 = ${b.H} 行が遊ぶ部分で、その上に駒を動かすための空き行が ${stagingRows(s)} 行あります。`,
            en: `${scaled.en} There are s = ${s} buckets, six columns each. Column 3 is empty and columns 4–5 have a notch every six rows. The bottom 6T + 22 = ${b.H} rows are the playfield, with ${stagingRows(s)} empty rows above for moving pieces.`,
          },
          [...items, param('target')],
          columnRefs(0, 6 * s),
        ),
        step(
          { ja: '右端に錠（lock）を作る', en: 'A lock on the right' },
          {
            ja: '右端の3列は錠です。3列目の深い溝は上の2行でふさがれていて、RG（L 字の駒）で上の2行を消すまで、どの行も消えません。',
            en: 'The last three columns form a lock. Its deep well is capped by the top two rows, so no row can clear until an RG (L piece) clears those two rows.',
          },
          [param('target')],
          columnRefs(6 * s, 6 * s + 3),
        ),
        step(
          { ja: `最初の数 ${a.items[0].id} を駒の列にする`, en: `The first number ${a.items[0].id} becomes pieces` },
          {
            ja: `数 a ごとに、始まり ⟨I, LG, Sq⟩、詰め物 ⟨LG, LS, LG, LG, Sq⟩ を a 回、終わり ⟨Sq, Sq⟩ を並べます。${a.items[0].id} = ${b.norm.values[0]} なので ${first[1] - first[0]} 個です。詰め物1回でバケツがちょうど6行高くなります。`,
            en: `Each number a becomes ⟨I, LG, Sq⟩, then ⟨LG, LS, LG, LG, Sq⟩ a times, then ⟨Sq, Sq⟩. ${a.items[0].id} = ${b.norm.values[0]} gives ${first[1] - first[0]} pieces; each filler raises a bucket by exactly six rows.`,
          },
          [items[0]],
          pieceRefs(first[0], first[1]),
        ),
        step(
          { ja: '残りの数も同じように並べる', en: 'The other numbers likewise' },
          {
            ja: '数の順に駒の列をつなげます。切り込みに入れられるのは LG だけで、ある数の駒を別々のバケツに分けると、埋められない穴が必ずできます。',
            en: 'The runs follow the numbers in order. Only an LG fits a notch, and splitting a number’s pieces between buckets always leaves a hole.',
          },
          items.slice(1),
          rest.length ? pieceRefs(rest[0][0], rest[rest.length - 1][1]) : [],
        ),
        step(
          { ja: '最後に I・RG・I を並べる', en: 'Finish with I’s, an RG and more I’s' },
          {
            ja: `I を s = ${s} 個（各バケツの上の4行を埋める）、RG を1個（錠を開ける）、I を 3T/2 + 5 = ${(3 * Number(T)) / 2 + 5} 個（錠の溝に落とすたびに4行ずつ消える）並べます。`,
            en: `Then s = ${s} I’s (topping off each bucket), one RG (opening the lock) and 3T/2 + 5 = ${(3 * Number(T)) / 2 + 5} I’s (each clears four rows in the lock’s well).`,
          },
          [param('target')],
          pieceRefs(b.closing[0], b.closing[1]),
        ),
        step(
          { ja: `${b.H} 行をすべて消せるか、を問う`, en: `Ask to clear all ${b.H} rows` },
          {
            ja: `駒のマスの数は、遊ぶ部分の空きマスの数とちょうど同じです。1マスもはみ出さず全部を埋めたときだけ ${b.H} 行が消えます。それができるのは、各バケツに合計 T の3つの数を入れたとき、つまり3分割ができるときだけです。`,
            en: `The pieces have exactly as many squares as the playfield has holes, so all ${b.H} rows clear only if nothing sticks out — which happens exactly when each bucket gets three numbers summing to T, i.e. a 3-partition.`,
          },
          [param('target')],
          [param('goal')],
        ),
      ],
    };
  },
  liftCertificate(a, b, cb) {
    // 各数の最初の駒（I）が入ったバケツ（論文 Lemma 5.14：ある数の駒はすべて同じバケツに入る）
    const built = buildTetris(a);
    const buckets: string[][] = Array.from({ length: built.norm.s }, () => []);
    built.numberRanges.forEach(([from], n) => {
      const p = cb[from];
      if (!p) return;
      const col = Math.min(...cellsOf(b.pieces[from], p).map(([, c]) => c));
      buckets[Math.min(Math.floor(col / 6), built.norm.s - 1)]?.push(a.items[n].id);
    });
    return buckets;
  },
  pushCertificate(a, _b, ca) {
    const built = buildTetris(a);
    const index = new Map(a.items.map((it, i) => [it.id, i]));
    return intendedPlacements(
      built,
      ca.map((g) => g.map((id) => index.get(id) as number)),
    );
  },
};
