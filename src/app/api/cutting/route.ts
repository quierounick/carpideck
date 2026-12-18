import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { optimizeCutting, Piece, StockSheet } from "@/services/nesting";
import { NextRequest, NextResponse } from "next/server";
import { can, forbidden, canViewFinancials } from "@/lib/rbac";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    if (!can(session.user, "cutting:view")) return forbidden();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const projectId = searchParams.get("projectId");
    const status = searchParams.get("status");
    const search = searchParams.get("search");

    const where: any = role === "SUPER_ADMIN" ? {} : { organizationId: organizationId! };
    if (projectId) where.projectId = projectId;
    if (status) where.status = status;
    if (search) {
      where.OR = [{ name: { contains: search, mode: "insensitive" } }];
    }

    const [cutPlans, total] = await Promise.all([
      prisma.cutPlan.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          project: { select: { id: true, name: true, client: { select: { name: true } } } },
          sheets: {
            include: {
              material: { select: { id: true, name: true, sku: true } },
              pieces: true,
              offcuts: { where: { status: "DISPONIBLE" }, select: { id: true, width: true, height: true } },
            },
          },
        },
      }),
      prisma.cutPlan.count({ where }),
    ]);

    // totalCost = suma del coste de tableros; sin acceso a cifras va a
    // null y la UI no pinta importe (antes salía "NaN €").
    const withTotal = cutPlans.map((plan: any) => ({
      ...plan,
      totalCost: canViewFinancials(session.user)
        ? (plan.sheets ?? []).reduce((sum: number, sh: any) => sum + (sh.cost || 0), 0)
        : null,
    }));
    const visibleCutPlans = canViewFinancials(session.user)
      ? withTotal
      : withTotal.map((plan: any) => ({
          ...plan,
          sheets: (plan.sheets ?? []).map(({ cost, ...sheet }: any) => sheet),
        }));

    return NextResponse.json({
      cutPlans: visibleCutPlans,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("GET /api/cutting error:", error);
    return NextResponse.json({ error: "Error interno: " + (error instanceof Error ? error.message : "Error desconocido") }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const { organizationId, role } = session.user;
    if (!can(session.user, "cutting:create")) return forbidden();

    if (role !== "SUPER_ADMIN" && !organizationId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const body = await request.json();

    const {
      projectId,
      name,
      pieces: inputPieces,
      stockSheets: inputStockSheets,
      kerf = 3,
      trimming = 0,
    } = body;

    // Validar entrada
    if (!inputPieces || !inputPieces.length) {
      return NextResponse.json({ error: "No hay piezas para optimizar" }, { status: 400 });
    }
    if (!Array.isArray(inputStockSheets)) {
      return NextResponse.json({ error: "Faltan los tableros de stock (stockSheets)" }, { status: 400 });
    }

    // Obtener materiales para enriquecer stockSheets
    const materialIds = Array.from(
      new Set(inputPieces.map((p: any) => p.materialId).filter((id: any): id is string => Boolean(id)))
    ) as string[];

    const targetOrgId = role === "SUPER_ADMIN" ? body.organizationId : organizationId;
    if (!targetOrgId) {
      return NextResponse.json({ error: "Organización requerida" }, { status: 400 });
    }

    const materials = await prisma.material.findMany({
      where: { id: { in: materialIds }, organizationId: targetOrgId },
      select: { id: true, name: true, costPrice: true, width: true, height: true, thickness: true },
    });

    const materialMap = new Map(materials.map((m) => [m.id, m]));

    // Convertir piezas
    const pieces: Piece[] = inputPieces.map((p: any) => ({
      id: p.id,
      name: p.name,
      width: Number(p.width),
      height: Number(p.height),
      quantity: Number(p.quantity),
      materialId: p.materialId,
      allowRotation: p.allowRotation ?? true,
      grainDirection: p.grainDirection ?? false,
    }));

    // Convertir tableros de stock
    const stockSheets: StockSheet[] = [];
    for (const s of inputStockSheets) {
      const material = materialMap.get(s.materialId);
      if (!material) continue;

      stockSheets.push({
        id: s.id || `stock-${s.materialId}`,
        materialId: s.materialId,
        width: Number(s.width),
        height: Number(s.height),
        cost: Number(s.cost || material.costPrice * s.width * s.height / 1000000), // coste por m² aprox
        quantity: Number(s.quantity || 1),
      });
    }

    // Si no hay tableros específicos, usar los del material por defecto
    if (stockSheets.length === 0) {
      for (const material of materials) {
        if (material.width && material.height) {
          stockSheets.push({
            id: `default-${material.id}`,
            materialId: material.id,
            width: material.width,
            height: material.height,
            cost: material.costPrice,
            quantity: 999,
          });
        }
      }
    }

    // Ejecutar optimización
    const result = optimizeCutting(pieces, stockSheets, kerf, trimming);

    // Guardar en BD si se proporciona projectId
    let cutPlan = null;
    if (projectId) {
      cutPlan = await prisma.cutPlan.create({
        data: {
          organizationId: targetOrgId,
          projectId,
          name: name || `Despiece ${new Date().toLocaleDateString("es-ES")}`,
          efficiency: result.efficiency,
          sheetsCount: result.totalSheetsUsed,
          kerf,
          trimming,
          sheets: {
            create: result.sheets.map((sheet, idx) => ({
              index: idx,
              material: { connect: { id: sheet.materialId } },
              width: sheet.width,
              height: sheet.height,
              cost: result.totalCost / result.totalSheetsUsed || 0,
              pieces: {
                create: sheet.pieces.map((piece) => ({
                  partName: piece.name,
                  width: piece.width,
                  height: piece.height,
                  x: piece.x,
                  y: piece.y,
                  rotation: piece.rotated,
                  grainDirection: piece.grainDirection,
                })),
              },
              offcuts: {
                create: result.offcuts
                  .filter((o) => o.sheetIndex === idx)
                  .map((offcut) => ({
                    material: { connect: { id: offcut.materialId } },
                    organization: { connect: { id: targetOrgId } },
                    width: offcut.width,
                    height: offcut.height,
                    thickness: materialMap.get(offcut.materialId)?.thickness,
                    status: "DISPONIBLE",
                    location: "Zona retales",
                  })),
              },
            })),
          },
        },
        include: { sheets: { include: { pieces: true, offcuts: true } } },
      });
    }

    return NextResponse.json({
      success: true,
      result,
      cutPlanId: cutPlan?.id,
    });
  } catch (error) {
    console.error("[API/CUTTING] Error:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
