/**
 * 読み物のページの図。サーバーコンポーネント（動きはない）。
 * 図の中の文字は本文の一部なので、src/content と同じく言語ごとの対で持つ。
 */
import type { Lang } from '@/core/types';
import type { GuideFigure } from '@/content/guides';

type T = { ja: string; en: string };
const L = (ja: string, en: string): T => ({ ja, en });

export function GuideFigureView({ id, lang }: { id: GuideFigure; lang: Lang }) {
  switch (id) {
    case 'verify':
      return <VerifyFigure lang={lang} />;
    case 'growth':
      return <GrowthTable lang={lang} />;
    case 'reduction':
      return <ReductionFigure lang={lang} />;
    case 'classes':
      return <ClassesFigure lang={lang} />;
    case 'worlds':
      return <WorldsFigure lang={lang} />;
  }
}

function Figure({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <figure className="my-6 rounded-sm border border-line bg-surface p-4">
      {children}
      <figcaption className="mt-3 text-sm text-muted">{caption}</figcaption>
    </figure>
  );
}

const TEXT = {
  verify: {
    check: L('確かめる', 'Checking'),
    checkNote: L('各行・各列・各ブロックを見るだけ', 'Just look at each row, column and box'),
    find: L('見つける', 'Finding'),
    findNote: L('候補を次々に試すと、組み合わせが爆発する', 'Trying candidates one by one: the possibilities explode'),
    caption: L(
      '4×4 の数独。左は答えを渡されて確かめる場合、右は答えを探す場合。マスが増えると、右の木は急激に大きくなる。',
      'A 4×4 sudoku. Left: checking a given answer. Right: searching for one. As the grid grows, the tree on the right grows explosively.',
    ),
  },
};

const SOLVED = [
  [1, 2, 3, 4],
  [3, 4, 1, 2],
  [2, 1, 4, 3],
  [4, 3, 2, 1],
];

function VerifyFigure({ lang }: { lang: Lang }) {
  const t = TEXT.verify;
  const s = 30;
  const gx = 60;
  const gy = 50;
  // 探索の木：根 → 4 → 16 → 64（最後の段は短い線だけ）
  const root = { x: 470, y: 58 };
  const l1 = [0, 1, 2, 3].map((i) => ({ x: 380 + i * 60, y: 112 }));
  const l2 = l1.flatMap((p) => [0, 1, 2, 3].map((j) => ({ x: p.x - 22 + j * 14.7, y: 166, from: p })));
  return (
    <Figure caption={t.caption[lang]}>
      <svg viewBox="0 0 640 260" className="h-auto w-full" role="img" aria-label={`${t.check[lang]} / ${t.find[lang]}`}>
        <text x={gx + 2 * s} y={30} textAnchor="middle" className="fill-ink" fontSize={17} fontWeight={700}>
          {t.check[lang]}
        </text>
        {SOLVED.map((row, r) =>
          row.map((v, c) => (
            <g key={`${r}-${c}`}>
              <rect x={gx + c * s} y={gy + r * s} width={s} height={s} className="fill-surface stroke-line-strong" strokeWidth={1} />
              <text x={gx + c * s + s / 2} y={gy + r * s + s / 2 + 6} textAnchor="middle" fontSize={16} className="fill-ink">
                {v}
              </text>
            </g>
          )),
        )}
        <rect x={gx} y={gy} width={4 * s} height={4 * s} fill="none" className="stroke-ink" strokeWidth={2.5} />
        <line x1={gx + 2 * s} y1={gy} x2={gx + 2 * s} y2={gy + 4 * s} className="stroke-ink" strokeWidth={2} />
        <line x1={gx} y1={gy + 2 * s} x2={gx + 4 * s} y2={gy + 2 * s} className="stroke-ink" strokeWidth={2} />
        <circle cx={gx + 4 * s + 40} cy={gy + 2 * s} r={20} className="fill-sol-soft stroke-sol" strokeWidth={2} />
        <path d={`M ${gx + 4 * s + 30} ${gy + 2 * s} l 7 8 l 14 -16`} fill="none" className="stroke-sol" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
        <text x={gx + 2 * s + 30} y={gy + 4 * s + 36} textAnchor="middle" fontSize={13} className="fill-muted">
          {t.checkNote[lang]}
        </text>

        <line x1={320} y1={20} x2={320} y2={240} className="stroke-line" strokeWidth={1} strokeDasharray="4 4" />

        <text x={root.x} y={30} textAnchor="middle" className="fill-ink" fontSize={17} fontWeight={700}>
          {t.find[lang]}
        </text>
        {l1.map((p, i) => (
          <line key={`a${i}`} x1={root.x} y1={root.y} x2={p.x} y2={p.y} className="stroke-line-strong" strokeWidth={1.5} />
        ))}
        {l2.map((p, i) => (
          <g key={`b${i}`}>
            <line x1={p.from.x} y1={p.from.y} x2={p.x} y2={p.y} className="stroke-line-strong" strokeWidth={1} />
            {[-4, 0, 4].map((dx) => (
              <line key={dx} x1={p.x} y1={p.y} x2={p.x + dx} y2={p.y + 22} className="stroke-line" strokeWidth={1} />
            ))}
          </g>
        ))}
        <circle cx={root.x} cy={root.y} r={6} className="fill-accent" />
        {l1.map((p, i) => (
          <circle key={`c${i}`} cx={p.x} cy={p.y} r={4.5} className="fill-accent" />
        ))}
        {l2.map((p, i) => (
          <circle key={`d${i}`} cx={p.x} cy={p.y} r={2.6} className={i % 5 === 2 ? 'fill-hl-src' : 'fill-accent'} />
        ))}
        <text x={root.x} y={226} textAnchor="middle" fontSize={13} className="fill-muted">
          {t.findNote[lang]}
        </text>
      </svg>
    </Figure>
  );
}

