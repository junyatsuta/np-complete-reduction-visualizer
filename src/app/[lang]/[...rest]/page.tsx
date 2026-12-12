import { notFound } from 'next/navigation';

/** どのページにも当たらない URL は、言語ごとの「見つかりません」を出す */
export default function CatchAll() {
  notFound();
}
