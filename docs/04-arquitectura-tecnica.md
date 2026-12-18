# 04 · Arquitectura técnica

## 1. Stack elegido (decisión)

| Capa | Tecnología | Por qué |
|---|---|---|
| Frontend | **Next.js 15** (App Router) + **TypeScript** | SSR/ISR, rutas, PWA-ready, ecosistema maduro |
| UI | **Tailwind CSS** + componentes accesibles (shadcn/ui) | Rapidez de desarrollo y diseño consistente |
| Backend | API en Next.js (Route Handlers) + **NestJS** para servicios pesados (nesting, PDF, Verifactu, OCR) | Un solo deploy; servicios en cola para tareas largas |
| Base de datos | **PostgreSQL** + **Prisma ORM** | Relacional, robusto, multi-tenant por `organization_id` |
| Autenticación | **Auth.js (NextAuth)** + JWT httpOnly + refresh token (30d) + roles | Estándar, sesiones persistentes, 2FA |
| Motor de corte 2D | Propio (TypeScript): guillotine + first-fit-decreasing | Diferenciador; sin depender de licencias de terceros |
| OCR | **Tesseract.js** (local) + opción cloud (Azure/AWS) | Foto/PDF albarán → texto estructurado sin coste fijo |
| PDF | **@react-pdf/renderer** + plantillas | Documentos con marca en servidor |
| Almacenamiento | S3-compatible (Cloudflare R2 / Supabase Storage) | Planos, fotos, PDFs, firmas, albaranes OCR |
| Jobs en segundo plano | **BullMQ** + Redis | Nesting, generación de PDF, Verifactu, OCR |
| Hosting | **Vercel** (web+API) + **Neon** (Postgres) + Upstash Redis | Serverless, coste inicial bajo |

## 2. Diagrama de arquitectura

```
                       ┌──────────────────────────────────────────────┐
                       │                Next.js (Vercel)              │
                       │   ┌────────────┐      ┌───────────────────┐  │
  Cliente (web / PWA) ─▶│   │  UI React  │      │  API Route        │  │
                       │   │  Tailwind  │      │  Handlers (REST)   │  │
                       │   └─────┬──────┘      └─────────┬─────────┘  │
                       └─────────┼───────────────────────┼────────────┘
                                 │                       │
                       ┌─────────┴────────┐   ┌──────────┴──────────┐
                       │  Auth.js (JWT)   │   │  Servicios (NestJS) │
                       │  roles / 2FA     │   │  nesting·PDF·verif. │
                       └─────────┬────────┘   └───┬────────────┬────┘
                                 │                │            │
                 ┌───────────────┼────────────────┼────────┐   │
                 │               │                │        │   │
           ┌─────┴─────┐   ┌─────┴─────┐   ┌──────┴───┐  │   │
           │ PostgreSQL│   │   Redis   │   │  BullMQ  │──┼───┤
           │ (Prisma)  │   │ cola/caché│   │  workers │  │   │
           └───────────┘   └───────────┘   └────┬─────┘  │   │
                 │                             │        │   │
                 └──────────────┬──────────────┘        │   │
                            ┌───┴────────────┐   ┌──────┴──────┐
                            │  Motor nesting │   │ Storage S3  │
                            │  guillotine/FFD│   │ PDFs/fotos  │
                            └────────────────┘   └─────────────┘
```

## 3. Módulos (contextos delimitados)

| # | Módulo | Responsabilidad |
|---|---|---|
| 1 | **Identity** | Organización, usuarios, roles, permisos, **RBAC middleware** |
| 2 | **CRM** | Clientes, contacto, historial |
| 3 | **Catalog** | Materiales, productos, base de precios |
| 4 | **Quotes** | Presupuestos, partidas, plantillas, estados |
| 5 | **Projects** | Proyectos, fases/flujos, asignaciones, partes de trabajo |
| 6 | **Cutting** | Lista de piezas, nesting, planes de corte, retales |
| 7 | **Inventory** | Stock, movimientos, mínimos, almacenes |
| 8 | **Purchasing** | Proveedores, pedidos, albaranes de compra, **OCR albarán**, comparativas |
| 9 | **Billing** | Albaranes de venta, facturas, Verifactu, cobros |
| 10 | **Analytics** | Costes reales, margen, desviaciones, panel |

