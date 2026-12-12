import type { ProblemDef } from '../../types';
import { TooLargeError } from '../../errors';
import {
  numberlinkRefs,
  numberlinkSchema,
  numberlinkTerminals,
  solveNumberlink,
  verifyNumberlink,
  type NumberlinkCertificate,
  type NumberlinkInstance,
} from '../numberlink';

/**
 * ナンバーリンク（すべてのマスを埋めなくてよい版。Lynch 1975 の「配線問題」を格子の上で考えたもの）。
 * 同じ数字どうしを、上下左右に進む線で結ぶ。線どうしは交わらない（同じマスを通らない）。線の通らないマスがあってよい。
 * 盤面と解の形は、埋める版（numberlink）と同じ。
 */
export type NumberlinkNoncoveringInstance = NumberlinkInstance;
export type NumberlinkNoncoveringCertificate = NumberlinkCertificate;

export const verifyNumberlinkNoncovering = (p: NumberlinkInstance, cert: NumberlinkCertificate): boolean => verifyNumberlink(p, cert, false);

export const numberlinkNoncoveringProblem: ProblemDef<NumberlinkInstance, NumberlinkCertificate> = {
  id: 'numberlink-noncovering',
  name: { ja: 'ナンバーリンク（埋めない版）', en: 'Numberlink (non-covering)' },
  category: 'puzzle',
  shape: 'grid',
  summary: {
    ja: '同じ数字どうしを、交わらない線で結べるか（線の通らないマスがあってよい）',
    en: 'Can every pair of equal numbers be joined by non-crossing paths? (Cells may stay empty.)',
  },
  schema: numberlinkSchema,
  verify: verifyNumberlinkNoncovering,
  solveSmall: (p, o) => {
    if (p.rows * p.cols > 400_000) throw new TooLargeError('numberlink-noncovering: board too large');
    return solveNumberlink(p, { budget: o?.budget, cover: false });
  },
  size: (p) => p.rows * p.cols,
  refs: numberlinkRefs,
  stats: (p) => [
    { label: { ja: '盤面', en: 'Board' }, value: `${p.rows}×${p.cols}` },
    { label: { ja: '数字の組', en: 'Pairs' }, value: numberlinkTerminals(p).length },
  ],
};
