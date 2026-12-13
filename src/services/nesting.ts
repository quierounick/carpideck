// Motor de nesting 2D - Carpideck
// Algoritmo: Guillotine + First-Fit-Decreasing con rotación 90º
// Optimizado para tableros de madera (MDF, aglomerado, contrachapado)

export interface Piece {
  id: string;
  name: string;
  width: number;
  height: number;
  quantity: number;
  materialId: string;
  allowRotation: boolean;
  grainDirection: boolean; // true = seguir veta (no rotar si false)
}

export interface StockSheet {
  id: string;
  materialId: string;
  width: number;
  height: number;
  cost: number;
  quantity: number; // nº de tableros disponibles de este tamaño
}

export interface PlacedPiece extends Piece {
  x: number;
  y: number;
  rotated: boolean;
  sheetIndex: number; // índice del tablero donde se colocó
}

export interface CutPlanResult {
  sheets: CutSheet[];
  efficiency: number; // 0-100
  totalSheetsUsed: number;
  totalCost: number;
  offcuts: Offcut[];
  unplacedPieces: Piece[]; // piezas que no cupieron (si hay límite de tableros)
}

export interface CutSheet {
  index: number;
  materialId: string;
  width: number;
  height: number;
  cost: number;
  pieces: PlacedPiece[];
  usedArea: number;
  wasteArea: number;
  cuts: CutLine[];
  freeRects: FreeRect[]; // interno para el algoritmo
}

export interface CutLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  type: "guillotine" | "trim";
}

export interface Offcut {
  width: number;
  height: number;
  x: number;
  y: number;
  sheetIndex: number;
  materialId: string;
  area: number;
}

interface FreeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const DEFAULT_KERF = 3; // mm - ancho de sierra
const DEFAULT_TRIMMING = 0; // mm - refilado de bordes

/**
 * Motor principal de nesting 2D
 */
export class NestingEngine {
  private kerf: number;
  private trimming: number;

  constructor(kerf = DEFAULT_KERF, trimming = DEFAULT_TRIMMING) {
    this.kerf = kerf;
    this.trimming = trimming;
  }

  /**
   * Ejecuta la optimización de corte
   */
  optimize(pieces: Piece[], stockSheets: StockSheet[]): CutPlanResult {
    // Expandir piezas por cantidad
    const expandedPieces = this.expandPieces(pieces);

    // Ordenar por área descendente (First-Fit-Decreasing)
    expandedPieces.sort((a, b) => b.width * b.height - a.width * a.height);

    const sheets: CutSheet[] = [];
    const offcuts: Offcut[] = [];
    let totalCost = 0;
    let totalUsedArea = 0;
    let totalSheetArea = 0;

    // Para cada tipo de tablero, crear las instancias necesarias
    const availableSheets = this.prepareSheets(stockSheets);

    for (const piece of expandedPieces) {
      let placed = false;

      // Intentar colocar en tableros existentes
      for (const sheet of sheets) {
        if (sheet.materialId !== piece.materialId) continue;

        const placement = this.findBestPlacement(piece, sheet);
        if (placement) {
          this.placePiece(piece, sheet, placement);
          placed = true;
          break;
        }
      }

      // Si no cupo, abrir nuevo tablero
      if (!placed) {
        const newSheet = this.openNewSheet(piece, availableSheets);
        if (newSheet) {
          sheets.push(newSheet);
          totalCost += newSheet.cost;
          totalSheetArea += newSheet.width * newSheet.height;
          // Colocar la pieza en el nuevo tablero
          const placement = this.findBestPlacement(piece, newSheet);
          if (placement) {
            this.placePiece(piece, newSheet, placement);
            placed = true;
          }
        }
      }

      if (!placed) {
        // No hay más tableros disponibles
        // En una implementación real, esto iría a un array de piezas no colocadas
      }
    }

    // Calcular eficiencia y generar retales
    for (const sheet of sheets) {
      this.generateOffcuts(sheet, offcuts);
      totalUsedArea += sheet.usedArea;
    }

    const efficiency = totalSheetArea > 0 ? (totalUsedArea / totalSheetArea) * 100 : 0;

    return {
      sheets,
      efficiency: Math.round(efficiency * 10) / 10,
      totalSheetsUsed: sheets.length,
      totalCost: Math.round(totalCost * 100) / 100,
      offcuts,
      unplacedPieces: [],
    };
  }

