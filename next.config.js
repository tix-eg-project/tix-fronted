/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // الصور مش بتتعالج على سيرفر Next.js (كانت بتعمل 504 بسبب جدار الحماية).
    // بدل كده lib/imageLoader.ts بيطلب نسخة مصغّرة WebP من wsrv.nl بمقاس الشاشة.
    loader: 'custom',
    loaderFile: './lib/imageLoader.ts',
    remotePatterns: [
      { protocol: 'https', hostname: 'admin.tix-eg.com' },
      { protocol: 'https', hostname: 'api.tix-eg.com' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'storage.googleapis.com' },
      { protocol: 'https', hostname: 'cdn.tix-eg.com' },
      { protocol: 'https', hostname: 'pub-32909f1941b742cb894c3dc926baf64d.r2.dev' },
    ],
    formats: ['image/avif', 'image/webp'],
  },

  async headers() {
    return [
      // صور وملفات public الثابتة: كاش أسبوع بدل max-age=0
      {
        source: '/:file(logo\\.png|logo\\.svg|og\\.png|pl1\\.jpg|pl2\\.jpg|placeholder\\.svg|manifest\\.json)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }],
      },
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
        ],
      },
    ]
  },

  async redirects() {
    return [
      // www والدومين الأساسي كانوا نسختين من نفس الموقع عند جوجل
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.tix-eg.com' }],
        destination: 'https://tix-eg.com/:path*',
        permanent: true,
      },
      // الصفحتين اتقفلوا
      { source: '/about', destination: '/', permanent: true },
      { source: '/contact', destination: '/', permanent: true },
      {
        source: '/home',
        destination: '/',
        permanent: true,
      },
    ]
  },

  // العنوان والوصف في أول الصفحة لكل الزوار، مش لجوجل بس: زواحف الذكاء الاصطناعي
  // وأدوات الفحص مابتستناش الجزء اللي بيوصل بعد كده.
  htmlLimitedBots: /.*/,

  compress: true,
  output: 'standalone',

  // Local dev only: NEXT_PUBLIC_API_URL in .env.local points at this same
  // origin so the browser's /api/* calls go through this proxy instead of
  // hitting admin.tix-eg.com directly (which blocks localhost via CORS).
  // `fallback` so it only kicks in once no real route (e.g. /api/product-slug)
  // has matched — production doesn't call relative /api paths, so this never
  // fires there.
  async rewrites() {
    if (process.env.NODE_ENV === 'production') return []
    return {
      fallback: [
        { source: '/api/:path*', destination: 'https://admin.tix-eg.com/api/:path*' },
      ],
    }
  },
}

export default nextConfig;
