import type { Metadata } from 'next';
import { Visualizer } from '@/components/visualizer/Visualizer';
import { i18nFor, isLang } from '@/i18n';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return {
    title: i18nFor(lang).dict.viz.idea,
    // 内容はURLのハッシュで決まるため、検索結果には載せない
    robots: { index: false, follow: true },
  };
}

export default function VisualizePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-6">
      <Visualizer />
    </div>
  );
}
