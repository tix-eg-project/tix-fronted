// ملف المنتجات لـ Google Merchant Center (ظهور مجاني في تبويب Shopping وجوجل صور).
// نفس الملف بيشتغل كـ RSS، فأدوات الذكاء الاصطناعي تعرف المنتجات الجديدة.
// الرابط: https://tix-eg.com/feed.xml
import { SITE_URL, getAllProducts } from "@/lib/productFeed";

// الملف بيتبني وقت الطلب علشان الأسعار تبقى الحالية.
export const dynamic = "force-dynamic";

const esc = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const money = (n: number) => `${n.toFixed(2)} EGP`;

export async function GET() {
  const products = await getAllProducts({ fresh: true });
  if (!products) {
    // ماننشرش ملف فاضي أو ناقص: Merchant Center هيعيد المحاولة.
    return new Response("Product feed temporarily unavailable", {
      status: 503,
      headers: { "Retry-After": "600", "Cache-Control": "no-store" },
    });
  }

  const items = products
    .filter((p) => p.images.length > 0 && p.priceAfter > 0)
    .map((p) => {
      const onSale = p.priceBefore > p.priceAfter;
      return [
        "<item>",
        `<g:id>${esc(p.id)}</g:id>`,
        `<title>${esc(p.name.slice(0, 150))}</title>`,
        `<description>${esc(p.description.slice(0, 5000))}</description>`,
        `<link>${esc(p.url)}</link>`,
        `<g:image_link>${esc(p.images[0])}</g:image_link>`,
        ...p.images.slice(1, 11).map((img) => `<g:additional_image_link>${esc(img)}</g:additional_image_link>`),
        "<g:availability>in_stock</g:availability>",
        "<g:condition>new</g:condition>",
        `<g:price>${money(onSale ? p.priceBefore : p.priceAfter)}</g:price>`,
        ...(onSale ? [`<g:sale_price>${money(p.priceAfter)}</g:sale_price>`] : []),
        p.brand ? `<g:brand>${esc(p.brand)}</g:brand>` : "<g:identifier_exists>no</g:identifier_exists>",
        ...(p.productType.length ? [`<g:product_type>${esc(p.productType.join(" > "))}</g:product_type>`] : []),
        "</item>",
      ].join("");
    });

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>' +
    "<title>تيكس Tix - منتجات</title>" +
    `<link>${SITE_URL}</link>` +
    "<description>كل منتجات تيكس Tix بالأسعار الحالية: تسوق أونلاين في مصر مع توصيل 1-3 أيام ودفع عند الاستلام.</description>" +
    "<language>ar-EG</language>" +
    items.join("\n") +
    "</channel></rss>";

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
