import { PrismaClient, Role, MaterialType, MaterialUnit, QuoteStatus, ProjectStatus, SupplierPaymentStatus } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // 0. SUPER_ADMIN (sin organización - acceso global)
  const adminPassword = await hashPassword("admin123");
  await prisma.user.upsert({
    where: { email: "admin@carpideck.com" },
    update: { role: Role.SUPER_ADMIN, passwordHash: adminPassword },
    create: {
      email: "admin@carpideck.com",
      passwordHash: adminPassword,
      name: "Super Admin",
      role: Role.SUPER_ADMIN,
      active: true,
    },
  });
  console.log("✅ SUPER_ADMIN creado: admin@carpideck.com / admin123");

  // 1. Crear organización demo
  const org = await prisma.organization.upsert({
    where: { nif: "B12345678" },
    update: {},
    create: {
      name: "Carpintería Demo SL",
      nif: "B12345678",
      address: "Calle del Tallador 15, 28005 Madrid",
      plan: "PRO",
      vatConfig: { ivaDefault: 21, series: { quote: "PRES", invoice: "FAC", deliveryNote: "ALB" } },
    },
  });
  console.log("✅ Organización creada:", org.name);

  // 1b. Series de facturación: sin serie "A" activa no se puede emitir
  // ninguna factura ("Serie no configurada"), así que la demo la trae puesta.
  await prisma.invoiceSeries.upsert({
    where: { organizationId_code: { organizationId: org.id, code: "A" } },
    update: {},
    create: {
      organizationId: org.id,
      code: "A",
      name: "Facturas estándar",
      prefix: "A-",
      currentNumber: 0,
      active: true,
    },
  });
  await prisma.invoiceSeries.upsert({
    where: { organizationId_code: { organizationId: org.id, code: "RECT" } },
    update: {},
    create: {
      organizationId: org.id,
      code: "RECT",
      name: "Rectificativas",
      prefix: "RECT-",
      currentNumber: 0,
      active: true,
    },
  });
  console.log("✅ Series de facturación creadas (A, RECT)");

  // 2. Crear usuarios demo (password: "demo123")
  const passwordHash = await hashPassword("demo123");

  const gerente = await prisma.user.upsert({
    where: { email: "gerente@demo.com" },
    update: {},
    create: {
      email: "gerente@demo.com",
      passwordHash,
      name: "Carlos Gerente",
      role: Role.GERENTE,
      active: true,
    },
  });

  const comercial = await prisma.user.upsert({
    where: { email: "comercial@demo.com" },
    update: {},
    create: {
      email: "comercial@demo.com",
      passwordHash,
      name: "Ana Comercial",
      role: Role.COMERCIAL,
      active: true,
    },
  });

  const carpintero = await prisma.user.upsert({
    where: { email: "carpintero@demo.com" },
    update: {},
    create: {
      email: "carpintero@demo.com",
      passwordHash,
      name: "Miguel Carpintero",
      role: Role.CARPINTERO,
      active: true,
    },
  });

  console.log("✅ Usuarios creados");

  // 3. Memberships
  await prisma.membership.createMany({
    data: [
      { userId: gerente.id, organizationId: org.id, role: Role.GERENTE },
      { userId: comercial.id, organizationId: org.id, role: Role.COMERCIAL },
      { userId: carpintero.id, organizationId: org.id, role: Role.CARPINTERO },
    ],
    skipDuplicates: true,
  });
  console.log("✅ Memberships creados");

  // 4. Materiales demo
  const materials = await Promise.all([
    prisma.material.upsert({
      where: { id: "mat-tablero-19mm" },
      update: {},
      create: {
        id: "mat-tablero-19mm",
        organizationId: org.id,
        sku: "TAB-MEL-19-BL",
        name: "Tablero melamina blanco 19mm",
        type: MaterialType.TABLERO,
        unit: MaterialUnit.M2,
        width: 2440,
        height: 1220,
        thickness: 19,
        costPrice: 28.5,
        salePrice: 42.0,
        minStock: 10,
        family: "Melaminas",
      },
    }),
    prisma.material.upsert({
      where: { id: "mat-tablero-roble" },
      update: {},
      create: {
        id: "mat-tablero-roble",
        organizationId: org.id,
        sku: "TAB-ROB-19",
        name: "Tablero roble 19mm",
        type: MaterialType.TABLERO,
        unit: MaterialUnit.M2,
        width: 2440,
        height: 1220,
        thickness: 19,
        costPrice: 42.0,
        salePrice: 65.0,
        minStock: 8,
        family: "Madera natural",
      },
    }),
    prisma.material.upsert({
      where: { id: "mat-mdf-18" },
      update: {},
      create: {
        id: "mat-mdf-18",
        organizationId: org.id,
        sku: "MDF-18",
        name: "MDF 18mm",
        type: MaterialType.TABLERO,
        unit: MaterialUnit.M2,
        width: 2800,
        height: 2070,
        thickness: 18,
        costPrice: 22.0,
        salePrice: 35.0,
        minStock: 10,
        family: "MDF",
      },
    }),
    prisma.material.upsert({
      where: { id: "mat-bisagra-35" },
      update: {},
      create: {
        id: "mat-bisagra-35",
        organizationId: org.id,
        sku: "HER-BIS-35",
        name: "Bisagra 35mm cazoleta",
        type: MaterialType.HERRAJE,
        unit: MaterialUnit.UD,
        costPrice: 0.85,
        salePrice: 1.5,
        minStock: 50,
        family: "Bisagras",
      },
    }),
    prisma.material.upsert({
      where: { id: "mat-guia-450" },
      update: {},
      create: {
        id: "mat-guia-450",
        organizationId: org.id,
        sku: "HER-GUI-450",
        name: "Guía cajón 450mm cierre amortiguado",
        type: MaterialType.HERRAJE,
        unit: MaterialUnit.UD,
        costPrice: 3.2,
        salePrice: 5.5,
        minStock: 30,
        family: "Guías",
      },
    }),
    prisma.material.upsert({
      where: { id: "mat-taco-8" },
      update: {},
      create: {
        id: "mat-taco-8",
        organizationId: org.id,
        sku: "CON-TAC-8",
        name: "Taco expansión 8mm",
        type: MaterialType.CONSUMIBLE,
        unit: MaterialUnit.UD,
        costPrice: 0.05,
        salePrice: 0.12,
        minStock: 100,
        family: "Fijación",
      },
    }),
  ]);
  console.log("✅ Materiales creados:", materials.length);

  // 5. Cliente demo
  const client = await prisma.client.upsert({
    where: { id: "cli-demo-1" },
    update: {},
    create: {
      id: "cli-demo-1",
      organizationId: org.id,
      name: "Juan Pérez",
      nif: "12345678Z",
      email: "juan.perez@email.com",
      phone: "600 123 456",
      workAddress: "Calle Mayor 10, 28013 Madrid",
      notes: "Cliente particular, cocina a medida",
    },
  });
  console.log("✅ Cliente creado:", client.name);

  // 6. Presupuesto demo
  const quote = await prisma.quote.upsert({
    where: { id: "quote-demo-1" },
    update: {},
    create: {
      id: "quote-demo-1",
      organizationId: org.id,
      clientId: client.id,
      number: "PRES-2024-0001",
      status: QuoteStatus.ACEPTADO,
      date: new Date("2024-11-15"),
      validUntil: new Date("2024-12-15"),
      conditions: "IVA incluido. Transporte y montaje no incluidos. Validez 30 días.",
      vatRate: 21,
      // Total coherente con las líneas: base 3.894,00 + IVA 21% = 4.711,74.
      // (Antes ponía 3.245,00 y el PDF no cuadraba con la lista.)
      total: 4711.74,
      margin: 32.5,
      createdById: comercial.id,
      lines: {
        create: [
          {
            type: "PARTIDA",
            description: "Cocina completa en melamina blanco",
            quantity: 1,
            unit: "UD",
            unitPrice: 2800,
            unitCost: 1890,
            total: 2800,
            margin: 32.5,
            sortOrder: 1,
          },
          {
            type: "MATERIAL",
            description: "Tablero melamina blanco 19mm (12 m²)",
            materialId: materials[0].id,
            quantity: 12,
            unit: "M2",
            unitPrice: 42,
            unitCost: 28.5,
            total: 504,
            margin: 32.1,
            sortOrder: 2,
          },
          {
            type: "MATERIAL",
            description: "Bisagra 35mm cazoleta (20 uds)",
            materialId: materials[3].id,
            quantity: 20,
            unit: "UD",
            unitPrice: 1.5,
            unitCost: 0.85,
            total: 30,
            margin: 43.3,
            sortOrder: 3,
          },
          {
            type: "MANO_OBRA",
            description: "Fabricación y montaje cocina",
            quantity: 16,
            unit: "HORA",
            unitPrice: 35,
            unitCost: 18,
            total: 560,
            margin: 48.6,
            sortOrder: 4,
          },
        ],
      },
    },
    include: { lines: true },
  });
  console.log("✅ Presupuesto creado:", quote.number);

  // 7. Proyecto demo (desde presupuesto aceptado)
  const project = await prisma.project.upsert({
    where: { id: "proj-demo-1" },
    update: {},
    create: {
      id: "proj-demo-1",
      organizationId: org.id,
      quoteId: quote.id,
      clientId: client.id,
      name: "Cocina Juan Pérez",
      status: ProjectStatus.ACTIVO,
      startDate: new Date("2024-11-20"),
      dueDate: new Date("2024-12-20"),
      budgetBase: quote.total,
      realCost: 0,
      margin: 0,
      createdById: gerente.id,
      workflowSteps: {
        create: [
          { order: 1, name: "Corte y despiece", estimatedHours: 4, status: "COMPLETADO" },
          { order: 2, name: "Canteado", estimatedHours: 3, status: "COMPLETADO" },
          { order: 3, name: "Mecanizado bisagras/guías", estimatedHours: 2, status: "EN_PROGRESO" },
          { order: 4, name: "Montaje estructura", estimatedHours: 5, status: "PENDIENTE" },
          { order: 5, name: "Acabado y control calidad", estimatedHours: 2, status: "PENDIENTE" },
          { order: 6, name: "Montaje en obra", estimatedHours: 4, status: "PENDIENTE" },
        ],
      },
    },
    include: { workflowSteps: true },
  });
  console.log("✅ Proyecto creado:", project.name);

  // 8. Plan de corte demo (simplified - no nested creates to avoid Prisma validation issues)
  let cutPlan = await prisma.cutPlan.findFirst({ where: { organizationId: org.id, projectId: project.id } });
  if (!cutPlan) {
    cutPlan = await prisma.cutPlan.create({
      data: {
        organizationId: org.id,
        projectId: project.id,
        name: "Despiece cocina - Tableros melamina",
        status: "APROBADO",
        stockConsumedAt: new Date(),
        efficiency: 87.3,
        sheetsCount: 2,
        kerf: 3,
        trimming: 0,
      },
    });
    
    // Create sheets
    const sheet0 = await prisma.cutPlanSheet.create({
      data: {
        cutPlanId: cutPlan.id,
        materialId: materials[0].id,
        index: 0,
        width: 2440,
        height: 1220,
        cost: 28.5,
      },
    });
    await prisma.placedPiece.createMany({
      data: [
        { sheetId: sheet0.id, partName: "Lateral alto", width: 800, height: 600, x: 10, y: 10, rotation: false, grainDirection: true },
        { sheetId: sheet0.id, partName: "Lateral alto", width: 800, height: 600, x: 820, y: 10, rotation: false, grainDirection: true },
        { sheetId: sheet0.id, partName: "Balda", width: 800, height: 400, x: 10, y: 620, rotation: false, grainDirection: false },
        { sheetId: sheet0.id, partName: "Balda", width: 800, height: 400, x: 820, y: 620, rotation: false, grainDirection: false },
        { sheetId: sheet0.id, partName: "Balda", width: 800, height: 400, x: 1630, y: 10, rotation: false, grainDirection: false },
      ],
    });
    await prisma.offcut.create({
      data: {
        organizationId: org.id,
        sourceSheetId: sheet0.id,
        materialId: materials[0].id,
        width: 810,
        height: 610,
        thickness: 19,
        status: "DISPONIBLE",
        location: "Estantería A",
      },
    });
    
    const sheet1 = await prisma.cutPlanSheet.create({
      data: {
        cutPlanId: cutPlan.id,
        materialId: materials[0].id,
        index: 1,
        width: 2440,
        height: 1220,
        cost: 28.5,
      },
    });
    await prisma.placedPiece.createMany({
      data: [
        { sheetId: sheet1.id, partName: "Puerta", width: 630, height: 780, x: 10, y: 10, rotation: false, grainDirection: true },
        { sheetId: sheet1.id, partName: "Frente cajón", width: 630, height: 300, x: 10, y: 800, rotation: false, grainDirection: false },
        { sheetId: sheet1.id, partName: "Frente cajón", width: 630, height: 300, x: 650, y: 10, rotation: false, grainDirection: false },
        { sheetId: sheet1.id, partName: "Frente cajón", width: 630, height: 300, x: 650, y: 320, rotation: false, grainDirection: false },
        { sheetId: sheet1.id, partName: "Fondo", width: 560, height: 780, x: 1290, y: 10, rotation: false, grainDirection: true },
      ],
    });
    await prisma.offcut.create({
      data: {
        organizationId: org.id,
        sourceSheetId: sheet1.id,
        materialId: materials[0].id,
        width: 1150,
        height: 440,
        thickness: 19,
        status: "DISPONIBLE",
        location: "Estantería A",
      },
    });
  }
  console.log("✅ Plan de corte creado:", cutPlan.name);

  // 9. Proveedor demo
  const supplier = await prisma.supplier.upsert({
    where: { id: "sup-demo-1" },
    update: {},
    create: {
      id: "sup-demo-1",
      organizationId: org.id,
      name: "Maderas Hermanos López SL",
      nif: "B87654321",
      contact: "Pedro López",
      deliveryDays: 5,
      email: "pedidos@maderaslopez.com",
      phone: "91 123 45 67",
      address: "Pol. Ind. Sur, Calle B 5, 28906 Getafe",
    },
  });
  console.log("✅ Proveedor creado:", supplier.name);

  // 10. Pedido de compra demo
  const purchaseOrder = await prisma.purchaseOrder.upsert({
    where: { id: "po-demo-1" },
    update: {},
    create: {
      id: "po-demo-1",
      organizationId: org.id,
      supplierId: supplier.id,
      number: "PED-2024-0012",
      status: "RECIBIDO_TOTAL",
      date: new Date("2024-11-10"),
      total: 342.00,
      lines: {
        create: [
          { materialId: materials[0].id, quantity: 12, price: 28.5, discount: 0 },
        ],
      },
    },
  });
  console.log("✅ Pedido de compra creado:", purchaseOrder.number);

  const purchaseOrderLines = await prisma.purchaseOrderLine.findMany({ where: { purchaseOrderId: purchaseOrder.id } });
  const purchaseOrderLineId = purchaseOrderLines[0]?.id;
  
  // 11. Albarán de proveedor demo
  const deliveryNote = await prisma.supplierDeliveryNote.upsert({
    where: { id: "sdn-demo-1" },
    update: {},
    create: {
      id: "sdn-demo-1",
      organizationId: org.id,
      purchaseOrderId: purchaseOrder.id,
      supplierId: supplier.id,
      number: "ALB-PROV-2024-0045",
      date: new Date("2024-11-15"),
      total: 342.00,
      status: "CONTABILIZADO",
      paymentStatus: "PENDIENTE",
      stockAppliedAt: new Date(),
      lines: {
        create: [
          { materialId: materials[0].id, purchaseOrderLineId: purchaseOrderLineId, supplierDescription: "Tablero melamina blanco 19mm 2440x1220", quantity: 12, costPrice: 28.5 },
        ],
      },
    },
  });
  console.log("✅ Albarán proveedor creado:", deliveryNote.number);

  // 12. Plantilla de flujo de trabajo
  await prisma.workflowTemplate.upsert({
    where: { id: "wft-cocina" },
    update: {},
    create: {
      id: "wft-cocina",
      organizationId: org.id,
      name: "Fabricación cocina estándar",
      steps: [
        { name: "Corte y despiece", estimatedHours: 4, order: 1 },
        { name: "Canteado", estimatedHours: 3, order: 2 },
        { name: "Mecanizado bisagras/guías", estimatedHours: 2, order: 3 },
        { name: "Montaje estructura", estimatedHours: 5, order: 4 },
        { name: "Acabado y control calidad", estimatedHours: 2, order: 5 },
        { name: "Montaje en obra", estimatedHours: 4, order: 6 },
      ],
    },
  });
  console.log("✅ Plantilla de flujo creada");

  // 13. Almacén principal y stock inicial (la entrada del albarán de
  // proveedor de arriba ya está incluida en estas cantidades).
  const warehouse = await prisma.warehouse.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "Almacén principal" } },
    update: {},
    create: { organizationId: org.id, name: "Almacén principal" },
  });
  const initialStock: Record<string, number> = {
    "mat-tablero-19mm": 45,
    "mat-tablero-roble": 22,
    "mat-mdf-18": 5,
    "mat-bisagra-35": 200,
    "mat-guia-450": 80,
    "mat-taco-8": 500,
  };
  for (const material of materials) {
    await prisma.stock.upsert({
      where: { warehouseId_materialId: { warehouseId: warehouse.id, materialId: material.id } },
      update: {},
      create: { warehouseId: warehouse.id, materialId: material.id, quantity: initialStock[material.id] ?? 0 },
    });
  }
  const existingMovement = await prisma.stockMovement.findFirst({
    where: { organizationId: org.id, reference: deliveryNote.number },
  });
  if (!existingMovement) {
    await prisma.stockMovement.create({
      data: {
        organizationId: org.id,
        materialId: materials[0].id,
        type: "ENTRADA",
        quantity: 12,
        reference: deliveryNote.number,
        referenceType: "SUPPLIER_DELIVERY_NOTE",
        userId: gerente.id,
      },
    });
  }
  console.log("✅ Almacén y stock inicial creados");

  // 14. Cliente sin email + presupuesto borrador (para probar el aviso
  // de "sin correo" al enviar el presupuesto con el icono del avión).
  const clientNoEmail = await prisma.client.upsert({
    where: { id: "cli-demo-2" },
    update: {},
    create: {
      id: "cli-demo-2",
      organizationId: org.id,
      name: "María González",
      phone: "611 222 333",
      notes: "Sin correo registrado",
    },
  });
  await prisma.quote.upsert({
    where: { id: "quote-demo-2" },
    update: {},
    create: {
      id: "quote-demo-2",
      organizationId: org.id,
      clientId: clientNoEmail.id,
      number: "PRES-2024-0002",
      status: QuoteStatus.BORRADOR,
      vatRate: 21,
      total: 1210.0,
      margin: 30,
      createdById: comercial.id,
      lines: {
        create: [
          { type: "PARTIDA", description: "Armario empotrado roble", quantity: 1, unit: "UD", unitPrice: 1000, unitCost: 700, total: 1000, margin: 30, sortOrder: 1 },
        ],
      },
    },
  });
  console.log("✅ Cliente sin email y borrador creados");

  console.log("\n🎉 Seed completado con éxito!");
    console.log("\n📋 Credenciales de acceso:");
    console.log("  SUPER_ADMIN: admin@carpideck.com  / admin123");
    console.log("  Gerente:     gerente@demo.com     / demo123");
    console.log("  Comercial:   comercial@demo.com   / demo123");
    console.log("  Carpintero:  carpintero@demo.com  / demo123");
  }

main()
  .catch((e) => {
    console.error("❌ Error en seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });