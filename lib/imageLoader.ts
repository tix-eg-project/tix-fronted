// بيصغّر صور المنتجات والبانرات ويحوّلها WebP بالمقاس اللي الشاشة محتاجاه بس،
// عن طريق خدمة wsrv.nl المجانية (مبنية على Cloudflare). مثال: البانر 688KB -> ~10KB على الموبايل.
// الصور اللي في public (زي /pl1.jpg) بتفضل زي ما هي.
// لو الخدمة وقعت، فيه سكريبت في app/layout.tsx بيرجّع الصورة الأصلية تلقائيًا.
export default function imageLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}) {
  if (!/^https?:\/\//i.test(src) || /\.svg(\?|$)/i.test(src)) {
    return src.includes("?") ? src : `${src}?w=${width}`;
  }
  return `https://wsrv.nl/?url=${encodeURIComponent(src)}&w=${width}&q=${quality || 75}&output=webp&we`;
}
