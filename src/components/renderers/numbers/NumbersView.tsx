import type { KnapsackInstance } from '@/core/problems/knapsack';
import type { SubsetSumInstance } from '@/core/problems/subset-sum';
import type { PartitionInstance } from '@/core/problems/partition';
import { useI18n } from '@/i18n/client';
import { ParamChip } from '../ParamChip';
import { emphasisOf, isVisible, type Emphasis, type RendererProps } from '../types';

const rowClass = (em: Emphasis, chosen: boolean): string => {
  if (em === 'src') return 'bg-hl-src-soft outline-2 outline-hl-src -outline-offset-2';
  if (em === 'fresh') return 'bg-hl-new-soft outline-2 outline-dashed outline-hl-new -outline-offset-2 fig-new';
  if (chosen) return 'bg-sol-soft';
  return '';
};

/** 桁ごとの表示（基数 base、桁数 width） */
function digitsOf(n: bigint, base: number, width: number): string[] {
  const b = BigInt(base);
  const out: string[] = [];
  let x = n;
  for (let i = 0; i < width; i++) {
    out.unshift((x % b).toString(base));
    x /= b;
  }
  return out;
}

function isSubsetSum(x: SubsetSumInstance | KnapsackInstance | PartitionInstance): x is SubsetSumInstance {
  return 'target' in x;
}

function isKnapsack(x: SubsetSumInstance | KnapsackInstance | PartitionInstance): x is KnapsackInstance {
  return 'capacity' in x;
}

