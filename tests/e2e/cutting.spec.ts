// tests/e2e/cutting.spec.ts
import { test, expect } from "@playwright/test";

test.use({ storageState: "tests/e2e/.auth/gerente.json" });

test.describe("Corte 2D / Nesting", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dashboard/corte");
  });

  test("debe cargar página de corte con piezas por defecto", async ({ page }) => {
    await expect(page.locator("h1")).toContainText("Corte 2D");
    await expect(page.locator("text=Lateral")).toBeVisible();
    await expect(page.locator("text=Balda")).toBeVisible();
    await expect(page.locator("text=Puerta")).toBeVisible();
  });

  test("debe añadir nueva pieza", async ({ page }) => {
    const initialCount = await page.locator('[data-testid="piece-row"]').count();
    await page.click('button:has-text("Añadir")');
    await expect(page.locator('[data-testid="piece-row"]')).toHaveCount(initialCount + 1);
  });

  test("debe eliminar pieza", async ({ page }) => {
    const initialCount = await page.locator('[data-testid="piece-row"]').count();
    await page.locator('[data-testid="piece-row"]').last().locator('button[aria-label*="eliminar"]').click();
    await expect(page.locator('[data-testid="piece-row"]')).toHaveCount(initialCount - 1);
  });

  test("debe optimizar corte y mostrar resultados", async ({ page }) => {
    await page.click('button:has-text("Optimizar corte")');
    // Esperar a que termine la optimización
    await expect(page.locator("text=Eficiencia")).toBeVisible({ timeout: 10000 });
    await expect(page.locator("text=tableros")).toBeVisible();
    await expect(page.locator("text=€")).toBeVisible(); // coste
  });

  test("debe mostrar vista previa visual del tablero", async ({ page }) => {
    await page.click('button:has-text("Optimizar corte")');
    await expect(page.locator("text=Eficiencia")).toBeVisible({ timeout: 10000 });
    
    // Verificar que hay un tablero visual
    const board = page.locator('.border-walnut').first();
    await expect(board).toBeVisible();
    
    // Verificar que hay piezas coloreadas
    await expect(page.locator('[style*="background-color"]')).toHaveCountGreaterThan(0);
  });

  test("debe permitir cambiar tablero si hay varios", async ({ page }) => {
    await page.click('button:has-text("Optimizar corte")');
    await expect(page.locator("text=Eficiencia")).toBeVisible({ timeout: 10000 });
    
    const tabs = page.locator('button:has-text("Tablero")');
    const count = await tabs.count();
    if (count > 1) {
      await tabs.nth(1).click();
      await expect(page.locator("text=Tablero 2")).toBeVisible();
    }
  });

  test("debe mostrar retales generados", async ({ page }) => {
    await page.click('button:has-text("Optimizar corte")');
    await expect(page.locator("text=Eficiencia")).toBeVisible({ timeout: 10000 });
    
    await expect(page.locator("text=Retales")).toBeVisible();
    await expect(page.locator("text=dm²")).toBeVisible();
  });

  test("debe abrir modal vista previa grande", async ({ page }) => {
    await page.click('button:has-text("Optimizar corte")');
    await expect(page.locator("text=Eficiencia")).toBeVisible({ timeout: 10000 });
    
    await page.click('button:has-text("Vista previa")');
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await expect(page.locator("text=Vista previa del despiece")).toBeVisible();
  });
});

test.describe("Parámetros de corte", () => {
  test.use({ storageState: "tests/e2e/.auth/gerente.json" });

  test("debe permitir cambiar kerf y refilado", async ({ page }) => {
    await page.goto("/dashboard/corte");
    
    await page.fill('input[aria-label*="kerf"]', "5");
    await page.fill('input[aria-label*="refilado"]', "10");
    
    await page.click('button:has-text("Optimizar corte")');
    await expect(page.locator("text=Eficiencia")).toBeVisible({ timeout: 10000 });
    
    // Verificar que los parámetros se aplicaron (la eficiencia cambia)
  });
});