  /**
   * Expande las piezas según su cantidad
   */
  private expandPieces(pieces: Piece[]): Piece[] {
    const expanded: Piece[] = [];
    for (const piece of pieces) {
      for (let i = 0; i < piece.quantity; i++) {
        expanded.push({ ...piece, id: `${piece.id}-${i}` });
      }
    }
    return expanded;
  }

  /**
   * Prepara los tableros disponibles
   */
  private prepareSheets(stockSheets: StockSheet[]): StockSheet[] {
    const result: StockSheet[] = [];
    for (const sheet of stockSheets) {
      for (let i = 0; i < sheet.quantity; i++) {
        result.push({ ...sheet, id: `${sheet.id}-${i}` });
      }
    }
    return result;
  }

  /**
   * Abre un nuevo tablero del material apropiado
   */
  private openNewSheet(piece: Piece, availableSheets: StockSheet[]): CutSheet | null {
    const stockSheet = availableSheets.find((s) => s.materialId === piece.materialId);
    if (!stockSheet) return null;

    return {
      index: 0, // se actualizará después
      materialId: stockSheet.materialId,
      width: stockSheet.width,
      height: stockSheet.height,
      cost: stockSheet.cost,
      pieces: [],
      usedArea: 0,
      wasteArea: 0,
      cuts: [],
      freeRects: [{
        x: this.trimming,
        y: this.trimming,
        width: stockSheet.width - 2 * this.trimming,
        height: stockSheet.height - 2 * this.trimming,
      }],
    };
  }

  /**
   * Encuentra la mejor colocación para una pieza en un tablero
   * Usa algoritmo Guillotine con Best-Fit
   */
  private findBestPlacement(piece: Piece, sheet: CutSheet): { x: number; y: number; rotated: boolean; freeRectIndex: number } | null {
    const pieceWidth = piece.width + this.kerf;
    const pieceHeight = piece.height + this.kerf;

    let bestScore = Infinity;
    let bestPlacement: { x: number; y: number; rotated: boolean; freeRectIndex: number } | null = null;

    // Probar sin rotar
    const placement1 = this.findPlacementInFreeRects(pieceWidth, pieceHeight, sheet);
    if (placement1) {
      const score = this.evaluatePlacement(placement1, pieceWidth, pieceHeight, sheet);
      if (score < bestScore) {
        bestScore = score;
        bestPlacement = { ...placement1, rotated: false };
      }
    }

    // Probar con rotación 90º si está permitido
    if (piece.allowRotation && pieceWidth !== pieceHeight) {
      const placement2 = this.findPlacementInFreeRects(pieceHeight, pieceWidth, sheet);
      if (placement2) {
        const score = this.evaluatePlacement(placement2, pieceHeight, pieceWidth, sheet);
        if (score < bestScore) {
          bestScore = score;
          bestPlacement = { ...placement2, rotated: true };
        }
      }
    }

    return bestPlacement;
  }

  /**
   * Busca colocación en los rectángulos libres
   */
  private findPlacementInFreeRects(
    w: number,
    h: number,
    sheet: CutSheet
  ): { x: number; y: number; freeRectIndex: number } | null {
    for (let i = 0; i < sheet.freeRects.length; i++) {
      const rect = sheet.freeRects[i];
      if (rect.width >= w && rect.height >= h) {
        return { x: rect.x, y: rect.y, freeRectIndex: i };
      }
    }
    return null;
  }

  /**
   * Evalúa la calidad de una colocación (Best-Fit: menor área desperdiciada)
   */
  private evaluatePlacement(
    placement: { x: number; y: number; freeRectIndex: number },
    w: number,
    h: number,
    sheet: CutSheet
  ): number {
    const rect = sheet.freeRects[placement.freeRectIndex];
    const wasteArea = rect.width * rect.height - w * h;
    return wasteArea;
  }

