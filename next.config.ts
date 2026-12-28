import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["@prisma/client", "@betalyx/facturacion-ec"],
  experimental: {
    serverActions: {
      // Permite subir certificados .p12 y varios XML/CSV (hasta 2 MB cada uno).
      bodySizeLimit: "12mb",
    },
  },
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
