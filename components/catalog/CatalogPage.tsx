// صفحة القسم من السيرفر (رئيسي / فرعي / ثانوي): العنوان والوصف والمنتجات والبيانات المنظمة.
import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import CategoryListing from "@/components/catalog/CategoryListing";
import ListingInfo from "@/components/catalog/ListingInfo";
import ProductsBrowser from "@/components/catalog/ProductsBrowser";
import { getCatalog, getLang, getListing, getMinPrice, listingEndpoint, trail, type CatalogNode, type Lang, type Listing } from "@/lib/catalog";
import { listingCopy, type ListingCopy } from "@/lib/catalogCopy";
import { hasNonReturnable, type CatalogKind } from "@/lib/catalogPath";
import catalogMap from "@/lib/catalog-map.json";
import { breadcrumbLd, jsonLd, pageMeta, SITE_URL } from "@/lib/seo";
import { generateSlug, t as tApi } from "@/utils/helpers";

type Loaded = { node: CatalogNode; listing?: Listing; copy: ListingCopy; lang: Lang };

/** لو الـ API مردش: اسم القسم ورابطه من آخر نسخة اتحفظت وقت البناء، والمنتجات بيجيبها المتصفح. */
function savedNode(kind: CatalogKind, id: string): CatalogNode | undefined {
  const slug = (catalogMap.slugs[kind] as Record<string, string>)[id];
  return slug ? { kind, id, name: slug.replace(/-/g, " "), path: `/${kind}/${id}/${slug}`, children: [] } : undefined;
}

async function load(kind: CatalogKind, id: string): Promise<Loaded | "missing"> {
  const lang = await getLang();
  const catalog = await getCatalog(lang);
  const node = catalog ? catalog[kind].get(id) : savedNode(kind, id);
  if (!node) return "missing";
  const [listing, minPrice] = await Promise.all([
    getListing(listingEndpoint(kind, id), lang),
    getMinPrice(kind, id, lang),
  ]);
  const copy = listingCopy({
    name: node.name,
    parent: node.parent?.name,
    total: listing?.pagination?.total ?? listing?.products.length ?? 0,
    minPrice,
    brands: listing?.brands ?? [],
    children: node.children.map((c) => c.name),
    returnable: !hasNonReturnable([...trail(node), ...node.children].map((c) => c.path)),
    lang,
  });
  return { node, listing, copy, lang };
}

export async function catalogMetadata(kind: CatalogKind, id: string): Promise<Metadata> {
  const data = await load(kind, id);
  if (data === "missing") notFound();
  const { node, listing, copy } = data;
  return pageMeta({
    title: copy.title,
    description: copy.description,
    path: node.path,
    image: node.image,
    // قسم لسه مفيهوش منتجات: مايتفهرسش لحد ما يتملي
    index: !(listing && listing.products.length === 0),
  });
}

export function itemListLd(name: string, path: string, listing: Listing, description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description,
    url: `${SITE_URL}${path}`,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: listing.pagination?.total ?? listing.products.length,
      itemListElement: listing.products.slice(0, 24).map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE_URL}/product/${p.id}/${generateSlug(tApi(p.name))}`,
        name: tApi(p.name),
      })),
    },
  };
}

export function faqLd(faqs: ListingCopy["faqs"]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export default async function CatalogPage({ kind, id }: { kind: CatalogKind; id: string }) {
  const data = await load(kind, id);
  if (data === "missing") notFound();
  const { node, listing, copy, lang } = data;

  const home = { name: lang === "en" ? "Home" : "الرئيسية", path: "/" };
  const crumbs = [home, ...trail(node).map((n) => ({ name: n.name, path: n.path }))];
  const sections = node.children.map(({ id: childId, name, path, image }) => ({ id: childId, name, path, image }));
  const hasProducts = !!listing && listing.products.length > 0;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd(crumbs)) }} />
      {hasProducts && (
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(itemListLd(node.name, node.path, listing, copy.description)) }} />
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqLd(copy.faqs)) }} />
        </>
      )}
      {kind === "category" ? (
        <Suspense>
          <ProductsBrowser
            key={node.id}
            category={{ id: node.id, name: node.name }}
            sections={sections}
            initialProducts={listing?.products}
            initialPagination={listing?.pagination}
          />
        </Suspense>
      ) : (
        <CategoryListing
          key={node.id}
          name={node.name}
          endpoint={listingEndpoint(kind, id)}
          crumbs={crumbs}
          sections={sections}
          initialProducts={listing?.products}
          initialPagination={listing?.pagination}
        />
      )}
      {hasProducts && (
        <ListingInfo
          heading={lang === "en" ? `About ${node.name}` : `عن ${node.name}`}
          copy={copy}
          faqTitle={lang === "en" ? "Common questions" : "أسئلة شائعة"}
        />
      )}
    </>
  );
}
