import type { Metadata } from "next";
import OffersBrowser from "@/components/OffersBrowser";
import { itemListLd } from "@/components/catalog/CatalogPage";
import { getLang, getListing } from "@/lib/catalog";
import { breadcrumbLd, jsonLd, pageMeta } from "@/lib/seo";

const title = "عروض وخصومات اليوم أونلاين في مصر | تيكس Tix";
const description =
  "عروض وخصومات تيكس Tix على الملابس والأحذية ومستحضرات التجميل والإلكترونيات، والسعر قبل وبعد الخصم على كل منتج. توصيل خلال 1-3 أيام ودفع عند الاستلام.";

export const metadata: Metadata = pageMeta({ title, description, path: "/offers" });

export default async function OffersPage() {
  const listing = await getListing("/product/discounted?", await getLang());
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(breadcrumbLd([{ name: "الرئيسية", path: "/" }, { name: "العروض", path: "/offers" }])),
        }}
      />
      {listing && listing.products.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(itemListLd("العروض والخصومات", "/offers", listing, description)) }}
        />
      )}
      <OffersBrowser initialProducts={listing?.products} />
    </>
  );
}
