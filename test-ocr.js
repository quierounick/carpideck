const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();

  // Login
  await page.goto('http://localhost:3007/login', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForSelector('input[type="email"]', { timeout: 60000 });
  await page.fill('input[type="email"]', 'gerente@demo.com');
  await page.fill('input[type="password"]', 'demo123');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard**', { timeout: 30000 });
  console.log('Login OK:', page.url());

  // Test OCR API
  const ocrTest = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 800, 600);
    ctx.fillStyle = 'black';
    ctx.font = '24px Arial';
    ctx.fillText('ALBARAN DE PROVEEDOR', 50, 50);
    ctx.fillText('Proveedor: Maderas Hermanos Lopez', 50, 100);
    ctx.fillText('10 x Tablero melamina blanco 19mm  28.50', 50, 200);
    ctx.fillText('5 x Bisagra 35mm cazoleta  0.85', 50, 240);
    ctx.fillText('20 x Taco expansion 8mm  0.05', 50, 280);
    ctx.fillText('TOTAL: 320.75', 50, 340);
    
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const formData = new FormData();
    formData.append('file', blob, 'test-ocr.png');
    
    const r = await fetch('/api/ocr', { method: 'POST', body: formData });
    return { status: r.status, body: await r.json() };
  });

  console.log('📄 OCR API status:', ocrTest.status);
  console.log('📄 OCR success:', ocrTest.body.success);
  console.log('📄 Mensaje:', ocrTest.body.message);
  console.log('📄 Líneas detectadas:', ocrTest.body.lines?.length || 0);
  console.log('📄 Confianza:', ocrTest.body.confidence);
  if (ocrTest.body.lines) {
    ocrTest.body.lines.forEach((l, i) => console.log(`  ${i+1}. ${l.description} | ${l.quantity} ${l.unit} | €${l.unitPrice} | conf: ${Math.round(l.confidence*100)}%`));
  }

  // Test Stock page UI
  await page.goto('http://localhost:3007/dashboard/stock', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(1000);
  
  const hasOcrButton = await page.locator('label:has-text("Subir albarán")').count() > 0;
  console.log('✅ Botón "Subir albarán (OCR)" visible:', hasOcrButton);

  const hasManualBtn = await page.locator('button:has-text("Registrar entrada manual")').count() > 0;
  console.log('✅ Botón "Registrar entrada manual" visible:', hasManualBtn);

  // Abrir diálogo de entrada manual y verificar checkbox OCR
  await page.click('button:has-text("Registrar entrada manual")');
  await page.waitForTimeout(500);
  
  const hasCheckbox = await page.locator('input[type="checkbox"]').count() > 0;
  console.log('✅ Checkbox OCR en diálogo:', hasCheckbox);

  await page.click('button:has-text("Cancelar")');

  await browser.close();
  console.log('\n🎉 Tests OCR completados');
})().catch(e => { console.error('❌ Error:', e.message); process.exit(1); });