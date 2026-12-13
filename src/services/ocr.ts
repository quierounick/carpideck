// OCR Service - Carpideck
// Procesa albaranes de proveedor (imagen/PDF) → texto estructurado
// Usa Tesseract.js (local) o Azure Document Intelligence (cloud)

import { createWorker, PSM, OEM } from "tesseract.js";
import { DocumentAnalysisClient, AzureKeyCredential } from "@azure/ai-form-recognizer";
import { SupplierDeliveryNoteLine } from "@prisma/client";

// ============================================
// TIPOS
// ============================================

export interface OCRResult {
  text: string;
  confidence: number;
  lines: ParsedLine[];
  rawData: any;
}

export interface ParsedLine {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  reference?: string; // SKU o referencia proveedor
  confidence: number;
}

export interface OCRJobData {
  fileUrl: string;
  fileName: string;
  deliveryNoteId: string;
  organizationId: string;
}

// ============================================
// CONFIGURACIÓN AZURE DOCUMENT INTELLIGENCE
// ============================================

let azureClient: DocumentAnalysisClient | null = null;

function getAzureClient(): DocumentAnalysisClient | null {
  if (azureClient) return azureClient;

  const endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT;
  const key = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;

  if (!endpoint || !key) {
    console.log("[OCR] Azure no configurado, usando Tesseract local");
    return null;
  }

  try {
    azureClient = new DocumentAnalysisClient(endpoint, new AzureKeyCredential(key));
    console.log("[OCR] Azure Document Intelligence inicializado");
    return azureClient;
  } catch (error) {
    console.error("[OCR] Error inicializando Azure:", error);
    return null;
  }
}

// ============================================
// CONFIGURACIÓN TESSERACT
// ============================================

const TESSERACT_CONFIG = {
  lang: "spa", // español
  oem: OEM.LSTM_ONLY,
  psm: PSM.AUTO,
  // Parámetros para mejorar detección de tablas
  tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,€$%()/+-:",
};

let workerInstance: Awaited<ReturnType<typeof createWorker>> | null = null;

async function getWorker() {
  if (!workerInstance) {
    // Tesseract.js v5 API: createWorker(lang, oem, options)
    workerInstance = await createWorker(TESSERACT_CONFIG.lang, TESSERACT_CONFIG.oem, {
      logger: (m: any) => console.log("[TESSERACT]", m),
    });
    await workerInstance.setParameters({
      tessedit_pageseg_mode: TESSERACT_CONFIG.psm,
      tessedit_char_whitelist: TESSERACT_CONFIG.tessedit_char_whitelist,
    });
  }
  return workerInstance;
}

async function terminateWorker() {
  if (workerInstance) {
    await workerInstance.terminate();
    workerInstance = null;
  }
}

// ============================================
// EXTRACCIÓN DE TEXTO
// ============================================

async function extractTextWithAzure(
  fileBuffer: Buffer,
  mimeType: string
): Promise<{ text: string; confidence: number; rawData: any } | null> {
  const client = getAzureClient();
  if (!client) return null;

  try {
    console.log("[OCR] Procesando con Azure Document Intelligence...");
    const poller = await client.beginAnalyzeDocument("prebuilt-layout", fileBuffer, {
      // contentType is no longer in options for newer SDK versions
    });
    const result = await poller.pollUntilDone();

    // Extraer texto de todas las páginas
    const pagesText = result.pages?.map((page) =>
      page.lines?.map((line) => line.content).join("\n") || ""
    ).join("\n\n") || "";

    // Calcular confianza promedio (no disponible en nueva versión SDK)
    let totalConfidence = 0;
    let confidenceCount = 0;
    result.pages?.forEach((page) => {
      page.lines?.forEach((line: any) => {
        if (line.confidence !== undefined) {
          totalConfidence += line.confidence;
          confidenceCount++;
        }
      });
    });
    const avgConfidence = confidenceCount > 0 ? totalConfidence / confidenceCount : 1.0;

    return {
      text: pagesText,
      confidence: Math.round(avgConfidence * 100),
      rawData: result,
    };
  } catch (error) {
    console.error("[OCR] Error en Azure:", error);
    return null;
  }
}

export async function extractTextFromImage(
  imageBuffer: Buffer,
  mimeType: string
): Promise<{ text: string; confidence: number; rawData: any }> {
  // Intentar Azure primero
  const azureResult = await extractTextWithAzure(imageBuffer, mimeType);
  if (azureResult) return azureResult;

  // Fallback a Tesseract
  console.log("[OCR] Usando Tesseract.js local...");
  const worker = await getWorker();

  // Convertir buffer a formato que acepte Tesseract
  const { data } = await worker.recognize(imageBuffer);

  return {
    text: data.text,
    confidence: data.confidence,
    rawData: data,
  };
}

