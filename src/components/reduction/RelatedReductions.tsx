import Link from 'next/link';
import { REDUCTIONS, getReduction } from '@/core/registry';
import { NOT_YET_FROM_SAT } from '@/core/graph';
import { i18nFor, type Lang } from '@/i18n';

/** 前後の帰着（変換元へ入る帰着・変換先から出る帰着）へのリンク */
export function RelatedReductions({ lang, reductionId }: { lang: Lang; reductionId: string }) {
  const { dict, loc, href } = i18nFor(lang);
  const r = getReduction(reductionId);
  const before = REDUCTIONS.filter((x) => x.to === r.from);
  const after = REDUCTIONS.filter((x) => x.from === r.to);
  const list = (items: typeof REDUCTIONS, empty: string) =>
    items.length === 0 ? (
      <p className="text-sm text-muted">{empty}</p>
    ) : (
      <ul className="space-y-1.5">
        {items.map((x) => (
          <li key={x.id}>
            <Link href={href(`/reductions/${x.id}`)} className="text-sm font-medium text-accent hover:underline">
              {loc(x.name)}
            </Link>
          </li>
        ))}
      </ul>
    );
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div>
        <h3 className="mb-1.5 text-xs font-semibold text-muted">{dict.reduction.before}</h3>
        {list(before, NOT_YET_FROM_SAT.includes(r.from) ? dict.reduction.noBeforePending : dict.reduction.noBefore)}
      </div>
      <div>
        <h3 className="mb-1.5 text-xs font-semibold text-muted">{dict.reduction.after}</h3>
        {list(after, dict.reduction.noAfter)}
      </div>
    </div>
  );
}