const GROWTH: { n: number; pow: string; time: T }[] = [
  { n: 10, pow: '1,024', time: L('約1マイクロ秒', 'about 1 microsecond') },
  { n: 20, pow: '≈ 1.0 × 10⁶', time: L('約1ミリ秒', 'about 1 millisecond') },
  { n: 40, pow: '≈ 1.1 × 10¹²', time: L('約18分', 'about 18 minutes') },
  { n: 60, pow: '≈ 1.2 × 10¹⁸', time: L('約37年', 'about 37 years') },
  {
    n: 80,
    pow: '≈ 1.2 × 10²⁴',
    time: L('約3800万年', 'about 38 million years'),
  },
];

function GrowthTable({ lang }: { lang: Lang }) {
  const h = {
    n: L('入力の大きさ n', 'Input size n'),
    sq: L('n² 回', 'n² steps'),
    pow: L('2ⁿ 回', '2ⁿ steps'),
    time: L('2ⁿ 回にかかる時間', 'Time for 2ⁿ steps'),
    caption: L(
      '1秒に10億回計算できるとした場合。n² 回の計算はどの行も1マイクロ秒未満で終わる。',
      'Assuming a billion steps per second. The n² steps finish in under a microsecond on every row.',
    ),
  };
  return (
    <Figure caption={h.caption[lang]}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem] border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-ink text-left">
              <th className="py-1.5 pr-3 font-semibold">{h.n[lang]}</th>
              <th className="py-1.5 pr-3 text-right font-semibold">{h.sq[lang]}</th>
              <th className="py-1.5 pr-3 text-right font-semibold">{h.pow[lang]}</th>
              <th className="py-1.5 text-right font-semibold">{h.time[lang]}</th>
            </tr>
          </thead>
          <tbody>
            {GROWTH.map((g) => (
              <tr key={g.n} className="border-b border-line">
                <td className="py-1.5 pr-3 tabular-nums">{g.n}</td>
                <td className="py-1.5 pr-3 text-right tabular-nums">{(g.n * g.n).toLocaleString('en-US')}</td>
                <td className="py-1.5 pr-3 text-right tabular-nums">{g.pow}</td>
                <td className={`py-1.5 text-right ${g.n >= 60 ? 'font-semibold text-hl-src' : ''}`}>{g.time[lang]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Figure>
  );
}

function ReductionFigure({ lang }: { lang: Lang }) {
  const t = {
    a: L('問題 A の入力', 'Input of problem A'),
    b: L('問題 B の入力', 'Input of problem B'),
    arrow: L('作り変える', 'transform'),
    poly: L('（多項式時間）', '(polynomial time)'),
    same: L('答え（はい／いいえ）は同じ', 'Same answer (yes / no)'),
    ex: L('例：3-SAT の論理式', 'e.g. a 3-SAT formula'),
    exB: L('例：独立集合のグラフ', 'e.g. an independent set graph'),
    caption: L(
      '帰着。B を速く解く方法があれば、A の入力を作り変えてから B を解けば A も速く解ける。',
      'A reduction. If B can be solved fast, so can A: transform the input, then solve B.',
    ),
  };
  return (
    <Figure caption={t.caption[lang]}>
      <svg viewBox="0 0 640 220" className="h-auto w-full" role="img" aria-label={`${t.a[lang]} → ${t.b[lang]}`}>
        <defs>
          <marker id="gf-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" className="fill-ink" />
          </marker>
        </defs>
        <rect x={16} y={20} width={210} height={120} rx={4} className="fill-hl-src-soft stroke-hl-src" strokeWidth={2} />
        <text x={121} y={46} textAnchor="middle" fontSize={15} fontWeight={700} className="fill-ink">
          {t.a[lang]}
        </text>
        <text x={121} y={84} textAnchor="middle" fontSize={14} className="fill-ink">
          (x₁ ∨ x₂ ∨ ¬x₃) ∧ …
        </text>
        <text x={121} y={118} textAnchor="middle" fontSize={12} className="fill-muted">
          {t.ex[lang]}
        </text>

        <line x1={236} y1={80} x2={404} y2={80} className="stroke-ink" strokeWidth={2.5} markerEnd="url(#gf-arrow)" />
        <text x={320} y={66} textAnchor="middle" fontSize={15} fontWeight={700} className="fill-ink">
          {t.arrow[lang]}
        </text>
        <text x={320} y={102} textAnchor="middle" fontSize={12} className="fill-muted">
          {t.poly[lang]}
        </text>

        <rect x={414} y={20} width={210} height={120} rx={4} className="fill-hl-new-soft stroke-hl-new" strokeWidth={2} strokeDasharray="6 3" />
        <text x={519} y={46} textAnchor="middle" fontSize={15} fontWeight={700} className="fill-ink">
          {t.b[lang]}
        </text>
        {/* 小さな三角形のグラフ */}
        <g className="stroke-line-strong" strokeWidth={1.5}>
          <line x1={500} y1={92} x2={520} y2={62} />
          <line x1={520} y1={62} x2={540} y2={92} />
          <line x1={500} y1={92} x2={540} y2={92} />
          <line x1={540} y1={92} x2={566} y2={78} />
        </g>
        {[
          [500, 92],
          [520, 62],
          [540, 92],
          [566, 78],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={5} className="fill-surface stroke-ink" strokeWidth={1.5} />
        ))}
        <text x={519} y={118} textAnchor="middle" fontSize={12} className="fill-muted">
          {t.exB[lang]}
        </text>

        <path d="M 121 148 L 121 180 L 519 180 L 519 148" fill="none" className="stroke-sol" strokeWidth={2} markerStart="url(#gf-arrow)" markerEnd="url(#gf-arrow)" />
        <rect x={210} y={166} width={220} height={28} rx={14} className="fill-sol-soft stroke-sol" strokeWidth={1.5} />
        <text x={320} y={185} textAnchor="middle" fontSize={13} fontWeight={600} className="fill-ink">
          {t.same[lang]}
        </text>
      </svg>
    </Figure>
  );
}

function ClassesFigure({ lang }: { lang: Lang }) {
  const t = {
    np: L('NP', 'NP'),
    p: L('P', 'P'),
    pEx: L('最短経路・2-SAT など', 'shortest path, 2-SAT, …'),
    hard: L('NP困難', 'NP-hard'),
    complete: L('NP完全', 'NP-complete'),
    cEx: L('SAT・3彩色・数独…', 'SAT, 3-coloring, sudoku…'),
    hardEx: L('NP に入らないものもある', 'includes problems outside NP'),
    caption: L('P ≠ NP の場合の関係。NP完全は「NP」と「NP困難」の重なり。', 'The picture if P ≠ NP. NP-complete is where NP and NP-hard overlap.'),
  };
  return (
    <Figure caption={t.caption[lang]}>
      <svg viewBox="0 0 640 290" className="h-auto w-full" role="img" aria-label={`${t.p[lang]}, ${t.np[lang]}, ${t.complete[lang]}, ${t.hard[lang]}`}>
        <defs>
          <clipPath id="gf-np">
            <ellipse cx={250} cy={150} rx={235} ry={125} />
          </clipPath>
        </defs>
        <ellipse cx={500} cy={150} rx={135} ry={125} className="fill-hl-src-soft stroke-hl-src" strokeWidth={2} strokeDasharray="7 4" fillOpacity={0.45} />
        <ellipse cx={500} cy={150} rx={135} ry={125} className="fill-hl-src-soft" clipPath="url(#gf-np)" />
        <ellipse cx={250} cy={150} rx={235} ry={125} fill="none" className="stroke-accent" strokeWidth={2.5} />
        <ellipse cx={170} cy={155} rx={110} ry={75} className="fill-sol-soft stroke-sol" strokeWidth={2} />

        <text x={60} y={60} fontSize={22} fontWeight={700} className="fill-accent">
          {t.np[lang]}
        </text>
        <text x={170} y={152} textAnchor="middle" fontSize={22} fontWeight={700} className="fill-ink">
          {t.p[lang]}
        </text>
        <text x={170} y={176} textAnchor="middle" fontSize={12} className="fill-muted">
          {t.pEx[lang]}
        </text>
        <text x={425} y={148} textAnchor="middle" fontSize={16} fontWeight={700} className="fill-ink">
          {t.complete[lang]}
        </text>
        <text x={425} y={170} textAnchor="middle" fontSize={11} className="fill-muted">
          {t.cEx[lang]}
        </text>
        <text x={560} y={60} textAnchor="middle" fontSize={17} fontWeight={700} className="fill-hl-src">
          {t.hard[lang]}
        </text>
        <text x={565} y={240} textAnchor="middle" fontSize={11} className="fill-muted">
          {t.hardEx[lang]}
        </text>
      </svg>
    </Figure>
  );
}

function WorldsFigure({ lang }: { lang: Lang }) {
  const t = {
    neq: L('P ≠ NP の世界', 'If P ≠ NP'),
    eq: L('P = NP の世界', 'If P = NP'),
    np: L('NP', 'NP'),
    p: L('P', 'P'),
    complete: L('NP完全', 'NP-complete'),
    peq: L('P = NP', 'P = NP'),
    eqNote: L('NP完全問題も速く解ける', 'NP-complete problems are fast too'),
    neqNote: L('NP完全問題は速く解けない', 'NP-complete problems are not fast'),
    caption: L(
      'どちらの世界なのかは、まだ誰にもわからない。多くの研究者は左だと考えている。',
      'Nobody yet knows which world we live in. Most researchers believe it is the left one.',
    ),
  };
  return (
    <Figure caption={t.caption[lang]}>
      <svg viewBox="0 0 640 250" className="h-auto w-full" role="img" aria-label={`${t.neq[lang]} / ${t.eq[lang]}`}>
        <text x={160} y={26} textAnchor="middle" fontSize={16} fontWeight={700} className="fill-ink">
          {t.neq[lang]}
        </text>
        <ellipse cx={160} cy={130} rx={140} ry={88} fill="none" className="stroke-accent" strokeWidth={2.5} />
        <ellipse cx={105} cy={135} rx={62} ry={50} className="fill-sol-soft stroke-sol" strokeWidth={2} />
        <ellipse cx={228} cy={130} rx={56} ry={50} className="fill-hl-src-soft stroke-hl-src" strokeWidth={2} />
        <text x={14} y={58} fontSize={17} fontWeight={700} className="fill-accent">
          {t.np[lang]}
        </text>
        <text x={105} y={141} textAnchor="middle" fontSize={19} fontWeight={700} className="fill-ink">
          {t.p[lang]}
        </text>
        <text x={228} y={135} textAnchor="middle" fontSize={12} fontWeight={700} className="fill-ink">
          {t.complete[lang]}
        </text>
        <text x={160} y={240} textAnchor="middle" fontSize={12} className="fill-muted">
          {t.neqNote[lang]}
        </text>

        <line x1={320} y1={20} x2={320} y2={230} className="stroke-line" strokeWidth={1} strokeDasharray="4 4" />

        <text x={480} y={26} textAnchor="middle" fontSize={16} fontWeight={700} className="fill-ink">
          {t.eq[lang]}
        </text>
        <ellipse cx={480} cy={130} rx={140} ry={88} className="fill-sol-soft stroke-sol" strokeWidth={2.5} />
        <text x={480} y={138} textAnchor="middle" fontSize={22} fontWeight={700} className="fill-ink">
          {t.peq[lang]}
        </text>
        <text x={480} y={240} textAnchor="middle" fontSize={12} className="fill-muted">
          {t.eqNote[lang]}
        </text>
      </svg>
    </Figure>
  );
}
