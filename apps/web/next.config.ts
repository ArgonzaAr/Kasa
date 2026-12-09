import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // El paquete compartido se publica como TypeScript sin compilar.
  transpilePackages: ["@kasa/compartido"],
};

export default nextConfig;
