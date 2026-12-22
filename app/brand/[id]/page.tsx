import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CategoryListing from "@/components/catalog/CategoryListing";
import ListingInfo from "@/components/catalog/ListingInfo";
import { faqLd, itemListLd } from "@/components/catalog/CatalogPage";
import { apiGet, getLang, getListing, listingEndpoint } from "@/lib/catalog";
import { listingCopy } from "@/lib/catalogCopy";
import { breadcrumbLd, jsonLd, pageMeta } from "@/lib/seo";
import { t as tApi } from "@/utils/helpers";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ name?: string }>;
};

// براند بمنتج أو اتنين صفحته ضعيفة، فمابتتفهرسش (نفس الحد في app/sitemap.ts)
const MIN_PRODUCTS = 5;

async function load({ params, searchParams }: Props) {
  const { id } = await params;
  const lang = await getLang();
  const [json, listing] = await Promise.all([
    apiGet("/brands", lang, 3600),
    getListing(listingEndpoint("brand", id), lang),
  ]);
  const brands: any[] | undefined = Array.isArray(json?.data) ? json.data : undefined;
  const brand = brands?.find((b) => String(b.id) === id);
  if (brands && !brand) notFound();
  const name = tApi(brand?.name, lang) || (await searchParams).name || (lang === "en" ? "Brand" : "البراند");
  const total = listing?.pagination?.total ?? listing?.products.length ?? 0;
  const copy = listingCopy({ name, isBrand: true, total, brands: [], children: [], returnable: false, lang });
  return { id, lang, name, total, listing, copy, path: `/brand/${id}` };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { copy, path, total, listing } = await load(props);
  return pageMeta({ title: copy.title, description: copy.description, path, index: !listing || total >= MIN_PRODUCTS });
}

export default async function BrandPage(props: Props) {
  const { id, lang, name, listing, copy, path } = await load(props);
  const crumbs = [{ name: lang === "en" ? "Home" : "الرئيسية", path: "/" }, { name, path }];
  const hasProducts = !!listing && listing.products.length > 0;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd(crumbs)) }} />
      {hasProducts && (
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(itemListLd(name, path, listing, copy.description)) }} />
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqLd(copy.faqs)) }} />
        </>
      )}
      <CategoryListing
        key={id}
        name={name}
        endpoint={listingEndpoint("brand", id)}
        crumbs={crumbs}
        initialProducts={listing?.products}
        initialPagination={listing?.pagination}
      />
      {hasProducts && (
        <ListingInfo
          heading={lang === "en" ? `About ${name} products` : `عن منتجات ${name}`}
          copy={copy}
          faqTitle={lang === "en" ? "Common questions" : "أسئلة شائعة"}
        />
      )}
    </>
  );
}
