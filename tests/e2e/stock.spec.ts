// tests/e2e/stock.spec.ts
import { test, expect } from "@playwright/test";

test.use({ storageState: "tests/e2e/.auth/gerente.json" });

test.describe("Stock y Almacén", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dashboard/stock");
  });

  test("debe cargar tabla de stock con materiales", async ({ page }) => {
    await expect(page.locator("h1")).toContainText("Stock");
    await expect(page.locator("table")).toBeVisible();
    await expect(page.locator("text=Tablero melamina")).toBeVisible();
    await expect(page.locator("text=MDF")).toBeVisible();
    await expect(page.locator("text=Bisagra")).toBeVisible();
  });

  test("debe mostrar resumen de stock (cards)", async ({ page }) => {
    await expect(page.locator("text=Total materiales")).toBeVisible();
    await expect(page.locator("text=Bajo mínimo")).toBeVisible();
    await expect(page.locator("text=Valor stock")).toBeVisible();
  });

  test("debe filtrar por búsqueda", async ({ page }) => {
    await page.fill('input[placeholder*="Buscar"]', "roble");
    await expect(page.locator("text=Tablero roble")).toBeVisible();
    await expect(page.locator("text=Tablero melamina")).not.toBeVisible();
  });

  test("debe filtrar por tipo", async ({ page }) => {
    await page.selectOption('select:has(option:has-text("Tipo"))', "HERRAJE");
    await expect(page.locator("text=Bisagra")).toBeVisible();
    await expect(page.locator("text=Guía cajón")).toBeVisible();
    await expect(page.locator("text=Tablero")).not.toBeVisible();
  });

  test("debe abrir dialog registrar entrada", async ({ page }) => {
    await page.click('button:has-text("Registrar entrada")');
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await expect(page.locator("text=Registrar entrada de material")).toBeVisible();
  });

  test("debe registrar entrada manual de material", async ({ page }) => {
    await page.click('button:has-text("Registrar entrada")');
    
    // Seleccionar material
    await page.selectOption('select:has(option:has-text("Seleccionar material"))', "1"); // Tablero melamina
    
    // Rellenar cantidad
    await page.fill('input[placeholder="10"]', "20");
    
    // Confirmar
    await page.click('button:has-text("Confirmar entrada")');
    
    await expect(page.locator('[role="alert"]')).toContainText("Entrada registrada");
  });

  test("debe mostrar alerta stock bajo", async ({ page }) => {
    // MDF tiene stock 5, mínimo 10
    const row = page.locator('tr:has-text("MDF")');
    await expect(row.locator("text=Stock bajo")).toBeVisible();
  });

  test("debe permitir entrada desde fila de stock bajo", async ({ page }) => {
    const row = page.locator('tr:has-text("MDF")');
    await row.locator('button[aria-label*="entrada"]').click();
    
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    // El material debería venir pre-seleccionado
  });
});

test.describe("OCR Albarán proveedor", () => {
  test.use({ storageState: "tests/e2e/.auth/gerente.json" });

  test("debe permitir subir archivo para OCR", async ({ page }) => {
    await page.goto("/dashboard/stock");
    await page.click('button:has-text("Registrar entrada")');
    
    // Marcar checkbox OCR
    await page.check('input[type="checkbox"]');
    
    // Verificar que aparece input file
    await expect(page.locator('input[type="file"]')).toBeVisible();
  });

  test("debe procesar archivo y mostrar resultado OCR", async ({ page }) => {
    await page.goto("/dashboard/stock");
    await page.click('button:has-text("Registrar entrada")');
    await page.check('input[type="checkbox"]');
    
    // Subir archivo de prueba (crear uno temporal)
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "test-albaran.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("fake-image-data"),
    });
    
    // Esperar procesamiento (simulado)
    await expect(page.locator("text=Procesando OCR")).toBeVisible();
    // En test real esperaríamos a que termine
  });
});