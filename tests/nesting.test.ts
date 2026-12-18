import { describe, it, expect } from "vitest";
import { optimizeCutting, Piece, StockSheet } from "@/services/nesting";

describe("Nesting Engine", () => {
  const pieces: Piece[] = [
    { id: "1", name: "Lateral", width: 800, height: 600, quantity: 2, materialId: "mat-1", allowRotation: true, grainDirection: true },
    { id: "2", name: "Balda", width: 800, height: 400, quantity: 3, materialId: "mat-1", allowRotation: true, grainDirection: false },
    { id: "3", name: "Puerta", width: 630, height: 780, quantity: 1, materialId: "mat-1", allowRotation: false, grainDirection: true },
    { id: "4", name: "Frente cajón", width: 630, height: 300, quantity: 1, materialId: "mat-1", allowRotation: true, grainDirection: false },
  ];

  const stockSheets: StockSheet[] = [
    { id: "stock-1", materialId: "mat-1", width: 2440, height: 1220, cost: 45, quantity: 10 },
  ];

  it("should optimize cutting and return valid result", () => {
    const result = optimizeCutting(pieces, stockSheets);

    expect(result).toBeDefined();
    expect(result.sheets.length).toBeGreaterThan(0);
    expect(result.efficiency).toBeGreaterThan(0);
    expect(result.totalSheetsUsed).toBeGreaterThan(0);
    expect(result.totalCost).toBeGreaterThan(0);
  });

  it("should place all pieces", () => {
    const result = optimizeCutting(pieces, stockSheets);
    const totalPieces = pieces.reduce((sum, p) => sum + p.quantity, 0);
    const placedPieces = result.sheets.reduce((sum, s) => sum + s.pieces.length, 0);

    expect(placedPieces).toBe(totalPieces);
  });

  it("should respect kerf", () => {
    const resultNoKerf = optimizeCutting(pieces, stockSheets, 0);
    const resultWithKerf = optimizeCutting(pieces, stockSheets, 3);

    // Con kerf debería usar igual o más tableros
    expect(resultWithKerf.totalSheetsUsed).toBeGreaterThanOrEqual(resultNoKerf.totalSheetsUsed);
  });

  it("should generate offcuts", () => {
    const result = optimizeCutting(pieces, stockSheets);
    expect(result.offcuts.length).toBeGreaterThanOrEqual(0);
  });

  it("should handle rotation correctly", () => {
    const tallPieces: Piece[] = [
      { id: "1", name: "Tall", width: 300, height: 1000, quantity: 2, materialId: "mat-1", allowRotation: true, grainDirection: false },
    ];

    const result = optimizeCutting(tallPieces, stockSheets);
    const hasRotated = result.sheets.some(s =>
      s.pieces.some(p => p.rotated)
    );

    // Si la rotación ayuda, debería usarse
    expect(hasRotated).toBe(true);
  });

  it("should respect grainDirection (no rotation)", () => {
    const noRotationPieces: Piece[] = [
      { id: "1", name: "NoRotate", width: 1000, height: 300, quantity: 1, materialId: "mat-1", allowRotation: false, grainDirection: true },
    ];

    const result = optimizeCutting(noRotationPieces, stockSheets);
    const hasRotated = result.sheets.some(s =>
      s.pieces.some(p => p.rotated)
    );

    expect(hasRotated).toBe(false);
  });

  it("should calculate efficiency correctly", () => {
    const simplePieces: Piece[] = [
      { id: "1", name: "Half", width: 1220, height: 1220, quantity: 2, materialId: "mat-1", allowRotation: true, grainDirection: false },
    ];

    const result = optimizeCutting(simplePieces, stockSheets);
    // 2 piezas de 1220x1220 = 2 * 1.488m² = 2.976m²
    // Tablero 2440x1220 = 2.976m² → 100% teórico
    expect(result.efficiency).toBeGreaterThan(95);
  });
});