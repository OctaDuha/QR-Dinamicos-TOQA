import type { MetadataRoute } from "next";

/**
 * Lo que leen los celulares para instalar el panel como una app, sin pasar
 * por el Play Store ni el App Store: Chrome ofrece "Instalar app" y Safari
 * "Agregar a inicio". Queda con el logo de TOQA, a pantalla completa y abre
 * directo en el panel (si no hay sesión, el panel manda al login).
 *
 * No hay service worker a propósito: no hace falta para instalarla, y uno
 * que guardara páginas podría llegar a servir una respuesta vieja.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TOQA · Panel",
    short_name: "TOQA",
    description: "Panel de QR dinámicos de TOQA: placas, clientes y estadísticas.",
    id: "/dashboard",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0e1322",
    theme_color: "#223f84",
    lang: "es-AR",
    icons: [
      { src: "/iconos/toqa-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/iconos/toqa-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/iconos/toqa-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
