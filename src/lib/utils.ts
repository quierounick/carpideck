import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency = "EUR"): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(num: number, decimals = 2): string {
  return new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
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