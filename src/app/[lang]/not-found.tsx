'use client';

import Link from 'next/link';
import { useI18n } from '@/i18n/client';

export default function NotFound() {
  const { dict, href } = useI18n();
  return (
    <div className="mx-auto grid min-h-[50vh] max-w-xl place-items-center px-4 text-center">
      <div>
        <p className="font-mono text-5xl font-bold text-muted">404</p>
        <h1 className="mt-2 text-xl font-bold">{dict.notFound.title}</h1>
        <Link href={href('/')} className="mt-6 inline-block rounded-lg bg-accent px-4 py-2 text-accent-ink">
          {dict.notFound.back}
        </Link>
      </div>
    </div>
  );
}
