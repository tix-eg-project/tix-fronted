import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { permanentRedirect, notFound } from 'next/navigation'
// Note: slug redirect is handled client-side in ProductDetailClient
import ProductDetailClient from '../[id]/ProductDetailClient'
import { t, generateSlug } from '@/utils/helpers'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://admin.tix-eg.com'
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://tix-eg.com'

type Props = { params: Promise<{ params: string[] }> }

function stripHtml(value: unknown, lang: 'ar' | 'en' = 'ar'): string {
  if (!value) return ''
  const str = typeof value === 'object'import type { Metadata } from 'next'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { permanentRedirect, notFound } from 'next/navigation'
// Note: slug redirect is handled client-side in ProductDetailClient
import ProductDetailClient from '../[id]/ProductDetailClient'
import { t, generateSlug } from '@/utils/helpers'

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

// cache(): generateMetadata and the page share one request.
const getProduct = cache(async (id: string, lang: string) => {
  try {
    const res = await fetch(`${API_URL}/api/products/${id}`, {
      headers: { 'Accept-Language': lang, lang, Accept: 'application/json' },
      next: { revalidate: 60 },
    })
    if (!res.ok) return null
    const data = await res.json()
    return data.data ?? null
  } catch {
    return null
  }
})

// Product structured data: tells Google which image, price and name belong to this page.
function productJsonLd(product: any, id: string, lang: 'ar' | 'en') {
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
    // Points-only products have no money price, so no offer.
    ...(product.points_price == null && price && {
      offers: {
        '@type': 'Offer',
        url,
        price,
        priceCurrency: 'EGP',
        availability: `https://schema.org/${inStock ? 'InStock' : 'OutOfStock'}`,
        ...(product.vendor?.store_name && {
          seller: { '@type': 'Organization', name: t(product.vendor.store_name, lang) },
        }),
      },
    }),
    ...(ratingCount > 0 && product.reviews?.average_rating && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: product.reviews.average_rating,
        reviewCount: ratingCount,
      },
    }),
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
  if (!parsed) return { title: 'منتج - TIX' }

  const cookieStore = await cookies()
  const lang = cookieStore.get('lang')?.value === 'en' ? 'en' : 'ar'

  const product = await getProduct(parsed.id, lang)
  if (!product) return { title: 'منتج - TIX' }

  const name = t(product.meta_title, lang) || t(product.name, lang)
  const description = (
    t(product.meta_description, lang) ||
    stripHtml(product.short_description || product.long_description || product.name || '', lang)
  ).substring(0, 160)

  const slug = generateSlug(t(product.name, lang)) || parsed.slug || ''
  const url = slug
    ? `${SITE_URL}/product/${parsed.id}/${slug}`
    : `${SITE_URL}/product/${parsed.id}`

  const keywords: string[] | undefined = Array.isArray(product.keywords)
    ? product.keywords
    : typeof product.keywords === 'string' && product.keywords.trim()
      ? product.keywords.split(',').map((k: string) => k.trim()).filter(Boolean)
      : undefined

  return {
    title: `${name} | TIX`,
    description,
    keywords,
    alternates: { canonical: url },
    openGraph: {
      type: 'website', url,
      title: `${name} | TIX`,
      description,
      images: product.images?.[0] ? [{ url: product.images[0], alt: name }] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${name} | TIX`,
      description,
      images: product.images?.[0] ? [product.images[0]] : [],
    },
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
  // null (API error) is fine: the client component then fetches by itself.
  const product = await getProduct(parsed.id, lang)

  return (
    <>
      {product && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(productJsonLd(product, parsed.id, lang)).replace(/</g, '\\u003c'),
          }}
        />
      )}
      <ProductDetailClient key={parsed.id} productId={parsed.id} initialProduct={product} />
    </>
  )
}

    ? (lang === 'en' ? (value as any).en || (value as any).ar : (value as any).ar || (value as any).en) || ''
    : String(value)
  return str.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

async function getProduct(id: string, lang: string = 'ar') {
  try {
    const res = await fetch(`${API_URL}/api/products/${id}`, {
      headers: { 'Accept-Language': lang, lang, Accept: 'application/json' },
      next: { revalidate: 60 },
    })
    if (!res.ok) return null
    const data = await res.json()
    return data.data ?? null
  } catch {
    return null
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
  if (!parsed) return { title: 'منتج - TIX' }

  const cookieStore = await cookies()
  const lang = cookieStore.get('lang')?.value === 'en' ? 'en' : 'ar'

  const product = await getProduct(parsed.id, lang)
  if (!product) return { title: 'منتج - TIX' }

  const name = t(product.meta_title, lang) || t(product.name, lang)
  const description = (
    t(product.meta_description, lang) ||
    stripHtml(product.short_description || product.long_description || product.name || '', lang)
  ).substring(0, 160)

  const slug = generateSlug(t(product.name, lang)) || parsed.slug || ''
  const url = slug
    ? `${SITE_URL}/product/${parsed.id}/${slug}`
    : `${SITE_URL}/product/${parsed.id}`

  const keywords: string[] | undefined = Array.isArray(product.keywords)
    ? product.keywords
    : typeof product.keywords === 'string' && product.keywords.trim()
      ? product.keywords.split(',').map((k: string) => k.trim()).filter(Boolean)
      : undefined

  return {
    title: `${name} | TIX`,
    description,
    keywords,
    alternates: { canonical: url },
    openGraph: {
      type: 'website', url,
      title: `${name} | TIX`,
      description,
      images: product.images?.[0] ? [{ url: product.images[0], alt: name }] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${name} | TIX`,
      description,
      images: product.images?.[0] ? [product.images[0]] : [],
    },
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

  return <ProductDetailClient productId={parsed.id} />
}
