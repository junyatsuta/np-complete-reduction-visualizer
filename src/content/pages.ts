/**
 * 固定ページの本文（日本語・英語）。
 * お問い合わせ先のメールアドレスは、迷惑メール対策のため画像で載せる（S3 から配信。src/lib/images.ts）。
 */
import type { Lang } from '@/core/types';
import { REPO_URL } from '@/lib/env';

/** 運営者のサイト */
const OPERATOR_URL = 'https://junyatsuta.com/';

/** 段落：ふつうの文、または「前の文＋リンク＋後ろの文」 */
export type Paragraph = string | { before?: string; link: string; href: string; after?: string };

export interface Section {
  heading: string;
  paragraphs: Paragraph[];
  list?: string[];
  /** お問い合わせ先のメールアドレスの画像を、段落のあとに出す。値は画像の代わりのテキスト（アドレスそのものは書かない） */
  contactEmail?: string;
}

export interface StaticContent {
  title: string;
  description: string;
  updated?: string;
  sections: Section[];
}

const ABOUT_JA: StaticContent = {
  title: 'このサイトについて',
  description: 'NP完全問題どうしの多項式時間帰着を、1つずつ図で見せる学習用サイトです。',
  sections: [
    {
      heading: 'このサイトでできること',
      paragraphs: [
        'NP完全問題の授業や教科書では「AはBに多項式時間で帰着できる」と習います。しかし、変換で実際にどんなグラフや数ができるのかを、自分の手で確かめる機会はあまりありません。',
        'このサイトでは、「3-SAT → 3彩色」や「部分和 → ナップサック」のような帰着を1つ選び、変換元の問題（論理式・グラフ・数の並びなど）を自分で作れます。そして、変換先の問題ができあがる様子を1ステップずつ見られます。変換後の問題の解から、変換元の問題の解を逆算することもできます。',
        'どの問題も、帰着をさかのぼるとSAT（最初にNP完全と示された問題）にたどり着きます。各帰着のページには、SATからどの帰着を通ってその問題に至るかを載せています。',
      ],
    },
    {
      heading: '帰着の正しさについて',
      paragraphs: [
        '各帰着は、教科書や論文の構成をもとに実装し、出典を載せています。',
        'さらに、ランダムに作った小さな入力で、次のようなことを自動テスト（性質ベーステスト）で確かめています。変換の前と後で解の有無が一致すること。変換後の解から、元の解を正しく逆算できること。',
      ],
    },
    {
      heading: '入力の大きさの上限',
      paragraphs: [
        '帰着をすると、問題は大きくなります。変換後の図が読める大きさに収まるよう、入力の上限を問題ごとに決めています（たとえば論理式は変数6個・節8個まで、グラフは頂点7〜10個まで）。それでも大きすぎるときは、図の代わりに要素の数などの要約を表示します。',
      ],
    },
    {
      heading: '運営者・お問い合わせ',
      paragraphs: [
        { before: '運営者：', link: 'Jun Yatsuta', href: OPERATOR_URL },
        ...(REPO_URL
          ? [
              { link: 'GitHubへのリンク', href: REPO_URL },
              { before: '誤りや改善案があれば、', link: 'GitHub', href: REPO_URL, after: 'に Issue や Pull Request を出していただけるとうれしいです。' },
            ]
          : []),
        'お問い合わせは、次のメールアドレスへお送りください。',
      ],
      contactEmail: 'お問い合わせ用メールアドレス',
    },
  ],
};

const PRIVACY_JA: StaticContent = {
  title: 'プライバシーポリシー',
  description: '当サイトでの個人情報・Cookie・アクセス解析・広告の扱いについて。',
  updated: '制定日：2026年12月12日',
  sections: [
    {
      heading: '入力した問題の扱い',
      paragraphs: [
        '帰着のページで作った問題（論理式・グラフ・数など）は、お使いのブラウザの中だけで処理します。共有用のURLには問題の内容がそのまま入りますが、当サイトのサーバーには送らず、保存もしません。',
      ],
    },
    {
      heading: 'アクセス解析ツールについて',
      paragraphs: [
        '当サイトでは、Google LLC のアクセス解析ツール「Google アナリティクス」を使うことがあります。Google アナリティクスは、アクセスの情報を集めるために Cookie を使います。この情報は匿名で集められ、個人を特定するものではありません。',
        'ブラウザの設定で Cookie を無効にすれば、情報の収集を拒否できます。詳しくは Google のポリシーと規約をご覧ください。',
      ],
      list: ['Google のポリシーと規約：https://policies.google.com/technologies/partner-sites'],
    },
    {
      heading: '広告について',
      paragraphs: [
        '当サイトでは、第三者配信の広告サービス「Google アドセンス」を使うことがあります。広告配信事業者は、利用者の興味に合わせた広告を出すために Cookie を使うことがあります。',
        'パーソナライズ広告は、Google の広告設定で無効にできます。',
      ],
      list: ['Google 広告設定：https://adssettings.google.com/', '広告に関する Google のポリシー：https://policies.google.com/technologies/ads'],
    },
    {
      heading: '同意の管理',
      paragraphs: [
        '欧州経済領域（EEA）・英国・スイスからアクセスした方には、アクセス解析と広告のための Cookie を使ってよいかをおたずねします。おたずねには、Google の同意管理の仕組み（AdSense の「プライバシーとメッセージ」）を使います。同意をいただくまでは、これらの Cookie を使いません。選んだ内容は、メッセージから変えられます。',
        'それ以外の地域からアクセスした方には、アクセス解析と広告のための Cookie を使います。使ってほしくない場合は、ブラウザの設定で Cookie を無効にするか、上の Google 広告設定でパーソナライズ広告を無効にしてください。',
      ],
    },
    {
      heading: '免責事項',
      paragraphs: [
        '当サイトの内容は、できるかぎり正確になるよう努めていますが、正確さや完全さを保証するものではありません。当サイトの利用によって生じた損害について、運営者は責任を負いません。',
        '帰着の構成、変換の結果、解の逆算、解説文などの数学的な正しさについても、運営者は責任を負いません。帰着は教科書や論文をもとに実装し、自動テストで確かめていますが、誤りが残っているかもしれません。学習・研究・論文の執筆などに使うときは、出典に挙げた原典を必ずご自身でお確かめください。',
      ],
    },
    {
      heading: 'お問い合わせ',
      paragraphs: ['当サイトやこのプライバシーポリシーについてのお問い合わせは、次のメールアドレスへお送りください。'],
      contactEmail: 'お問い合わせ用メールアドレス',
    },
  ],
};

