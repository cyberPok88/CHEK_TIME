import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // El indicador de desarrollo (la «N» de Next) se pintaba encima del panel de
  // marca en /login y ensuciaba las capturas para presentar. Solo aplica a dev:
  // en producción no existe.
  devIndicators: false,
};

export default nextConfig;
