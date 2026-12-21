import type { Metadata } from "next";
import CatalogPage, { catalogMetadata } from "@/components/catalog/CatalogPage";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return catalogMetadata("subsubcategory", (await params).id);
}

export default async function Page({ params }: Props) {
  return <CatalogPage kind="subsubcategory" id={(await params).id} />;
}
