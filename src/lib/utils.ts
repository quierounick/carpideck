import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number | null | undefined, currency = "EUR"): string {
  // Sin importe (p. ej. coste filtrado para el taller) no se pinta "NaN €".
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return "—";
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount));
}

export function formatNumber(num: number | null | undefined, decimals = 2): string {
  if (num === null || num === undefined || Number.isNaN(Number(num))) return "—";
  return new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(num));
}

/**
 * Número de factura para mostrar: el número guardado ya lleva el prefijo
 * de serie ("A-000001"), así que no se antepone otra vez ("A-A-000001").
 */
export function formatInvoiceNumber(series: string | null | undefined, number: string): string {
  if (!series) return number;
  return number.startsWith(`${series}-`) || number.startsWith(series) ? number : `${series}-${number}`;
}

export function formatDate(date: Date | string, options?: Intl.DateTimeFormatOptions): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...options,
  });
}

export function formatDateTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function generateQuoteNumber(year: number, sequence: number): string {
  return `PRES-${year}-${String(sequence).padStart(4, "0")}`;
}

export function generateProjectNumber(year: number, sequence: number): string {
  return `PROY-${year}-${String(sequence).padStart(4, "0")}`;
}

export function generateDeliveryNoteNumber(year: number, sequence: number): string {
  return `ALB-${year}-${String(sequence).padStart(4, "0")}`;
}

export function generateInvoiceNumber(year: number, sequence: number): string {
  return `FAC-${year}-${String(sequence).padStart(4, "0")}`;
}

export function generatePurchaseOrderNumber(year: number, sequence: number): string {
  return `PED-${year}-${String(sequence).padStart(4, "0")}`;
}

export function generateSupplierDeliveryNoteNumber(year: number, sequence: number): string {
  return `ALB-PROV-${year}-${String(sequence).padStart(4, "0")}`;
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function calculateMargin(salePrice: number, costPrice: number): number {
  if (salePrice <= 0) return 0;
  return ((salePrice - costPrice) / salePrice) * 100;
}

export function calculateTotal(price: number, quantity: number): number {
  return price * quantity;
}