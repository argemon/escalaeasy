// Rebuild the static social card; uses the same local Playwright runtime as review-browser.cjs.
// Install once: npm install --prefix artifacts/review-runtime --no-save playwright
const { chromium } = require('../artifacts/review-runtime/node_modules/playwright');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const publicRoot = path.resolve(__dirname, '../frontend/public');
const server = http.createServer((request, response) => {
  const file = path.resolve(publicRoot, '.' + new URL(request.url, 'http://localhost').pathname);
  if (!file.startsWith(publicRoot + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.setHeader('Content-Type', { '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }[path.extname(file)] ?? 'application/octet-stream');
  fs.createReadStream(file).pipe(response);
});

async function main() {
  let browser;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.goto(`http://127.0.0.1:${server.address().port}/brand/social-preview.svg`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const output = path.join(publicRoot, 'brand/social-preview-v1.png');
    await page.screenshot({ path: output });
    console.log(`Generated ${output} (1200 × 630, ${fs.statSync(output).size} bytes)`);
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
