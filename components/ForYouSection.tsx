"use client";
import { useEffect, useState } from "react";
import api from "@/lib/api";
import ProductCard from "@/components/ProductCard";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { mapRecProduct, recList } from "@/utils/recommendations";
import type { ProductCardProps } from "@/utils/Types/products";

const LIMIT = 10;

/**
 * «مقترح ليك» on the home page, from the AI model. A logged-in customer gets
 * picks from what they bought, saved and looked at; a visitor gets what sells
 * most right now. Hidden when there is nothing to show.
 */
export default function ForYouSection() {
  const { t, lang } = useLanguage();
  const { state: authState } = useAuth();
  const [products, setProducts] = useState<ProductCardProps[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Wait for the session, so a customer gets their own picks in one go
    // instead of the visitors' list first.
    if (authState.isLoading) return;
    let cancelled = false;
    setLoading(true);
    api
      .get("/recommendations/for-you", { params: { limit: LIMIT } })
      .then((res) => {
        if (!cancelled) setProducts(recList(res).map(mapRecProduct));
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lang, authState.isLoading, authState.isAuthenticated]);

  if (!loading && products.length === 0) return null;

  return (
    <section className="container mx-auto px-4 py-8">
      <div className="mb-6">
        <h2 className="text-2xl font-bold">{t("home.forYouTitle")}</h2>
        <p className="text-sm text-gray-500 mt-1">
          {authState.isAuthenticated ? t("home.forYouSubtitle") : t("home.forYouGuestSubtitle")}
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
        {loading
          ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-64 rounded-xl" />)
          : products.map((product) => <ProductCard key={product.id} {...product} source="for_you" />)}
      </div>
    </section>
  );
}