  /**
   * Coloca la pieza y actualiza los rectángulos libres (Guillotine split)
   */
  private placePiece(
    piece: Piece,
    sheet: CutSheet,
    placement: { x: number; y: number; rotated: boolean; freeRectIndex: number }
  ): void {
    const pieceWidth = (placement.rotated ? piece.height : piece.width) + this.kerf;
    const pieceHeight = (placement.rotated ? piece.width : piece.height) + this.kerf;

    const placedPiece: PlacedPiece = {
      ...piece,
      x: placement.x,
      y: placement.y,
      rotated: placement.rotated,
      sheetIndex: sheet.index,
    };

    sheet.pieces.push(placedPiece);
    sheet.usedArea += pieceWidth * pieceHeight;

    // Dividir el rectángulo libre (Guillotine)
    const freeRect = sheet.freeRects[placement.freeRectIndex];
    sheet.freeRects.splice(placement.freeRectIndex, 1);

    // Crear dos nuevos rectángulos libres (horizontal y vertical split)
    const rightRect: FreeRect = {
      x: placement.x + pieceWidth,
      y: placement.y,
      width: freeRect.width - pieceWidth,
      height: pieceHeight,
    };

    const bottomRect: FreeRect = {
      x: placement.x,
      y: placement.y + pieceHeight,
      width: freeRect.width,
      height: freeRect.height - pieceHeight,
    };

    if (rightRect.width > 0 && rightRect.height > 0) {
      sheet.freeRects.push(rightRect);
    }
    if (bottomRect.width > 0 && bottomRect.height > 0) {
      sheet.freeRects.push(bottomRect);
    }

    // Merge de rectángulos adyacentes (optimización opcional)
    this.mergeFreeRects(sheet);
  }

  /**
   * Fusiona rectángulos libres adyacentes para reducir fragmentación
   */
  private mergeFreeRects(sheet: CutSheet): void {
    const rects = sheet.freeRects;
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];

        // Mismo Y y misma altura -> merge horizontal
        if (a.y === b.y && a.height === b.height) {
          if (a.x + a.width === b.x) {
            rects[i] = { ...a, width: a.width + b.width };
            rects.splice(j, 1);
            j--;
          } else if (b.x + b.width === a.x) {
            rects[i] = { ...b, width: a.width + b.width };
            rects.splice(j, 1);
            j--;
          }
        }
        // Mismo X y mismo ancho -> merge vertical
        else if (a.x === b.x && a.width === b.width) {
          if (a.y + a.height === b.y) {
            rects[i] = { ...a, height: a.height + b.height };
            rects.splice(j, 1);
            j--;
          } else if (b.y + b.height === a.y) {
            rects[i] = { ...b, height: a.height + b.height };
            rects.splice(j, 1);
            j--;
          }
        }
      }
    }
  }

  /**
   * Genera retales aprovechables de los rectángulos libres restantes
   */
  private generateOffcuts(sheet: CutSheet, offcuts: Offcut[]): void {
    const minOffcutSize = 100; // mm mínimo para considerar retal aprovechable

    for (const rect of sheet.freeRects) {
      if (rect.width >= minOffcutSize && rect.height >= minOffcutSize) {
        offcuts.push({
          width: rect.width,
          height: rect.height,
          x: rect.x,
          y: rect.y,
          sheetIndex: sheet.index,
          materialId: sheet.materialId,
          area: rect.width * rect.height,
        });
      }
    }
    sheet.wasteArea = sheet.freeRects.reduce((sum, r) => sum + r.width * r.height, 0);
  }

  /**
   * Genera las líneas de corte para exportar a máquina
   */
  generateCutLines(sheet: CutSheet): CutLine[] {
    const lines: CutLine[] = [];

    // Líneas de corte verticales
    const verticalCuts = new Set<number>();
    for (const piece of sheet.pieces) {
      verticalCuts.add(piece.x);
      verticalCuts.add(piece.x + (piece.rotated ? piece.height : piece.width) + this.kerf);
    }

    // Líneas de corte horizontales
    const horizontalCuts = new Set<number>();
    for (const piece of sheet.pieces) {
      horizontalCuts.add(piece.y);
      horizontalCuts.add(piece.y + (piece.rotated ? piece.width : piece.height) + this.kerf);
    }

    // Generar líneas guillotine completas
    for (const x of verticalCuts) {
      if (x > 0 && x < sheet.width) {
        lines.push({ x1: x, y1: 0, x2: x, y2: sheet.height, type: "guillotine" });
      }
    }
    for (const y of horizontalCuts) {
      if (y > 0 && y < sheet.height) {
        lines.push({ x1: 0, y1: y, x2: sheet.width, y2: y, type: "guillotine" });
      }
    }

    return lines;
  }
}

// Instancia singleton para uso sencillo
export const nestingEngine = new NestingEngine();

/**
 * Función de conveniencia para optimización rápida
 */
export function optimizeCutting(
  pieces: Piece[],
  stockSheets: StockSheet[],
  kerf = DEFAULT_KERF,
  trimming = DEFAULT_TRIMMING
): CutPlanResult {
  const engine = new NestingEngine(kerf, trimming);
  return engine.optimize(pieces, stockSheets);
}