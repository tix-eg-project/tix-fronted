"use client";
import Image from "next/image";
import { LayoutGrid, Search, Tag } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { catalogHref } from "@/lib/catalogPath";
import { formatCurrency, getProductImage, t as tApi } from "@/utils/helpers";

export type SearchPlace = { type: "brand" | "subcategory" | "subsubcategory"; id: number; name: string };
export type SearchAnswer = {
  products: any[];
  didYouMean: string | null;
  /** مفيش نتيجة للكلام ده، ودي أقرب حاجة ليه */
  alternatives: boolean;
  /** ولا فيه حاجة قريبة: دي أكتر منتجات مطلوبة */
  popular: boolean;
  queries: string[];
  places: SearchPlace[];
};

export const EMPTY_ANSWER: SearchAnswer = { products: [], didYouMean: null, alternatives: false, popular: false, queries: [], places: [] };

/** اللي بيظهر تحت خانة البحث وهو بيكتب: كلمات، وأقسام وماركات، ومنتجات. */
export default function SearchDropdown({
  query,
  answer,
  onQuery,
  onPlace,
  onProduct,
  onAll,
}: {
  query: string;
  answer: SearchAnswer;
  onQuery: (q: string) => void;
  onPlace: (path: string) => void;
  onProduct: (id: number | string, name?: any) => void;
  onAll: () => void;
}) {
  const { lang, t } = useLanguage();
  const { products, didYouMean, alternatives, popular, queries, places } = answer;

  return (
    <div className="absolute top-full mt-2 w-full z-50 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
      <div className="max-h-[70vh] md:max-h-[28rem] overflow-y-auto">
        {didYouMean && (
          <button
            onClick={() => onQuery(didYouMean)}
            className="w-full text-start px-4 py-2 text-xs text-gray-600 bg-amber-50 border-b border-amber-100 hover:bg-amber-100"
          >
            {t("extras.didYouMean")}: <span className="font-bold text-black">{didYouMean}</span>؟
          </button>
        )}
        {queries.map((q) => (
          <button
            key={q}
            onClick={() => onQuery(q)}
            className="w-full text-start px-4 py-2 flex items-center gap-3 text-sm text-gray-800 hover:bg-gray-100"
          >
            <Search className="w-3.5 h-3.5 shrink-0 text-gray-400" />
            <span className="truncate">{q}</span>
          </button>
        ))}
        {places.map((p) => (
          <button
            key={`${p.type}-${p.id}`}
            onClick={() => onPlace(p.type === "brand" ? `/brand/${p.id}` : catalogHref(p.type, p.id, p.name, lang))}
            className="w-full text-start px-4 py-2 flex items-center gap-3 text-sm text-gray-800 hover:bg-gray-100"
          >
            {p.type === "brand" ? <Tag className="w-3.5 h-3.5 shrink-0 text-gray-400" /> : <LayoutGrid className="w-3.5 h-3.5 shrink-0 text-gray-400" />}
            <span className="truncate">{p.name}</span>
            <span className="ms-auto shrink-0 text-[11px] text-gray-500">{t(p.type === "brand" ? "products.brand" : "extras.sectionWord")}</span>
          </button>
        ))}
        {alternatives && products.length > 0 && (
          <p className="px-4 py-2 text-xs text-gray-600 bg-gray-50 border-y border-gray-100">{t(popular ? "extras.popularInstead" : "extras.closestTo", { query })}</p>
        )}
        {products.length > 0 ? (
          <div className={queries.length || places.length ? "border-t border-gray-200" : ""}>
            {products.map((item: any) => {
              const section = item.subcategory?.name || item.subcategory || item.category?.name || item.category;
              return (
                <button
                  key={item.id}
                  onClick={() => onProduct(item.id, item.name)}
                  className="w-full text-start px-3 py-2 flex items-center gap-3 hover:bg-gray-100 transition-colors border-b border-gray-100 last:border-0"
                >
                  <span className="relative w-11 h-11 shrink-0 rounded-md bg-gray-50 overflow-hidden border border-gray-100">
                    <Image src={getProductImage(item)} alt="" fill sizes="44px" className="object-contain p-0.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-gray-900 truncate">{tApi(item.name, lang)}</span>
                    {section && (
                      <span className="block text-[11px] text-gray-500 truncate">
                        {t("extras.searchIn")} {tApi(section, lang)}
                      </span>
                    )}
                  </span>
                  {Number(item.price_after ?? item.price) > 0 && (
                    <span className="text-xs font-bold text-gray-900 shrink-0">{formatCurrency(Number(item.price_after ?? item.price))}</span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          queries.length === 0 && places.length === 0 && <div className="px-4 py-4 text-center text-sm text-gray-500">{t("common.noResults")}</div>
        )}
      </div>
      <button
        onClick={onAll}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-black hover:bg-gray-900 transition-colors border-t border-gray-200"
      >
        <Search className="w-4 h-4 shrink-0" />
        <span className="truncate">{t("header.viewAllResults", { query })}</span>
      </button>
    </div>
  );
}
