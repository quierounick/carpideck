import type { Metadata, Viewport } from "next";
import { Inter, Manrope, Lora } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Carpideck | Gestión y corte 2D para carpinterías",
  description: "Software SaaS para carpinterías de madera: presupuestos, proyectos, nesting 2D, stock y facturación. Todo en uno.",
};

export const viewport: Viewport = {
  themeColor: "#5B4636",
};

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-lora",
  display: "swap",
});

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${manrope.variable} ${lora.variable} font-sans antialiased bg-background text-foreground`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}