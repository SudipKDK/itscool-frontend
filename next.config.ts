import type { NextConfig } from "next";

// The browser only ever talks to this origin; /api/v1/* is proxied to the backend so the
// httpOnly refresh cookie stays first-party and no CORS is needed. The rewrite adds no X-Forwarded-For
// and passes a client-sent one through, so the client IP must come from a proxy in front (README).
const API_URL = process.env.API_URL ?? "http://localhost:5005";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  output: "standalone", // self-contained server for the Docker image
  experimental: {
    // Proxied bodies are buffered up to this size. Kept above the API's 10 MB upload limit so the
    // API, not a truncated proxy request, decides and can answer with its proper "too large" error.
    proxyClientMaxBodySize: "12mb",
  },

  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${API_URL}/api/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
