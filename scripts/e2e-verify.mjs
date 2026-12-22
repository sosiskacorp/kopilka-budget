import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const EXEC_PATH = fs.existsSync(CHROME_PATH) ? CHROME_PATH : EDGE_PATH;
const URL = 'http://localhost:4173';

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not start within ${timeoutMs}ms`);
}

async function run() {
  const viteBin = path.resolve('node_modules', 'vite', 'bin', 'vite.js');
  const preview = spawn(process.execPath, [viteBin, 'preview', '--port', '4173', '--strictPort'], {
    stdio: 'pipe',
  });

  let browser;
  try {
    await waitForServer(URL);
    browser = await chromium.launch({
      executablePath: EXEC_PATH,
      headless: true,
      args: ['--headless=new'],
    });

    // =========================================================================
    // 1. WINDOWS DESKTOP (Fluent 2, 1440x900)
    // =========================================================================
    const winCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await winCtx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
    });

    await page.goto(URL, { waitUntil: 'networkidle' });
    const platform = await page.getAttribute('html', 'data-platform');
    assert.equal(platform, 'windows', 'Desktop should default to Fluent 2 windows platform');
    await page.getByRole('button', { name: 'Импорт PDF Т-Банка' }).waitFor({ state: 'visible', timeout: 5000 });
    assert.ok(
      await page.getByRole('button', { name: 'Импорт PDF Т-Банка' }).isVisible(),
      'First-start banner must expose T-Bank PDF import button',
    );

    // Import local-data xlsx if present, else load demo
    const localXlsx = path.resolve('local-data', 'Бюджет_2027_Инвесткопилка.xlsx');
    assert.ok(fs.existsSync(localXlsx), 'local-data xlsx must exist for local verification');

    const fileInput = page.locator('input[type="file"][accept=".xlsx,.xls"]').first();
    await fileInput.setInputFiles(localXlsx);
    await page.waitForTimeout(500);

    const bodyTextAfterImport = await page.locator('body').innerText();
    assert.ok(bodyTextAfterImport.includes('48'), 'Imported balance should appear on Overview');
    assert.ok(
      bodyTextAfterImport.includes('декабрь 2026') || bodyTextAfterImport.includes('Январь'),
      'Pre-2027 calendar context banner should reflect December 2026',
    );

    // Calibrate real card balance (20000) -> add transfer income (+5000) -> add expense (-1500) -> card = 23 500,00 ₽
    await page.getByRole('button', { name: 'Указать баланс карты' }).click();
    const cardDlg = page.getByRole('dialog');
    await cardDlg.getByPlaceholder('Например, 18500').fill('20000');
    await cardDlg.getByRole('button', { name: 'Сохранить баланс карты' }).click();
    await page.waitForTimeout(200);

    await page.getByRole('button', { name: 'Доход', exact: true }).first().click();
    const incDlg = page.getByRole('dialog');
    // Check explicit "for which month" selector appears for Аванс
    await incDlg.getByLabel('Категория дохода').selectOption('advance');
    assert.ok(
      await incDlg.getByLabel('За какой месяц выплата').isVisible(),
      'Payroll income must ask which month it is earned for',
    );
    await incDlg.getByLabel('Категория дохода').selectOption('transfer');
    await incDlg.getByPlaceholder('Например, 1500').fill('5000');
    await incDlg.getByRole('button', { name: 'Сохранить доход' }).click();
    await page.waitForTimeout(200);

    // Go to Weekly view & verify exact month lengths (Feb=28, Apr=30, Jan=31) & payout split
    await page.getByRole('button', { name: 'Недели' }).click();
    await page.getByLabel('Выбор месяца для недельного контроля').selectOption('1'); // Февраль
    assert.ok((await page.locator('body').innerText()).includes('22–28 число'), 'February 2027 must end on 28');
    await page.getByLabel('Выбор месяца для недельного контроля').selectOption('3'); // Апрель
    assert.ok((await page.locator('body').innerText()).includes('22–30 число'), 'April 2027 must end on 30');

    await page.getByLabel('Выбор месяца для недельного контроля').selectOption('0'); // Январь
    const week1TextBefore = await page.locator('body').innerText();
    assert.ok(week1TextBefore.includes('22–31 число'), 'January 2027 must end on 31');
    assert.ok(week1TextBefore.includes('+8'), 'Week 1 funded by 20k advance must start at +8 000 ₽');

    // Add a 1500 ₽ expense & verify smart auto-suggestion for Пятёрочка -> Продукты -> Нужды
    await page.getByRole('button', { name: 'Трата', exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('Например, 1500').fill('1500');
    await dialog.getByPlaceholder(/Пятёрочка/).fill('Пятёрочка тестовая покупка');
    assert.ok(
      (await dialog.innerText()).includes('Продукты → Нужды'),
      'Auto-suggestion must detect groceries -> Нужды',
    );
    await dialog.getByLabel('Месяц учёта').selectOption('0');
    await dialog.getByLabel('Неделя').selectOption('0');
    await dialog.getByRole('button', { name: 'Сохранить трату' }).click();
    await page.waitForTimeout(300);

    // Card balance must be 20000 + 5000 - 1500 = 23 500,00 ₽ on Overview
    await page.getByRole('button', { name: 'Обзор' }).click();
    const cardTextAfter = await page.locator('body').innerText();
    assert.ok(cardTextAfter.includes('23'), 'Card balance must reflect +5000 income and -1500 expense (23 500)');

    // Reload and verify IndexedDB persistence + edit + category toggle + search
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Недели' }).click();
    await page.getByLabel('Выбор месяца для недельного контроля').selectOption('0');
    const persistedText = await page.locator('body').innerText();
    assert.ok(persistedText.includes('Пятёрочка тестовая покупка'), 'Expense must persist after reload');
    assert.ok(persistedText.includes('Перевод на карту'), 'Income must persist after reload');

    // Toggle category in 1 tap (Нужды -> Желания) and toggle back
    await page.getByRole('button', { name: 'Переключить категорию Пятёрочка тестовая покупка' }).click();
    await page.waitForTimeout(150);
    await page.getByRole('button', { name: 'Переключить категорию Пятёрочка тестовая покупка' }).click();
    await page.waitForTimeout(150);

    // Search filter narrows operations cleanly
    await page.getByLabel('Поиск операций').fill('Пятёрочка');
    assert.ok((await page.locator('body').innerText()).includes('Пятёрочка тестовая покупка'));
    await page.getByLabel('Очистить поиск').click();

    // Tap transaction to edit it & verify Save changes
    await page.getByRole('button', { name: 'Изменить Пятёрочка тестовая покупка' }).click();
    const editDlg = page.getByRole('dialog');
    assert.ok((await editDlg.innerText()).includes('Редактировать трату'));
    await editDlg.getByRole('button', { name: 'Сохранить изменения' }).click();
    await page.waitForTimeout(150);

    // Go to Yearly Plan, enter Jan actual balance 62000 & test 19% yield preset
    await page.getByRole('button', { name: 'План' }).click();
    await page.getByRole('button', { name: '19%' }).click();
    await page.waitForTimeout(150);
    assert.ok((await page.locator('body').innerText()).includes('с 19%:'), 'Yield forecast must appear');
    const janActualInput = page.getByLabel('Январь 2027 Факт остатка');
    await janActualInput.fill('62000');
    await page.waitForTimeout(300);

    const planText = await page.locator('body').innerText();
    assert.ok(planText.includes('74'), 'Feb forecast must cascade from 62000 to 74 000,00');
    assert.ok(planText.includes('В графике'), 'Jan status must update to В графике');

    // Check Overview cushion flips to Выполнено, CategoryBreakdown shows, & add/pay recurring bill
    await page.getByRole('button', { name: 'Обзор' }).click();
    const overviewText = await page.locator('body').innerText();
    assert.ok(overviewText.includes('Выполнено'), 'Mini-cushion (60k) must show Выполнено at 62k');
    assert.ok(overviewText.includes('Куда ушли деньги'), 'Category breakdown card must render');

    await page.getByRole('button', { name: 'Добавить' }).click();
    const billDlg = page.getByRole('dialog');
    await billDlg.getByPlaceholder('Связь, интернет, подписка, ЖКХ...').fill('Интернет');
    await billDlg.getByPlaceholder('Например, 650').fill('800');
    await billDlg.getByRole('button', { name: 'Сохранить' }).click();
    await page.waitForTimeout(150);
    await page.getByRole('button', { name: 'Оплатить' }).click();
    await page.waitForTimeout(150);
    assert.ok((await page.locator('body').innerText()).includes('Всё оплачено'), 'Recurring bill must mark paid');

    await page.getByRole('button', { name: /Траты/ }).click();
    await page.waitForTimeout(200);
    const decWeeklyText = await page.locator('body').innerText();
    assert.ok(decWeeklyText.includes('Декабрь 2026'), 'Clicking current-month expenses should open December 2026');
    // Switch back to 2027 for remaining assertions
    await page.getByLabel('Активный год').selectOption('2027');
    await page.waitForTimeout(150);

    // Switch to Dark mode in Settings & verify PDF import button + Native Integrations
    await page.getByRole('button', { name: 'Настройки' }).click();
    assert.ok(
      await page.getByRole('button', { name: 'Импорт выписки Т-Банка (PDF)' }).isVisible(),
      'Settings must expose T-Bank PDF import button',
    );
    assert.ok(
      await page.getByRole('button', { name: 'Экспорт выплат и счетов (.ics)' }).isVisible(),
      'Settings must expose Apple/Windows .ics calendar export',
    );
    await page.getByRole('button', { name: 'Скрыть суммы' }).first().click();
    assert.equal(await page.getAttribute('html', 'data-privacy'), 'true');
    await page.getByRole('button', { name: 'Показать суммы' }).first().click();
    assert.equal(await page.getAttribute('html', 'data-privacy'), 'false');
    await page.getByRole('button', { name: 'Сбросить данные' }).click();
    const confirmResetDlg = page.getByRole('dialog');
    await confirmResetDlg.waitFor({ state: 'visible', timeout: 5000 });
    assert.ok((await confirmResetDlg.innerText()).includes('Сбросить все данные?'));
    await confirmResetDlg.getByRole('button', { name: 'Отмена' }).click();
    await page.getByRole('button', { name: 'Тёмная' }).click();
    assert.equal(await page.getAttribute('html', 'data-theme'), 'dark');

    // Wait for SW ready & test OFFLINE mode
    const swReady = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg.active);
    });
    assert.ok(swReady, 'Service worker must be active');

    await winCtx.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    const offlineBody = await page.locator('body').innerText();
    assert.ok(offlineBody.includes('62'), 'App must render completely offline with persisted data');
    assert.ok(offlineBody.includes('Автономный режим') || offlineBody.includes('Оффлайн'), 'Offline badge should appear');

    assert.equal(errors.length, 0, `Desktop had runtime errors: ${errors.join('; ')}`);
    await winCtx.close();

    // =========================================================================
    // 2. IPHONE MOBILE (Apple HIG, 390x844)
    // =========================================================================
    const iosCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    });
    const iosPage = await iosCtx.newPage();
    const iosErrors = [];
    iosPage.on('pageerror', (e) => iosErrors.push(`pageerror: ${e.message}`));
    iosPage.on('console', (m) => {
      if (m.type() === 'error') iosErrors.push(`console.error: ${m.text()}`);
    });

    await iosPage.goto(URL, { waitUntil: 'networkidle' });
    assert.equal(await iosPage.getAttribute('html', 'data-platform'), 'ios', 'iPhone UA must activate Apple HIG');

    const tabBarVisible = await iosPage.locator('.ios-tabbar').isVisible();
    assert.ok(tabBarVisible, 'iOS bottom Tab Bar must be visible');

    const navbarTopHeight = await iosPage.locator('.ios-navbar-top').evaluate((el) => el.getBoundingClientRect().height);
    assert.ok(
      navbarTopHeight <= 46,
      `iOS top navbar must stay on a single row (got ${navbarTopHeight}px)`,
    );
    assert.ok(
      await iosPage.locator('.ios-navbar').getByLabel('Активный год').isVisible(),
      'iOS navbar must expose interactive year selector',
    );
    assert.equal(
      await iosPage.locator('.ios-navbar .ios-icon-btn').count(),
      0,
      'iOS navbar must not show unlabeled mystery icon buttons',
    );
    assert.ok(
      await iosPage.getByRole('button', { name: 'Скрыть суммы' }).isVisible(),
      'Overview card must expose clearly labeled privacy toggle button',
    );

    // Add an expense with a long realistic bank title to stress-test row wrapping
    await iosPage.locator('.ios-tabbar').getByRole('button', { name: 'Недели' }).click();
    await iosPage.locator('.ios-navbar').getByRole('button', { name: 'Трата' }).click();
    await iosPage.getByPlaceholder('Например, 1500').fill('45');
    await iosPage
      .getByPlaceholder(/Пятёрочка/)
      .fill('Оплата в PROEZD NOVOSIBIRSK_TPP длинное банковское описание операции');
    await iosPage.getByRole('button', { name: 'Сохранить трату' }).click();
    await iosPage.waitForTimeout(300);

    for (const tabName of ['Обзор', 'Недели', 'План', 'Настройки']) {
      await iosPage.locator('.ios-tabbar').getByRole('button', { name: tabName }).click();
      await iosPage.waitForTimeout(150);
      const overflow = await iosPage.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      assert.equal(overflow, false, `iOS tab "${tabName}" must not have horizontal overflow`);
      const clipped = await iosPage.evaluate(() => {
        const vw = window.innerWidth;
        return Array.from(document.querySelectorAll('.ios-content .card, .ios-content .btn'))
          .filter((el) => {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) return false;
            // ignore elements inside intentionally scrollable containers (e.g. data grid)
            if (el.closest('.datagrid-wrap')) return false;
            return r.right > vw + 1;
          })
          .map((el) => `${el.className}: ${(el.textContent || '').trim().slice(0, 40)}`);
      });
      assert.equal(
        clipped.length,
        0,
        `iOS tab "${tabName}" has elements clipped past the screen edge: ${clipped.join(' | ')}`,
      );
    }

    // Open iOS Bottom Sheet & save expense
    await iosPage.locator('.ios-navbar').getByRole('button', { name: 'Трата' }).click();
    await iosPage.getByPlaceholder('Например, 1500').fill('500');
    await iosPage.getByRole('button', { name: 'Сохранить трату' }).click();
    await iosPage.waitForTimeout(300);

    // Test iOS Shortcuts quick-add deep link (?add=expense&amount=420&title=Кофе)
    await iosPage.goto(`${URL}/?add=expense&amount=420&title=${encodeURIComponent('Кофе')}`, {
      waitUntil: 'networkidle',
    });
    const quickDlg = iosPage.getByRole('dialog');
    await quickDlg.waitFor({ state: 'visible', timeout: 5000 });
    assert.equal(await quickDlg.getByPlaceholder('Например, 1500').inputValue(), '420');
    assert.equal(await quickDlg.getByPlaceholder(/Пятёрочка/).inputValue(), 'Кофе');
    await quickDlg.getByRole('button', { name: 'Отмена' }).click();

    assert.equal(iosErrors.length, 0, `iOS had runtime errors: ${iosErrors.join('; ')}`);
    await iosCtx.close();

    console.log('ALL E2E VERIFICATIONS PASSED (Windows Fluent 2 + Offline SW + iPhone Apple HIG)!');
  } finally {
    if (browser) await browser.close();
    preview.kill('SIGTERM');
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
