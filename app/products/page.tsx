import type { Metadata } from "next";
import { Suspense } from "react";
import ProductsBrowser from "@/components/catalog/ProductsBrowser";
import { itemListLd } from "@/components/catalog/CatalogPage";
import { getLang, getListing } from "@/lib/catalog";
import { breadcrumbLd, jsonLd, pageMeta } from "@/lib/seo";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const title = "كل المنتجات أونلاين في مصر - أسعار وعروض | تيكس Tix";
const description =
  "تصفح كل منتجات تيكس Tix: ملابس، أحذية وشنط، مستحضرات تجميل، إلكترونيات، سوبر ماركت وأدوات مكتبية. توصيل لكل محافظات مصر خلال 1-3 أيام ودفع عند الاستلام.";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  // نتايج البحث الداخلي مابتتفهرسش
  const { q } = await searchParams;
  return pageMeta({ title, description, path: "/products", index: !q });
}

export default async function ProductsPage({ searchParams }: Props) {
  const params = await searchParams;
  const plain = !params.q && !params.category && !params.subcategory;
  const listing = plain ? await getListing("/products?", await getLang()) : undefined;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(breadcrumbLd([{ name: "الرئيسية", path: "/" }, { name: "كل المنتجات", path: "/products" }])),
        }}
      />
      {listing && listing.products.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(itemListLd("كل المنتجات", "/products", listing, description)) }}
        />
      )}
      <Suspense>
        <ProductsBrowser initialProducts={listing?.products} initialPagination={listing?.pagination} />
      </Suspense>
    </>
  );
}
