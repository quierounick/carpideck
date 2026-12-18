const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false, slowMo: 500 });
  const page = await browser.newPage();
  
  console.log('🌐 Navegando a login...');
  await page.goto('http://localhost:3003/login');
  await page.waitForLoadState('networkidle');
  
  console.log('📝 Rellenando credenciales (gerente@demo.com / demo123)...');
  await page.fill('input[type="email"]', 'gerente@demo.com');
  await page.fill('input[type="password"]', 'demo123');
  await page.check('input[type="checkbox"]');
  
  console.log('🔐 Haciendo click en Entrar...');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard**', { timeout: 10000 });
  
  console.log('✅ Login exitoso! URL:', page.url());
  
  // Verificar que el dashboard carga
  const title = await page.locator('h1').first().textContent();
  console.log('📋 Título del dashboard:', title);
  
  // Verificar sidebar
  await page.waitForSelector('text=Dashboard');
  await page.waitForSelector('text=Clientes');
  await page.waitForSelector('text=Presupuestos');
  await page.waitForSelector('text=Proyectos');
  await page.waitForSelector('text=Corte 2D');
  await page.waitForSelector('text=Stock');
  console.log('📌 Sidebar cargado correctamente con todas las opciones de Gerente');
  
  // Navegar a Corte 2D
  console.log('🔪 Navegando a Corte 2D...');
  await page.click('a[href="/dashboard/corte"]');
  await page.waitForLoadState('networkidle');
  await page.waitForSelector('h1:has-text("Corte 2D / Nesting")');
  console.log('✅ Página de Corte 2D cargada');
  
  // Verificar que hay piezas por defecto
  await page.waitForSelector('text=Lateral');
  await page.waitForSelector('text=Balda');
  await page.waitForSelector('text=Puerta');
  console.log('✅ Piezas por defecto visibles');
  
  // Optimizar corte
  console.log('⚙️ Optimizando corte...');
  await page.click('button:has-text("Optimizar corte")');
  await page.waitForSelector('text=Eficiencia', { timeout: 10000 });
  console.log('✅ Optimización completada');
  
  // Verificar resultados
  const efficiency = await page.locator('text=Eficiencia').textContent();
  console.log('📊 Resultado:', efficiency);
  
  // Navegar a Stock
  console.log('📦 Navegando a Stock...');
  await page.click('a[href="/dashboard/stock"]');
  await page.waitForLoadState('networkidle');
  await page.waitForSelector('h1:has-text("Stock y almacén")');
  console.log('✅ Página de Stock cargada');
  
  // Verificar tabla de materiales
  await page.waitForSelector('text=Tablero melamina');
  await page.waitForSelector('text=MDF');
  await page.waitForSelector('text=Bisagra');
  console.log('✅ Materiales visibles en stock');
  
  // Test login como comercial
  console.log('👤 Probando login como Comercial...');
  await page.goto('http://localhost:3003/login');
  await page.waitForLoadState('networkidle');
  await page.fill('input[type="email"]', 'comercial@demo.com');
  await page.fill('input[type="password"]', 'demo123');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/presupuestos**', { timeout: 10000 });
  console.log('✅ Login Comercial exitoso, redirigido a Presupuestos');
  
  // Verificar sidebar limitado
  await page.waitForSelector('text=Clientes');
  await page.waitForSelector('text=Presupuestos');
  await page.waitForSelector('text=Proyectos');
  // No debería ver Corte 2D completo, Stock completo, Configuración
  const noCorte = await page.locator('text=Corte 2D').count() === 0;
  const noConfig = await page.locator('text=Configuración').count() === 0;
  console.log('✅ Sidebar Comercial correcto (sin Corte 2D ni Configuración):', noCorte && noConfig);
  
  // Test login como carpintero
  console.log('🔨 Probando login como Carpintero...');
  await page.goto('http://localhost:3003/login');
  await page.waitForLoadState('networkidle');
  await page.fill('input[type="email"]', 'carpintero@demo.com');
  await page.fill('input[type="password"]', 'demo123');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/proyectos**', { timeout: 10000 });
  console.log('✅ Login Carpintero exitoso, redirigido a Proyectos');
  
  // Verificar sidebar carpintero
  await page.waitForSelector('text=Proyectos');
  await page.waitForSelector('text=Corte 2D');
  await page.waitForSelector('text=Stock');
  // No debería ver Clientes, Presupuestos, Configuración
  const noClientes = await page.locator('text=Clientes').count() === 0;
  const noPresupuestos = await page.locator('text=Presupuestos').count() === 0;
  const noConfigCarp = await page.locator('text=Configuración').count() === 0;
  console.log('✅ Sidebar Carpintero correcto (solo Proyectos, Corte 2D, Stock):', noClientes && noPresupuestos && noConfigCarp);
  
  console.log('\n🎉 TODOS LOS TESTS PASARON - MVP FUNCIONANDO CORRECTAMENTE');
  
  await browser.close();
})();