export async function extractTextFromPDF(
  pdfBuffer: Buffer
): Promise<{ text: string; confidence: number; rawData: any }> {
  // Intentar Azure primero
  const azureResult = await extractTextWithAzure(pdfBuffer, "application/pdf");
  if (azureResult) return azureResult;

  // Fallback a Tesseract
  console.log("[OCR] Usando Tesseract.js local para PDF...");
  const worker = await getWorker();

  try {
    const { data } = await worker.recognize(pdfBuffer);
    return {
      text: data.text,
      confidence: data.confidence,
      rawData: data,
    };
  } catch {
    return { text: "", confidence: 0, rawData: null };
  }
}

// ============================================
// PARSING DE LÍNEAS DE ALBARÁN
// ============================================

const LINE_PATTERNS = [
  // Patrón: CANT x DESCRIPCIÓN ... PRECIO TOTAL
  /(\d+[.,]?\d*)\s*[xX×]\s*(.+?)\s+([\d.,]+)\s*[€$]?\s*$/,
  // Patrón: DESCRIPCIÓN ... CANT ... PRECIO
  /(.+?)\s+(\d+[.,]?\d*)\s+([\d.,]+)\s*[€$]?\s*$/,
  // Patrón genérico con referencia: REF DESCRIPCIÓN CANT PRECIO
  /([A-Z0-9\-]{3,})\s+(.+?)\s+(\d+[.,]?\d*)\s+([\d.,]+)/,
];

const CURRENCY_PATTERN = /([\d.,]+)\s*[€$]/;
const QUANTITY_PATTERN = /(\d+[.,]?\d*)/;
const SKU_PATTERN = /\b([A-Z]{2,4}[-\d]{2,}[-\w]*)\b/g;

function parseNumber(str: string): number {
  return parseFloat(str.replace(/\./g, "").replace(",", ".")) || 0;
}

