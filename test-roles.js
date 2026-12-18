const { chromium } = require('playwright');

let failures = 0;
function check(name, ok) {
  console.log(`${ok ? '✅' : '❌'} ${name}`);
  if (!ok) failures++;
}

async function login(ctx, email) {
  const page = await ctx.newPage();
  await page.goto('http://localhost:3005/login');
  await page.waitForSelector('input[type="email"]', { timeout: 60000 });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', 'demo123');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard**', { timeout: 30000 });
  return page;
}

(async () => {
  const browser = await chromium.launch({ headless: true });

  // ===================== GERENTE =====================
  console.log('\n=== ROL: GERENTE ===');
  let ctx = await browser.newContext();
  let page = await login(ctx, 'gerente@demo.com');
  check('Gerente: login → /dashboard', true);

  // Corte 2D - optimizar
  await page.goto('http://localhost:3005/dashboard/corte');
  await page.waitForSelector('h1:has-text("Corte 2D / Nesting")');
  await page.click('button:has-text("Optimizar corte")');
  await page.waitForSelector('text=Optimización completada', { timeout: 15000 });
  check('Corte 2D: optimización completada', true);
  const hasRetales = await page.locator('text=Retales generados').count() > 0;
  check('Corte 2D: muestra retales', hasRetales);
  const hasTableros = await page.locator('text=Tablero 1').count() > 0;
  check('Corte 2D: muestra tableros', hasTableros);

  // Todas las secciones del gerente
  for (const link of ['clientes', 'presupuestos', 'proyectos', 'corte', 'stock', 'proveedores', 'compras', 'facturacion', 'analiticas', 'configuracion']) {
    await page.goto(`http://localhost:3005/dashboard/${link}`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(600);
    const ok = await page.evaluate(() => !document.body.innerText.includes('404: This page could not be found') && !document.body.innerText.includes('Unhandled Runtime Error'));
    check(`Gerente: /dashboard/${link}`, ok);
  }
  await ctx.close();

  // ===================== COMERCIAL =====================
  console.log('\n=== ROL: COMERCIAL ===');
  ctx = await browser.newContext();
  page = await login(ctx, 'comercial@demo.com');
  check('Comercial: login → dashboard', true);
  await page.waitForTimeout(1000);
  const sidebar = await page.evaluate(() => document.body.innerText);
  check('Comercial: ve Clientes', sidebar.includes('Clientes'));
  check('Comercial: ve Presupuestos', sidebar.includes('Presupuestos'));
  check('Comercial: NO ve Corte 2D', !sidebar.includes('Corte 2D'));
  check('Comercial: NO ve Configuración', !sidebar.includes('Configuración'));
  check('Comercial: NO ve Facturación', !sidebar.includes('Facturación'));
  await ctx.close();

  // ===================== CARPINTERO =====================
  console.log('\n=== ROL: CARPINTERO ===');
  ctx = await browser.newContext();
  page = await login(ctx, 'carpintero@demo.com');
  check('Carpintero: login → dashboard', true);
  await page.goto('http://localhost:3005/dashboard/corte');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(1000);
  const carpBody = await page.evaluate(() => document.body.innerText);
  check('Carpintero: acceso a Corte 2D', carpBody.includes('Corte 2D / Nesting'));
  check('Carpintero: NO ve Clientes', !carpBody.includes('Clientes'));
  check('Carpintero: NO ve Configuración', !carpBody.includes('Configuración'));
  check('Carpintero: NO ve Facturación', !carpBody.includes('Facturación'));
  await ctx.close();

  await browser.close();
  console.log(`\n${failures === 0 ? '🎉 TODOS LOS TESTS PASARON' : `⚠️ ${failures} tests fallaron`}`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