const ABOUT_EN: StaticContent = {
  title: 'About this site',
  description: 'An educational site that visualizes polynomial-time reductions between NP-complete problems, one reduction at a time.',
  sections: [
    {
      heading: 'What you can do here',
      paragraphs: [
        'Courses and textbooks on NP-completeness say “A reduces to B in polynomial time”, but you rarely get to see the graph or numbers that the reduction actually builds.',
        'On this site you pick one reduction — such as “3-SAT → 3-coloring”, “directed Hamiltonian cycle → Hamiltonian cycle” or “subset sum → knapsack” — build an instance of the source problem yourself (a formula, a graph or a list of numbers), and watch the target instance being built step by step. You can also take a solution of the target and map it back to a solution of the source.',
        'Every problem on the site can be traced back to SAT, the first problem shown to be NP-complete, through the reductions available here. Each reduction page shows the chain of reductions from SAT.',
      ],
    },
    {
      heading: 'How we check the reductions',
      paragraphs: [
        'Each reduction is implemented from a construction in a textbook or paper, and the source is cited.',
        'On top of that, automated property-based tests run each reduction on many small random inputs and check that the source has a solution exactly when the target does, and that solutions of the target map back to valid solutions of the source.',
      ],
    },
    {
      heading: 'Input size limits',
      paragraphs: [
        'Reductions make instances bigger. To keep the resulting figures readable, each problem has an input limit (for example, at most 6 variables and 8 clauses for formulas, and 7 to 10 vertices for graphs). If the result is still too large, a summary with element counts is shown instead of the full figure.',
      ],
    },
    {
      heading: 'Operator and contact',
      paragraphs: [
        { before: 'Operator: ', link: 'Jun Yatsuta', href: OPERATOR_URL },
        ...(REPO_URL
          ? [
              { link: 'Link to GitHub', href: REPO_URL },
              { before: 'If you find a problem or have an idea for improvement, an issue or pull request on ', link: 'GitHub', href: REPO_URL, after: ' would be much appreciated.' },
            ]
          : []),
        'For inquiries, please write to the e-mail address below.',
      ],
      contactEmail: 'Contact e-mail address',
    },
  ],
};

const PRIVACY_EN: StaticContent = {
  title: 'Privacy policy',
  description: 'How this site handles personal data, cookies, analytics and advertising.',
  updated: 'Effective date: December 12, 2026',
  sections: [
    {
      heading: 'Your inputs',
      paragraphs: [
        'The formulas, graphs and other inputs you build, and the reduction you choose, are processed only inside your browser. A share URL contains the input itself, but nothing is sent to or stored on our server.',
      ],
    },
    {
      heading: 'Analytics',
      paragraphs: [
        'This site may use Google Analytics, an analytics service provided by Google LLC. Google Analytics uses cookies to collect traffic data. The data is collected anonymously and does not identify you personally.',
        'You can refuse this collection by disabling cookies in your browser settings. See Google’s policies and terms for details.',
      ],
      list: ['How Google uses information from sites that use its services: https://policies.google.com/technologies/partner-sites'],
    },
    {
      heading: 'Advertising',
      paragraphs: [
        'This site may use Google AdSense, a third-party advertising service. Ad vendors may use cookies to show ads based on your interests.',
        'You can turn off personalized ads in Google’s ad settings.',
      ],
      list: ['Google ad settings: https://adssettings.google.com/', 'Google’s advertising policies: https://policies.google.com/technologies/ads'],
    },
    {
      heading: 'Consent',
      paragraphs: [
        'Visitors from the European Economic Area (EEA), the United Kingdom and Switzerland are asked for consent to cookies for analytics and advertising through Google’s consent management tool (AdSense “Privacy & messaging”). Until you consent, the site works without those cookies. You can change your choice from the message.',
        'For visitors from other regions, cookies for analytics and advertising are used. If you do not want this, disable cookies in your browser settings or turn off personalized ads in Google’s ad settings above.',
      ],
    },
    {
      heading: 'Disclaimer',
      paragraphs: [
        'We try to keep the content of this site accurate, but we do not guarantee its accuracy or completeness. The operator is not liable for any damage arising from the use of this site.',
        'The operator is not responsible for the mathematical correctness of the constructions, transformed instances, mapped-back solutions or explanations shown here. The reductions are implemented from textbooks and papers and checked by automated tests, but they may still contain errors. If you use them for study, research or writing papers, always check the original sources cited.',
      ],
    },
    {
      heading: 'Contact',
      paragraphs: ['For questions about this site or this privacy policy, please write to the e-mail address below.'],
      contactEmail: 'Contact e-mail address',
    },
  ],
};

export const ABOUT: Record<Lang, StaticContent> = { ja: ABOUT_JA, en: ABOUT_EN };
export const PRIVACY: Record<Lang, StaticContent> = { ja: PRIVACY_JA, en: PRIVACY_EN };
