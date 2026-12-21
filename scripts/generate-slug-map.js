const fs = require('fs')
const path = require('path')

function generateSlug(name) {
  return (name || '').trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w؀-ۿ-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 80)
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://admin.tix-eg.com'
const PER_PAGE = 500 // page size per request; the loop below walks every page

// extract name string from either plain string or {ar, en} object
function extractName(name) {
  if (!name) return ''
  if (typeof name === 'string') return name
  return name.ar || name.en || ''
}

async function fetchPage(page) {
  const res = await fetch(`${API_URL}/api/products?per_page=${PER_PAGE}&page=${page}`, {
    headers: { Accept: 'application/json', lang: 'ar', 'Accept-Language': 'ar' },
  })
  if (!res.ok) throw new Error(`List fetch failed (page ${page}): ${res.status}`)
  return res.json()
}

async function generateSlugMap() {
  console.log('Fetching product list (all pages)...')

  // First page tells us how many pages there are in total.
  const first = await fetchPage(1)
  const lastPage = first.pagination?.last_page || 1
  const total = first.pagination?.total

  let products = Array.isArray(first.data) ? [...first.data] : []

  // Walk the remaining pages so the sitemap covers every product, not just 500.
  for (let page = 2; page <= lastPage; page++) {
    const data = await fetchPage(page)
    if (Array.isArray(data.data)) products = products.concat(data.data)
  }

  console.log(`Found ${products.length} products${total ? ` (API total: ${total}, pages: ${lastPage})` : ''}`)

  const slugMap = {}
  for (const product of products) {
    const slug = generateSlug(extractName(product.name))
    if (slug) slugMap[String(product.id)] = slug
  }

  const outPath = path.join(__dirname, '../lib/product-slug-map.json')
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, JSON.stringify(slugMap, null, 2))
  console.log(`Slug map generated: ${Object.keys(slugMap).length} products → lib/product-slug-map.json`)
  return products
}

async function fetchList(endpoint) {
  const res = await fetch(`${API_URL}/api/${endpoint}`, { headers: { Accept: 'application/json', lang: 'ar', 'Accept-Language': 'ar' } })
  if (!res.ok) throw new Error(`${endpoint}: ${res.status}`)
  const json = await res.json()
  if (!Array.isArray(json.data) || json.data.length === 0) throw new Error(`${endpoint}: empty`)
  return json.data
}

// روابط الأقسام + عدد منتجات كل قسم وبراند، علشان الـ middleware (التحويل للرابط الكامل)
// وخريطة الموقع (الأقسام اللي فيها منتجات بس).
async function generateCatalogMap(products) {
  const [categories, subcategories, brands] = await Promise.all([
    fetchList('categories'),
    fetchList('subcategories'),
    fetchList('brands'),
  ])
  const slugs = { category: {}, subcategory: {}, subsubcategory: {} }
  const counts = { category: {}, subcategory: {}, subsubcategory: {}, brand: {} }
  const bump = (kind, id) => { if (id != null) counts[kind][id] = (counts[kind][id] || 0) + 1 }

  // قايمة المنتجات بترجع اسم القسم الرئيسي والفرعي، مش الرقم
  const categoryId = {}
  const subcategoryId = {}
  const brandId = {}
  for (const c of categories) {
    slugs.category[c.id] = generateSlug(extractName(c.name))
    categoryId[extractName(c.name)] = c.id
  }
  for (const s of subcategories) {
    slugs.subcategory[s.id] = generateSlug(extractName(s.name))
    subcategoryId[`${s.category_id}|${extractName(s.name)}`] = s.id
    for (const x of s.subsubcategories || []) slugs.subsubcategory[x.id] = generateSlug(extractName(x.name))
  }
  for (const b of brands) brandId[extractName(b.name)] = b.id

  for (const p of products) {
    const cat = categoryId[extractName(p.category)]
    bump('category', cat)
    bump('subcategory', subcategoryId[`${cat}|${extractName(p.subcategory)}`])
    for (const x of p.subsubcategories || []) bump('subsubcategory', x.id)
    bump('brand', brandId[extractName(p.brand && p.brand.name ? p.brand.name : p.brand)])
  }

  fs.writeFileSync(path.join(__dirname, '../lib/catalog-map.json'), JSON.stringify({ slugs, counts }, null, 1))
  console.log(`Catalog map generated: ${Object.values(slugs).map((m) => Object.keys(m).length).join(' + ')} sections → lib/catalog-map.json`)
}

generateSlugMap().then(generateCatalogMap).catch((e) => {
  console.error('Failed to generate slug maps:', e.message)
  process.exit(0) // don't fail the build
})
