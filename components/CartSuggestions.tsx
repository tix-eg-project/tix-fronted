"use client";
import { useEffect, useState } from "react";
import api from "@/lib/api";
import ProductCard from "@/components/ProductCard";
import { useLanguage } from "@/context/LanguageContext";
import { mapRecProduct, recList } from "@/utils/recommendations";
import type { ProductCardProps } from "@/utils/Types/products";

/**
 * «كمّل سلتك ووفر» under the cart: discounted products the AI model says go
 * with what is in the cart. Asked again whenever the cart's products change,
 * so a suggestion that was just added drops out. Hidden when there is none.
 */
export default function CartSuggestions({ cartKey }: { cartKey: string }) {
  const { t, lang } = useLanguage();
  const [products, setProducts] = useState<ProductCardProps[]>([]);

  useEffect(() => {
    if (!cartKey) {
      setProducts([]);
      return;
    }
    let cancelled = false;
    api
      .get("/cart/suggestions", { params: { limit: 5 } })
      .then((res) => {
        if (!cancelled) setProducts(recList(res).map(mapRecProduct));
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [cartKey, lang]);

  if (products.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold text-gray-900">{t("cart.suggestionsTitle")}</h2>
      <p className="text-sm text-gray-500 mt-1 mb-4">{t("cart.suggestionsSubtitle")}</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {products.map((product) => (
          <ProductCard key={product.id} {...product} source="cart" />
        ))}
      </div>
    </section>
  );
}
