"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Flame } from "lucide-react";
import api from "@/lib/api";
import ProductCard from "@/components/ProductCard";
import { useLanguage } from "@/context/LanguageContext";
import { mapRecProduct, recList } from "@/utils/recommendations";
import { t as tApi } from "@/utils/helpers";
import type { ProductCardProps } from "@/utils/Types/products";

type Group = { subcategory: { id: number; name: any }; products: ProductCardProps[] };

/**
 * «الأكثر طلبًا في كل قسم» on the home page: the sub-categories that sell the
 * most, each with its own best sellers (pieces sold in the last 90 days,
 * topped up with the most viewed). One tab per sub-category.
 */
export function BestSellersHome() {
  const { t, lang } = useLanguage();
  const [groups, setGroups] = useState<Group[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .get("/best-sellers", { params: { subcategories: 8, limit: 10 } })
      .then((res) => {
        const raw = Array.isArray(res.data?.data) ? res.data.data : [];
        const list: Group[] = raw
          .map((g: any) => ({ subcategory: g.subcategory, products: (g.products || []).map(mapRecProduct) }))
          .filter((g: Group) => g.products.length > 0);
        if (!cancelled) {
          setGroups(list);
          setActive(0);
        }
      })
      .catch(() => !cancelled && setGroups([]));
    return () => {
      cancelled = true;
    };
  }, [lang]);

  if (groups.length === 0) return null;
  const current = groups[Math.min(active, groups.length - 1)];
  const subName = tApi(current.subcategory.name, lang);

  return (
    <section className="container mx-auto px-4 py-8">
      <div className="flex items-end justify-between gap-4 mb-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Flame className="w-6 h-6 text-red-600" />
            {t("extras.bestSellers")}
          </h2>
        </div>
        <Link
          href={`/subcategory/${current.subcategory.id}?name=${encodeURIComponent(subName)}`}
          className="text-sm font-semibold text-black hover:underline shrink-0"
        >
          {t("extras.viewAll")}
        </Link>
      </div>

      <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-3 mb-3 -mx-4 px-4">
        {groups.map((g, i) => (
          <button
            key={g.subcategory.id}
            type="button"
            onClick={() => setActive(i)}
            className={`shrink-0 px-4 h-9 rounded-full text-sm font-semibold border transition-colors ${
              i === active ? "bg-black text-white border-black" : "bg-white text-gray-700 border-gray-200 hover:border-black"
            }`}
          >
            {tApi(g.subcategory.name, lang)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
        {current.products.map((p, i) => (
          <div key={p.id} className="relative">
            {i < 3 && (
              <span className="absolute top-2 end-2 z-20 bg-amber-400 text-black text-[10px] font-black px-2 py-0.5 rounded-full shadow">
                #{i + 1}
              </span>
            )}
            <ProductCard {...p} />
          </div>
        ))}
      </div>
    </section>
  );
}

/** «الأكثر طلبًا في …» at the top of a sub-category page. Hidden when it has none. */
export function BestSellersForSubcategory({ subcategoryId, name }: { subcategoryId: string | number; name: string }) {
  const { t, lang } = useLanguage();
  const [products, setProducts] = useState<ProductCardProps[]>([]);

  useEffect(() => {
    if (!subcategoryId) return;
    let cancelled = false;
    api
      .get(`/subcategory/${subcategoryId}/best-sellers`, { params: { limit: 10 } })
      .then((res) => !cancelled && setProducts(recList(res).map(mapRecProduct)))
      .catch(() => !cancelled && setProducts([]));
    return () => {
      cancelled = true;
    };
  }, [subcategoryId, lang]);

  if (products.length < 2) return null;

  return (
    <section className="mb-8">
      <h2 className="text-xl font-bold flex items-center gap-2 mb-4">
        <Flame className="w-5 h-5 text-red-600" />
        {t("extras.bestSellersIn", { name })}
      </h2>
      <div className="flex gap-4 overflow-x-auto scrollbar-hide pb-2 -mx-4 px-4 snap-x">
        {products.map((p, i) => (
          <div key={p.id} className="relative shrink-0 w-40 sm:w-48 snap-start">
            {i < 3 && (
              <span className="absolute top-2 end-2 z-20 bg-amber-400 text-black text-[10px] font-black px-2 py-0.5 rounded-full shadow">
                #{i + 1}
              </span>
            )}
            <ProductCard {...p} />
          </div>
        ))}
      </div>
    </section>
  );
}
