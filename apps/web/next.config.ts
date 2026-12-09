import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // El paquete compartido se publica como TypeScript sin compilar.
  transpilePackages: ["@kasa/compartido"],
  // Enlace de invitación /i/CÓDIGO (ADR-004): lleva a unirme con el código escrito.
  async redirects() {
    return [{ source: "/i/:codigo", destination: "/unirme?codigo=:codigo", permanent: false }];
  },
};

export default nextConfig;
