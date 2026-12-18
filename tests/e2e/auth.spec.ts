// tests/e2e/auth.spec.ts
import { test, expect } from "@playwright/test";

test.describe("Autenticación", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
  });

  test("debe mostrar página de login", async ({ page }) => {
    await expect(page.locator("h1")).toContainText("Iniciar sesión");
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test("debe redirigir a login si no autenticado", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("debe fallar con credenciales incorrectas", async ({ page }) => {
    await page.fill('input[type="email"]', "wrong@test.com");
    await page.fill('input[type="password"]', "wrongpass");
    await page.click('button[type="submit"]');
    await expect(page.locator('[role="alert"]')).toContainText("incorrectos");
  });

  test("debe loguear gerente y redirigir a dashboard", async ({ page }) => {
    await page.fill('input[type="email"]', "gerente@demo.com");
    await page.fill('input[type="password"]', "demo123");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator("h1")).toContainText("Panel de control");
  });

  test("debe loguear comercial y redirigir a presupuestos", async ({ page }) => {
    await page.fill('input[type="email"]', "comercial@demo.com");
    await page.fill('input[type="password"]', "demo123");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard\/presupuestos/);
  });

  test("debe loguear carpintero y redirigir a proyectos", async ({ page }) => {
    await page.fill('input[type="email"]', "carpintero@demo.com");
    await page.fill('input[type="password"]', "demo123");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard\/proyectos/);
  });

  test("login persistente - checkbox recordarme", async ({ page }) => {
    await page.fill('input[type="email"]', "gerente@demo.com");
    await page.fill('input[type="password"]', "demo123");
    await page.check('input[type="checkbox"]');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard$/);
    
    // Recargar y verificar que sigue logueado
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});

test.describe("Logout", () => {
  test.use({ storageState: "tests/e2e/.auth/gerente.json" });

  test("debe cerrar sesión desde menú usuario", async ({ page }) => {
    await page.goto("/dashboard");
    await page.click('[data-testid="user-menu"]');
    await page.click('text=Cerrar sesión');
    await expect(page).toHaveURL(/\/login/);
  });
});