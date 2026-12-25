import type { Metadata } from 'next'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { permanentRedirect, notFound } from 'next/navigation'
// Note: slug redirect is handled client-side in ProductDetailClient
import ProductDetailClient from '../[id]/ProductDetailClient'
import { normalizeFaqs, plainText } from '../[id]/faq'
import { t, generateSlug } from '@/utils/helpers'
import { getCatalog, trail } from '@/lib/catalog'
import { hasNonReturnable } from '@/lib/catalogPath'
import { breadcrumbLd, clip, fitDescription, jsonLd, pageMeta } from '@/lib/seo'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://admin.tix-eg.com'
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://tix-eg.com'

type Props = { params: Promise<{ params: string[] }> }

function stripHtml(value: unknown, lang: 'ar' | 'en' = 'ar'): string {
  if (!value) return ''
  const str = typeof value === 'object'
    ? (lang === 'en' ? (value as any).en || (value as any).ar : (value as any).ar || (value as any).en) || ''
    : String(value)
  return str.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

// cache(): generateMetadata and the page share one fetch instead of two.
const getProduct = cache(async (id: string, lang: string) => {
  try {
    // السعر في الصفحة اللي جوجل بيقراها لازم يكون الحالي: كاش Next وكاش سيرفر
    // لوحة التحكم كانوا بيرجّعوا النسخة القديمة لأول زائر. الرقم بيتغير كل دقيقة.
    const minute = Math.floor(Date.now() / 60_000)
    const res = await fetch(`${API_URL}/api/products/${id}?t=${minute}`, {
      headers: { 'Accept-Language': lang, lang, Accept: 'application/json' },
      cache: 'no-store',
    })
    if (res.status === 404) return 'missing'
    if (!res.ok) return null
    const data = await res.json()
    return data.data ?? null
  } catch {
    return null
  }
})

// أقسام المنتج بروابطها. الـ API بيرجع أسماء القسم الرئيسي والفرعي، فبنطابق بالاسم.
async function productCrumbs(product: any, lang: 'ar' | 'en') {
  const catalog = await getCatalog(lang)
  if (!catalog) return []
  const same = (a: unknown, b: string) => t(a, lang).trim() === b.trim()
  const leaf = catalog.subsubcategory.get(String(product.subsubcategories?.[0]?.id))
  const category = [...catalog.category.values()].find((c) => same(product.category, c.name))
  const node = leaf ?? category?.children.find((s) => same(product.subcategory, s.name)) ?? category
  return node ? trail(node).map(({ name, path }) => ({ name, path })) : []
}

// Product structured data: tells Google which image, price and name belong to this page.
function productJsonLd(product: any, id: string, lang: 'ar' | 'en', returnable: boolean) {
  const name = t(product.name, lang)
  const slug = generateSlug(name)
  const url = slug ? `${SITE_URL}/product/${id}/${slug}` : `${SITE_URL}/product/${id}`
  const variant = product.variant_items?.[0]
  const images = [...(variant?.images ?? []), ...(product.images ?? [])]
    .filter((img: unknown) => typeof img === 'string' && img)
  const brand = t(product.brand?.name ?? product.brand, lang)
  const price = variant?.price_after || product.price_after || product.price
  const stock = variant?.quantity ?? product.quantity
  const inStock = product.in_stock !== false && stock !== 0
  const ratingCount = product.reviews?.count ?? 0

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description: stripHtml(product.long_description || product.short_description || name, lang).substring(0, 5000),
    sku: String(product.id ?? id),
    url,
    ...(images.length > 0 ? { image: Array.from(new Set(images)) } : {}),
    ...(brand ? { brand: { '@type': 'Brand', name: brand } } : {}),
    ...(product.points_price == null && price ? {
      offers: {
        '@type': 'Offer',
        url,
        price,
        priceCurrency: 'EGP',
        availability: `https://schema.org/${inStock ? 'InStock' : 'OutOfStock'}`,
        ...(product.vendor?.store_name ? {
          seller: { '@type': 'Organization', name: t(product.vendor.store_name, lang) },
        } : {}),
        // نفس المكتوب في سياسة الموقع: توصيل 1-3 أيام، وإرجاع خلال 14 يوم
        shippingDetails: {
          '@type': 'OfferShippingDetails',
          shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'EG' },
          deliveryTime: {
            '@type': 'ShippingDeliveryTime',
            handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 1, unitCode: 'DAY' },
            transitTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 2, unitCode: 'DAY' },
          },
        },
        hasMerchantReturnPolicy: !returnable ? {
          '@type': 'MerchantReturnPolicy',
          applicableCountry: 'EG',
          returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
        } : {
          '@type': 'MerchantReturnPolicy',
          applicableCountry: 'EG',
          returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
          merchantReturnDays: 14,
          returnMethod: 'https://schema.org/ReturnByMail',
          merchantReturnLink: `${SITE_URL}/return-policy`,
        },
      },
    } : {}),
    ...(ratingCount > 0 && product.reviews?.average_rating ? {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: product.reviews.average_rating,
        reviewCount: ratingCount,
      },
    } : {}),
  }
}

