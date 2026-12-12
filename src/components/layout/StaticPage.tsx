import Image from 'next/image';
import type { Section } from '@/content/pages';
import { IMAGES } from '@/lib/images';

/** 固定ページ（運営者情報・プライバシーポリシーなど）の本文 */
export function StaticPage({ title, note, sections }: { title: string; note?: string; sections: Section[] }) {
  return (
    <article className="mx-auto max-w-3xl px-4 pt-10">
      <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
      {note && <p className="mt-2 text-sm text-muted">{note}</p>}
      <div className="prose-np mt-4">
        {sections.map((s) => (
          <section key={s.heading}>
            <h2>{s.heading}</h2>
            {s.paragraphs.map((p) =>
              typeof p === 'string' ? (
                <p key={p}>{p}</p>
              ) : (
                <p key={`${p.before ?? ''}${p.link}`}>
                  {p.before}
                  <a href={p.href} target="_blank" rel="noopener noreferrer">
                    {p.link}
                  </a>
                  {p.after}
                </p>
              ),
            )}
            {s.contactEmail && (
              <p>
                {/* 迷惑メール対策：アドレスを文字ではなく画像で出す */}
                {/* 3倍の解像度の画像を 1/3 の大きさで出す（本文の文字と同じ大きさになる）。配色に合わせて片方だけ見せる */}
                <Image
                  src={IMAGES.privacyContactEmail.light.src}
                  alt={s.contactEmail}
                  width={IMAGES.privacyContactEmail.light.width / 3}
                  height={IMAGES.privacyContactEmail.light.height / 3}
                  className="inline-block h-auto max-w-full dark:hidden"
                />
                <Image
                  src={IMAGES.privacyContactEmail.dark.src}
                  alt={s.contactEmail}
                  width={IMAGES.privacyContactEmail.dark.width / 3}
                  height={IMAGES.privacyContactEmail.dark.height / 3}
                  className="hidden h-auto max-w-full dark:inline-block"
                />
              </p>
            )}
            {s.list && (
              <ul>
                {s.list.map((li) => (
                  <li key={li}>
                    <Linkified text={li} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </article>
  );
}

/** 本文中の https:// の URL をリンクにする（外部リンクは noopener） */
function Linkified({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https:\/\/[^\s）)]+)/).map((part, i) =>
        part.startsWith('https://') ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}
