# 05 · Modelo de datos

**Convenciones:** todas las entidades llevan `id` (UUID), `created_at`, `updated_at` y `organization_id` (tenant). Las claves foráneas se indican en *cursiva*. La numeración de documentos es correlativa por organización y año.

---

## 1. Entidades principales

### Identity
| Entidad | Campos clave |
|---|---|
| **Organization** | nombre, nif, dirección, logo_url, plan, configuración (IVA, numeración, Verifactu) |
| **User** | email, password_hash, nombre, **rol** (GERENTE\|COMERCIAL\\|CARPINTERO), activo, 2fa, refresh_token_hash |
| **Membership** | *user_id*, *organization_id*, rol |

### CRM
| Entidad | Campos clave |
|---|---|
| **Client** | nombre, nif, email, teléfono, dirección_obra, notas |
| **ClientFile** | *client_id*, tipo, url, fecha |

### Catalog
| Entidad | Campos clave |
|---|---|
| **Material** | sku, nombre, tipo (tablero\|herraje\|acabado\|consumible), unidad (m²\|ml\|ud\|h), medidas (ancho×alto×espesor), precio_coste, precio_venta, stock_min, familia |
| **PriceBook** | *material_id*, precio, fecha_desde |

### Quotes
| Entidad | Campos clave |
|---|---|
| **Quote** | *client_id*, nº, estado (borrador\|enviado\|aceptado\|rechazado), fecha, validez, condiciones, iva, total, margen, archivo_pdf |
| **QuoteLine** | *quote_id*, tipo (partida\|material\|mano_obra\|medición), descripción, *material_id?*, cantidad, unidad, precio_unit, coste_unit, ancho?, alto?, total, margen |

### Projects
| Entidad | Campos clave |
|---|---|
| **Project** | *quote_id?*, *client_id*, nombre, estado (activo\|completado\|facturado\|cancelado), fecha_inicio, fecha_entrega, presupuesto_base, coste_real, margen |
| **WorkflowTemplate** | nombre, pasos[] |
| **WorkflowStep** | *project_id*, orden, nombre, *asignado_user_id?*, estado, fecha_prevista, horas_estimadas |
| **WorkEntry** (parte) | *project_id*, *user_id*, *step_id?*, fecha, horas, tipo (taller\|montaje), descripción |

### Cutting
| Entidad | Campos clave |
|---|---|
| **CutPlan** | *project_id*, nombre, estado, eficiencia, nº_tableros, kerf, refilado |
| **CutPlanSheet** | *cut_plan_id*, *material_id*, índice, ancho, alto, coste |
| **PlacedPiece** | *sheet_id*, pieza, ancho, alto, x, y, rotación, veta |
| **Offcut** (retal) | *material_id*, ancho, alto, espesor, origen (*cut_plan_sheet_id*), estado (disponible\|reservado\|usado\|desechado), ubicación |

### Inventory
| Entidad | Campos clave |
|---|---|
| **StockMovement** | *material_id*, tipo (entrada\|salida\|ajuste\|consumo), cantidad, ref_origen (albarán/proyecto), fecha, *user_id* |
| **Warehouse** (P1) | nombre, ubicación |
| **Stock** (P1) | *warehouse_id*, *material_id*, cantidad |

### Purchasing
| Entidad | Campos clave |
|---|---|
| **Supplier** | nombre, nif, contacto, plazo_entrega, email |
| **PurchaseOrder** | *supplier_id*, nº, estado, fecha, *project_id?*, total |
| **PurchaseOrderLine** | *po_id*, *material_id*, cantidad, precio, descuento |
| **SupplierDeliveryNote** | *po_id?*, *supplier_id*, nº, fecha, *project_id?*, total, **archivo_url**, **ocr_texto**, **ocr_confianza**, estado (pendiente\|validado\|contabilizado) |
| **SupplierDeliveryNoteLine** | *delivery_note_id*, *material_id*, *purchase_order_line_id?*, descripción_proveedor, cantidad, precio_coste, lote?, fecha_caducidad? |

### Billing
| Entidad | Campos clave |
|---|---|
| **DeliveryNote** | *project_id*, *client_id*, nº, fecha, estado, firmado_por?, firma_url |
| **Invoice** | *project_id*, *quote_id?*, *delivery_note_id?*, *client_id*, nº, serie, fecha, base, iva, total, estado (emitida\|cobrada\|parcial\|anulada), verifactu_estado |
| **InvoiceLine** | *invoice_id*, concepto, cantidad, precio, iva |

### Analytics
| Entidad | Campos clave |
|---|---|
| **ProjectCost** (materializado) | *project_id*, coste_material_presupuestado, coste_material_real, horas_presupuestadas, horas_reales, margen_presupuestado, margen_real, desviación |

---

## 2. Diagrama ER (resumen)

```
Organization 1─N User (via Membership)
      │
      ├─N Client 1─N Quote 1─N QuoteLine
      │              └─N Project (1:1 desde aceptado)
      │
      ├─N Project 1─N WorkflowStep 1─N WorkEntry
      │            1─N CutPlan 1─N CutPlanSheet 1─N PlacedPiece
      │                                    └─N Offcut
      │
      ├─N Material 1─N StockMovement
      ├─N Supplier 1─N PurchaseOrder 1─N PurchaseOrderLine
      │                └─N SupplierDeliveryNote 1─N SupplierDeliveryNoteLine
      ├─N Invoice 1─N InvoiceLine
      │        └─N DeliveryNote
      └─N ProjectCost (materializado, por proyecto)
```

---

## 3. Reglas de negocio clave

- Todo precio y nº documental es **correlativo por organización** (numeración por año/serie).
- Un presupuesto **aceptado crea** un proyecto (1:1) y arrastra cliente, líneas y flujo de trabajo.
- El **stock** se descuenta al generar el albarán de venta o al imputar el consumo al proyecto; los **retales** se crean desde el plan de corte.
- **Albarán de proveedor**: al validarlo (estado `validado` → `contabilizado`), crea `StockMovement` de entrada, actualiza `Material.stock` y recalcula `precio_coste` (ponderado).
- **OCR albarán**: el archivo se guarda en storage; `ocr_texto` y `ocr_confianza` quedan en `SupplierDeliveryNote` para auditoría; las líneas se presentan para confirmación antes de contabilizar.
- El **coste real** = consumos reales de material + horas reales × tarifa + subcontratas; la desviación se muestra en Analytics.
- **Verifactu**: la factura guarda el estado de envío/confirmación y el QR.
- El **margen** de una línea = (precio − coste) / precio; el del proyecto agrega todas las líneas y los costes reales.
- **RBAC**: Gerente ve todo; Comercial ve Clientes/Presupuestos/Catálogo; Carpintero ve Proyectos asignados/Corte/Stock taller.
