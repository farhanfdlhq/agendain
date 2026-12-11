import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// unsafe-eval hanya diperlukan oleh tooling dev (React Refresh / webpack).
// Di production dihapus agar permukaan XSS lebih kecil. unsafe-inline pada
// script tetap dipertahankan karena bootstrap inline Next.js membutuhkannya
// (beralih ke nonce butuh refactor besar dan berisiko regresi).
//
// static.cloudflareinsights.com: beacon Web Analytics yang DISUNTIK otomatis
// oleh Cloudflare di edge. Tanpa izin ini, script-nya diblokir CSP → memunculkan
// error di console (menurunkan skor Lighthouse "Best Practices"). Beacon-nya
// mengirim data ke cloudflareinsights.com (lihat connect-src).
const scriptSrc = isDev
  ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://static.cloudflareinsights.com"
  : "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com";

const csp = [
  "default-src 'self'",
  scriptSrc,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://images.unsplash.com https://res.cloudinary.com",
  "font-src 'self' data:",
  "connect-src 'self' https://cloudflareinsights.com",
  "frame-src 'self' https://www.youtube.com https://www.instagram.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Pratinjau PDF lampiran Task Tracker: dimuat dari node_modules apa adanya (worker & binary native).
  serverExternalPackages: ["pdfjs-dist", "@napi-rs/canvas"],
  images: {
    // WebP SAJA (23 Nov 2026). Dulu AVIF + WebP dipilih per header Accept, tetapi
    // Cloudflare (paket Free) tidak memisah cache per Accept: bila /_next/image
    // di-cache, versi AVIF bisa terkirim ke browser yang tidak mendukungnya.
    // Satu format = aman di-cache di Cloudflare (Cache Rule /_next/image), dan
    // gambar hero (LCP) tidak lagi diambil dari server Mumbai tiap kunjungan.
    // WebP sedikit lebih besar dari AVIF, jauh lebih kecil dari jeda origin.
    formats: ["image/webp"],
    // Next 16 hanya melayani quality yang terdaftar; default-nya [75]. Hero
    // beranda memakai quality={85} (gambar full-bleed, 75 masih terlihat
    // lunak), jadi 85 harus disebut di sini — kalau tidak, Next menolaknya
    // dan hanya menulis peringatan di log.
    qualities: [75, 85],
    minimumCacheTTL: 2592000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'Content-Security-Policy', value: csp },
        ],
      },
      // Aset statis di /public tanpa hash di nama file: default Next me-served
      // dengan cache pendek, dan Cloudflare (yang menghormati Cache-Control
      // origin) ikut memakai TTL pendek → PageSpeed "Gunakan durasi cache yang
      // efisien". Bendera bahasa praktis tidak pernah berubah → cache setahun.
      {
        source: '/flags/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      // Media unggahan CMS (mis. logo): boleh di-cache lama untuk pengunjung
      // berulang, tapi stale-while-revalidate menjaga agar penggantian gambar
      // (nama file sama) tetap menyegar tanpa memaksa pengunjung menunggu.
      {
        source: '/uploads/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      // Ikon/favicon dan gambar bawaan di akar /public. Tanpa ini Cloudflare
      // mengecek ulang ke VPS (Mumbai) di setiap permintaan (REVALIDATED,
      // ±100 ms lebih lambat dari HIT edge). Nama file tetap bisa diganti
      // isinya, jadi sehari + stale-while-revalidate, bukan immutable.
      // Pola akar hanya satu segmen berekstensi gambar: /_next/*, /og, dan
      // route /favicon.ico (redirect dinamis, tanpa file) tidak ikut kena.
      {
        source: '/icons/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      {
        source: '/:file([^/]+\\.(?:webp|png|jpe?g|svg))',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
    ]
  },
};

export default nextConfig;
