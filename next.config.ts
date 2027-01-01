import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [
      // Manter igual a isKnownCardImage, em src/integrations/card-images.ts.
      new URL("https://assets.tcgdex.net/pt/**"),
      new URL("https://assets.tcgdex.net/en/**"),
      new URL("https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/**"),
      new URL("https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/**"),
    ],
  },
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
};

export default nextConfig;
