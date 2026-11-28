import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Erzeugt .next/standalone: ein schlankes Paket für das Docker-Image.
  output: "standalone",
  // PDFium (WASM) für die Zertifikat-Vorschau lädt seine .wasm-Datei zur Laufzeit
  // neben dem eigenen Modul; gebündelt fände es sie nicht.
  serverExternalPackages: ["@pdfme/converter", "clawpdf"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
