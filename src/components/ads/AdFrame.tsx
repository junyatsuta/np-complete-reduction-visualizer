'use client';

import { useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { ADS_ENABLED, ADS_PREVIEW } from '@/lib/env';
import { splitLangPath } from '@/i18n';
import { AdSlot } from './AdSlot';

/** これ以上の幅を「PC」とみなし、左右の端に広告を置く（Tailwind の xl） */
const WIDE_QUERY = '(min-width: 1280px)';

const SLOTS = {
  railLeft: process.env.NEXT_PUBLIC_ADSENSE_SLOT_RAIL_LEFT ?? '',
  railRight: process.env.NEXT_PUBLIC_ADSENSE_SLOT_RAIL_RIGHT ?? '',
  mobileTop: process.env.NEXT_PUBLIC_ADSENSE_SLOT_MOBILE_TOP ?? '',
  mobileBottom: process.env.NEXT_PUBLIC_ADSENSE_SLOT_MOBILE_BOTTOM ?? '',
};

/** 画面が PC 幅か。サーバーと最初の描画では null（まだ分からない） */
function useWide(): boolean | null {
  return useSyncExternalStore(
    (onChange) => {
      const m = window.matchMedia(WIDE_QUERY);
      m.addEventListener('change', onChange);
      return () => m.removeEventListener('change', onChange);
    },
    () => window.matchMedia(WIDE_QUERY).matches,
    () => null,
  );
}

/**
 * ページ本体を囲み、広告を置く。
 * - PC（幅 1280px 以上）：左右の端に縦長の広告。本文とは別の列なので、図や操作の上に重ならない
 * - それより狭い画面：ページの最上部と最下部に1つずつ
 * 広告を出すのは allowedPaths のページだけ（エラーページや本文の薄いページには出さない）。パスは言語を除いたもの。
 * ADS_PREVIEW のときは、広告の代わりに点線の枠を出す（開発サーバーで場所を確かめる用）。
 * 見えない枠に広告を読み込まないよう、幅が分かってから必要な側だけ読み込む。
 * 場所は先に確保して、読み込み前後のずれ（CLS）を抑える。
 */
export function AdFrame({ allowedPaths, children }: { allowedPaths: string[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const wide = useWide();
  // 言語の接頭辞（/en）を除いて比べる。サーバーでは書き換え後の /ja/... が来ることもある
  const raw = splitLangPath(pathname).path;
  const path = raw.length > 1 ? raw.replace(/\/$/, '') : raw;
  const show = (ADS_ENABLED || ADS_PREVIEW) && allowedPaths.includes(path);

  const rail = (slot: string) =>
    show && (
      <div className="hidden w-[208px] shrink-0 px-6 pt-8 xl:block">
        <div className="sticky top-20">{wide === true && <AdSlot slot={slot} variant="rail" />}</div>
      </div>
    );

  return (
    <div className="flex w-full flex-1">
      {rail(SLOTS.railLeft)}
      <main id="main" className="min-w-0 flex-1">
        {show && <div className="mx-4 mt-4 mb-10 min-h-[100px] xl:hidden">{wide === false && <AdSlot slot={SLOTS.mobileTop} variant="banner" />}</div>}
        {children}
        {show && <div className="mx-4 mt-24 min-h-[280px] xl:hidden">{wide === false && <AdSlot slot={SLOTS.mobileBottom} variant="block" />}</div>}
      </main>
      {rail(SLOTS.railRight)}
    </div>
  );
}
