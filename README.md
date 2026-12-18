# Carpideck — SaaS para carpinterías y talleres de madera

> *"Tu taller en orden: del primer presupuesto a la factura, todo en un solo lugar."*

## Qué es
**Carpideck** es un software de gestión en la nube (SaaS), en español, diseñado específicamente para **carpinterías y talleres de madera y mueble a medida** (cocinas, armarios, muebles, tableros, MDF). Centraliza el ciclo completo del trabajo:

**Presupuesto → Proyecto → Corte 2D (despiece) → Compras → Albarán/Factura → Margen real**

## Diferenciadores clave
1. **Previsualización 2D de corte (nesting) integrada** — optimiza el despiece, muestra aprovechamiento visual, gestiona retales y conecta con inventario/compras.
2. **Recepción de albarán de proveedor → stock automático** — entrada manual **o** foto/PDF + OCR (Tesseract.js) → pre-rellena líneas → valida → actualiza stock y coste medio ponderado.
3. **Tres roles con permisos reales** — Gerente (todo), Comercial (ventas/clientes/presupuestos), Carpintero (taller/cortes/stock). Login persistente (30 días).
4. **Cadena documental completa + Verifactu** — presupuesto → pedido → albarán → factura con trazabilidad.
5. **Margen real por proyecto** — presupuestado vs. real (material + horas).
6. **Precio accesible, sin implantación** — autoservicio frente a ERPs tradicionales (5.599 € + 59 €/user/mes).

## Stack técnico
| Capa | Tecnología |
|---|---|
| Frontend | Next.js 15 (App Router) + TypeScript + Tailwind CSS |
| Backend | Next.js API Routes + NestJS (servicios pesados) |
| Base de datos | PostgreSQL + Prisma ORM (multi-tenant) |
| Auth | Auth.js (NextAuth v5) + JWT httpOnly + refresh token (30d) + RBAC |
| Corte 2D | Motor propio TypeScript (Guillotine + First-Fit-Decreasing, rotación 90º, kerf, veta, retales) |
| OCR | Tesseract.js (local, gratis) + opcional Azure Document Intelligence |
| PDF | @react-pdf/renderer |
| Storage | S3-compatible (Cloudflare R2 / Supabase / AWS) |
| Jobs | BullMQ + Redis (Upstash) |
| Hosting | Vercel + Neon (Postgres) + Upstash Redis |

## Estructura del proyecto
```
carpideck/
├── prisma/
│   ├── schema.prisma      # Modelo de datos completo
│   └── seed.ts            # Datos demo (3 usuarios, materiales, cliente, presupuesto, proyecto, corte, proveedor)
├── src/
│   ├── app/
│   │   ├── (auth)/login/          # Página de login con "recordarme"
│   │   ├── (dashboard)/           # Layout con sidebar + header por rol
│   │   │   ├── dashboard/         # Dashboard ejecutivo (Gerente)
│   │   │   ├── clientes/          # CRM (Gerente, Comercial)
│   │   │   ├── presupuestos/      # Presupuestos con plantillas (Gerente, Comercial)
│   │   │   ├── proyectos/         # Proyectos + fases + partes (todos)
│   │   │   ├── corte/             # **Nesting 2D visual** (Gerente, Carpintero)
│   │   │   ├── stock/             # Stock + recepción albarán + OCR (Gerente, Carpintero)
│   │   │   ├── proveedores/       # Gestión proveedores (Gerente)
│   │   │   ├── configuracion/     # Ajustes organización (Gerente)
│   │   │   └── layout.tsx         # Sidebar/Header con RBAC
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/    # NextAuth v5
│   │   │   ├── cutting/               # POST /api/cutting (optimiza y guarda)
│   │   │   └── ocr/                   # POST /api/ocr (procesa albarán)
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   ├── page.tsx                 # Redirect según auth
│   │   └── providers.tsx            # SessionProvider
│   ├── components/
│   │   ├── ui/                      # shadcn/ui components (Button, Input, Card, Dialog, Select, Table, Toast, Avatar, DropdownMenu)
│   │   └── dashboard/               # Sidebar, Header
│   ├── hooks/use-toast.ts           # Toaster global
│   ├── lib/
│   │   ├── auth.ts                  # Config NextAuth + callbacks
│   │   ├── prisma.ts                # Cliente Prisma singleton
│   │   ├── password.ts              # bcrypt hash/verify
│   │   ├── rbac.ts                  # Permisos por rol (GERENTE/COMERCIAL/CARPINTERO)
│   │   └── utils.ts                 # Formateo, numeración, helpers
│   ├── services/nesting.ts          # **Motor de nesting 2D** (exportado para cliente y servidor)
│   └── middleware.ts                # Protección rutas + RBAC por rol
├── tests/nesting.test.ts            # Tests unitarios del motor de corte
├── docs/                            # 7 documentos de blueprint
├── package.json
├── next.config.mjs
├── tailwind.config.ts
├── tsconfig.json
├── .env.example
└── README.md
```

## Puesta en marcha (desarrollo local)

### 1. Requisitos
- Node.js 20+
- PostgreSQL 15+ (local o Docker)
- Redis (opcional, para BullMQ - usa Upstash en dev)

