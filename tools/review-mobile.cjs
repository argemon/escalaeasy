// Local production UI review. Install Playwright in artifacts/review-runtime first.
// Uses Edge with iPhone touch/viewport emulation; does not claim Safari coverage.
const { chromium, devices } = require('../artifacts/review-runtime/node_modules/playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'artifacts/mobile-review');
fs.mkdirSync(output, { recursive: true });
const origin = 'http://127.0.0.1:5184';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '5184', '--strictPort'], { cwd: path.join(root, 'frontend'), windowsHide: true, stdio: 'ignore' });
const results = [];
let browser;
const fixture = structuredClone(require('../shared/document-validation-scenarios.json').document);
fixture.company.holidays = [];
const saved = (theme = 'light', document = fixture) => JSON.stringify({ version: 2, state: { document, theme, viewMode: 'timeline' } });
async function check(name, options, run, existing = true) {
  const { theme, document: reviewDocument, ...browserOptions } = options;
  const context = await browser.newContext({ ...devices['iPhone 13'], locale: 'pt-BR', timezoneId: 'America/Cuiaba', ...browserOptions });
  if (existing) await context.addInitScript(state => {
    localStorage.setItem('escalaeasy-state', state);
    localStorage.setItem('escalaeasy-welcome-dismissed', 'yes');
  }, saved(theme, reviewDocument));
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(origin);
    await run(page);
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    results.push({ name, status: 'passed' });
    console.log('PASS ' + name);
  } catch (error) {
    await page.screenshot({ path: path.join(output, name + '-failure.png'), fullPage: true });
    results.push({ name, status: 'failed', error: error.stack, pageErrors: errors });
    throw error;
  } finally { await context.close(); }
}
async function fits(page) {
  const size = await page.evaluate(() => ({ width: innerWidth, content: document.documentElement.scrollWidth }));
  assert.ok(size.content <= size.width + 1, 'No page overflow: ' + JSON.stringify(size));
}
async function shot(page, name) { await page.screenshot({ path: path.join(output, name + '.png'), scale: 'css', fullPage: await page.locator('[role="dialog"]:visible').count() === 0 }); }
const view = (page, name) => page.getByRole('navigation', { name: 'Visualizações da escala' }).getByRole('button', { name, exact: true });
const settings = page => page.getByRole('button', { name: 'Configure sua escala Empresa, funções, cobertura e equipe', exact: true });
const current = page => page.evaluate(() => JSON.parse(localStorage.getItem('escalaeasy-state')).state.document);
async function navigation(page, name) {
  await page.locator('.daily-schedule').waitFor();
  const nav = await page.locator('.header-view-nav').evaluate(el => ({ width: el.clientWidth, content: el.scrollWidth }));
  assert.equal(nav.width, nav.content, 'Every view, including Generate, fits without a horizontal swipe');
  for (const button of await page.locator('.header-view-nav > button').all()) {
    const box = await button.boundingBox();
    assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= page.viewportSize().width + 1);
  }
  const colors = await page.locator('.view-solver').evaluate(async el => { await Promise.all(el.getAnimations().map(animation => animation.finished)); const style = getComputedStyle(el); return [style.color, style.backgroundColor]; });
  const luminance = color => {
    const rgb = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { const c = v / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
    return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
  };
  const shades = colors.map(luminance).sort((a, b) => a - b);
  assert.ok((shades[1] + .05) / (shades[0] + .05) >= 4.5, 'Generate button text contrast');
  await page.locator('.mobile-period-toggle').tap();
  await page.getByRole('form', { name: 'Período de planejamento' }).waitFor({ state: 'visible' });
  await fits(page);
  await page.locator('.mobile-period-toggle').tap();
  await page.getByRole('button', { name: 'Editar turnos e histórico', exact: true }).tap();
  await page.getByRole('button', { name: 'Criar turno', exact: true }).tap();
  const newShift = page.getByRole('dialog', { name: 'Criar turno', exact: true });
  await newShift.waitFor();
  await newShift.getByRole('button', { name: 'Fechar edição do turno', exact: true }).tap();
  await page.getByRole('button', { name: 'Editar turnos e histórico', exact: true }).tap();
  await fits(page);
  await shot(page, name + '-day');
  await view(page, 'Escala semanal').tap();
  await page.locator('.weekly-schedule-table').waitFor();
  const table = await page.locator('.weekly-schedule-table').boundingBox();
  assert.ok(table.width <= page.viewportSize().width);
  assert.equal(await page.locator('.mobile-weekday:visible').count(), 7);
  await fits(page);
  await shot(page, name + '-week');
  await page.locator('.weekly-schedule-table tbody th button').first().click();
  const person = page.getByRole('dialog', { name: 'Editar funcionário', exact: true });
  await person.waitFor();
  assert.ok((await person.boundingBox()).height <= page.viewportSize().height + 1);
  await person.getByRole('button', { name: 'Fechar', exact: true }).click();
  await view(page, 'Escala mensal').tap();
  await page.getByRole('region', { name: 'Escala mensal por dia' }).waitFor();
  await fits(page);
  await shot(page, name + '-month');
  await page.getByRole('button', { name: 'Configurar dia 2026-05-18', exact: true }).tap();
  const holiday = page.getByRole('dialog', { name: 'Feriado no calendário' });
  await holiday.waitFor();
  await holiday.getByRole('button', { name: 'Cancelar', exact: true }).tap();
  await view(page, 'Cobertura').click();
  await fits(page);
  await view(page, 'Gerar Escala').click();
  await page.getByRole('heading', { name: 'Assistente de escala' }).waitFor();
  await fits(page);
  await settings(page).tap();
  const content = page.locator('.setup-content');
  await content.waitFor({ state: 'visible' });
  assert.ok((await content.boundingBox()).height > 150, 'Configuration content has usable space');
  assert.equal(await content.evaluate(el => el.scrollHeight > el.clientHeight + 1), false, 'No nested setup scroll');
  await shot(page, name + '-setup');
  await page.getByRole('button', { name: 'Configurar empresa', exact: true }).click();
  const company = page.getByRole('dialog', { name: 'Configurar empresa', exact: true });
  await company.waitFor();
  const box = await company.boundingBox();
  assert.ok(box.y >= -1 && box.height <= page.viewportSize().height + 1);
  assert.ok((await company.locator('footer').boundingBox()).height >= 60);
  assert.equal(await company.getByLabel('Nome da empresa', { exact: true }).evaluate(el => getComputedStyle(el).fontSize), '16px');
  await shot(page, name + '-company');
  const before = await current(page);
  await company.getByLabel('Nome da empresa', { exact: true }).fill('Empresa no celular');
  await company.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await company.waitFor({ state: 'hidden' });
  const after = await current(page);
  assert.equal(after.company.name, 'Empresa no celular');
  assert.deepEqual(after.assignments, before.assignments, 'Company edits preserve shifts and pauses');
  await page.getByRole('button', { name: 'Voltar para a escala Empresa, funções, cobertura e equipe', exact: true }).click();
  await page.getByRole('heading', { name: 'Assistente de escala' }).waitFor({ state: 'visible' });
  await settings(page).click();
  await view(page, 'Escala do dia').click();
  assert.equal(await content.isVisible(), false, 'View navigation returns from setup to the schedule');
  await page.getByRole('button', { name: 'Editar turno de Ana Costa em 2026-05-18', exact: true }).click();
  const shift = page.getByRole('dialog', { name: 'Editar turno', exact: true });
  await shift.waitFor();
  assert.ok((await shift.boundingBox()).height <= page.viewportSize().height + 1);
  await shift.getByRole('button', { name: 'Fechar edição do turno', exact: true }).tap();
  await shift.waitFor({ state: 'hidden' });
  await page.locator('.header-tools > summary').click();
  await page.getByRole('button', { name: 'Exportar', exact: true }).waitFor({ state: 'visible' });
  await fits(page);
  await page.keyboard.press('Escape');
}
(async () => {
  try {
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(origin)).ok) break; } catch { /* server is starting */ }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    browser = await chromium.launch({ executablePath: process.env.MOBILE_BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
    for (const [name, width, height, theme] of [['iphone-se', 375, 667, 'light'], ['iphone-13', 390, 844, 'light'], ['iphone-large-dark', 430, 932, 'dark'], ['small-mobile', 320, 568, 'light'], ['landscape', 844, 390, 'light']]) {
      await check(name, { viewport: { width, height }, theme }, page => navigation(page, name));
    }
    const nightDocument = structuredClone(fixture);
    nightDocument.planningPeriod = { start: '2026-05-28', end: '2026-06-03' };
    nightDocument.assignments[0] = { ...nightDocument.assignments[0], start: '2026-06-02T22:15:30', end: '2026-06-03T07:45:10', break: { start: '2026-06-03T02:00:05', end: '2026-06-03T03:00:05' } };
    await check('month-boundary-overnight', { document: nightDocument }, async page => {
      await page.locator('.daily-schedule').waitFor();
      const before = await current(page);
      await view(page, 'Escala mensal').tap();
      const agenda = page.getByRole('region', { name: 'Escala mensal por dia' });
      await agenda.waitFor();
      assert.equal(await agenda.locator('article').count(), 7);
      assert.ok(await agenda.getByText(/22:15–07:45 \+1d/).isVisible());
      assert.ok(await agenda.getByText('Intervalo 02:00–03:00', { exact: true }).isVisible());
      assert.deepEqual((await current(page)).assignments, before.assignments, 'Display preserves exact civil seconds');
      await fits(page);
    });
    await check('first-visit-reduced-viewport', {}, async page => {
      await page.getByRole('dialog', { name: 'Sua primeira escala começa aqui' }).waitFor();
      await page.getByRole('button', { name: 'Começar pela empresa', exact: true }).click();
      const company = page.getByRole('dialog', { name: 'Configurar empresa', exact: true });
      await company.waitFor();
      await page.setViewportSize({ width: 390, height: 480 });
      assert.ok((await company.locator('.overflow-auto').boundingBox()).height >= 180, 'Editor remains usable with reduced viewport height');
      await fits(page);
      await shot(page, 'reduced-viewport-company');
      await company.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
      await page.reload();
      assert.equal(await page.getByRole('dialog', { name: 'Sua primeira escala começa aqui' }).count(), 0);
    }, false);
    await check('desktop', { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } }, async page => {
      await page.locator('.setup-content').waitFor({ state: 'visible' });
      assert.equal(await settings(page).isVisible(), false);
      await fits(page);
      await shot(page, 'desktop');
      await view(page, 'Escala semanal').click();
      assert.equal(await page.locator('.mobile-weekday:visible').count(), 0);
      await view(page, 'Escala mensal').click();
      await page.locator('.fc-daygrid').waitFor({ state: 'visible' });
      assert.equal(await page.getByRole('region', { name: 'Escala mensal por dia' }).isVisible(), false);
      await fits(page);
      await shot(page, 'desktop-month');
    });
  } catch (error) { console.error(error); process.exitCode = 1; }
  finally {
    fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({ engine: 'Edge / Chromium, iPhone touch emulation (not Safari)', browser: browser?.version(), results }, null, 2));
    await browser?.close();
    server.kill();
  }
})();
