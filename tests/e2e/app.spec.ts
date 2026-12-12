import { expect, test } from '@playwright/test';

const THREE_SAT = 'n=3&c=1.-2.3_-1.2_2.-3';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
});

test('帰着一覧で帰着を選び、入力を作って変換を見る', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'NP完全問題の帰着可視化サイト' })).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: '帰着一覧' }).click();
  await expect(page).toHaveURL(/\/reductions$/);
  await expect(page.getByRole('heading', { name: '3-SATから帰着', level: 2, exact: true })).toBeVisible();
  await page.getByRole('link', { name: /3-SAT → クリーク/ }).first().click();
  await expect(page).toHaveURL(/\/reductions\/3sat-to-clique$/);
  await expect(page.getByRole('heading', { name: '3-SAT → クリーク', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: /節を追加/ }).click();
  await page.getByRole('button', { name: /変換を見る/ }).click();
  await expect(page).toHaveURL(/\/visualize#r=3sat-to-clique&/);
  await expect(page.getByRole('heading', { name: '3-SAT → クリーク', level: 1 })).toBeVisible();
  await expect(page.getByText(/ステップ 1 \//)).toBeVisible();
});

test('例を読み込むと、選んだ例の名前が選択欄に残り、入力を変えると戻る', async ({ page }) => {
  await page.goto('/reductions/3sat-to-clique');
  const select = page.getByRole('combobox', { name: '例を読み込む' });
  await select.selectOption({ label: '充足不能な例' });
  await expect(select.locator('option:checked')).toHaveText('充足不能な例');
  await page.getByRole('button', { name: /節を追加/ }).click();
  await expect(select.locator('option:checked')).toHaveText('例を選ぶ…');
});

test('グラフのエディタで辺と k を変えられる', async ({ page }) => {
  await page.goto('/reductions/independent-set-to-vertex-cover');
  await expect(page.getByText('頂点 6 個、辺 7 本')).toBeVisible();
  await page.getByRole('checkbox', { name: '頂点 1 と 4 を結ぶ辺' }).check();
  await expect(page.getByText('頂点 6 個、辺 8 本')).toBeVisible();
  await page.getByRole('button', { name: '目標 k +1' }).click();
  await page.getByRole('button', { name: /変換を見る/ }).click();
  await expect(page).toHaveURL(/e=1-2_1-3_1-4_.*&k=4/);
  await expect(page.getByRole('heading', { name: '独立集合 → 頂点被覆', level: 1 })).toBeVisible();
});

test('数のエディタ', async ({ page }) => {
  await page.goto('/reductions/subset-sum-to-knapsack');
  await page.getByRole('textbox', { name: '目標値' }).fill('12');
  await page.getByRole('button', { name: /変換を見る/ }).click();
  await expect(page).toHaveURL(/a=3\.34\.4\.12\.5\.2&s=12/);
  await page.getByRole('button', { name: '解を求めて逆算する' }).click();
  await expect(page.getByLabel('検証NG')).toHaveCount(0);
  await expect(page.getByLabel('検証OK')).toHaveCount(2);
});

test('ラテン方陣のエディタから数独へ。重なった数字はエラーになる', async ({ page }) => {
  await page.goto('/reductions/latin-square-completion-to-sudoku');
  await expect(page.getByRole('heading', { name: 'SATからのつながり' })).toBeVisible();
  await expect(page.getByText('準備中', { exact: false })).toHaveCount(0);
  // 1 行 1 列に、同じ行にすでにある 2 を書くとエラー
  await page.getByRole('combobox', { name: '1 行 1 列のマス' }).selectOption('2');
  await expect(page.getByText('1 行目に 2 が2回書かれています。')).toBeVisible();
  await expect(page.getByRole('button', { name: /変換を見る/ })).toBeDisabled();
  await page.getByRole('combobox', { name: '1 行 1 列のマス' }).selectOption('3');
  await page.getByRole('button', { name: /変換を見る/ }).click();
  await expect(page).toHaveURL(/o=3&g=3\.0\.2_1\.0\.0_0\.3\.0/);
  await expect(page.getByText('盤面 9×9', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: '解を求めて逆算する' }).click();
  await expect(page.getByLabel('検証NG')).toHaveCount(0);
  await expect(page.getByLabel('検証OK')).toHaveCount(2);
});

test('三部グラフのエディタからラテン方陣へ。均一でないグラフは注意を表示する', async ({ page }) => {
  await page.goto('/reductions/tripartite-triangle-partition-to-latin-square-completion');
  await expect(page.getByText('頂点 6 個、辺 12 本')).toBeVisible();
  await expect(page.getByText('→ 位数 12 のラテン方陣になります')).toBeVisible();
  await page.getByRole('checkbox', { name: '頂点 a1 と b1 を結ぶ辺' }).uncheck();
  await expect(page.getByText('頂点 6 個、辺 11 本')).toBeVisible();
  await expect(page.getByText(/そろっていません/)).toBeVisible();
  await page.getByRole('checkbox', { name: '頂点 a1 と b1 を結ぶ辺' }).check();
  await page.getByRole('button', { name: /変換を見る/ }).click();
  await expect(page).toHaveURL(/visualize#r=tripartite-triangle-partition-to-latin-square-completion&p=2\.2\.2&e=/);
  await page.getByRole('button', { name: '解を求めて逆算する' }).click();
  await expect(page.getByLabel('検証NG')).toHaveCount(0);
  await expect(page.getByLabel('検証OK')).toHaveCount(2);
});

test('3-SAT → 三部グラフの三角形分割の格子を表示し、解を逆算できる', async ({ page }) => {
  await page.goto('/reductions/3sat-to-tripartite-triangle-partition');
  await page.getByRole('button', { name: /変換を見る/ }).click();
  await expect(page.getByRole('heading', { name: '3-SAT → 三部グラフの三角形分割', level: 1 })).toBeVisible();
  await expect(page.getByText(/^ステップ 1 \//)).toBeVisible();
  await page.getByRole('button', { name: '解を求めて逆算する' }).click();
  await expect(page.getByLabel('検証NG')).toHaveCount(0);
  await expect(page.getByLabel('検証OK')).not.toHaveCount(0);
});

test('平面3-SAT → ぬりかべ：節の上下を選び、盤面を描いて解を逆算できる', async ({ page }) => {
  await page.goto('/reductions/planar-3sat-to-nurikabe');
  await expect(page.getByRole('group', { name: '節 1 を描く側' })).toBeVisible();
  await page.getByRole('group', { name: '節 2 を描く側' }).getByRole('button', { name: '上' }).click();
  await expect(page.getByRole('group', { name: '節 2 を描く側' }).getByRole('button', { name: '上' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /変換を見る/ }).click();
  await expect(page).toHaveURL(/\/visualize#r=planar-3sat-to-nurikabe&.*s=aa/);
  await expect(page.getByRole('img', { name: /ぬりかべ の図（盤面 \d+×\d+/ })).toBeVisible();
  await page.getByRole('button', { name: /次へ/ }).click();
  await page.getByRole('button', { name: 'このステップの部分を拡大' }).click();
  await page.getByRole('button', { name: '解を求めて逆算する' }).click();
  await expect(page.getByLabel('検証OK')).not.toHaveCount(0, { timeout: 30_000 });
  await expect(page.getByLabel('検証NG')).toHaveCount(0);
});

test('DIMACS を読み込める。不正な入力はエラーを表示する', async ({ page }) => {
  await page.goto('/reductions/sat-to-3sat');
  await page.getByRole('tab', { name: 'DIMACS形式' }).click();
  const area = page.getByRole('textbox');
  await area.fill('p cnf 2 1\n1 x 0');
  await page.getByRole('button', { name: 'この内容を使う' }).click();
  await expect(page.getByRole('status')).toContainText('数ではありません');
  await area.fill('p cnf 2 2\n1 2 0\n-1 0');
  await page.getByRole('button', { name: 'この内容を使う' }).click();
  await expect(page.getByText('(x1 ∨ x2) ∧ (¬x1)')).toBeVisible();
});

test('ステップ操作のボタン', async ({ page }) => {
  await page.goto(`/visualize#r=3sat-to-independent-set&${THREE_SAT}`);
  await expect(page.getByText(/^ステップ 1 \//)).toBeVisible();
  await page.getByRole('button', { name: /次へ/ }).click();
  await expect(page.getByText(/^ステップ 2 \//)).toBeVisible();
  await page.getByRole('button', { name: /前へ/ }).click();
  await expect(page.getByText(/^ステップ 1 \//)).toBeVisible();
  // キーボードでは動かさない
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText(/^ステップ 1 \//)).toBeVisible();
});

test('最後のステップでは、ステップ操作の横に解を逆算するボタンが出る', async ({ page }) => {
  await page.goto(`/visualize#r=3sat-to-independent-set&${THREE_SAT}`);
  await expect(page.getByText(/^ステップ 1 \//)).toBeVisible();
  await expect(page.getByText('速度')).toHaveCount(0);
  const solveButton = page.getByRole('button', { name: '解を求めて逆算する' });
  await expect(solveButton).toHaveCount(1);
  const steps = page.getByRole('button', { name: /^ステップ \d+ \// });
  await steps.last().click();
  // ボタンは1つだけ（パネルからは消え、ステップ操作の横に出る）
  await expect(solveButton).toHaveCount(1);
  await expect(page.getByRole('button', { name: /次へ/ })).toBeDisabled();
  await solveButton.click();
  await expect(page.getByText('変換元の割り当て', { exact: true })).toBeVisible();
  await expect(page.getByLabel('検証NG')).toHaveCount(0);
  await expect(solveButton).toHaveCount(0);
});

test('解を逆算すると両方の問題で検証される', async ({ page }) => {
  await page.goto(`/visualize#r=3sat-to-3-coloring&${THREE_SAT}`);
  await page.getByRole('button', { name: '解を求めて逆算する' }).click();
  await expect(page.getByText('変換元の割り当て', { exact: true })).toBeVisible();
  await expect(page.getByLabel('検証NG')).toHaveCount(0);
  await expect(page.getByLabel('検証OK')).not.toHaveCount(0);
});

test('解のない入力では解がないと表示する', async ({ page }) => {
  await page.goto('/visualize#r=hamiltonian-cycle-to-hamiltonian-path&v=4&e=1-2_1-3_1-4');
  await page.getByRole('button', { name: '解を求めて逆算する' }).click();
  await expect(page.getByText(/変換元の問題には解がありません/)).toBeVisible();
});

test('共有URLを切り替えると前の入力の逆算結果は表示されない', async ({ page }) => {
  await page.addInitScript(() => {
    const postMessage = Worker.prototype.postMessage;
    let intercepted = false;
    Worker.prototype.postMessage = function (message, ...args) {
      if (message.kind !== 'solve' || intercepted) {
        Reflect.apply(postMessage, this, [message, ...args]);
        return;
      }
      intercepted = true;
      window.addEventListener('release-solve', () => {
        this.dispatchEvent(new MessageEvent('message', {
          data: { kind: 'solve', requestId: message.requestId, solution: { satisfiable: false } },
        }));
      }, { once: true });
      document.documentElement.dataset.solvePending = 'true';
    };
  });
  await page.goto('/visualize#r=subset-sum-to-knapsack&a=3.4.5&s=7');
  const solve = page.getByRole('button', { name: '解を求めて逆算する' });
  await solve.click();
  await expect(page.locator('html')).toHaveAttribute('data-solve-pending', 'true');
  await page.evaluate(() => {
    window.location.hash = 'r=3sat-to-clique&n=3&c=1.-2.3_2.-3';
  });
  await expect(page.getByRole('heading', { name: '3-SAT → クリーク', level: 1 })).toBeVisible();
  await expect(page.getByText(/^ステップ 1 \//)).toBeVisible();
  await expect(solve).toBeEnabled();
  await page.evaluate(() => window.dispatchEvent(new Event('release-solve')));
  await expect(page.getByText(/変換元の問題には解がありません/)).toHaveCount(0);
  await solve.click();
  await expect(page.getByRole('region', { name: '解の逆算' }).getByLabel('検証OK')).toHaveCount(2);
});

test('「入力を編集」で入力ページに戻ると内容が復元される', async ({ page }) => {
  await page.goto('/visualize#r=independent-set-to-clique&v=4&e=1-2&k=2');
  await page.getByRole('link', { name: /入力を編集/ }).click();
  await expect(page).toHaveURL(/\/reductions\/independent-set-to-clique#/);
  await expect(page.getByText('頂点 4 個、辺 1 本')).toBeVisible();
});

test('不正なURLではエラーを表示する', async ({ page }) => {
  await page.goto('/visualize#r=sat-to-3sat&n=99&c=1');
  await expect(page.getByText('URLの内容を読み取れませんでした')).toBeVisible();
});

test('解説ページと静的ページ', async ({ page }) => {
  await page.goto('/problems/3-coloring');
  await expect(page.getByRole('heading', { name: 'グラフ3彩色', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: '3-SAT → 3彩色' }).click();
  await expect(page).toHaveURL(/\/reductions\/3sat-to-3-coloring/);
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { name: 'プライバシーポリシー' })).toBeVisible();
  expect((await page.goto('/problems/unknown'))?.status()).toBe(404);
  expect((await page.goto('/reductions/unknown'))?.status()).toBe(404);
});

test('セキュリティヘッダー', async ({ request }) => {
  const res = await request.get('/');
  expect(res.headers()['x-frame-options']).toBe('DENY');
  expect(res.headers()['x-content-type-options']).toBe('nosniff');
  expect(res.headers()['x-powered-by']).toBeUndefined();
});

test('自動再生で次のステップへ進み、一時停止できる', async ({ page }) => {
  await page.goto(`/visualize#r=3sat-to-clique&${THREE_SAT}`);
  await expect(page.getByText(/^ステップ 1 \//)).toBeVisible();
  await page.getByRole('button', { name: /再生/ }).click();
  await expect(page.getByText(/^ステップ 2 \//)).toBeVisible({ timeout: 6000 });
  await page.getByRole('button', { name: /一時停止/ }).click();
  await expect(page.getByRole('button', { name: /再生/ })).toBeVisible();
});

test('3-SAT → へやわけの部屋を拡大し、解を逆算できる', async ({ page }) => {
  await page.goto('/reductions/3sat-to-heyawake');
  await expect(page.getByRole('heading', { name: 'SATからのつながり' })).toBeVisible();
  await page.getByRole('button', { name: /変換を見る/ }).click();
  await expect(page).toHaveURL(/\/visualize#r=3sat-to-heyawake&/);
  await expect(page.getByRole('img', { name: /へやわけ の図（盤面/ })).toBeVisible();
  await page.getByRole('button', { name: /次へ/ }).click();
  await page.getByRole('button', { name: 'このステップの部分を拡大' }).click();
  await page.getByRole('button', { name: '解を求めて逆算する' }).click();
  const solution = page.getByRole('region', { name: '解の逆算' });
  await expect(solution.getByLabel('検証OK')).toHaveCount(2);
  await expect(solution.getByLabel('検証NG')).toHaveCount(0);
});

test('言語を切り替えると、同じページの英語版に移り、英語で変換を見られる', async ({ page }) => {
  await page.goto('/reductions/3sat-to-independent-set');
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/reductions\/3sat-to-independent-set$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('button', { name: /Show the reduction/ }).click();
  await expect(page).toHaveURL(/\/en\/visualize#r=3sat-to-independent-set&/);
  await page.getByRole('link', { name: '日本語' }).click();
  await expect(page).toHaveURL(/\/visualize#r=3sat-to-independent-set&/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
});

test('読み物のページと、問題の説明のアニメーション', async ({ page }) => {
  await page.goto('/np-complete');
  await expect(page.getByRole('heading', { level: 1, name: 'NP完全とは' })).toBeVisible();
  await page.goto('/en/p-vs-np');
  await expect(page.getByRole('heading', { level: 1, name: 'What is P vs NP?' })).toBeVisible();
  await page.goto('/problems/sat');
  await expect(page.getByRole('heading', { name: 'どんな問題？（小さな例で）' })).toBeVisible();
  await page.getByRole('button', { name: '解', exact: true }).click();
  await expect(page.getByRole('button', { name: '解', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('条件を満たす')).toBeVisible();
  await page.getByRole('button', { name: '問題', exact: true }).click();
  await expect(page.getByText('条件を満たす')).toHaveCount(0);
  expect((await page.goto('/ja/about'))?.url()).toMatch(/\/about$/);
});
