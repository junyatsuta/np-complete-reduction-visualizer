import type { Reference } from '@/core/types';

export function ReferenceList({ refs }: { refs: Reference[] }) {
  return (
    <ul className="space-y-1 text-sm">
      {refs.map((r) => (
        <li key={`${r.authors}-${r.year}-${r.title}-${r.locator ?? ''}`} className="pl-4 -indent-4">
          {r.authors} ({r.year}). <cite className="italic">{r.title}</cite>
          {r.venue ? `. ${r.venue}` : ''}.{r.locator && <span className="text-muted"> — {r.locator}</span>}
        </li>
      ))}
    </ul>
  );
}
