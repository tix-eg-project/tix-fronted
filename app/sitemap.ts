import { MetadataRoute } from 'next'
import slugMapJson from '@/lib/product-slug-map.json'
import catalogMap from '@/lib/catalog-map.json'
import { getAllProducts } from '@/lib/productFeed'

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://tix-eg.com'
const slugMap = slugMapJson as Record<string, string>
const MIN_BRAND_PRODUCTS = 5

// المنتجات بتتجاب من الـ API كل ساعة، فالمنتج الجديد يدخل الخريطة من غير نشر.
// لو الـ API وقع، بنرجع لقايمة المنتجات اللي اتعملت وقت النشر.
export const revalidate = 3600

// مفيش lastModified: الـ API مابيرجعش تاريخ آخر تعديل، وتاريخ البناء بيضلل جوجل.
const staticPages: MetadataRoute.Sitemap = [
  { url: BASE_URL,                    changeFrequency: 'daily',   priority: 1.0 },
  { url: `${BASE_URL}/products`,      changeFrequency: 'daily',   priority: 0.9 },
  { url: `${BASE_URL}/offers`,        changeFrequency: 'daily',   priority: 0.8 },
  { url: `${BASE_URL}/competition`,   changeFrequency: 'weekly',  priority: 0.4 },
  { url: `${BASE_URL}/return-policy`, changeFrequency: 'yearly',  priority: 0.3 },
  { url: `${BASE_URL}/terms`,         changeFrequency: 'yearly',  priority: 0.3 },
  { url: `${BASE_URL}/privacy`,       changeFrequency: 'yearly',  priority: 0.3 },
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // الأقسام اللي فيها منتجات بس
  const sections = (['category', 'subcategory', 'subsubcategory'] as const).flatMap((kind, depth) =>
    Object.entries(catalogMap.slugs[kind] as Record<string, string>)
      .filter(([id]) => (catalogMap.counts[kind] as Record<string, number>)[id] > 0)
      .map(([id, slug]) => ({
        url: `${BASE_URL}/${kind}/${id}/${slug}`,
        changeFrequency: 'daily' as const,
        priority: 0.9 - depth * 0.1,
      })),
  )
  const brands = Object.entries(catalogMap.counts.brand as Record<string, number>)
    .filter(([, count]) => count >= MIN_BRAND_PRODUCTS)
    .map(([id]) => ({ url: `${BASE_URL}/brand/${id}`, changeFrequency: 'weekly' as const, priority: 0.6 }))
  const live = await getAllProducts()
  const products = live ? live.map((p) => [p.id, p.slug] as const) : Object.entries(slugMap)
  const productPages = products.map(([id, slug]) => ({
    url: `${BASE_URL}/product/${id}/${slug}`,
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }))

  return [...staticPages, ...sections, ...brands, ...productPages]
}
