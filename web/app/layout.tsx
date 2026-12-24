import type { Metadata, Viewport } from "next";
import { Archivo, Inter } from "next/font/google";
import "./styles/design-system.css";
import "./styles/fonts.css";
import { DialogHost } from "@/components/ui/dialogs";
import { Toaster } from "@/components/ui/toast";

// Archivo's width axis gives the condensed and expanded display headings
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: { default: "FoodShare Nairobi", template: "%s - FoodShare" },
  description: "Connecting food donors with charities in Nairobi. Fighting hunger, one meal at a time.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${inter.variable}`}>
      <body>
        {children}
        <Toaster />
        <DialogHost />
      </body>
    </html>
  );
}
