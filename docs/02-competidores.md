# 02 · Análisis de competencia

## 1. Panorama por tipo

### Gestión de carpintería / ERP de nicho (España)
| Herramienta | Enfoque | Precio | Fortalezas | Debilidades |
|---|---|---|---|---|
| **Trecore** | Proyectos + corte 2D (SaaS, ES) | Gratis / 19€ / 49€ mes | Muy alineado: proyecto como fuente de verdad, optimizador de corte con vista previa, CRM, analíticas de margen | Sin Verifactu/factura electrónica, sin ciclo de compras completo, sin app móvil, sin firma ni anticipo |
| **Fati** | ERP amplio carpintería/mueble | 59€/usuario/mes + 5.599€ implantación | Presupuesto con IA, firma y anticipo en móvil, calidad con fotos, Verifactu, contabilidad | Caro, implantación pesada, curva de aprendizaje, pensado para empresa más que para taller pequeño |
| **Verial** | Gestión carpintería | Bajo (autoservicio) | Cadena documental completa, Verifactu, escandallos, informes de stock completos | Sin corte 2D visual, orientado a oficina, menos visual |
| **FactuServia** | Carpinteros | Medio | Presupuestos por partidas, catálogo, almacén con avisos de mínimos, margen | Sin nesting, más de gestión documental |
| **Distrito.K** | Carpinterías | Alto | Bases de precios, importación/exportación BC3, certificaciones, planificación, subcontratas | Pesado, implantación, no enfocado al taller pequeño |
| **ERP Carpin (Euskodata)** | Unidades de obra | Medio | Presupuestación por partidas/estudios, control de recursos ocupados | Sin corte 2D, sin móvil |
| **InGnio / Winperfil** | Aluminio/PVC/metal | Medio-alto | Diseño 2D/3D, optimización de corte, conexión a máquinas, stock por barras/planchas | No para mueble de madera; específicos de metal |

### CAD/CAM de madera (diseño + fabricación)
- **Cabinet Vision, Mozaik, Microvellum, KCD, 2020 Design, Polyboard, SketchList, TopSolid Wood, SWOOD (SOLIDWORKS)**.
- Potentes para diseño y corte CNC, generan listas de corte y G-code.
- **No gestionan el negocio** (CRM, presupuestos, facturación) y son **caros / Windows**, pensados para fabricantes grandes.

### Nesting / optimización de corte (standalone)
- **CutGrid** (online, gratis), **Nest&Cut** (cloud), **CutMaster 2D**, **373 Nesting**, **ShapeNest**, **Cutwise 2D**, **DDX**.
- Optimizan el despiece con vista previa y exportan PDF/DXF/NC.
- **No se conectan a presupuesto, inventario ni compras** del taller: son islas.

### ERPs genéricos / de fabricación
- **Odoo, Katana, MRPeasy, INNERGY** (millwork US), **Frontier, ShopWare, Seradex**.
- Cubren inventario, órdenes de trabajo, compras y contabilidad, pero **no entienden la lógica del taller de madera** (unidades de obra, escandallos, mermas, corte) y son genéricos o de empresa.

---

## 2. Matriz de posicionamiento

```
                         Visual / corte 2D integrado
                                        │
            Trecore ●                   │   ◉ (Hueco de Carpideck)
                                        │
        Gestión ●───────────────────────┼───────● Corte 2D standalone
        completa                        │        (CutGrid, Nest&Cut)
                                        │
     ERPs genéricos ●                   │  CAD/CAM ●
      (Odoo, Katana)                    │  (Cabinet Vision, Mozaik)
                                        └───────────────────────────────
                          Precio bajo ─────────────►  Precio alto / complejidad
```

**Lectura:** la cuadrante superior-izquierda (gestión completa + corte 2D visual + precio bajo) está vacía. Es exactamente donde encaja Carpideck.

---

## 3. Análisis de gaps (lo que nadie hace bien)

1. **Nesting + gestión en un solo sitio.** Trecore lo roza, pero sin compras ni facturación normativa; los nesting puros no gestionan nada.
2. **Facturación Verifactu / factura electrónica** dentro del flujo del taller. Fati y Verial sí, pero con precio/implantación altos o sin corte visual.
3. **Retales como recurso gestionable** (reutilización de sobrantes). InGnio en metal; casi nadie en madera con inventario de retal vinculado a proyectos.
4. **App móvil de montaje con firma y partes** al alcance de un taller de 3-8 personas.
5. **Precio de autoservicio sin implantación** (la media del sector cobra miles de euros por desplegar).

---

## 4. Estrategia de diferenciación de Carpideck

- **Posicionamiento:** *"La gestión y el corte 2D de tu taller, juntos, en la nube y en español."*
- **Precio:** freemium + plan pro **por taller** (no por usuario), sin coste de implantación.
- **Foco:** madera y mueble a medida (cocinas, armarios, muebles, tableros).
- **3 pilares de venta:**
  1. **Deja de perder margen** — mermas + horas reales contabilizadas contra cada trabajo.
  2. **Presupuesta y cobra más rápido** — plantillas, firma digital y anticipo.
  3. **Taller y obra conectados** — app móvil, partes firmados, información siempre al día.