/** 分割問題の描画。解（一方のグループのID）を重ねると、各数がどちらのグループかと両方の合計を示す */
function PartitionTable({ instance, view, cert, title }: RendererProps<PartitionInstance>) {
  const { dict } = useI18n();
  const side = new Set(Array.isArray(cert) ? (cert as string[]) : []);
  const showCert = Array.isArray(cert);
  const sumA = instance.items.filter((i) => side.has(i.id)).reduce((s, i) => s + i.value, 0n);
  const sumB = instance.items.filter((i) => !side.has(i.id)).reduce((s, i) => s + i.value, 0n);
  return (
    <div role="img" aria-label={title} className="h-full overflow-auto p-3">
      <table className="mx-auto border-collapse font-mono text-sm">
        <tbody>
          {instance.items.map((it) => {
            const key = `item:${it.id}`;
            if (!isVisible(view, key)) return null;
            return (
              <tr key={it.id} data-ref={key} className={rowClass(emphasisOf(view, key), showCert && side.has(it.id))}>
                <th scope="row" className="px-2 py-0.5 text-left font-semibold">
                  {it.id}
                </th>
                <td className="px-2 text-right">{it.value.toString()}</td>
                {showCert && <td className="px-2 text-sol">{side.has(it.id) ? dict.cert.sideA : dict.cert.sideB}</td>}
              </tr>
            );
          })}
          <tr className="border-t-2 border-ink">
            <th scope="row" className="px-2 py-1 text-left">
              {dict.cert.sum}
            </th>
            <td className="px-2 text-right font-bold">{(sumA + sumB).toString()}</td>
            {showCert && <td />}
          </tr>
          {showCert && (
            <tr className="font-bold text-sol">
              <th scope="row" className="px-2 py-1 text-left">
                {dict.cert.sideA} / {dict.cert.sideB}
              </th>
              <td className="px-2 text-right">
                {sumA.toString()} / {sumB.toString()}
              </td>
              <td className="px-2">{sumA === sumB ? '✓' : '✗'}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** 部分和・ナップサックの描画（数の表） */
export function NumbersView(props: RendererProps<SubsetSumInstance | KnapsackInstance | PartitionInstance>) {
  const { instance } = props;
  if (!isSubsetSum(instance) && !isKnapsack(instance)) return <PartitionTable {...props} instance={instance} />;
  return <SumOrKnapsack {...props} instance={instance} />;
}

function SumOrKnapsack({ problem, instance, layout, view, cert, title }: RendererProps<SubsetSumInstance | KnapsackInstance>) {
  const { dict } = useI18n();
  const partition = problem === '3-partition' || problem === '4-partition';
  // 3分割・4分割の解は組の列（string[][]）。数 → 組の番号（1 始まり）
  const groups = partition && Array.isArray(cert) ? (cert as string[][]) : null;
  const groupOf = new Map(groups?.flatMap((g, i) => g.map((id): [string, number] => [id, i + 1])) ?? []);
  const chosen = new Set(Array.isArray(cert) && !partition ? (cert as string[]) : []);
  const showCert = Array.isArray(cert);
  const table = layout?.type === 'table' ? layout : undefined;
  const width = table?.columnLabels.length ?? 0;

  if (isSubsetSum(instance)) {
    const sum = instance.items.filter((i) => chosen.has(i.id)).reduce((s, i) => s + i.value, 0n);
    const colDigitSums = table
      ? table.columnLabels.map((_, c) =>
          instance.items
            .filter((i) => chosen.has(i.id))
            .reduce((s, i) => s + Number(digitsOf(i.value, table.base, width)[c]), 0),
        )
      : [];
    return (
      <div role="img" aria-label={title} className="h-full overflow-auto p-3">
        <table className="mx-auto border-collapse font-mono text-sm">
          {table && (
            <thead>
              <tr>
                <th className="px-2 py-1" />
                {table.columnLabels.map((l, c) => (
                  <th key={l} className={`px-1.5 py-1 text-xs font-semibold text-muted ${c === firstClauseCol(table.columnLabels) ? 'border-l-2 border-line-strong' : ''}`}>
                    {l}
                  </th>
                ))}
                {showCert && <th className="px-2" />}
              </tr>
            </thead>
          )}
          <tbody>
            {instance.items.map((it) => {
              const key = `item:${it.id}`;
              if (!isVisible(view, key)) return null;
              const isChosen = chosen.has(it.id) || groupOf.has(it.id);
              return (
                <tr key={it.id} data-ref={key} className={rowClass(emphasisOf(view, key), isChosen && !groups)}>
                  <th scope="row" className="px-2 py-0.5 text-left font-semibold">
                    {table?.rowLabels?.[it.id] ?? it.id}
                  </th>
                  {table ? (
                    digitsOf(it.value, table.base, width).map((d, c) => (
                      <td key={c} className={`px-1.5 py-0.5 text-center ${d === '0' ? 'text-muted/40' : 'font-bold'} ${c === firstClauseCol(table.columnLabels) ? 'border-l-2 border-line-strong' : ''}`}>
                        {d}
                      </td>
                    ))
                  ) : (
                    <td className="px-2 text-right">{it.value.toString()}</td>
                  )}
                  {showCert && (
                    <td className="px-2 text-sol">
                      {groups ? (groupOf.has(it.id) ? `${dict.cert.group} ${groupOf.get(it.id)}` : '') : isChosen ? '✓' : ''}
                    </td>
                  )}
                </tr>
              );
            })}
            {isVisible(view, 'param:target') && (
              <tr data-ref="param:target" className={`border-t-2 border-ink ${rowClass(emphasisOf(view, 'param:target'), false)}`}>
                <th scope="row" className="px-2 py-1 text-left">
                  {partition ? dict.cert.groupSum : dict.cert.target}
                </th>
                {table ? (
                  digitsOf(instance.target, table.base, width).map((d, c) => (
                    <td key={c} className={`px-1.5 py-1 text-center font-bold ${c === firstClauseCol(table.columnLabels) ? 'border-l-2 border-line-strong' : ''}`}>
                      {d}
                    </td>
                  ))
                ) : (
                  <td className="px-2 text-right font-bold">{instance.target.toString()}</td>
                )}
                {showCert && <td />}
              </tr>
            )}
            {showCert && !groups && (
              <tr className="text-sol">
                <th scope="row" className="px-2 py-1 text-left">
                  {dict.cert.sum}
                </th>
                {table ? (
                  colDigitSums.map((d, c) => (
                    <td key={c} className={`px-1.5 py-1 text-center font-bold ${c === firstClauseCol(table.columnLabels) ? 'border-l-2 border-line-strong' : ''}`}>
                      {d}
                    </td>
                  ))
                ) : (
                  <td className="px-2 text-right font-bold">{sum.toString()}</td>
                )}
                <td className="px-2">{sum === instance.target ? '✓' : '✗'}</td>
              </tr>
            )}
          </tbody>
        </table>
        {groups && (
          <ul className="mx-auto mt-3 flex max-w-xl flex-wrap justify-center gap-1.5 font-mono text-xs text-sol">
            {groups.map((g, i) => {
              const sum = g.reduce((acc, id) => acc + (instance.items.find((it) => it.id === id)?.value ?? 0n), 0n);
              return (
                <li key={i} className="rounded-md bg-sol-soft px-2 py-0.5">
                  {dict.cert.group} {i + 1}: {g.join('+')} = {sum.toString()} {sum === instance.target ? '✓' : '✗'}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  const tw = instance.items.filter((i) => chosen.has(i.id)).reduce((s, i) => s + i.weight, 0n);
  const tv = instance.items.filter((i) => chosen.has(i.id)).reduce((s, i) => s + i.value, 0n);
  return (
    <div role="img" aria-label={title} className="h-full overflow-auto p-3">
      <div className="mb-3 flex flex-wrap gap-2">
        <ParamChip refKey="param:capacity" view={view} label={`${dict.cert.capacity} ≤ ${instance.capacity.toString()}`} />
        <ParamChip refKey="param:goal" view={view} label={`${dict.cert.goal} ≥ ${instance.goal.toString()}`} />
      </div>
      <table className="w-full border-collapse font-mono text-sm">
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            <th className="px-2 py-1 text-left">ID</th>
            <th className="px-2 py-1 text-right">{dict.cert.weight}</th>
            <th className="px-2 py-1 text-right">{dict.cert.value}</th>
            {showCert && <th className="px-2" />}
          </tr>
        </thead>
        <tbody>
          {instance.items.map((it) => {
            const key = `item:${it.id}`;
            if (!isVisible(view, key)) return null;
            const isChosen = chosen.has(it.id);
            return (
              <tr key={it.id} data-ref={key} className={rowClass(emphasisOf(view, key), isChosen)}>
                <th scope="row" className="px-2 py-0.5 text-left font-semibold">
                  {it.id}
                </th>
                <td className="px-2 text-right">{it.weight.toString()}</td>
                <td className="px-2 text-right">{it.value.toString()}</td>
                {showCert && <td className="px-2 text-sol">{isChosen ? '✓' : ''}</td>}
              </tr>
            );
          })}
          {showCert && (
            <tr className="border-t-2 border-ink font-bold text-sol">
              <th scope="row" className="px-2 py-1 text-left">
                {dict.cert.sum}
              </th>
              <td className="px-2 text-right">
                {tw.toString()} {tw <= instance.capacity ? '✓' : '✗'}
              </td>
              <td className="px-2 text-right">
                {tv.toString()} {tv >= instance.goal ? '✓' : '✗'}
              </td>
              <td />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** 「変数の桁」と「節の桁」の境目（C で始まる最初の列） */
function firstClauseCol(labels: string[]): number {
  return labels.findIndex((l) => l.startsWith('C'));
}
