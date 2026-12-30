import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import slugMap from '@/lib/product-slug-map.json'
import catalogMap from '@/lib/catalog-map.json'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://admin.tix-eg.com'

// /cart is not here: a visitor keeps a cart in the browser and sees it
// (checkout still asks them to sign in). Sending them to login hid the cart,
// so nobody could tell whether it survived the sign-up.
const protectedPaths = [
  '/account',
  '/checkout',
  '/wishlist',
  '/chat',
]

// منتج مش في خريطة الروابط: يا إما جديد، يا إما اتمسح. الـ API هو اللي بيقول.
async function isDeletedProduct(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/products/${id}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    })
    return res.status === 404
  } catch {
    return false
  }
}

export async function middleware(request: NextRequest) {
  const token = request.cookies.get('auth_token')?.value
  const { pathname } = request.nextUrl

  // رابط فيه % مكسورة مايوقعش الصفحة
  function safeDecode(value?: string) {
    try { return decodeURIComponent(value ?? '') } catch { return value ?? '' }
  }

  // Auth protection
  const isProtected = protectedPaths.some(path => pathname.startsWith(path))
  if (isProtected && !token) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }
  if (token && (pathname === '/login' || pathname === '/register')) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  // encode non-ASCII chars in slug for safe Location header (keeps hyphens as-is)
  function encodeSlug(slug: string) {
    return slug.replace(/[^\x00-\x7F-]/g, c => encodeURIComponent(c))
  }

  // الأقسام: رابط واحد ثابت لكل قسم
  //   /products?category=21                → /category/21/السوبر-ماركت
  //   /subcategory/105?name=…&category=…   → /subcategory/105/المواد-الغذائية-الأساسية
  // باقي الباراميترز (زي utm و fbclid) بتفضل زي ما هي
  const params = new URLSearchParams(request.nextUrl.search)
  const oldCategory = pathname === '/products' && !params.has('q') && !params.has('subcategory') ? params.get('category') : null
  const section = oldCategory ? ['', 'category', oldCategory] : pathname.match(/^\/(category|subcategory|subsubcategory)\/(\d+)(?:\/([^/]+))?\/?$/)
  if (section) {
    const [, kind, id, urlSlug] = section
    const slug = (catalogMap.slugs as Record<string, Record<string, string>>)[kind]?.[id]
    const oldParams = ['name', 'category', 'categoryName', 'subcategory', 'subcategoryName'].filter((k) => params.has(k))
    if (slug && (safeDecode(urlSlug) !== slug || oldParams.length > 0)) {
      oldParams.forEach((k) => params.delete(k))
      const target = new URL(`/${kind}/${id}/${encodeSlug(slug)}`, request.url)
      target.search = params.toString()
      return NextResponse.redirect(target, { status: 301 })
    }
    return NextResponse.next()
  }

  // منتج اتمسح: صفحة 404 حقيقية بدل صفحة فاضية بترجع 200
  const productId = pathname.match(/^\/product\/(\d+)(?:\/|$)/)?.[1]
  if (productId && !(slugMap as Record<string, string>)[productId] && (await isDeletedProduct(productId))) {
    return NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 })
  }

  // 301 redirect: /product/{id} → /product/{id}/{slug}
  const noSlugMatch = pathname.match(/^\/product\/(\d+)\/?$/)
  if (noSlugMatch) {
    const id = noSlugMatch[1]
    const slug = (slugMap as Record<string, string>)[id]
    if (slug) {
      return NextResponse.redirect(
        new URL(`/product/${id}/${encodeSlug(slug)}`, request.url),
        { status: 301 }
      )
    }
  }

  // 301 redirect: /product/{id}/{old-slug} → /product/{id}/{new-slug}
  // handles product name changes — slug map is regenerated on each build
  const withSlugMatch = pathname.match(/^\/product\/(\d+)\/([^/]+)\/?$/)
  if (withSlugMatch) {
    const [, id, urlSlug] = withSlugMatch
    const correctSlug = (slugMap as Record<string, string>)[id]
    // compare decoded URL slug with slug map entry
    const decodedUrlSlug = safeDecode(urlSlug)
    if (correctSlug && decodedUrlSlug !== correctSlug) {
      return NextResponse.redirect(
        new URL(`/product/${id}/${encodeSlug(correctSlug)}`, request.url),
        { status: 301 }
      )
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/account/:path*',
    '/checkout',
    '/cart',
    '/login',
    '/register',
    '/product/:path*',
    '/products',
    '/category/:path*',
    '/subcategory/:path*',
    '/subsubcategory/:path*',
    // The middleware only runs on paths listed here: being in protectedPaths
    // alone does nothing. /chat was missing, so guests got an empty chat page.
    '/chat',
  ],
}
