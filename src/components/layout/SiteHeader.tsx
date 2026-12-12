import Image from 'next/image';
import Link from 'next/link';
import { IMAGES } from '@/lib/images';
import { i18nFor, type Lang } from '@/i18n';
import { NavLinks } from './NavLinks';
import { LangSwitch } from './LangSwitch';

export function SiteHeader({ lang }: { lang: Lang }) {
  const { dict, href } = i18nFor(lang);
  return (
    <header className="sticky top-0 z-30 border-b border-ink/70 bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href={href('/')} className="font-display flex min-w-0 items-center gap-3 text-[1.05rem]">
          <Logo />
          <span className="hidden lg:inline">{dict.site.shortName}</span>
          <span className="lg:hidden">{dict.site.tinyName}</span>
        </Link>
        <div className="flex items-center gap-3 sm:gap-5">
          <NavLinks />
          <LangSwitch />
        </div>
      </div>
    </header>
  );
}

/** サイトのロゴ（変換元の問題 → ≤p → 変換先のグラフ）。画像は S3 から配信する（src/lib/images.ts） */
function Logo() {
  return <Image src={IMAGES.logo.src} alt="" width={36} height={36} priority className="h-9 w-9 shrink-0" />;
}
