const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();

  // Login gerente
  await page.goto('http://localhost:3005/login');
  await page.waitForSelector('input[type="email"]', { timeout: 60000 });
  await page.fill('input[type="email"]', 'gerente@demo.com');
  await page.fill('input[type="password"]', 'demo123');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard**', { timeout: 30000 });
  console.log('Login OK');

  // Probar cada tipo de PDF
  for (const type of ['quote', 'delivery-note', 'invoice', 'cut-plan']) {
    const res = await page.evaluate(async (t) => {
      const r = await fetch('/api/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: t, id: 'does-not-exist' })
      });
      return { status: r.status, body: (await r.json()).error || null };
    }, type);
    console.log(`PDF ${type}:`, res.status, res.body || '(sin error)');
  }
  await browser.close();
})().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
