/**
 * URLのハッシュで「どの帰着に、どの入力を渡すか」を共有する（サーバー不要）。
 * 例：#r=3sat-to-clique&n=3&c=1.-2.3_2.-3
 *     #r=independent-set-to-clique&v=5&e=1-2_2-3&k=2
 * 入力部分の書式は src/lib/inputs.ts の encode / decode が問題ごとに決める。
 */
import { findReduction } from '@/core/registry';
import { checkInput, encodeInput, inputSpecFor } from './inputs';

export interface ShareState {
  reductionId: string;
  instance: unknown;
}

export function encodeShareHash(s: ShareState): string {
  const r = findReduction(s.reductionId);
  const spec = r && inputSpecFor(r.id);
  if (!spec) throw new Error(`no input spec for ${s.reductionId}`);
  const params = new URLSearchParams();
  params.set('r', s.reductionId);
  for (const [k, v] of encodeInput(spec, s.instance)) params.set(k, v);
  return params.toString();
}

const MAX_HASH_LENGTH = 2000;

/** 読めない・上限を超える・帰着が存在しない場合は null */
export function decodeShareHash(hash: string): ShareState | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (raw.length === 0 || raw.length > MAX_HASH_LENGTH) return null;
  const params = new URLSearchParams(raw);
  const id = params.get('r');
  if (id === null) return null;
  const r = findReduction(id);
  const spec = r && inputSpecFor(r.id);
  if (!r || !spec) return null;
  const instance = spec.decode(params);
  if (instance === null || checkInput(spec, instance).length > 0) return null;
  return { reductionId: r.id, instance };
}
