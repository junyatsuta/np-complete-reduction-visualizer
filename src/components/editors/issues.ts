import { fmt, type Dictionary } from '@/i18n';
import type { InputIssue } from '@/lib/inputs';

export function issueMessage(dict: Dictionary, issue: InputIssue): string {
  const { code, ...rest } = issue;
  return fmt(dict.inputIssue[code], rest as Record<string, string | number>);
}
