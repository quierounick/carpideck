const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });

  // Comercial
  let ctx = await browser.newContext();
  let page = await ctx.newPage();
  page.on('dialog', async (d) => { console.log('DIALOG:', d.message()); await d.dismiss(); });
  await page.goto('http://localhost:3005/login');
  await page.fill('input[type="email"]', 'comercial@demo.com');
  await page.fill('input[type="password"]', 'demo123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(8000);
  console.log('Comercial final URL:', page.url());
  const errText = await page.evaluate(() => document.body.innerText.slice(0, 400));
  console.log('Comercial body:', errText);

  // Verificar si el usuario comercial existe en BD
  await ctx.close();

  // Gerente - optimizar corte
  ctx = await browser.newContext();
  page = await ctx.newPage();
  await page.goto('http://localhost:3005/login');
  await page.fill('input[type="email"]', 'gerente@demo.com');
  await page.fill('input[type="password"]', 'demo123');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard**', { timeout: 30000 });
  await page.goto('http://localhost:3005/dashboard/corte');
  await page.waitForSelector('h1:has-text("Corte 2D / Nesting")');
  await page.click('button:has-text("Optimizar corte")');
  await page.waitForTimeout(4000);
  const bodyAfter = await page.evaluate(() => document.body.innerText);
  console.log('--- Corte after optimize (últimas 600 chars) ---');
  console.log(bodyAfter.slice(-600));
  const toasts = await page.evaluate(() => document.querySelectorAll('[data-sonner-toast], [role="alert"]').length);
  console.log('Toasts:', toasts);
  await page.screenshot({ path: 'C:/Users/quier/Downloads/Saas Carpinteria Carpideck/screens-corte-opt.png', fullPage: true });

  await ctx.close();
  await browser.close();
})().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
