'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/i18n/client';
import { ADS_ENABLED, ADS_PREVIEW, ADSENSE_CLIENT } from '@/lib/env';

/**
 * 広告の形。
 * - rail：PC の左右の端に置く縦長（160×600 固定）
 * - banner：スマホのページ上部に置く横長
 * - block：スマホのページ下部に置く大きめの枠
 */
export type AdVariant = 'rail' | 'banner' | 'block';

/**
 * 広告枠。本番（NEXT_PUBLIC_ADS_ENABLED=true）でだけ表示する。
 * どこに出すかは AdFrame が決める（ads-analytics スキルの配置ルール）。
 * 広告ブロッカーで読み込まれなくても壊れない。
 */
export function AdSlot({ slot, variant }: { slot: string; variant: AdVariant }) {
  const pathname = usePathname();
  const { dict } = useI18n();
  const ref = useRef<HTMLModElement>(null);

  useEffect(() => {
    if (!ADS_ENABLED || !ref.current || ref.current.dataset.adsbygoogleStatus) return;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch {
      // 広告の読み込み失敗は無視する
    }
  }, [pathname]);

  if (ADS_PREVIEW) return <AdPreview variant={variant} label={dict.ad.preview} />;
  if (!ADS_ENABLED || !/^\d{6,12}$/.test(slot)) return null;
  return (
    <aside aria-label={dict.ad.label}>
      <p className="mb-1 text-center text-xs text-muted">{dict.ad.label}</p>
      {variant === 'rail' ? (
        <ins
          key={pathname}
          ref={ref}
          className="adsbygoogle"
          style={{ display: 'inline-block', width: 160, height: 600 }}
          data-ad-client={ADSENSE_CLIENT}
          data-ad-slot={slot}
        />
      ) : (
        <ins
          key={pathname}
          ref={ref}
          className="adsbygoogle block"
          data-ad-client={ADSENSE_CLIENT}
          data-ad-slot={slot}
          data-ad-format={variant === 'banner' ? 'horizontal' : 'auto'}
          data-full-width-responsive="true"
        />
      )}
    </aside>
  );
}

/** 広告の場所の確認用の点線の枠（広告は読み込まない） */
function AdPreview({ variant, label }: { variant: AdVariant; label: string }) {
  const size = variant === 'rail' ? 'h-[600px] w-[160px]' : variant === 'banner' ? 'h-[90px] w-full' : 'h-[250px] w-full';
  return (
    <div aria-hidden="true" className={`${size} grid place-items-center border-2 border-dashed border-line-strong text-center text-xs text-muted`}>
      {label}
    </div>
  );
}
