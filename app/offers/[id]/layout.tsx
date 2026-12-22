import type { Metadata } from "next";
import { apiGet, getLang } from "@/lib/catalog";
import { fitDescription, pageMeta, pickTitle } from "@/lib/seo";
import { t as tApi } from "@/utils/helpers";

type Props = { params: Promise<{ id: string }>; children: React.ReactNode };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const lang = await getLang();
  const json = await apiGet(`/offers/${id}/products`, lang, 300);
  const name = tApi(json?.offer?.name, lang) || (lang === "en" ? "Offer" : "عرض خاص");
  return pageMeta({
    title: pickTitle([`${name} - عروض وخصومات أونلاين في مصر | تيكس`, `${name} | عروض تيكس`, name]),
    description: fitDescription(`${name} على تيكس Tix: منتجات بأسعار مخفضة لفترة محدودة.`, [
      "توصيل لكل محافظات مصر خلال 1-3 أيام.",
      "الدفع عند الاستلام.",
      "استبدال وإرجاع خلال 14 يوم.",
    ]),
    path: `/offers/${id}`,
  });
}

export default function OfferLayout({ children }: Props) {
  return children;
}
