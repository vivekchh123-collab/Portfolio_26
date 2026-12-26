import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

// Exact hosts this app talks to, read from your own env so nothing is hard-coded.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseHost = supabaseUrl ? new URL(supabaseUrl).host : "";

/**
 * Content-Security-Policy.
 * - 'unsafe-inline' for scripts/styles is required by Next.js inline bootstrap
 *   scripts and Tailwind/styled-jsx unless you adopt per-request nonces.
 * - Clerk needs its frontend API host, Cloudflare Turnstile and img.clerk.com.
 *   If you move to a Clerk PRODUCTION instance, add your custom Clerk domain
 *   (e.g. https://clerk.yourdomain.com) to script-src / connect-src.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} https://*.clerk.accounts.dev https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  `connect-src 'self' https://*.clerk.accounts.dev https://clerk-telemetry.com ${supabaseHost ? `https://${supabaseHost}` : ""}`.trim(),
  "frame-src https://challenges.cloudflare.com https://*.clerk.accounts.dev",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const nextConfig: NextConfig = {
  devIndicators: false,
  poweredByHeader: false, // don't advertise "X-Powered-By: Next.js"
  productionBrowserSourceMaps: false, // never ship source maps to visitors
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // API responses must never be cached or framed.
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;
