import Image from 'next/image';
import { i18nFor, isLang } from '@/i18n';
import { notFound } from 'next/navigation';
import { RouteMap } from '@/components/home/RouteMap';
import { IMAGES } from '@/lib/images';

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { dict } = i18nFor(lang);
  return (
    <>
      <div className="mx-auto max-w-6xl px-4">
        <section className="pt-10 pb-8 sm:pt-14">
          <h1>
            {/* 画像の代わりのテキストがサイト名になる。配色に合わせて片方だけ見せる */}
            <Image {...IMAGES.title[lang].light} alt={dict.site.name} priority sizes="(min-width: 768px) 760px, 100vw" className="h-auto w-full max-w-[760px] dark:hidden" />
            <Image {...IMAGES.title[lang].dark} alt={dict.site.name} priority sizes="(min-width: 768px) 760px, 100vw" className="hidden h-auto w-full max-w-[760px] dark:block" />
          </h1>
        </section>
      </div>

      {/* 帰着の地図：このサイトで何が見られるかを最初に一望できるようにする（帰着と問題の一覧はそれぞれのタブのページ）。
        問題が多いので、本文より広い幅を使う（それでも狭い画面では横にスクロールする） */}
      <section className="mx-auto mb-12 max-w-[1840px] px-4" aria-labelledby="map">
        <h2 id="map" className="mx-auto mb-4 max-w-6xl text-xl sm:text-2xl">
          {dict.home.mapTitle}
        </h2>
        <RouteMap lang={lang} />
      </section>

      <div className="mx-auto max-w-6xl px-4">
        <section className="max-w-3xl" aria-labelledby="how">
          <h2 id="how" className="mb-4 text-xl sm:text-2xl">
            {dict.home.howTitle}
          </h2>
          <div className="space-y-3 text-[0.95rem] text-muted">
            {dict.home.how.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
