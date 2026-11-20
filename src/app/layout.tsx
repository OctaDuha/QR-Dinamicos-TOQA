import type { Metadata, Viewport } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "TOQA · QR dinámicos",
  description: "Panel de QR dinámicos y estadísticas de escaneo.",
  robots: { index: false, follow: false },
  // Instalada en el celular (iPhone), se abre a pantalla completa con este nombre.
  appleWebApp: { capable: true, title: "TOQA", statusBarStyle: "default" },
};

/** El color de la barra de arriba del celular cuando el panel está instalado como app. */
export const viewport: Viewport = {
  themeColor: "#223f84",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
