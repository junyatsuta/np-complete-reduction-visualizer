'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { splitLangPath } from '@/i18n';
import { useI18n } from '@/i18n/client';

export function NavLinks() {
  const { dict, href } = useI18n();
  const path = splitLangPath(usePathname()).path;
  const links = [
    { href: '/reductions', label: dict.nav.reductions, show: '' },
    { href: '/problems', label: dict.nav.problems, show: '' },
    // 狭い画面ではフッターからたどる
    { href: '/np-complete', label: dict.nav.npComplete, show: 'hidden md:inline-block' },
    { href: '/p-vs-np', label: dict.nav.pVsNp, show: 'hidden lg:inline-block' },
    { href: '/about', label: dict.nav.about, show: 'hidden xl:inline-block' },
  ];
  return (
    <nav className="flex items-center gap-3 text-sm sm:gap-5">
      {links.map((l) => {
        const active = l.href === '/reductions' ? path === '/visualize' || path.startsWith('/reductions') : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={href(l.href)}
            aria-current={active ? 'page' : undefined}
            className={`whitespace-nowrap border-b-2 px-1 py-1 transition-colors ${l.show} ${active ? 'border-hl-src font-semibold text-ink' : 'border-transparent text-muted hover:border-line-strong hover:text-ink'}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
