const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  // Login
  await page.goto('http://localhost:3005/login');
  await page.waitForLoadState('networkidle');
  await page.waitForSelector('input[type="email"]', { timeout: 60000 });
  await page.fill('input[type="email"]', 'gerente@demo.com');
  await page.fill('input[type="password"]', 'demo123');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard**', { timeout: 15000 });
  console.log('Login OK:', page.url());

  // Corte
  await page.goto('http://localhost:3005/dashboard/corte');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  const h1 = await page.locator('h1').first().textContent().catch(() => 'NO H1');
  console.log('Corte H1:', h1);
  const bodyText = await page.evaluate(() => document.body.innerText.slice(0, 800));
  console.log('--- Corte body text ---');
  console.log(bodyText);
  await page.screenshot({ path: 'C:/Users/quier/Downloads/Saas Carpinteria Carpideck/screens-corte.png', fullPage: true });

  // Stock
  await page.goto('http://localhost:3005/dashboard/stock');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  const stockBody = await page.evaluate(() => document.body.innerText.slice(0, 800));
  console.log('--- Stock body text ---');
  console.log(stockBody);
  await page.screenshot({ path: 'C:/Users/quier/Downloads/Saas Carpinteria Carpideck/screens-stock.png', fullPage: true });

  // Configuración
  await page.goto('http://localhost:3005/dashboard/configuracion');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  const cfgBody = await page.evaluate(() => document.body.innerText.slice(0, 800));
  console.log('--- Config body text ---');
  console.log(cfgBody);
  await page.screenshot({ path: 'C:/Users/quier/Downloads/Saas Carpinteria Carpideck/screens-config.png', fullPage: true });

  // Clientes
  await page.goto('http://localhost:3005/dashboard/clientes');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  const cliBody = await page.evaluate(() => document.body.innerText.slice(0, 500));
  console.log('--- Clientes body text ---');
  console.log(cliBody);

  // Presupuestos
  await page.goto('http://localhost:3005/dashboard/presupuestos');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  const presBody = await page.evaluate(() => document.body.innerText.slice(0, 500));
  console.log('--- Presupuestos body text ---');
  console.log(presBody);

  // Proyectos
  await page.goto('http://localhost:3005/dashboard/proyectos');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  const projBody = await page.evaluate(() => document.body.innerText.slice(0, 500));
  console.log('--- Proyectos body text ---');
  console.log(projBody);

  // Proveedores
  await page.goto('http://localhost:3005/dashboard/proveedores');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  const provBody = await page.evaluate(() => document.body.innerText.slice(0, 500));
  console.log('--- Proveedores body text ---');
  console.log(provBody);

  await browser.close();
  console.log('DONE');
})().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
