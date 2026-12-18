// tests/e2e/global-setup.ts
import { chromium, FullConfig } from "@playwright/test";
import fs from "fs";
import path from "path";

async function globalSetup(config: FullConfig) {
  const { baseURL } = config.projects[0].use;
  
  // Crear directorio para auth states
  const authDir = path.join(__dirname, ".auth");
  if (!fs.existsSync(authDir)) {
    fs.mkdirSync(authDir, { recursive: true });
  }

  // Login como gerente y guardar estado
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  await page.goto(`${baseURL}/login`);
  await page.fill('input[type="email"]', "gerente@demo.com");
  await page.fill('input[type="password"]', "demo123");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${baseURL}/dashboard`);
  
  await page.context().storageState({ path: path.join(authDir, "gerente.json") });
  
  // Login como comercial
  await page.goto(`${baseURL}/login`);
  await page.fill('input[type="email"]', "comercial@demo.com");
  await page.fill('input[type="password"]', "demo123");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${baseURL}/dashboard/presupuestos`);
  
  await page.context().storageState({ path: path.join(authDir, "comercial.json") });
  
  // Login como carpintero
  await page.goto(`${baseURL}/login`);
  await page.fill('input[type="email"]', "carpintero@demo.com");
  await page.fill('input[type="password"]', "demo123");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${baseURL}/dashboard/proyectos`);
  
  await page.context().storageState({ path: path.join(authDir, "carpintero.json") });
  
  await browser.close();
}

export default globalSetup;