# 03 · Requisitos funcionales

**Prioridades:** **P0** = imprescindible para el MVP · **P1** = fase 2 · **P2** = fase 3.

---

## A. Cuentas, organización y roles
- **P0** — Registro/login de organización (el taller). Cada taller es un *tenant* aislado.
- **P0** — **Tres roles base** (extensibles):
  - **Gerente** — Acceso total: dashboard ejecutivo, usuarios, configuración, analíticas, facturación, todo.
  - **Comercial** — Clientes, presupuestos, plantillas, catálogo, firma/anticipo, seguimiento de oportunidades. Sin acceso a taller, compras, analíticas de coste.
  - **Carpintero** — Proyectos asignados, fases de producción, partes de trabajo, planos de corte 2D, consumo de material, stock de taller. Sin acceso a precios de venta, facturación, clientes.
- **P0** — **Login persistente** (JWT httpOnly + refresh token, 30 días), página de login como entrada única, redirección a dashboard según rol.
- **P0** — Invitación de miembros por email; gestión del equipo (cambio de rol, desactivar).
- **P2** — Multi-taller por cuenta (grupo empresarial); facturación de la suscripción.

## B. CRM de clientes
- **P0** — Alta de cliente (contacto, NIF, dirección de obra) e historial de presupuestos/proyectos.
- **P0** — Buscador por nombre/teléfono/NIF; vista de "clientes activos".
- **P1** — Notas, archivos y fotos de mediciones por cliente; segmentación (cartera dormida → campañas).
- **P2** — Portal del cliente (ver presupuesto, aceptar, pagar anticipo).

## C. Presupuestos
- **P0** — Presupuesto por **partidas** (material, mano de obra, medición, acabados) con plantillas y precios del catálogo.
- **P0** — Duplicar un presupuesto para trabajos similares y ajustar medidas.
- **P0** — Margen por línea (coste vs. precio) y margen total visible.
- **P0** — PDF profesional (logo, datos, desglose IVA) en un clic.
- **P0** — Estados (borrador → enviado → aceptado → rechazado); el aceptado se convierte en **proyecto** con un clic, sin reintroducir datos.
- **P1** — Firma digital y anticipo (pago) desde el enlace enviado al cliente.
- **P1** — Catálogo con foto y muestrario; base de precios por unidad (m², ml, ud, hora).
- **P2** — IA: generar un borrador de presupuesto desde una descripción o una foto del plano.

## D. Proyectos / órdenes de fabricación
- **P0** — Proyecto con **fases** (plantilla de flujo: corte → canteado → montaje → acabado → calidad → montaje en obra), asignación de equipo y fechas.
- **P0** — Tablero de proyectos activos con estado y avance; **lista de materiales (escandallo)** del proyecto.
- **P0** — Vincular el presupuesto como base de coste.
- **P1** — Parque de máquinas (catálogo, historial de servicio) y asignación a fases.
- **P1** — Partes de trabajo (tiempos por persona/máquina) imputados al proyecto.

## E. Despiece y corte 2D *(diferenciador)*
- **P0** — Introducir lista de piezas (medidas + cantidad + material) y tableros disponibles; motor de nesting (guillotine, rotación 90º, ancho de sierra, refilado).
- **P0** — **Vista previa visual del tablero** con cada pieza, eficiencia (%) y nº de tableros.
- **P0** — Edición manual de la disposición (mover/rotar pieza) después del automático.
- **P0** — Exportar el plan de corte a PDF (A4, con cabecera) y adjuntarlo al proyecto.
- **P1** — Gestionar **retales** (sobrantes) como stock reutilizable; reutilizarlos en proyectos futuros.
- **P1** — Dirección de veta (fija o rotativa) por pieza; piezas idénticas coloreadas igual.
- **P1** — Exportar a máquina (DXF / NC) para CNC o sierra.
- **P2** — Optimización multi-tablero con mezcla de materiales y coste por tablero.

## F. Inventario de materiales
- **P0** — Catálogo de materiales: tableros (medidas, espesor, tipo), herrajes, acabados y consumibles, con precio de coste.
- **P0** — Stock por material, **avisos de mínimos** y valoración de inventario.
- **P0** — Consumo automático al generar albarán/proyecto (descuento de stock).
- **P1** — Varios almacenes; movimientos (entradas/salidas) con trazabilidad; unidades compuestas (kits).
- **P1** — Stock de retales (ver E).

## G. Proveedores y compras
- **P0** — Alta de proveedor; ciclo **pedido → albarán de compra** vinculado al proyecto.
- **P0** — **Recepción de albarán de proveedor → stock automático**:
  - Entrada manual de líneas (referencia proveedor, material, cantidad, precio).
  - **Subida de foto/PDF del albarán** → OCR (Tesseract / cloud) → pre-rellena líneas para validación → confirma y actualiza stock.
  - Genera movimiento de entrada (`StockMovement` tipo `entrada`) y actualiza `Material.stock` y precio de coste medio ponderado.
- **P0** — Sugerencia de compra automática a partir del despiece (necesidad de material vs. stock).
- **P1** — Comparativa de ofertas (precio, plazo) por material; pedido al más favorable.
- **P1** — Albarán de proveedor imputado al proyecto (coste real).
- **P2** — Integración con portales de proveedores / EDI.

## H. Albaranes y facturación (Verifactu)
- **P0** — **Albarán de entrega** desde el proyecto (material + montaje), con firma/aceptación.
- **P0** — **Factura** desde presupuesto/albarán: desglose IVA, PDF con logo, numeración correlativa, estado de cobro.
- **P0** — Cadena documental vinculada: presupuesto → pedido → albarán → factura.
- **P1** — **Verifactu / factura electrónica** (conformidad normativa) y código QR cuando corresponda.
- **P1** — Parciales (porcentaje, importe fijo, saldo), facturas simplificadas/tickets, devoluciones.
- **P2** — Enlace a contabilidad (exportación al gestor / API).

## I. Montaje en obra (app móvil / PWA)
- **P1** — App móvil (o PWA): ver proyecto y fases, fotos de obra, notas, estado del montaje.
- **P1** — **Parte firmado por el cliente** (firma digital) y registro de incidencias.
- **P1** — Notificaciones push: tareas asignadas, plazos, aprobaciones.

## J. Rentabilidad y analíticas
- **P0** — Comparación presupuestado (material + horas) vs. real (consumo + partes) por proyecto → **margen real y desviación**.
- **P0** — Panel de analíticas del taller: proyectos activos, carga de trabajo, material en stock, margen medio.
- **P1** — Tendencias por cliente, tipo de trabajo y mermas por material; rentabilidad mensual.
- **P2** — Predicción (IA) de horas/materiales; alertas de margen.

## K. Notificaciones y automatización
- **P0** — Avisos de stock bajo, plazos de entrega, presupuestos por vencer, proyectos atrasados.
- **P1** — Automatizaciones (reglas): crear albarán al completar el montaje, avisar al proveedor, recordatorio de cobro.

---

## Requisitos no funcionales

- **Multi-tenant** aislado por organización (datos y documentos separados).
- **Cloud / Web**: accesible desde cualquier dispositivo, sin instalación (PWA en móvil).
- **Seguridad**: cifrado en tránsito y reposo, contraseñas hasheadas (argon2/bcrypt), 2FA opcional, auditoría de acceso.
- **GDPR**: consentimiento, derecho de supresión/portabilidad, registro de actividad, DPA.
- **Rendimiento**: carga de listado < 2 s; nesting < 3 s para < 500 piezas.
- **Idiomas**: español (es) e inglés (en); datos y precios locales.
- **Accesibilidad**: WCAG 2.1 AA en la interfaz principal.
- **Disponibilidad** objetivo: 99,5%; copias de seguridad diarias; RPO 24 h / RTO 4 h.