// Supported formats:
//   /product/79              → id=79, slug=null
//   /product/79/slug-name   → id=79, slug=slug-name  ✓ canonical
//   /product/slug-name/79   → old format → redirect to /product/79/slug-name
function parseParams(parts: string[]): { id: string; slug: string | null; shouldRedirect?: string } | null {
  if (parts.length === 1) {
    if (/^\d+$/.test(parts[0])) return { id: parts[0], slug: null }
    return null
  }
  if (parts.length === 2) {
    const [a, b] = parts
    if (/^\d+$/.test(a) && !/^\d+$/.test(b)) return { id: a, slug: b }           // id/slug ✓ canonical
    if (/^\d+$/.test(b) && !/^\d+$/.test(a)) return { id: b, slug: a, shouldRedirect: `/product/${b}/${a}` } // slug/id → redirect
  }
  return null
}

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { params: parts } = await params
  const parsed = parseParams(parts)
  if (!parsed) notFound()

  const cookieStore = await cookies()
  const lang = cookieStore.get('lang')?.value === 'en' ? 'en' : 'ar'

  const product = await getProduct(parsed.id, lang)
  if (product === 'missing') notFound()
  if (!product) return { title: 'منتج' }

  // عنوان نتيجة البحث: اسم المنتج، واسم الموقع لو لسه فيه مكان
  const name = t(product.meta_title, lang) || t(product.name, lang)
  const title = `${name} | تيكس`.length <= 60 ? `${name} | تيكس` : clip(name, 65)
  const description = fitDescription(
    t(product.meta_description, lang) ||
      stripHtml(product.short_description || product.long_description || product.name || '', lang),
    lang === 'en'
      ? ['Delivery across Egypt in 1-3 days.', 'Cash on delivery.']
      : ['توصيل لكل محافظات مصر خلال 1-3 أيام.', 'الدفع عند الاستلام.'],
  )

  const slug = generateSlug(t(product.name, lang)) || parsed.slug || ''
  const keywords: string[] | undefined = Array.isArray(product.keywords)
    ? product.keywords
    : typeof product.keywords === 'string' && product.keywords.trim()
      ? product.keywords.split(',').map((k: string) => k.trim()).filter(Boolean)
      : undefined

  return {
    ...pageMeta({
      title,
      description,
      path: slug ? `/product/${parsed.id}/${slug}` : `/product/${parsed.id}`,
      image: product.images?.[0],
    }),
    keywords,
  }
}

export default async function ProductPage({ params }: Props) {
  const { params: parts } = await params
  const parsed = parseParams(parts)
  if (!parsed) notFound()

  // /product/old-slug/79 → /product/79/new-slug
  if (parsed.shouldRedirect) {
    permanentRedirect(parsed.shouldRedirect)
  }

  const cookieStore = await cookies()
  const lang = cookieStore.get('lang')?.value === 'en' ? 'en' : 'ar'
  const product = await getProduct(parsed.id, lang)
  if (product === 'missing') notFound()
  const crumbs = product ? await productCrumbs(product, lang) : []

  // الوصف والأسئلة بيتبعتوا مع الصفحة نفسها علشان جوجل والذكاء الاصطناعي يقروهم
  const rawFaqs = (p: any) => (Array.isArray(p?.qas) && p.qas.length > 0 ? p.qas : p?.faqs)
  let faqs = product ? normalizeFaqs(rawFaqs(product), lang) : []
  // الأسئلة متسجلة في الخانة العربي بس، فالـ API بيرجعها فاضية بالإنجليزي:
  // بناخدها من النسخة العربي ونختار منها الإنجليزي.
  if (product && faqs.length === 0 && lang === 'en') {
    faqs = normalizeFaqs(rawFaqs(await getProduct(parsed.id, 'ar')), 'en')
  }
  const faqJsonLd = faqs.length > 0 ? {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: plainText(f.q),
      acceptedAnswer: { '@type': 'Answer', text: plainText(f.a) },
    })),
  } : null

  return (
    <>
      {product && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd(productJsonLd(
              product,
              parsed.id,
              lang,
              product.is_returnable !== false && !hasNonReturnable(crumbs.map((c) => c.path)),
            )),
          }}
        />
      )}
      {crumbs.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd(breadcrumbLd([
              { name: lang === 'en' ? 'Home' : 'الرئيسية', path: '/' },
              ...crumbs,
              { name: t(product.name, lang), path: `/product/${parsed.id}/${generateSlug(t(product.name))}` },
            ])),
          }}
        />
      )}
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(faqJsonLd) }}
        />
      )}
      <ProductDetailClient
        key={parsed.id}
        productId={parsed.id}
        initialProduct={product ?? undefined}
        serverFaqs={faqs}
        crumbs={crumbs}
      />
    </>
  )
}
