'use client';

import { useRef, useState, type ReactNode, type SyntheticEvent } from 'react';
import type { ProblemId } from '@/core/types';
import { ProblemSketch } from '@/components/illustrations/ProblemSketch';
import { useLang } from '@/i18n/client';

/** いまカーソルやフォーカスが当たっているもの：矢印（帰着）か、問題の箱 */
type Target = { kind: 'edge'; id: string; from: ProblemId; to: ProblemId } | { kind: 'node'; id: ProblemId };

/** ポンチ絵のカードの位置（地図の中の座標）。above なら点の上に、そうでなければ下に出す */
type Place = { x: number; y: number; above: boolean };

const EDGE_CARD_W = 304;
const NODE_CARD_W = 200;
/** カードの高さの目安。これより上に余白がなければ下に出す */
const CARD_H = 130;
const GAP = 10;

/** ID は英小文字・数字・ハイフンだけなので、そのままセレクタや属性に入れてよい */
const SAFE_ID = /^[a-z0-9-]+$/;

/** 問題の名前（地図を描くサーバー側で作る）。ここにある ID だけを問題として受け付ける */
type Names = Partial<Record<ProblemId, string>>;

function readTarget(el: Element | null, names: Names): Target | null {
  const isProblem = (s: string): s is ProblemId => SAFE_ID.test(s) && s in names;
  const edge = el?.closest('[data-edge]');
  if (edge) {
    const id = edge.getAttribute('data-edge') ?? '';
    const from = edge.getAttribute('data-from') ?? '';
    const to = edge.getAttribute('data-to') ?? '';
    if (SAFE_ID.test(id) && isProblem(from) && isProblem(to)) return { kind: 'edge', id, from, to };
    return null;
  }
  const node = el?.closest('[data-node]');
  const id = node?.getAttribute('data-node') ?? '';
  return isProblem(id) ? { kind: 'node', id } : null;
}

/**
 * 帰着の地図で、カーソルやフォーカスが当たっているものを強調し、ポンチ絵をふわっと出す。
 * - 矢印：同じ帰着の線と ▶ をまとめて強調し、変換元 → 変換先のポンチ絵を ▶ の近くに出す
 * - 問題の箱：その問題のポンチ絵を箱の近くに出す
 * カードは装飾（名前は矢印や箱のラベルで読み上げる）なので aria-hidden にする。
 */
export function RouteMapHover({ children, names, minWidth }: { children: ReactNode; names: Names; minWidth: number }) {
  const inner = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Target | null>(null);
  // 消えるときもふわっと消えるよう、最後に出したカードの中身と位置は残しておく
  const [shown, setShown] = useState<{ target: Target; place: Place } | null>(null);

  const pick = (e: SyntheticEvent) => {
    const t = readTarget(e.target as Element, names);
    if (t?.kind === active?.kind && t?.id === active?.id) return;
    setActive(t);
    if (!t || !inner.current) return;
    // 矢印は ▶ を、問題は箱を基準にする（線は長いので、線の範囲を基準にすると遠くに出てしまう）
    const anchor =
      t.kind === 'edge'
        ? inner.current.querySelector(`.rm-badge[data-edge="${t.id}"]`)
        : inner.current.querySelector(`[data-node="${t.id}"]`);
    if (!anchor) return;
    const box = inner.current.getBoundingClientRect();
    const r = anchor.getBoundingClientRect();
    const w = t.kind === 'edge' ? EDGE_CARD_W : NODE_CARD_W;
    const cx = Math.min(Math.max(r.left + r.width / 2 - box.left, w / 2 + 4), box.width - w / 2 - 4);
    const above = r.top - box.top > CARD_H + GAP;
    setShown({ target: t, place: { x: cx, y: above ? r.top - box.top - GAP : r.bottom - box.top + GAP, above } });
  };

  const edge = active?.kind === 'edge' ? active.id : null;
  const node = active?.kind === 'node' ? active.id : null;
  return (
    <div
      className="rm-map overflow-x-auto p-3"
      data-hovering={edge ? '' : undefined}
      onPointerOver={pick}
      onPointerLeave={() => setActive(null)}
      onFocus={pick}
      onBlur={() => setActive(null)}
    >
      {edge && (
        <style>{`
.rm-map[data-hovering] [data-edge="${edge}"].rm-edge .rm-line { opacity: 1; stroke-width: 4; }
.rm-map[data-hovering] [data-edge="${edge}"].rm-badge { opacity: 1; }`}</style>
      )}
      {node && <style>{`.rm-map [data-node="${node}"] .rm-box { stroke: var(--ink); stroke-width: 2; }`}</style>}
      <div ref={inner} className="relative" style={{ minWidth }}>
        {children}
        {shown && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-10"
            style={{ left: shown.place.x, top: shown.place.y, transform: `translate(-50%, ${shown.place.above ? '-100%' : '0'})` }}
          >
            <div className="rm-card" data-show={active ? '' : undefined} data-above={shown.place.above ? '' : undefined}>
              <SketchCard target={shown.target} names={names} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SketchCard({ target, names }: { target: Target; names: Names }) {
  const lang = useLang();
  if (target.kind === 'node') {
    return (
      <figure className="w-[200px] rounded-sm border border-line-strong bg-surface px-3 pt-2 pb-2.5">
        <ProblemSketch lang={lang} problem={target.id} className="h-[84px] w-full" />
        <figcaption className="font-display mt-1 text-center text-sm leading-snug">{names[target.id]}</figcaption>
      </figure>
    );
  }
  return (
    <figure className="flex w-[304px] items-center gap-1 rounded-sm border border-line-strong bg-surface px-3 pt-2 pb-2.5">
      <Half problem={target.from} name={names[target.from]} />
      <svg width="22" height="14" viewBox="0 0 22 14" className="mb-5 shrink-0 text-accent">
        <path d="M1 7H18M13 2l6 5-6 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <Half problem={target.to} name={names[target.to]} />
    </figure>
  );
}

function Half({ problem, name }: { problem: ProblemId; name: string | undefined }) {
  const lang = useLang();
  return (
    <span className="flex min-w-0 flex-1 flex-col items-center">
      <ProblemSketch lang={lang} problem={problem} className="h-[72px] w-full" />
      <span className="font-display mt-1 text-center text-[0.8rem] leading-snug">{name}</span>
    </span>
  );
}
