/**
 * GA4 のカスタムイベントはここに集約する（コンポーネントから gtag を直接呼ばない）。
 * パラメータに、ユーザーが入力した問題そのものなど自由入力を入れないこと。
 */
type EventMap = {
  input_created: { problem: string; input_method: 'gui' | 'dimacs' | 'preset' };
  reduction_viewed: { reduction_id: string };
  step_viewed: { reduction_id: string; step: number };
  lift_certificate_clicked: { reduction_id: string };
  share_created: { method: 'hash' };
};

type Gtag = (command: 'event', name: string, params?: Record<string, unknown>) => void;

export function track<K extends keyof EventMap>(name: K, params: EventMap[K]): void {
  if (typeof window === 'undefined') return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  gtag?.('event', name, params);
}
