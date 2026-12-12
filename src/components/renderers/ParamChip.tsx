import { emphasisOf, type ViewState } from './types';

/** k・目標値などの数値パラメータの表示 */
export function ParamChip({ refKey, view, label }: { refKey: string; view: ViewState; label: string }) {
  if (view.visible !== null && !view.visible.has(refKey)) return null;
  const em = emphasisOf(view, refKey);
  const cls =
    em === 'src'
      ? 'border-hl-src bg-hl-src-soft border-2'
      : em === 'fresh'
        ? 'border-hl-new bg-hl-new-soft border-2 border-dashed fig-new'
        : 'border-line bg-surface';
  return (
    <span data-ref={refKey} className={`inline-block rounded-md border px-2 py-0.5 font-mono text-sm font-semibold ${cls}`}>
      {label}
    </span>
  );
}