### 2. Clonar e instalar
```bash
cd "Saas Carpinteria Carpideck"
npm install
```

### 3. Configurar variables de entorno
```bash
cp .env.example .env
# Edita .env con tus valores:
# DATABASE_URL="postgresql://user:pass@localhost:5432/carpideck"
# AUTH_SECRET="genera-con: openssl rand -base64 32"
# S3_* (opcional en dev)
# REDIS_URL (opcional en dev)
```

### 4. Base de datos
```bash
# Crear BD y aplicar schema
npm run db:push

# Poblar con datos demo
npm run db:seed
```

### 5. Desarrollo
```bash
npm run dev
# Abre http://localhost:3000
```

### 6. Credenciales demo (tras seed)
| Rol | Email | Password |
|---|---|---|
| Gerente | gerente@demo.com | demo123 |
| Comercial | comercial@demo.com | demo123 |
| Carpintero | carpintero@demo.com | demo123 |

## Scripts disponibles
```bash
npm run dev          # Servidor desarrollo (Next.js)
npm run build        # Build producción (incluye prisma generate)
npm run start        # Servidor producción
npm run lint         # ESLint
npm run test         # Vitest (unit tests)
npm run test:watch   # Vitest watch mode
npm run test:e2e     # Playwright (E2E)
npm run db:push      # Prisma db push (schema → BD)
npm run db:studio    # Prisma Studio (GUI BD)
npm run db:seed      # Ejecutar seed.ts
```

## Flujo principal demostrado

### 1. Login persistente
- Página `/login` con checkbox "Recordarme (30 días)"
- JWT en cookie httpOnly + refresh token rotativo
- Middleware protege `/dashboard/*` y redirige según rol

### 2. Dashboard por rol
- **Gerente**: ve todo (proyectos, presupuestos, stock, analíticas, config)
- **Comercial**: clientes, presupuestos, proyectos (solo lectura), corte (solo vista)
- **Carpintero**: proyectos asignados, corte 2D, stock, recepción albaranes

### 3. Corte 2D (Nesting) — *diferenciador*
- `/dashboard/corte`: interfaz visual completa
- Añade piezas (medidas, cantidad, material, rotación, veta)
- Define tableros de stock (medidas, coste, unidades)
- Parámetros: kerf (ancho sierra), refilado
- **Optimiza** → muestra eficiencia %, tableros usados, coste total
- **Vista previa visual** del tablero con piezas coloreadas por nombre
- **Retales** generados listados con dimensiones
- **Exportar PDF** del plan de corte
- Guarda en BD vinculado al proyecto (`CutPlan`, `CutPlanSheet`, `PlacedPiece`, `Offcut`)

### 4. Stock + Recepción albarán con OCR
- `/dashboard/stock`: tabla de materiales con stock, mínimo, valor
- Botón "Registrar entrada" → Dialog con:
  - Selección de material
  - Cantidad + coste unitario (recalcula coste medio ponderado)
  - Nº albarán / nota
  - **Subir foto/PDF** → OCR con Tesseract.js (simulado en demo)
  - Confirmar → actualiza stock y crea `StockMovement` tipo `ENTRADA`

### 5. Datos demo incluidos
- Organización: "Carpintería Demo SL"
- 6 materiales (tableros, herrajes, consumibles)
- 1 cliente: Juan Pérez
- 1 presupuesto aceptado → 1 proyecto activo con 6 fases
- 1 plan de corte con 2 tableros, 10 piezas, 2 retales
- 1 proveedor + pedido + albarán contabilizado
- 1 plantilla de flujo "Fabricación cocina estándar"

## Documentación (carpeta `docs/`)
| Archivo | Contenido |
|---|---|
| `01-investigacion-mercado.md` | Dolores del taller, voz del cliente (foros), oportunidad de mercado |
| `02-competidores.md` | Análisis Trecore, Fati, Verial, InGnio, ERPs genéricos, nesting standalone + matriz de posicionamiento |
| `03-requisitos-funcionales.md` | 11 áreas (A-K) priorizadas P0/P1/P2 + no funcionales |
| `04-arquitectura-tecnica.md` | Stack, diagrama, 10 módulos, motor nesting, servicio OCR, seguridad, despliegue |
| `05-modelo-de-datos.md` | 25+ entidades con campos, ER diagram, reglas de negocio, RBAC |
| `06-roadmap.md` | 3 fases (MVP → Verifactu → Móvil/IA) + métricas de éxito |
| `07-branding.md` | Marca Carpideck, logo SVG, paleta, tipografías, voz |

## Próximos pasos (Fase 1 → MVP real)
- [ ] Conectar BD real (Neon/Supabase) y probar seed
- [ ] Implementar `/api/ocr` con Tesseract.js real (worker BullMQ)
- [ ] CRUD completo: clientes, presupuestos (con PDF), proyectos
- [ ] Generación de PDF de presupuesto/albarán/factura (@react-pdf)
- [ ] Invitación de usuarios + gestión de equipo
- [ ] Tests E2E (Playwright): login → presupuesto → corte → stock
- [ ] Deploy Vercel + Neon + Upstash (preview automático en PRs)

## Licencia
Proyecto privado — Carpideck © 2024
