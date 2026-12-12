'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Cnf } from '@/core/shared/cnf';
import type { SubsetSumInstance } from '@/core/problems/subset-sum';
import { useI18n } from '@/i18n/client';
import { checkInput, inputSpecFor, type GraphInput, type InputSpec } from '@/lib/inputs';
import { decodeShareHash, encodeShareHash } from '@/lib/share';
import { track } from '@/lib/analytics';
import { FormulaEditor } from '@/components/editors/FormulaEditor';
import { GraphEditor } from '@/components/editors/GraphEditor';
import { NumbersEditor } from '@/components/editors/NumbersEditor';
import { GridEditor } from '@/components/editors/GridEditor';
import { TripartiteEditor } from '@/components/editors/TripartiteEditor';
import { TriplesEditor } from '@/components/editors/TriplesEditor';
import { PartitionEditor } from '@/components/editors/PartitionEditor';
import { SetsEditor } from '@/components/editors/SetsEditor';
import { IlpEditor } from '@/components/editors/IlpEditor';
import { BoardEditor } from '@/components/editors/BoardEditor';
import type { NumberlinkInstance } from '@/core/problems/numberlink';
import type { IlpInstance } from '@/core/problems/0-1-integer-programming';
import type { ExactCoverInstance } from '@/core/problems/exact-cover';
import type { PartitionInstance } from '@/core/problems/partition';
import type { ThreeDmInstance } from '@/core/problems/3dm';
import type { TripartiteGraph } from '@/core/problems/tripartite-triangle-partition';
import type { LatinSquareInstance } from '@/core/problems/latin-square-completion';
import type { InputMethod } from '@/components/editors/parts';

/** 帰着のページの入力欄。変換元の問題に合ったエディタを出し、可視化画面へ送る */
export function ReductionInputForm({ reductionId }: { reductionId: string }) {
  const { dict, href } = useI18n();
  const router = useRouter();
  const spec = inputSpecFor(reductionId) as InputSpec;
  const [instance, setInstance] = useState<unknown>(() => structuredClone(spec.presets[0].instance));
  const [method, setMethod] = useState<InputMethod>('preset');

  // 可視化画面の「入力を編集」から戻ってきたとき、ハッシュから復元する
  useEffect(() => {
    const s = decodeShareHash(window.location.hash);
    if (s && s.reductionId === reductionId) setInstance(s.instance);
  }, [reductionId]);

  const valid = checkInput(spec, instance).length === 0;
  const onChange = (v: unknown, m: InputMethod) => {
    setInstance(v);
    setMethod(m);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        track('input_created', { problem: spec.problem, input_method: method });
        router.push(href(`/visualize#${encodeShareHash({ reductionId, instance })}`));
      }}
      className="space-y-6"
    >
      {spec.editor === 'formula' && <FormulaEditor spec={spec} value={instance as Cnf} onChange={onChange} />}
      {spec.editor === 'graph' && <GraphEditor spec={spec} value={instance as GraphInput} onChange={onChange} />}
      {spec.editor === 'numbers' && <NumbersEditor spec={spec} value={instance as SubsetSumInstance} onChange={onChange} />}
      {spec.editor === 'grid' && <GridEditor spec={spec} value={instance as LatinSquareInstance} onChange={onChange} />}
      {spec.editor === 'tripartite' && <TripartiteEditor spec={spec} value={instance as TripartiteGraph} onChange={onChange} />}
      {spec.editor === 'triples' && <TriplesEditor spec={spec} value={instance as ThreeDmInstance} onChange={onChange} />}
      {spec.editor === 'partition' && <PartitionEditor spec={spec} value={instance as PartitionInstance} onChange={onChange} />}
      {spec.editor === 'sets' && <SetsEditor spec={spec} value={instance as ExactCoverInstance} onChange={onChange} />}
      {spec.editor === 'ilp' && <IlpEditor spec={spec} value={instance as IlpInstance} onChange={onChange} />}
      {spec.editor === 'board' && <BoardEditor spec={spec} value={instance as NumberlinkInstance} onChange={onChange} />}
      <div className="flex justify-center">
        <button
          type="submit"
          disabled={!valid}
          className="rounded-sm bg-accent px-8 py-3 text-base font-semibold text-accent-ink transition-colors hover:bg-ink disabled:opacity-40"
        >
          {dict.reduction.submit}
        </button>
      </div>
    </form>
  );
}
