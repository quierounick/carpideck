# Cypress E2E Tests - Carpideck SaaS

## Estructura

```
cypress/
├── config.ts              # Configuración principal
├── tsconfig.json          # TypeScript config para Cypress
├── fixtures/
│   └── test-data.json     # Datos de prueba
├── support/
│   ├── commands.ts        # Comandos personalizados
│   └── e2e.ts             # Setup global (beforeEach, afterEach)
└── e2e/
    ├── login.cy.ts              # Tests de login/logout
    ├── clientes.cy.ts           # CRUD clientes
    ├── presupuestos.cy.ts       # CRUD presupuestos + PDF
    ├── proyectos-kanban.cy.ts   # Proyectos + Kanban + horas
    ├── proveedores.cy.ts        # Proveedores + albaranes
    ├── facturacion.cy.ts        # Facturas + PDF
    ├── corte-2d.cy.ts           # Corte 2D + optimización
    └── stock.cy.ts              # Stock + entradas + OCR
```

## Comandos disponibles

```bash
# Abrir Cypress UI (interactivo)
npm run test:e2e:cypress:open

# Ejecutar tests en headless (CI)
npm run test:e2e:cypress

# Ejecutar solo un archivo
npx cypress run --spec "cypress/e2e/login.cy.ts"
```

## Requisitos previos

1. **Servidor de desarrollo corriendo** en `http://localhost:3000`:
   ```bash
   npm run dev
   ```

2. **Base de datos con datos de prueba** (seed):
   ```bash
   npm run db:seed
   ```

## Comandos personalizados (cypress/support/commands.ts)

| Comando | Descripción |
|---------|-------------|
| `cy.login(email?, password?)` | Login automático (usa sesión persistente) |
| `cy.goTo(section)` | Navegar a sección del dashboard |
| `cy.fillField(label, value)` | Rellenar campo por label |
| `cy.selectOption(label, value)` | Seleccionar en combobox Radix |
| `cy.waitForToast(message)` | Esperar toast de confirmación |
| `cy.createTestClient(data?)` | Crear cliente via API |
| `cy.createTestQuote(data?)` | Crear presupuesto via API |
| `cy.createTestProject(data?)` | Crear proyecto via API |
| `cy.createTestSupplier(data?)` | Crear proveedor via API |

## Tests por módulo

### Login (`login.cy.ts`)
- ✅ Formulario visible
- ✅ Login exitoso
- ✅ Error credenciales inválidas
- ✅ Logout

### Clientes (`clientes.cy.ts`)
- ✅ Listado
- ✅ Crear
- ✅ Editar
- ✅ Ver detalle
- ✅ Buscar

### Presupuestos (`presupuestos.cy.ts`)
- ✅ Listado con filtros
- ✅ Crear con múltiples líneas (material + mano obra)
- ✅ Editar
- ✅ Descargar PDF
- ✅ Filtrar por estado

### Proyectos Kanban (`proyectos-kanban.cy.ts`)
- ✅ Crear proyecto
- ✅ Abrir Kanban board
- ✅ Editar horas (estimadas + trabajadas)
- ✅ Guardar estado (persistencia inmediata)
- ✅ Guardar horas (work-entries)
- ✅ Drag & drop cambio estado

### Proveedores (`proveedores.cy.ts`)
- ✅ Listado
- ✅ Crear
- ✅ Ver detalle con albaranes
- ✅ Subir albarán con líneas
- ✅ Persistencia al navegar (regression test)
- ✅ Editar

### Facturación (`facturacion.cy.ts`)
- ✅ Listado con filtros
- ✅ Crear factura
- ✅ Ver detalle
- ✅ Descargar PDF
- ✅ Eliminar (solo BORRADOR)

### Corte 2D (`corte-2d.cy.ts`)
- ✅ Añadir piezas
- ✅ Optimizar corte
- ✅ Vista previa despiece
- ✅ Descargar PDF
- ✅ Guardar plan en proyecto
- ✅ Historial

### Stock (`stock.cy.ts`)
- ✅ Entrada manual material
- ✅ Listado con stock actual
- ✅ Filtro stock bajo mínimo
- ✅ Validación OCR (placeholder)

## Buenas prácticas

1. **Usar `cy.login()`** en `beforeEach` - mantiene sesión entre tests
2. **Esperar toasts** con `cy.waitForToast()` tras acciones mutativas
3. **Selectores por `aria-label`** o `data-testid` - más estables que clases CSS
4. **API commands** para setup rápido (`createTestClient`, `createTestQuote`, etc.)
5. **Limpieza automática** en `afterEach` (localStorage, cookies)

## CI/CD (GitHub Actions)

```yaml
- name: Run Cypress E2E
  uses: cypress-io/github-action@v6
  with:
    build: npm run build
    start: npm run start
    wait-on: 'http://localhost:3000'
    wait-on-timeout: 120
    browser: chrome
```