function normalizeText(text: string): string {
  return text
    .replace(/\r/g, "")
    .replace(/\t/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseDeliveryNoteLines(rawText: string): ParsedLine[] {
  const normalized = normalizeText(rawText);
  const lines = normalized.split("\n").map((l) => l.trim()).filter(Boolean);
  const parsed: ParsedLine[] = [];

  for (const line of lines) {
    // Saltar líneas que son claramente cabeceras/totales
    if (
      /^(albar[aá]n|delivery|note|fecha|date|proveedor|supplier|total|subtotal|iva|vat|base|imponible)/i.test(line)
    ) {
      continue;
    }

    let bestMatch: ParsedLine | null = null;
    let bestConfidence = 0;

    // Intentar patrones
    for (const pattern of LINE_PATTERNS) {
      const match = line.match(pattern);
      if (match) {
        const confidence = 0.7; // base
        let description = "";
        let quantity = 1;
        let unitPrice = 0;
        let total = 0;
        let reference = "";

        if (pattern === LINE_PATTERNS[0]) {
          // CANT x DESC ... PRECIO
          quantity = parseNumber(match[1]);
          description = match[2].trim();
          total = parseNumber(match[3]);
          unitPrice = quantity > 0 ? total / quantity : 0;
        } else if (pattern === LINE_PATTERNS[1]) {
          // DESC ... CANT PRECIO
          description = match[1].trim();
          quantity = parseNumber(match[2]);
          total = parseNumber(match[3]);
          unitPrice = quantity > 0 ? total / quantity : 0;
        } else if (pattern === LINE_PATTERNS[2]) {
          // REF DESC CANT PRECIO
          reference = match[1];
          description = match[2].trim();
          quantity = parseNumber(match[3]);
          unitPrice = parseNumber(match[4]);
          total = quantity * unitPrice;
        }

        // Buscar SKU/referencia en la descripción si no la tenemos
        if (!reference) {
          const skuMatches = description.match(SKU_PATTERN);
          if (skuMatches) reference = skuMatches[0];
        }

        if (description && quantity > 0) {
          bestMatch = {
            description: description.substring(0, 200),
            quantity,
            unit: "UD",
            unitPrice: Math.round(unitPrice * 100) / 100,
            total: Math.round(total * 100) / 100,
            reference,
            confidence,
          };
          bestConfidence = confidence;
        }
      }
    }

    // Heurística adicional: líneas con números al final
    if (!bestMatch && /[\d.,]+\s*[€$]?\s*$/.test(line)) {
      const parts = line.split(/\s+/);
      const lastNumIdx = parts.findLastIndex((p) => /^[\d.,]+$/.test(p.replace(/[€$]/, "")));
      if (lastNumIdx > 0) {
        const total = parseNumber(parts[lastNumIdx].replace(/[€$]/, ""));
        const qtyIdx = parts.findIndex((p, i) => i < lastNumIdx && /^[\d.,]+$/.test(p));
        if (qtyIdx > 0) {
          const quantity = parseNumber(parts[qtyIdx]);
          const description = parts.slice(0, qtyIdx).join(" ");
          const unitPrice = quantity > 0 ? total / quantity : 0;

          bestMatch = {
            description: description.substring(0, 200),
            quantity,
            unit: "UD",
            unitPrice: Math.round(unitPrice * 100) / 100,
            total,
            confidence: 0.5,
          };
        }
      }
    }

    if (bestMatch) {
      parsed.push(bestMatch);
    }
  }

  return parsed;
}

// ============================================
// FUNCIÓN PRINCIPAL: PROCESAR ALBARÁN
// ============================================

export async function processDeliveryNoteOCR(
  fileBuffer: Buffer,
  mimeType: string
): Promise<OCRResult> {
  let text = "";
  let confidence = 0;
  let rawData: any = null;

  if (mimeType.startsWith("image/")) {
    const result = await extractTextFromImage(fileBuffer, mimeType);
    text = result.text;
    confidence = result.confidence;
    rawData = result.rawData;
  } else if (mimeType === "application/pdf") {
    const result = await extractTextFromPDF(fileBuffer);
    text = result.text;
    confidence = result.confidence;
    rawData = result.rawData;
  } else {
    throw new Error(`Tipo de archivo no soportado: ${mimeType}`);
  }

  const lines = parseDeliveryNoteLines(text);
  const avgLineConfidence = lines.length > 0
    ? lines.reduce((sum, l) => sum + l.confidence, 0) / lines.length
    : 0;

  return {
    text,
    confidence: Math.round((confidence + avgLineConfidence * 100) / 2),
    lines,
    rawData,
  };
}

// ============================================
// WORKER BULLMQ (para procesar en background)
// ============================================

import { Queue, Worker, Job } from "bullmq";
import { prisma } from "@/lib/prisma";
import { uploadToS3 } from "@/services/storage"; // TODO: implementar

let ocrQueue: Queue | null = null;

export function getOCRQueue(): Queue {
  if (!ocrQueue) {
    const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
    const url = new URL(redisUrl);
    ocrQueue = new Queue("ocr-processing", {
      connection: { host: url.hostname, port: parseInt(url.port || "6379") },
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    });
  }
  return ocrQueue;
}

export async function addOCRJob(data: OCRJobData): Promise<string> {
  const queue = getOCRQueue();
  const job = await queue.add("process-delivery-note", data);
  return job.id!;
}

// Worker function (ejecutar en proceso separado o mismo si pocos jobs)
export function startOCRWorker() {
  const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
  const url = new URL(redisUrl);
  const worker = new Worker(
    "ocr-processing",
    async (job: Job<OCRJobData>) => {
      const { fileUrl, deliveryNoteId, organizationId } = job.data;

      try {
        // 1. Descargar archivo
        const response = await fetch(fileUrl);
        if (!response.ok) throw new Error("No se pudo descargar el archivo");
        const buffer = Buffer.from(await response.arrayBuffer());
        const mimeType = response.headers.get("content-type") || "application/octet-stream";

        // 2. Procesar OCR
        const result = await processDeliveryNoteOCR(buffer, mimeType);

        // 3. Actualizar BD con resultado
        await prisma.supplierDeliveryNote.update({
          where: { id: deliveryNoteId },
          data: {
            ocrText: result.text,
            ocrConfidence: result.confidence,
            status: result.confidence > 70 ? "VALIDADO" : "PENDIENTE",
          },
        });

        // 4. Crear líneas pre-rellenadas para validación
        if (result.lines.length > 0) {
          await prisma.supplierDeliveryNoteLine.createMany({
            data: result.lines.map((line) => ({
              deliveryNoteId,
              materialId: "", // Se rellenará en validación
              supplierDescription: line.description,
              quantity: line.quantity,
              costPrice: line.unitPrice,
            })),
          });
        }

        return { success: true, linesFound: result.lines.length, confidence: result.confidence };
      } catch (error) {
        console.error("[OCR Worker] Error:", error);
        await prisma.supplierDeliveryNote.update({
          where: { id: deliveryNoteId },
          data: { status: "PENDIENTE", ocrText: `ERROR: ${error instanceof Error ? error.message : "Unknown"}` },
        });
        throw error;
      }
    },
    {
      connection: { host: url.hostname, port: parseInt(url.port || "6379") },
      concurrency: 2,
    }
  );

  worker.on("failed", (job, err) => {
    console.error(`[OCR Worker] Job ${job?.id} failed:`, err);
  });

  return worker;
}

// Cleanup
export async function shutdownOCR() {
  await terminateWorker();
  if (ocrQueue) await ocrQueue.close();
}