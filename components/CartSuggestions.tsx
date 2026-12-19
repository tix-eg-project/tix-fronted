"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { toast } from "react-toastify";
import api from "@/lib/api";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { displayDiscount, formatCurrency, generateSlug, t as tApi } from "@/utils/helpers";
import { fetchRecentlyViewed, mapRecProduct, productHref, recList } from "@/utils/recommendations";
import type { ProductCardProps } from "@/utils/Types/products";

/** A small square card: picture, name, price and a quick "+" — many fit on one row. */
function MiniCard({ product }: { product: ProductCardProps }) {
  const { addToCart } = useCart();
  const { t, lang } = useLanguage();
  const name = tApi(product.name, lang);
  const pct = displayDiscount(product.originalPrice, product.price, product.discount);

  const add = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const { outcome } = await addToCart(product.id);
      if (outcome === "already") toast.info(t("products.alreadyInCart"));
      else toast.success(t("products.addedToCart"));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("common.error"));
    }
  };

  return (
    <Link
      href={productHref(product.id, generateSlug(name), "cart")}
      className="group block rounded-xl bg-white border border-gray-100 hover:border-gray-300 hover:shadow-sm transition-all overflow-hidden"
    >
      <div className="relative aspect-square bg-white">
        <Image src={product.image || "/product-placeholder.jpg"} alt={name} fill className="object-contain p-2" sizes="160px" />
        {pct > 0 && (
          <span className="absolute top-1.5 start-1.5 bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">-{pct}%</span>
        )}
        <button
          type="button"
          onClick={add}
          aria-label={t("product.addToCart")}
          className="absolute bottom-1.5 end-1.5 w-7 h-7 rounded-full bg-black text-white flex items-center justify-center shadow hover:bg-gray-800"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
      <div className="px-2 pb-2 pt-1">
        <p className="text-[11px] text-gray-800 line-clamp-2 leading-tight min-h-[2.2em] group-hover:underline">{name}</p>
        <p className={`text-xs font-black mt-0.5 ${pct > 0 ? "text-red-600" : "text-gray-900"}`}>{formatCurrency(product.price)}</p>
      </div>
    </Link>
  );
}

function Grid({ title, subtitle, products }: { title: string; subtitle?: string; products: ProductCardProps[] }) {
  if (products.length === 0) return null;
  return (
    <section className="mt-6">
      <h2 className="text-lg font-bold text-gray-900">{title}</h2>
      {subtitle && <p className="text-xs text-gray-500 mt-0.5 mb-3">{subtitle}</p>}
      <div className={`grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 ${subtitle ? "" : "mt-3"}`}>
        {products.map((p) => (
          <MiniCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}

/**
 * Under the cart lines: what the visitor looked at before (not already in the
 * cart), then the AI model's "complete your cart and save" picks. Compact
 * square cards in a grid, so a whole row fits on a phone. Asked again whenever
 * the cart changes, so a product just added drops out.
 */
export default function CartSuggestions({ cartKey }: { cartKey: string }) {
  const { t, lang } = useLanguage();
  const { state: authState } = useAuth();
  const [viewed, setViewed] = useState<ProductCardProps[]>([]);
  const [picks, setPicks] = useState<ProductCardProps[]>([]);

  useEffect(() => {
    let cancelled = false;
    const inCart = cartKey ? cartKey.split(",") : [];

    fetchRecentlyViewed(12, inCart).then((list) => {
      if (!cancelled) setViewed(list);
    });

    if (cartKey && authState.isAuthenticated) {
      api
        .get("/cart/suggestions", { params: { limit: 12 } })
        .then((res) => {
          if (!cancelled) setPicks(recList(res).map(mapRecProduct));
        })
        .catch(() => {
          if (!cancelled) setPicks([]);
        });
    } else {
      setPicks([]);
    }
    return () => {
      cancelled = true;
    };
  }, [cartKey, lang, authState.isAuthenticated]);

  // The same product never shows twice on the page.
  const viewedIds = new Set(viewed.map((p) => String(p.id)));
  const freshPicks = picks.filter((p) => !viewedIds.has(String(p.id)));

  return (
    <>
      <Grid title={t("extras.completeYourCart")} subtitle={t("extras.completeYourCartHint")} products={viewed} />
      <Grid title={t("cart.suggestionsTitle")} subtitle={t("cart.suggestionsSubtitle")} products={freshPicks} />
    </>
  );
}