## 4. Motor de nesting (corte 2D)

**Entrada:** piezas `{ancho, alto, cantidad, material, rotación_permitida, veta}` · tableros `{ancho, alto, material, coste}` · `kerf` (ancho de sierra) · `refilado`.

**Algoritmo:**
1. Ordenar piezas por área **descendente** (first-fit-decreasing).
2. Colocar en tableros uno a uno usando corte **guillotine** (división en dos rectángulos) eligiendo el encaje que menos desperdicio genera (best-fit).
3. Probar **rotación 90º** cuando esté permitida y mejore el encaje.
4. Abrir un tablero nuevo cuando no quepa; repetir hasta colocar todas.
5. Mejora local (opcional, P2): recocido simulado sobre el orden.

**Salida:** nº de tableros, **eficiencia %**, piezas por tablero con coordenadas y rotación, lista de cortes, **retales** generados (con su tamaño y posición).

**Persistencia:** `CutPlan`, `CutPlanSheet`, `PlacedPiece`, `Offcut` (retales reutilizables).

**Rendimiento objetivo:** < 3 s para 500 piezas (heurística, no exacta).

**Decisión:** motor propio en TypeScript. Las bibliotecas de terceros (p. ej. `@cutlist/nest`) se descartaron por licencia y por falta de control del resultado visual y de la gestión de retales.

## 5. Seguridad y cumplimiento

- **Multi-tenant**: todo dato lleva `organization_id`; filtro por tenant en la capa de acceso (y RLS en Postgres si se activa).
- **Auth.js** con JWT httpOnly + **refresh token rotativo (30 días)**; roles **GERENTE / COMERCIAL / CARPINTERO**.
- **RBAC middleware** en API routes: `requireRole('GERENTE')`, `requireAnyRole(['COMERCIAL','GERENTE'])`, etc.
- **GDPR**: consentimiento, exportación y supresión, registro de actividad, DPA.
- **Verifactu**: adaptador de conformidad en el módulo `Billing` (P1); enlace a contabilidad mediante exportación CSV/API.

## 6. Servicio OCR (albarán proveedor)

- **Entrada**: imagen (JPG/PNG/HEIC) o PDF del albarán subido por el usuario (móvil o escritorio).
- **Pipeline**:
  1. Upload → Storage (S3) → devuelve `file_url`.
  2. Job BullMQ `ocr:process` → Tesseract.js (wasm) o Azure Document Intelligence si configurado.
  3. Extrae: nº albarán, fecha, proveedor, líneas (descripción, cantidad, precio, referencia).
  4. Guarda `ocr_texto` bruto + `ocr_confianza` media en `SupplierDeliveryNote`.
  5. Presenta líneas en UI para **validación humana** (editar/borrar/añadir) → botón "Contabilizar".
- **Fallback**: si confianza < 70 %, obliga a entrada manual; el usuario puede corregir y el sistema aprende (futuro: fine-tuning).
- **Coste**: Tesseract.js corre en el worker (gratis, CPU); cloud solo si se activa y se paga por uso.

## 7. Despliegue e infraestructura (fase 1)

- **Vercel** (web + API) · **Neon** (Postgres) · **Upstash Redis** · **Cloudflare R2** (storage).
- **CI/CD** con GitHub Actions: lint, tests, build, deploy de preview.
- **Tests**: Vitest (unit) y Playwright (E2E del flujo presupuesto → factura).
- **Entornos**: dev / preview / producción; variables de entorno cifradas.
