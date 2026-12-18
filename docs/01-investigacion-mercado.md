# 01 · Investigación de mercado

**Fecha:** 8 de diciembre de 2026 · **Método:** búsqueda web (ES/EN), lectura de webs de competidores, foros de carpinteros (Reddit, WOODWEB) y estudios sectoriales (FEVAMA, ONTSI).

---

## 1. El mercado objetivo

- **98% de las empresas del sector tienen menos de 10 empleados** → negocio muy fragmentado, dominado por talleres pequeños (nuestro cliente ideal: 2-10 personas).
- Margen típico: **15–35%** según especialidad.
- Subsector líder en crecimiento: madera industrializada (CLT), +200% hasta 2026.
- Regiones principales: Cataluña, País Vasco, Madrid, Valencia.
- **Reto nº1: falta de mano de obra cualificada.**
- Adopción digital (estudio FEVAMA): **74%** de las empresas ya usan herramientas digitales; **78%** quieren implantar más a corto/medio plazo. Prioridades: mejorar la capacidad de respuesta, aumentar las ventas y mejorar la imagen.

**Conclusión:** hay un mercado amplio de talleres pequeños que ya usan algo de tecnología y quieren más, pero las soluciones actuales o son caras (ERPs con implantación de miles de euros) o no cubren el flujo completo del trabajo de madera.

---

## 2. Dolores recurrentes (voz del cliente)

Extraídos de foros de carpinteros, reseñas y argumentarios de la propia competencia:

1. **Presupuestar consume más tiempo que fabricar.** *"Pasé la semana más tiempo presupuestando que construyendo."* (r/Carpentry). Los presupuestos se rehacen desde cero en Word/Excel; no hay plantillas ni precios actualizados.
2. **El coste real es una incógnita.** La merma de corte (hasta ~16% del material en cocinas según Qoyod) y las horas de taller/montaje no se contabilizan contra el trabajo. El margen se calcula "de memoria" o "en una servilleta".
3. **La cadena documental se rompe.** Un presupuesto que se firma en mano luego cuesta relacionarlo con el pedido, el albarán y la factura. Un albarán de proveedor que llega dos semanas tarde: *"nadie sabe a qué trabajo echarlo"*.
4. **Material que falta en el momento crítico.** Pedidos duplicados, falta de tablero o herrajes en plena fabricación, stock sin control, roturas de stock.
5. **Oficina, taller y obra no se hablan.** Los montadores salen a obra sin saber qué se presupuestó, qué material llevar ni qué se acordó con el cliente. Las horas de taller y las de montaje se apuntan en sitios distintos.
6. **Desperdicio y retales sin gestionar.** Recortes que se acumulan, se dañan y se pierden; no hay inventario de retales ni reutilización.
7. **Falta de trazabilidad de calidad.** Controles que se hacen pero no quedan documentados.
8. **Horas de administración por la noche.** *"Dedico unas dos horas cada noche a responder, facturar y presupuestar."* (r/Carpentry) — tiempo que se le quita al oficio.

---

## 3. Qué se espera de una herramienta (funcionalidades demandadas)

- Presupuestos detallados por **partidas** (material, mano de obra, medición) con catálogo y fotos
- Conversión **presupuesto → proyecto → albarán → factura** sin reintroducir datos
- **Escandallos / listas de materiales** por mueble y por m²
- Control de **stock**: tableros, herrajes, acabados; avisos de mínimos; por categoría y almacén
- **Despiece / optimización de corte** con vista previa visual (nesting) y gestión de retal
- **Ciclo de compras**: presupuesto de proveedor → pedido → albarán de compra, con comparativa de ofertas
- **Partes de trabajo** (tiempos por persona/máquina) imputados al proyecto
- Facturación conforme a normativa (**Verifactu / factura electrónica** en España), enlace a contabilidad
- **App móvil / en obra**: mediciones, fotos, firma del cliente, anticipo
- **Rentabilidad**: presupuestado vs. real, desviaciones, margen por trabajo
- **Planificación**: fases de fabricación, asignación de equipo y máquinas, fechas

---

## 4. Por qué ahora (oportunidad)

