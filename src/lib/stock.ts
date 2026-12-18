// Vínculo automático albarán de proveedor <-> stock.
//
// Entrada: al registrar un albarán de proveedor, cada línea suma su
// cantidad al stock del almacén principal y deja un movimiento ENTRADA
// referenciado al nº de albarán. Si la línea no casa con un material
// existente, se crea el material tipificado en el catálogo.
//
// Salida: al aprobar un plan de corte (APROBADO / EN_PRODUCCION /
// COMPLETADO), los tableros usados se descuentan del stock con un
// movimiento CONSUMO referenciado al plan. Cada operación lleva guarda
// (stockAppliedAt / stockConsumedAt) para no aplicarse dos veces.

type Tx = any;

export async function ensureMainWarehouse(tx: Tx, organizationId: string) {
  return tx.warehouse.upsert({
    where: { organizationId_name: { organizationId, name: "Almacén principal" } },
    update: {},
    create: { organizationId, name: "Almacén principal" },
  });
}

async function moveStock(
  tx: Tx,
  args: {
    organizationId: string;
    materialId: string;
    type: "ENTRADA" | "SALIDA" | "CONSUMO" | "AJUSTE";
    quantity: number; // positivo = entra, negativo = sale
    reference: string;
    referenceType: string;
    userId: string;
  }
) {
  const warehouse = await ensureMainWarehouse(tx, args.organizationId);
  const stock = await tx.stock.upsert({
    where: { warehouseId_materialId: { warehouseId: warehouse.id, materialId: args.materialId } },
    update: { quantity: { increment: args.quantity } },
    create: { warehouseId: warehouse.id, materialId: args.materialId, quantity: args.quantity },
  });
  await tx.stockMovement.create({
    data: {
      organizationId: args.organizationId,
      materialId: args.materialId,
      type: args.type,
      quantity: args.quantity,
      reference: args.reference,
      referenceType: args.referenceType,
      userId: args.userId,
    },
  });
  return stock.quantity as number;
}

/**
 * Suma al stock las líneas de un albarán de proveedor ya creado.
 * Devuelve las cantidades resultantes por material. Idempotente:
 * si el albarán ya se aplicó, no vuelve a sumar.
 */
export async function applySupplierDeliveryNoteToStock(
  tx: Tx,
  deliveryNoteId: string,
  userId: string
): Promise<{ applied: boolean; balances: { materialId: string; quantity: number }[] }> {
  const note = await tx.supplierDeliveryNote.findUnique({
    where: { id: deliveryNoteId },
    include: { lines: true },
  });
  if (!note || note.stockAppliedAt) return { applied: false, balances: [] };

  const balances: { materialId: string; quantity: number }[] = [];
  for (const line of note.lines) {
    const quantity = await moveStock(tx, {
      organizationId: note.organizationId,
      materialId: line.materialId,
      type: "ENTRADA",
      quantity: line.quantity,
      reference: note.number,
      referenceType: "SUPPLIER_DELIVERY_NOTE",
      userId,
    });
    balances.push({ materialId: line.materialId, quantity });
    // El coste del albarán actualiza el coste del material si viene informado.
    if (line.costPrice > 0) {
      await tx.material.update({
        where: { id: line.materialId },
        data: { costPrice: line.costPrice },
      });
    }
  }

  await tx.supplierDeliveryNote.update({
    where: { id: note.id },
    data: { stockAppliedAt: new Date() },
  });
  return { applied: true, balances };
}

/**
 * Descuenta del stock los tableros de un plan de corte aprobado.
 * Idempotente vía stockConsumedAt. El stock puede quedar negativo si
 * no había existencias registradas: el movimiento deja constancia.
 */
export async function consumeCutPlanStock(
  tx: Tx,
  cutPlanId: string,
  userId: string
): Promise<{ applied: boolean; balances: { materialId: string; quantity: number }[] }> {
  const plan = await tx.cutPlan.findUnique({
    where: { id: cutPlanId },
    include: { sheets: true },
  });
  if (!plan || plan.stockConsumedAt) return { applied: false, balances: [] };

  // Tableros por material
  const byMaterial = new Map<string, number>();
  for (const sheet of plan.sheets) {
    byMaterial.set(sheet.materialId, (byMaterial.get(sheet.materialId) || 0) + 1);
  }

  const balances: { materialId: string; quantity: number }[] = [];
  for (const [materialId, sheets] of byMaterial.entries()) {
    const quantity = await moveStock(tx, {
      organizationId: plan.organizationId,
      materialId,
      type: "CONSUMO",
      quantity: -sheets,
      reference: plan.name,
      referenceType: "CUT_PLAN",
      userId,
    });
    balances.push({ materialId, quantity });
  }

  await tx.cutPlan.update({
    where: { id: plan.id },
    data: { stockConsumedAt: new Date() },
  });
  return { applied: true, balances };
}
