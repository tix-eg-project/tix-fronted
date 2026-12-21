// بيبلّغ Bing (ومعاه Yandex وSeznam وNaver) بالمنتجات الجديدة أو اللي اتغير سعرها أو اتمسحت،
// بدل ما نستنى الزاحف يلاقيها بعد أيام. ChatGPT بيدوّر على النت من خلال Bing.
// بيشتغل من GitHub Actions كل 3 ساعات (.github/workflows/indexnow.yml).
//
// أول مرة بيبعت كل الروابط، وبعد كده بيبعت اللي اتغير بس، بمقارنته بآخر حالة محفوظة.
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://admin.tix-eg.com'
const SITE_URL = 'https://tix-eg.com'
const STATE_FILE = process.env.INDEXNOW_STATE || path.join(__dirname, '../.indexnow-state.json')
const DRY_RUN = process.env.INDEXNOW_DRY_RUN === '1'

const KEY_FILE = fs.readdirSync(path.join(__dirname, '../public')).find((f) => /^[0-9a-f]{32}\.txt$/.test(f))
if (!KEY_FILE) throw new Error('IndexNow key file missing in public/')
const KEY = KEY_FILE.slice(0, 32)

// لازم يطابق generateSlug في utils/helpers.ts (رابط المنتج الأساسي)
function generateSlug(name) {
  return (name || '').trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w؀-ۿ-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 80)
}
const text = (v) => (typeof v === 'string' ? v : (v && (v.ar || v.en)) || '')
const encode = (u) => u.replace(/[^\x00-\x7F]/g, (c) => encodeURIComponent(c))

async function fetchPage(page) {
  const res = await fetch(`${API_URL}/api/products?per_page=500&page=${page}`, {
    headers: { Accept: 'application/json', lang: 'ar', 'Accept-Language': 'ar' },
    signal: AbortSignal.timeout(30000),
  })
  if (!res.ok) throw new Error(`products page ${page}: ${res.status}`)
  const json = await res.json()
  if (!Array.isArray(json.data)) throw new Error(`products page ${page}: bad data`)
  return json
}

async function currentUrls() {
  const first = await fetchPage(1)
  const last = Number(first.pagination?.last_page) || 1
  let products = first.data
  for (let page = 2; page <= last; page++) products = products.concat((await fetchPage(page)).data)

  const urls = {}
  for (const p of products) {
    const name = text(p.name)
    const slug = generateSlug(name)
    if (!p.id || !slug) continue
    const fingerprint = crypto.createHash('sha1')
      .update(JSON.stringify([name, p.price_before, p.price_after, p.images, text(p.short_description)]))
      .digest('hex').slice(0, 12)
    urls[encode(`${SITE_URL}/product/${p.id}/${slug}`)] = fingerprint
  }

  const catalog = require('../lib/catalog-map.json')
  for (const kind of ['category', 'subcategory', 'subsubcategory']) {
    for (const [id, slug] of Object.entries(catalog.slugs[kind])) {
      if (catalog.counts[kind][id] > 0) urls[encode(`${SITE_URL}/${kind}/${id}/${slug}`)] = 'section'
    }
  }
  for (const p of ['', '/products', '/offers']) urls[`${SITE_URL}${p}`] = 'page'
  return urls
}

async function submit(urlList) {
  for (let i = 0; i < urlList.length; i += 10000) {
    const batch = urlList.slice(i, i + 10000)
    if (DRY_RUN) { console.log(`dry run: would submit ${batch.length} URLs`); continue }
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: 'tix-eg.com', key: KEY, keyLocation: `${SITE_URL}/${KEY}.txt`, urlList: batch }),
      signal: AbortSignal.timeout(60000),
    })
    // 200 و202 = اتقبلت. غير كده نوقف من غير ما نحفظ الحالة، فالمرة الجاية تعيد المحاولة.
    if (res.status !== 200 && res.status !== 202) throw new Error(`IndexNow ${res.status}: ${(await res.text()).slice(0, 200)}`)
    console.log(`IndexNow accepted ${batch.length} URLs (${res.status})`)
  }
}

async function main() {
  const urls = await currentUrls()
  const previous = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : null
  const count = Object.keys(urls).length

  // حماية: لو الـ API رجّع أقل من نص المنتجات فجأة، يبقى فيه مشكلة، ومانبلغش إن كل ده اتمسح.
  if (previous && count < Object.keys(previous).length / 2) {
    throw new Error(`only ${count} URLs now vs ${Object.keys(previous).length} before; skipping`)
  }

  const changed = Object.keys(urls).filter((u) => !previous || previous[u] !== urls[u])
  const removed = previous ? Object.keys(previous).filter((u) => !(u in urls)) : []
  const toSend = [...changed, ...removed]
  console.log(`${count} URLs; ${changed.length} new or changed, ${removed.length} removed`)

  if (toSend.length) await submit(toSend)
  if (!DRY_RUN) fs.writeFileSync(STATE_FILE, JSON.stringify(urls))
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