- La demanda de mueble y cocina a medida sigue creciendo, y el cliente quiere ver el resultado antes de pagar.
- La digitalización es el vector de competitividad reconocido por el propio sector (CAMBIUM, boiract, SPRI, Eldiario/ONTSI).
- Los ERPs genéricos y los CAD/CAM son caros o demasiado técnicos para un taller de 3-8 personas.
- Hay un hueco claro: **gestión completa + corte 2D visual + facturación normativa + móvil**, en un SaaS ligero y en español, a precio de autoservicio.

---

## 5. Fuentes (verificadas durante la investigación)

**Gestión de carpintería / ERP de nicho (España):**
- Vendomia — https://vendomia.com/sectores/carpinteria/
- Verial (ERP carpinterías, Verifactu) — https://programa-de-gestion.com/sector/software-de-gestion-comercial-para-carpinteria/
- InGnio / Grupo 77 (metal, diseño 2D/3D) — https://www.ingnio.com/funcionalidades.html
- Winperfil (aluminio/PVC) — https://www.winperfil.com/
- FactuServia (carpinteros) — https://factuservia.com/software-carpinteros
- Distrito.K (carpinterías) — https://www.distritok.com/software-proyectos-carpinteria/
- ERP Carpin / Euskodata (unidades de obra) — https://euskodata.com/erp-carpin/
- Fati (carpintería y mueble, IA + Verifactu) — https://www.fati.es/sectores/carpinteria-y-mueble
- **Trecore** (competidor directo, ES, proyecto + corte 2D) — https://trecore.io/es/

**Internacional:**
- Qoyod (furniture workshops) — https://www.qoyod.com/en/fields/accounting-software-for-furniture-workshops/
- plancraft (DE, carpinteros) — https://plancraft.com/es-es/gewerke/software-schreiner
- ARBENTIA (sector madera) — https://www.arbentia.com/sectores/madera/
- INNERGY (US, millwork ERP) — https://usa.erp-software.org/software/innergy/
- Mejor software para talleres de muebles — https://www.productivitytools.io/blog/best-cabinet-shop-management-software
- 6 tipos de software millwork — https://www.innergy.com/blog/the-6-types-of-millwork-software/
- Software de fabricación de muebles (10 herramientas) — https://www.lilachbullock.com/best-furniture-manufacturing-software/

**Corte 2D / nesting:**
- CutGrid (online, gratis) — https://cutgrid.com/es/nesting-software
- Nest&Cut (cloud) — https://nestandcut.com/es/
- CutMaster 2D — https://cutmaster2d.com/
- 373 Nesting (Capterra) — https://www.capterra.com/p/10046042/373-Nesting-2d-Panel-Cutting-Optimizer/
- DDX Nesting — https://www.ddxgroup.com/es/software/nesting/

**Mercado y digitalización del sector en España:**
- Análisis del mercado de carpintería en España — https://modelosdeplandenegocios.com/blogs/news/analisis-mercado-carpinteria-espana
- El mercado de talleres de carpintería en España — https://modelosdeplandenegocios.com/blogs/news/taller-carpinteria-espana
- Digitalización del sector madera (FEVAMA, CAMBIUM) — https://cambium.gva.es/woodmarkets-destaca-la-importancia-de-la-digitalizacion-en-el-sector-de-la-madera/
- Digitalizar tu carpintería (boiract) — https://boiract.com/es/blog/digitalizar-tu-carpinteria
- Pymes industriales e Industria 4.0 (Eldiario / ONTSI) — https://branded.eldiario.es/activa-industria-4-0-salto-tecnologico-pymes/index.html
- Korpion, carpintería digitalizada (SPRI) — https://www.spri.eus/es/blog/teics-comunicacion/korpion-la-centenaria-empresa-de-carpinteria-que-ha-introducido-la-digitalizacion-y-la-fabricacion-industrial/

**Voz del cliente (foros):**
- r/Carpentry — "pasé más tiempo presupuestando que construyendo" — https://www.reddit.com/r/Carpentry/comments/1ugofbk/
- r/Carpentry — "autónomos, hablemos de Excel" — https://www.reddit.com/r/Carpentry/comments/1pki310/
- WOODWEB — estimación de trabajos — https://woodweb.com/cgi-bin/forums/business.pl?read=873676
- WOODWEB — uso de hojas de cálculo en el taller — https://woodweb.com/knowledge_base/Using_Spreadsheets_in_a_Woodworking.html
