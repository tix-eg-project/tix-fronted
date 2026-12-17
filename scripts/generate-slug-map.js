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
    headers: { Accept: 'application/json' },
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
}

generateSlugMap().catch((e) => {
  console.error('Failed to generate slug map:', e.message)
  process.exit(0) // don't fail the build
})
