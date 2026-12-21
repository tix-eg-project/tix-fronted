"use client";
import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ShoppingCart,
  Heart,
  Star,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  Plus as PlusIcon,
  X,
  ZoomIn,
  BadgeCheck,
  ShieldCheck,
} from "lucide-react";
import { toast } from "react-toastify";
import api from "@/lib/api";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useWishlist } from "@/context/WishlistContext";
import { useLanguage } from "@/context/LanguageContext";
import { useLoyaltySummary } from "@/utils/useLoyaltySummary";
import { formatCurrency, calculateDiscount, t as tApi, generateSlug } from "@/utils/helpers";
import ProductCard from "@/components/ProductCard";
import { currentRefSource, productHref, recList, trackProductView } from "@/utils/recommendations";
import ProductVariantPicker from "@/components/ProductVariantPicker";
import { normalizeFaqs, type ProductQA } from "./faq";
import ShareWithFriendButton from "@/components/chat/ShareWithFriendButton";
import type { VariantGroup, VariantItem, VariantItemFull } from "@/utils/Types/common";
import { useRouter } from "next/navigation";

function tLang(value: any, lang: 'ar' | 'en'): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    return lang === 'ar' ? (value.ar || value.en || '') : (value.en || value.ar || '');
  }
  return String(value);
}

/**
 * Whether the merchant actually wrote something: the dashboard editor saves
 * "<p>&nbsp;</p>" for an untouched field, and a table counts even when empty.
 */
function hasHtmlContent(html: string): boolean {
  if (!html) return false;
  if (/<(table|img)\b/i.test(html)) return true;
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;| /g, " ").trim() !== "";
}

type ReviewsViewer = {
  can_review: boolean;
  reason: "login_required" | "not_purchased" | "not_delivered_yet" | null;
  my_review: { rating: number; comment: string | null; image: string | null } | null;
};

type ReviewsState = {
  list: any[];
  summary: { average_rating: number; count: number; distribution: Record<string, number> };
  viewer: ReviewsViewer | null;
  page: number;
  lastPage: number;
};

/* ─── Stars ─── */
function StarRating({ value, size = 16 }: { value: number; size?: number }) {
  const rounded = Math.min(5, Math.max(0, Math.round(value || 0)));
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          style={{ width: size, height: size }}
          className={i < rounded ? "text-yellow-400 fill-yellow-400" : "text-gray-200"}
        />
      ))}
    </div>
  );
}

/* ─── Accordion ─── */
function Accordion({
  title,
  children,
  defaultOpen = false,
}: {
  title: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-gray-100">
      <div
        role="button"
        tabIndex={0}
        className="flex items-center justify-between w-full py-4 text-base font-semibold hover:text-black transition-colors cursor-pointer"
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen(!open);
          }
        }}
      >
        <span>{title}</span>
        <ChevronDown
          className={`h-5 w-5 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </div>
      {/* المحتوى موجود في الصفحة دايمًا (لجوجل) ومستخبي لحد ما العميل يفتحه */}
      <div hidden={!open} className="text-sm text-gray-600 leading-relaxed pb-4">{children}</div>
    </div>
  );
}

export default function ProductDetailClient({
  productId,
  initialProduct,
  serverFaqs = [],
  crumbs = [],
}: {
  productId: string;
  // المنتج جاي من السيرفر علشان الاسم والسعر والصورة يظهروا من أول لحظة (للعميل ولجوجل)
  initialProduct?: any;
  serverFaqs?: ProductQA[];
  /** أقسام المنتج من الرئيسي للثانوي */
  crumbs?: { name: string; path: string }[];
}) {
  const [loading, setLoading] = useState(!initialProduct);
  const [product, setProduct] = useState<any>(initialProduct ?? null);
  // Legacy fallback path only (see the render section below): used when a
  // product's data has no variant_options/variant_items to work with yet.
  const [selectedGroup, setSelectedGroup] = useState<VariantGroup | null>(
    initialProduct?.variant_items?.length > 0 ? null : initialProduct?.groups?.[0] ?? null,
  );
  const [selectedItem, setSelectedItem] = useState<VariantItem | VariantItemFull | null>(
    initialProduct?.variant_items?.[0] ?? initialProduct?.groups?.[0]?.items?.[0] ?? null,
  );
  const hasServerProduct = useRef(!!initialProduct);
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [reviewImage, setReviewImage] = useState<File | null>(null);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewsData, setReviewsData] = useState<ReviewsState | null>(null);
  const [loadingMoreReviews, setLoadingMoreReviews] = useState(false);
  const [relatedProducts, setRelatedProducts] = useState<any[]>([]);
  const [complementaryProducts, setComplementaryProducts] = useState<any[]>([]);
  // «كمّل اللوك»: pieces that go with this one (fashion only, from the AI model)
  const [outfitProducts, setOutfitProducts] = useState<any[]>([]);
  const [selectedBoughtTogether, setSelectedBoughtTogether] = useState<string[]>([]);
  const [isImageZooming, setIsImageZooming] = useState(false);
  const [zoomPosition, setZoomPosition] = useState({ x: 50, y: 50 });
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const handleImageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomPosition({ x, y });
  };

  // Fullscreen lightbox — works on touch (mobile/tablet) and desktop alike
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [lightboxScale, setLightboxScale] = useState(1);
  const [lightboxOffset, setLightboxOffset] = useState({ x: 0, y: 0 });
  const lightboxDragRef = useRef<{ startX: number; startY: number; startOffsetX: number; startOffsetY: number } | null>(null);
  const lastTapRef = useRef(0);

  useEffect(() => {
    document.body.style.overflow = lightboxOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [lightboxOpen]);

  const openLightbox = () => {
    setLightboxScale(1);
    setLightboxOffset({ x: 0, y: 0 });
    setLightboxOpen(true);
  };

  const closeLightbox = () => setLightboxOpen(false);

  const toggleLightboxZoom = (clientX: number, clientY: number, rect: DOMRect) => {
    if (lightboxScale > 1) {
      setLightboxScale(1);
      setLightboxOffset({ x: 0, y: 0 });
    } else {
      setLightboxScale(2.2);
      setLightboxOffset({
        x: (rect.width / 2 - (clientX - rect.left)) * 1.2,
        y: (rect.height / 2 - (clientY - rect.top)) * 1.2,
      });
    }
  };

  const handleLightboxPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const now = Date.now();
    const isDoubleTap = now - lastTapRef.current < 300;
    lastTapRef.current = now;
    if (isDoubleTap) {
      toggleLightboxZoom(e.clientX, e.clientY, rect);
      lightboxDragRef.current = null;
      return;
    }
    if (lightboxScale > 1) {
      lightboxDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        startOffsetX: lightboxOffset.x,
        startOffsetY: lightboxOffset.y,
      };
    }
  };

  const handleLightboxPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = lightboxDragRef.current;
    if (!drag) return;
    setLightboxOffset({
      x: drag.startOffsetX + (e.clientX - drag.startX),
      y: drag.startOffsetY + (e.clientY - drag.startY),
    });
  };

  const endLightboxDrag = () => { lightboxDragRef.current = null; };

  const { addToCart, state: cartState } = useCart();
  const { state: authState } = useAuth();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const { t, lang, dir } = useLanguage();
  const { summary: loyaltySummary } = useLoyaltySummary();
  const router = useRouter();

  // Reset quantity and jump the gallery to the variant's own image when the variant changes
  useEffect(() => {
    setQuantity(1);
    setActiveImageIndex(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedItem?.id]);

  // quiet: تحديث في الخلفية (المخزون والمفضلة) من غير شاشة تحميل ومن غير ما نغيّر اختيار العميل
  const fetchProduct = async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const response = await api.get(`/products/${productId}`);
      if (response.data.status) {
        const p = response.data.data;
        setProduct(p);
        if (!quiet) setActiveImageIndex(0);
        if (quiet) {
          setSelectedItem((prev) =>
            prev ? (p.variant_items ?? []).find((v: VariantItemFull) => v.id === prev.id) ?? prev : prev,
          );
        } else if (p.variant_items?.length > 0) {
          // Preselect the first purchasable combination, whatever shape it
          // is - full, or a single dimension - so price/stock/image are
          // never blank on first load.
          setSelectedItem(p.variant_items[0]);
        } else if (p.groups?.length > 0) {
          setSelectedGroup(p.groups[0]);
          setSelectedItem(p.groups[0].items?.[0] || null);
        }
        // Redirect to correct slug if name changed
        const correctSlug = generateSlug(tApi(p.name, lang))
        const currentPath = window.location.pathname
        const expectedPath = `/product/${productId}/${correctSlug}`
        if (correctSlug && !currentPath.endsWith(correctSlug)) {
          window.history.replaceState(null, '', expectedPath)
        }
        // Fetch related + complementary from API
        fetchRelated(p.category_id || p.category?.id);
      }
    } catch (error: any) {
      if (!quiet) toast.error(error.response?.data?.message || t('product.errorLoadingProduct'));
    } finally {
      setLoading(false);
    }
  };

  const fetchRelated = async (categoryId?: number) => {
    const mapProducts = (data: any[]) =>
      data
        .filter((p: any) => String(p.id) !== productId)
        .map((p: any) => ({
          id: String(p.id),
          name: p.name,
          price: p.price_after || p.price,
          originalPrice: p.price_before,
          image: p.images?.[0] || p.image || "/pl1.jpg",
          discount: p.discount || 0,
          rating: p.reviews?.average_rating || 0,
          reviewsCount: p.reviews?.count || 0,
          colors: p.colors,
        }));

    // All three come from the AI model; the backend fills any gap with the
    // old same-category rules, so a section is never empty because of it.
    const [relatedRes, compRes, outfitRes] = await Promise.allSettled([
      api.get(`/products/${productId}/related`, { params: { limit: 8 } }),
      api.get(`/products/${productId}/bundle`, { params: { limit: 5 } }),
      api.get(`/products/${productId}/outfit`),
    ]);

    // Similar products
    let related: any[] | null = relatedRes.status === "fulfilled" ? recList(relatedRes.value) : null;
    if (related === null) {
      // The link itself failed: the old way, so the section still shows.
      try {
        related = recList(await api.get(`/product/filter?related_to=${productId}&per_page=8`));
      } catch {
        related = [];
      }
    }
    setRelatedProducts(mapProducts(related).slice(0, 8));

    // Bought together / buy together and save (discounted pieces)
    let comp: any[] | null = compRes.status === "fulfilled" ? recList(compRes.value) : null;
    if (comp === null) {
      try {
        comp = recList(
          await (categoryId
            ? api.get(`/products?category_id=${categoryId}&limit=10`)
            : api.get(`/product/discounted`)),
        );
      } catch {
        comp = [];
      }
    }
    setComplementaryProducts(mapProducts(comp).slice(0, 5));

    // Complete the look: one whole outfit, or nothing
    setOutfitProducts(outfitRes.status === "fulfilled" ? mapProducts(recList(outfitRes.value)) : []);
  };

  /**
   * The list, the totals over every review (not just this page) and what this
   * visitor may do - review, or why not - all come from one call. The token,
   * when there is one, lets the API recognise a customer who bought it.
   */
  const fetchReviews = async (page = 1) => {
    try {
      const res = await api.get(`/products/${productId}/reviews`, { params: { page, per_page: 10 } });
      if (!res.data.status) return;
      const list: any[] = Array.isArray(res.data.data) ? res.data.data : [];
      setReviewsData((prev) => ({
        list: page > 1 && prev ? [...prev.list, ...list] : list,
        summary: res.data.summary ?? { average_rating: 0, count: list.length, distribution: {} },
        viewer: res.data.viewer ?? null,
        page: res.data.pagination?.current_page ?? page,
        lastPage: res.data.pagination?.last_page ?? page,
      }));
    } catch {
      // silent
    }
  };

  const loadMoreReviews = async () => {
    if (!reviewsData || loadingMoreReviews) return;
    setLoadingMoreReviews(true);
    await fetchReviews(reviewsData.page + 1);
    setLoadingMoreReviews(false);
  };

  useEffect(() => {
    fetchProduct(hasServerProduct.current);
    hasServerProduct.current = false;
    window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, lang]);

  // One view per product opened, with where the click came from (?ref=),
  // so the AI model learns what people look at.
  useEffect(() => {
    trackProductView(productId, currentRefSource());
  }, [productId]);

  // Again once the session is known: whether this visitor may review depends on it.
  useEffect(() => {
    if (authState.isLoading) return;
    fetchReviews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, authState.isLoading, authState.isAuthenticated]);

  // A customer editing their review starts from what they wrote before.
  useEffect(() => {
    const mine = reviewsData?.viewer?.my_review;
    if (mine) {
      setReviewRating(mine.rating || 5);
      setReviewText(mine.comment || "");
    }
  }, [reviewsData?.viewer?.my_review]);

  const handleAddToCart = async () => {
    if (!authState.isAuthenticated) {
      toast.info(t('product.loginFirst'));
      return;
    }
    try {
      setAddingToCart(true);
      // Already in the cart: it takes the quantity picked here, or says so.
      const res = await addToCart(product!.id, quantity, selectedItem?.id || null, null, { setQuantity: true });
      if (res.outcome === 'already') toast.info(t('product.alreadyInCart'));
      else if (res.outcome === 'updated') toast.success(t('product.cartQtyUpdated', { qty: res.quantity }));
      else toast.success(t('product.addedToCart'));
    } catch (error: any) {
      toast.error(error.response?.data?.message || t('product.errorAdding'));
    } finally {
      setAddingToCart(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!authState.isAuthenticated) {
      toast.info(t('product.loginFirst'));
      return;
    }
    try {
      await toggleWishlist(product!.id);
      fetchProduct(true);
    } catch {
      toast.error(t('common.error'));
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authState.isAuthenticated) {
      toast.info(t('product.loginFirstToReview'));
      return;
    }
    try {
      setReviewSubmitting(true);
      const formData = new FormData();
      formData.append("rating", reviewRating.toString());
      formData.append("comment", reviewText);
      formData.append("product_id", productId);
      if (reviewImage) {
        formData.append("image", reviewImage);
      }

      await api.post(`/products/${productId}/reviews`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success(t('product.reviewSaved'));
      setReviewImage(null);
      fetchReviews();
    } catch (error: any) {
      toast.error(error.response?.data?.message || t('product.reviewSubmitFailed'));
    } finally {
      setReviewSubmitting(false);
    }
  };

  /* ─── Loading ─── */
  if (loading) {
    return (
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "48px 20px" }}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="skeleton aspect-square rounded-2xl" />
          <div className="space-y-4">
            <div className="skeleton h-8 w-3/4 rounded-lg" />
            <div className="skeleton h-6 w-1/4 rounded-lg" />
            <div className="skeleton h-10 w-1/3 rounded-lg" />
            <div className="skeleton h-12 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div
        style={{ maxWidth: 1200, margin: "0 auto", padding: "80px 20px" }}
        className="text-center"
      >
        <p className="text-2xl" style={{ color: "#666" }}>
          {t('product.productNotFound')}
        </p>
        <Link href="/" className="btn-primary mt-6 inline-block">
          {t('product.backToHome')}
        </Link>
      </div>
    );
  }

  /* ─── Derived data ─── */
  const currentPrice = selectedItem?.price_after || product.price_after || product.price;
  const originalPrice = selectedItem?.price_before || product.price_before || 0;
  const discountPct = calculateDiscount(originalPrice, currentPrice);

  // Loyalty points product: the detail endpoint doesn't send affordable/points_short
  // (those are only computed by /loyalty/products), so we derive them here from the
  // balance we already have via useLoyaltySummary — not invented, just compared.
  const isPointsProduct = product.points_price != null;
  const pointsShort =
    isPointsProduct && loyaltySummary ? Math.max(0, product.points_price! - (loyaltySummary.available_balance ?? loyaltySummary.balance)) : 0;
  const insufficientPoints = isPointsProduct && loyaltySummary != null && pointsShort > 0;

  // The merchant's own size chart from the dashboard. No chart, no link - the
  // fixed measurements table this page used to show fitted almost nothing.
  const sizeGuideHtml = tLang(product.size_guide, lang);
  const hasSizeGuide = hasHtmlContent(sizeGuideHtml);
  const sizeGuideLink = hasSizeGuide ? (
    <button
      type="button"
      onClick={() => setSizeGuideOpen(true)}
      className="text-xs text-primary hover:underline font-medium cursor-pointer shrink-0"
    >
      {t('product.sizeGuide')}
    </button>
  ) : null;
  const baseImages = product.images?.length > 0 ? product.images : ["/pl1.jpg"];
  // A combination's own photos, if it has any, replace the gallery entirely -
  // a customer picking "Red" should see red, not red mixed in with every
  // other colour's product shots. Falls back to the product's own images
  // only when this combination has none of its own.
  const images = selectedItem?.images && selectedItem.images.length > 0
    ? selectedItem.images
    : selectedItem?.image
      ? [selectedItem.image]
      : baseImages;
  const features = Array.isArray(product.prod_features) && product.prod_features.length > 0
    ? product.prod_features.map((f: any) => typeof f === 'object' ? tApi(f.name || f, lang) : f)
    : Array.isArray(product.features)
      ? product.features.filter(Boolean).map((f: any) => typeof f === 'object' ? tApi(f, lang) : f)
      : [];
  const handleAddBoughtTogether = async () => {
    if (!authState.isAuthenticated) {
      toast.info(t('product.loginFirstToAddToCart'));
      return;
    }
    try {
      setAddingToCart(true);
      // Lines already in the cart keep their quantity.
      let added = 0;
      // Add main product if selected
      if (selectedBoughtTogether.includes(String(product.id))) {
        const res = await addToCart(product.id, 1, selectedItem?.id || null);
        if (res.outcome !== 'already') added++;
      }
      // Add other selected products
      for (const prodId of selectedBoughtTogether) {
        if (prodId !== String(product.id)) {
          const res = await addToCart(Number(prodId), 1);
          if (res.outcome !== 'already') added++;
        }
      }
      if (added === 0) toast.info(t('product.allAlreadyInCart'));
      else toast.success(t('product.selectedProductsAdded'));
    } catch (error: any) {
      toast.error(t('product.errorAddingProducts'));
    } finally {
      setAddingToCart(false);
    }
  };

  const toggleBoughtTogether = (id: string) => {
    setSelectedBoughtTogether(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const calculateTotalBoughtTogether = () => {
    let total = 0;
    if (selectedBoughtTogether.includes(String(product.id))) {
      total += currentPrice;
    }
    complementaryProducts.forEach(p => {
      if (selectedBoughtTogether.includes(String(p.id))) {
        total += p.price;
      }
    });
    return total;
  };

  const loadedFaqs = normalizeFaqs(
    Array.isArray(product.qas) && product.qas.length > 0 ? product.qas : product.faqs,
    lang
  );
  // لو المنتج اتحمل من غير أسئلة باللغة دي، بنستخدم اللي جت من السيرفر
  const faqs = loadedFaqs.length > 0 ? loadedFaqs : serverFaqs;
  const rawStock = selectedItem?.quantity ?? product.quantity ?? null;
  const maxStock = rawStock ?? 999;
  const maxOrderQty = product.max_order_quantity ?? null;
  const maxQty = maxOrderQty !== null
    ? Math.min(maxStock, maxOrderQty)
    : maxStock === 999 ? 999 : maxStock;
  const stockKnown = rawStock !== null;
  const inStock = product.in_stock !== false && product.quantity !== 0 && maxStock > 0;

  // Reviews: totals over every visible review come from the API (until they
  // arrive, from the product payload), never from the one page in memory.
  const reviewsList: any[] = reviewsData?.list ?? [];
  const reviewCount = reviewsData?.summary.count ?? product.reviews?.count ?? 0;
  const avgRating = Number(reviewsData?.summary.average_rating ?? product.reviews?.average_rating ?? 0);
  const ratingDistribution = reviewsData?.summary.distribution ?? {};
  const reviewViewer = reviewsData?.viewer ?? null;
  const loginHref = `/login?redirect=${encodeURIComponent(`/product/${productId}`)}`;

  const wishlisted = product.is_fav || isInWishlist(product.id);

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px 20px" }}>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm mb-6 overflow-x-auto scrollbar-hide whitespace-nowrap" style={{ color: "#666" }}>
        <Link href="/" className="hover:text-black transition-colors shrink-0">
          {t('header.home')}
        </Link>
        <span className="shrink-0">/</span>
        {crumbs.length > 0 ? crumbs.map((c) => (
          <span key={c.path} className="flex items-center gap-2 shrink-0">
            <Link href={c.path} className="hover:text-black transition-colors">{c.name}</Link>
            <span>/</span>
          </span>
        )) : product.category && (
          <>
            <Link href="/products" className="hover:text-black transition-colors shrink-0">
              {tApi(product.category, lang)}
            </Link>
            <span className="shrink-0">/</span>
          </>
        )}
        <span style={{ color: "#212121" }} className="truncate max-w-[160px] sm:max-w-[280px] shrink-0">
          {tApi(product.name, lang)}
        </span>
      </nav>

      {/* Mobile: Brand + Title + Rating above the image */}
      <div className="lg:hidden mb-4">
        {product?.brand?.id ? (
          <Link
            href={`/brand/${product.brand.id}`}
            className="text-sm font-semibold text-[#B45309] hover:underline inline-block"
          >
            {tApi(product.brand.name ?? product.brand, lang)}
          </Link>
        ) : product?.brand ? (
          <span className="text-sm font-semibold text-[#B45309] block">
            {tApi(typeof product.brand === "object" ? product.brand.name : product.brand, lang)}
          </span>
        ) : null}

        <h1 className="text-xl font-bold leading-tight mt-1" style={{ color: "#212121" }}>
          {tApi(product.name, lang)}
        </h1>

        <div className="flex items-center gap-2 mt-2">
          <StarRating value={avgRating} />
          <span style={{ fontSize: 14, color: "#666" }}>
            {avgRating > 0 ? `${avgRating.toFixed(1)} ` : ""}
            ({(reviewCount ?? 0).toLocaleString("en-US")} {t('product.reviewsCount')})
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">
        {/* ═══ Column 1: Images ═══ */}
        <div className="flex flex-col lg:flex-row gap-2 sm:gap-3">
          {/* Thumbnails rail — صف أفقي تحت الصورة الرئيسية على الموبايل/التابلت، وعمود جنبها (يمين) على الشاشات الكبيرة */}
          {images.length > 1 && (
            <div className="order-2 lg:order-1 flex flex-row lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible lg:overflow-y-auto scrollbar-hide lg:w-16 lg:max-h-[520px] lg:flex-shrink-0">
              {images.map((img: string, index: number) => (
                <button
                  key={index}
                  onClick={() => setActiveImageIndex(index)}
                  className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-lg overflow-hidden flex-shrink-0 border-2 transition-colors ${
                    index === activeImageIndex ? "border-black" : "border-gray-200 hover:border-gray-400"
                  }`}
                  style={{ backgroundColor: "#F5F5F5" }}
                  aria-label={t('product.imageAlt', { index: index + 1 })}
                >
                  <Image
                    src={typeof img === "string" ? img : "/pl1.jpg"}
                    alt={`${tApi(product.name, lang)} ${index + 1}`}
                    fill
                    className="object-contain"
                    sizes="64px"
                  />
                </button>
              ))}
            </div>
          )}

          {/* الصورة الرئيسية */}
          <div className="relative order-1 lg:order-2 w-full lg:flex-1 rounded-2xl overflow-hidden aspect-square" style={{ backgroundColor: "#F5F5F5" }}>
            <div
              className="relative w-full h-full overflow-hidden cursor-zoom-in"
              onMouseEnter={() => setIsImageZooming(true)}
              onMouseLeave={() => setIsImageZooming(false)}
              onMouseMove={handleImageMouseMove}
              onClick={openLightbox}
            >
              <Image
                src={typeof images[activeImageIndex] === "string" ? images[activeImageIndex] : "/pl1.jpg"}
                alt=""
                aria-hidden="true"
                fill
                className="object-cover scale-125 blur-lg opacity-25"
                sizes="64px"
              />
              <Image
                src={typeof images[activeImageIndex] === "string" ? images[activeImageIndex] : "/pl1.jpg"}
                alt={`${tApi(product.name, lang)} ${activeImageIndex + 1}`}
                fill
                className="object-contain scale-105"
                sizes="(max-width: 1024px) 100vw, 50vw"
                priority={activeImageIndex === 0}
              />
              {isImageZooming && (
                <div
                  className="absolute inset-0 z-20 hidden lg:block pointer-events-none"
                  style={{
                    backgroundImage: `url(${typeof images[activeImageIndex] === "string" ? images[activeImageIndex] : "/pl1.jpg"})`,
                    backgroundRepeat: "no-repeat",
                    backgroundSize: "200%",
                    backgroundPosition: `${zoomPosition.x}% ${zoomPosition.y}%`,
                  }}
                />
              )}
              <span className="absolute bottom-2 end-2 sm:bottom-3 sm:end-3 bg-black/50 text-white rounded-full p-1.5 sm:p-2 pointer-events-none z-10">
                <ZoomIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
            </div>
          </div>
        </div>

        {/* ═══ Lightbox: fullscreen viewer with double-tap/double-click zoom + drag-to-pan — works on mobile, tablet, and desktop ═══ */}
        
      {/* Size Guide Modal - the chart the merchant wrote for this product */}
      {sizeGuideOpen && hasSizeGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSizeGuideOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl relative max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            dir={dir}
          >
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-4">
              <h3 className="text-lg font-bold text-gray-900">{t('product.sizeGuide')}</h3>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                className="p-1 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                aria-label={t('common.close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className="overflow-x-auto text-sm text-gray-700 leading-relaxed [&_p]:mb-2 [&_table]:w-full [&_table]:border-collapse [&_table]:text-center [&_td]:border [&_td]:border-gray-200 [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:border-gray-200 [&_th]:bg-gray-50 [&_th]:px-3 [&_th]:py-2 [&_th]:font-semibold [&_tr:first-child_td]:bg-gray-50 [&_tr:first-child_td]:font-semibold [&_img]:max-w-full [&_img]:h-auto"
              dangerouslySetInnerHTML={{ __html: sizeGuideHtml }}
            />
          </div>
        </div>
      )}

      {lightboxOpen && (
          <div
            className="fixed inset-0 z-[1200] bg-black/95 flex items-center justify-center touch-none"
            onClick={closeLightbox}
          >
            <button
              onClick={(e) => { e.stopPropagation(); closeLightbox(); }}
              className="absolute top-4 end-4 sm:top-6 sm:end-6 z-10 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              aria-label={t('common.close')}
            >
              <X className="w-6 h-6" />
            </button>

            {images.length > 1 && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIndex((i) => (i - 1 + images.length) % images.length);
                    setLightboxScale(1);
                    setLightboxOffset({ x: 0, y: 0 });
                  }}
                  className="absolute top-1/2 -translate-y-1/2 start-2 sm:start-6 z-10 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                  aria-label={t('product.previousImage')}
                >
                  {dir === 'rtl' ? <ChevronRight className="w-6 h-6" /> : <ChevronLeft className="w-6 h-6" />}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIndex((i) => (i + 1) % images.length);
                    setLightboxScale(1);
                    setLightboxOffset({ x: 0, y: 0 });
                  }}
                  className="absolute top-1/2 -translate-y-1/2 end-2 sm:end-6 z-10 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                  aria-label={t('product.nextImage')}
                >
                  {dir === 'rtl' ? <ChevronLeft className="w-6 h-6" /> : <ChevronRight className="w-6 h-6" />}
                </button>
              </>
            )}

            <div
              className="relative w-full h-full max-w-4xl max-h-[85vh] m-auto overflow-hidden"
              onClick={(e) => e.stopPropagation()}
              onPointerDown={handleLightboxPointerDown}
              onPointerMove={handleLightboxPointerMove}
              onPointerUp={endLightboxDrag}
              onPointerLeave={endLightboxDrag}
              style={{ cursor: lightboxScale > 1 ? "grab" : "zoom-in", touchAction: "none" }}
            >
              <div
                className="relative w-full h-full transition-transform"
                style={{
                  transform: `translate(${lightboxOffset.x}px, ${lightboxOffset.y}px) scale(${lightboxScale})`,
                  transitionDuration: lightboxDragRef.current ? "0ms" : "200ms",
                }}
              >
                <Image
                  src={typeof images[activeImageIndex] === "string" ? images[activeImageIndex] : "/pl1.jpg"}
                  alt={`${tApi(product.name, lang)} ${activeImageIndex + 1}`}
                  fill
                  className="object-contain pointer-events-none"
                  sizes="100vw"
                />
              </div>
            </div>

            <p className="absolute bottom-4 sm:bottom-6 inset-x-0 text-center text-white/60 text-xs">
              {t('product.doubleTapToZoom')}
            </p>
          </div>
        )}

        {/* ═══ Column 2: Product Details ═══ */}
        <div className="flex flex-col">
          {/* Brand — desktop only, shown above the image on mobile */}
          {product?.brand?.id ? (
            <Link
              href={`/brand/${product.brand.id}`}
              className="hidden lg:inline-block text-sm font-semibold text-[#B45309] hover:underline mb-1 self-start"
            >
              {tApi(product.brand.name ?? product.brand, lang)}
            </Link>
          ) : product?.brand ? (
            <span className="hidden lg:block text-sm font-semibold text-[#B45309] mb-1">
              {tApi(typeof product.brand === "object" ? product.brand.name : product.brand, lang)}
            </span>
          ) : null}

          {/* Title — desktop only, shown above the image on mobile */}
          <h2 className="hidden lg:block text-xl md:text-2xl font-bold leading-tight" style={{ color: "#212121" }}>
            {tApi(product.name, lang)}
          </h2>

          {/* Rating — desktop only, shown above the image on mobile */}
          <div className="hidden lg:flex items-center gap-2 mt-2">
            <StarRating value={avgRating} />
            <span style={{ fontSize: 14, color: "#666" }}>
              {avgRating > 0 ? `${avgRating.toFixed(1)} · ` : ""}
              {(reviewCount ?? 0).toLocaleString("en-US")} {t('product.reviewsCount')}
            </span>
          </div>

          {/* Price */}
          {isPointsProduct ? (
            <>
              <div className="text-3xl font-bold mt-4 text-black">
                {product.points_price!.toLocaleString("en-US")} {t('loyalty.pointsUnit')}
              </div>
              {insufficientPoints && (
                <p className="text-sm font-medium text-red-600 mt-1.5">
                  {t('loyalty.pointsShort', { points: pointsShort })}
                </p>
              )}
            </>
          ) : (
            <>
              <div className={`text-3xl font-bold mt-4 ${discountPct > 0 ? "text-red-600" : "text-black"}`}>
                {(currentPrice ?? 0).toLocaleString("en-US")} {t('common.egp')}
              </div>

              {/* Original Price + Discount */}
              {originalPrice > currentPrice && (
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xl font-semibold text-gray-600 price-old">
                    {(originalPrice ?? 0).toLocaleString("en-US")} {t('common.egp')}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-sm font-bold bg-red-100 text-red-700">
                    -{discountPct}%
                  </span>
                </div>
              )}
            </>
          )}

          {/* Stock Status + Returnable */}
          <div className="flex items-center gap-3 mt-3 flex-wrap">
            {inStock ? (
              <div className="flex items-center gap-1.5 text-sm font-medium text-[#16a34a]">
                <span className="w-2 h-2 rounded-full bg-[#16a34a]" />
                {t('product.inStock')}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-sm font-medium text-red-500">
                <span className="w-2 h-2 rounded-full bg-red-500" />
                {t('product.outOfStock')}
              </div>
            )}
          </div>

          {/* Vendor */}
          {product?.vendor?.store_name && (
            <p className="text-sm mt-3" style={{ color: "#666" }}>
              {t('product.store')}:{" "}
              <Link
                href={`/vendor/${product.vendor.id}`}
                className="font-medium hover:text-primary transition-colors"
                style={{ color: "#212121" }}
              >
                {tApi(product.vendor.store_name, lang)}
              </Link>
            </p>
          )}

          {/* ── Variant Selection ── */}
          {/* Colour first, then only that colour's sizes - see ProductVariantPicker. */}
          {product.variant_items && product.variant_items.length > 0 ? (
            <ProductVariantPicker
              options={product.variant_options}
              items={product.variant_items}
              selectedItem={selectedItem as VariantItemFull | null}
              onSelect={(item) => setSelectedItem(item)}
              basePriceAfter={product.price_after}
              lang={lang}
              labels={{
                color: t('product.color'),
                allColors: t('product.allColors'),
                chooseOption: t('product.chooseOption'),
                outOfStock: t('product.outOfStock'),
              }}
              headerAction={sizeGuideLink}
            />
          ) : !(product.groups && product.groups.length > 0) ? (
            sizeGuideLink && <div className="mt-4">{sizeGuideLink}</div>
          ) : (
            // Legacy fallback: only reached for a response with no
            // variant_options/variant_items (an old cached payload during a
            // deploy, for instance). Kept as-is; not the path new data takes.
            product.groups && product.groups.length > 0 && (
              <div className="mt-5">
                <p className="text-sm font-medium mb-2" style={{ color: "#212121" }}>
                  {t('product.chooseColor')}
                </p>
                <div className="flex flex-wrap gap-2 mb-3">
                  {product.groups.map((group: VariantGroup, idx: number) => (
                    <button
                      key={idx}
                      className={`w-10 h-10 rounded-full border-2 transition-all hover:scale-110 ${selectedGroup?.value === group.value
                        ? "border-black ring-2 ring-offset-2 ring-black"
                        : "border-transparent"
                        }`}
                      style={{ backgroundColor: group.meta?.code || "#ddd" }}
                      onClick={() => {
                        setSelectedGroup(group);
                        setSelectedItem(group.items?.[0] || null);
                      }}
                      aria-label={group.value}
                    />
                  ))}
                </div>

                {selectedGroup && selectedGroup.items.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedGroup.items.map((item: VariantItem) => (
                      <button
                        key={item.id}
                        className={`px-4 py-2 text-sm font-medium border-2 rounded-lg transition-colors ${selectedItem?.id === item.id
                          ? "border-black bg-black text-white"
                          : "border-gray-200 hover:border-gray-400"
                          }`}
                        onClick={() => setSelectedItem(item)}
                      >
                        {Object.entries(item.attrs).map(([k, v]) => (
                          <span key={k}>{tApi(v, lang)}</span>
                        ))}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          )}

          {/* ── Quantity ── */}
          {inStock && (
            <>
              <div className="flex items-center gap-4 mt-4">
                <div className="flex items-center border-2 border-gray-200 rounded-xl overflow-hidden w-fit">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="px-4 py-2.5 text-lg font-medium hover:bg-gray-50 transition-colors"
                    disabled={quantity <= 1}
                  >
                    -
                  </button>
                  <span className="px-5 py-2.5 text-base font-semibold border-x-2 border-gray-200">
                    {quantity}
                  </span>
                  <button
                    onClick={() => setQuantity(Math.min(maxQty, quantity + 1))}
                    className="px-4 py-2.5 text-lg font-medium hover:bg-gray-50 transition-colors"
                    disabled={quantity >= maxQty}
                  >
                    +
                  </button>
                </div>
                {stockKnown && maxStock <= 10 && (
                  <div className="text-sm">
                    <span className="text-gray-500">{t('product.availableQty')}: </span>
                    <span className={`font-semibold ${maxStock <= 3 ? 'text-red-600' : 'text-amber-500'}`}>
                      {maxStock} {t('product.pieces')}
                    </span>
                    {maxStock <= 3 && (
                      <span className="text-red-600 text-xs block font-medium">{t('product.lastPieces')}</span>
                    )}
                  </div>
                )}
                {maxOrderQty !== null && (
                  <p className="text-xs text-gray-500 mt-1">
                    {t('product.maxOrderQty')}: <span className="font-semibold text-gray-600">{maxOrderQty} {t('product.pieces')}</span>
                  </p>
                )}
              </div>
            </>
          )}
          {!inStock && (
            <div className="mt-4 px-4 py-3 bg-gray-100 rounded-xl text-center">
              <p className="text-base font-semibold text-gray-500">{t('product.outOfStockInInventory')}</p>
            </div>
          )}

          {/* ── Action Buttons ── */}
          {/* Buy Now */}
          <button
            onClick={async () => {
              if (!authState.isAuthenticated) { toast.info(t('product.loginFirst')); return; }
              try {
                setAddingToCart(true);
                // Already in the cart: no second line, just the quantity picked here.
                await addToCart(product!.id, quantity, selectedItem?.id || null, null, { setQuantity: true });
                router.push('/checkout');
              } catch (error: any) {
                toast.error(error.response?.data?.message || t('product.errorAdding'));
                setAddingToCart(false);
              }
            }}
            disabled={addingToCart || !inStock || insufficientPoints}
            className="w-full h-12 bg-black text-white text-base font-semibold rounded-xl hover:bg-gray-900 transition-colors mt-5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {addingToCart ? t('product.adding') : t('product.buyNow')}
          </button>

          {/* Add to Cart */}
          <button
            onClick={handleAddToCart}
            disabled={addingToCart || !inStock || insufficientPoints}
            className="w-full h-12 bg-white text-black text-base font-semibold rounded-xl border-2 border-black hover:bg-gray-50 transition-colors mt-3 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <ShoppingCart className="w-5 h-5" />
            {t('product.addToCart')}
          </button>

          {/* Already in the cart (this size/colour): say so before they press add again. */}
          {(() => {
            const line = cartState.items.find(
              (i) =>
                Number(i.productId) === Number(product.id) &&
                (i.variant_item_id ? Number(i.variant_item_id) : null) === (selectedItem?.id ? Number(selectedItem.id) : null),
            );
            if (!line) return null;
            return (
              <p className="mt-2 text-xs text-green-700 flex items-center justify-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5" />
                {t('product.inCartHint', { qty: line.quantity })}
                <span className="text-gray-300">·</span>
                <Link href="/cart" className="font-semibold underline">
                  {t('product.viewCart')}
                </Link>
              </p>
            );
          })()}

          {/* Add to Wishlist */}
          <button
            onClick={handleToggleWishlist}
            className={`w-full h-11 text-sm font-medium rounded-xl border transition-colors mt-2 flex items-center justify-center gap-2 ${wishlisted
              ? "bg-red-50 text-red-500 border-red-200"
              : "bg-white text-gray-700 border-gray-200 hover:border-gray-400 hover:text-black"
              }`}
          >
            <Heart className="w-4 h-4" fill={wishlisted ? "currentColor" : "none"} />
            {wishlisted ? t('product.inWishlist') : t('product.addToWishlist')}
          </button>

          {/* Send to a friend (customer chat) */}
          <ShareWithFriendButton productId={Number(product.id)} />

          {/* ── Feature Values ── */}
          {Array.isArray(product.feature_values) && product.feature_values.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-6 pt-6 border-t border-gray-100">
              {product.feature_values.map((f: any) => (
                <div
                  key={f.id}
                  className="flex flex-col items-center text-center gap-1 sm:gap-1.5 p-2 sm:p-3 rounded-xl bg-gray-50"
                >
                  {f.logo_url ? (
                    <img src={f.logo_url} alt={f.title} className="w-5 h-5 sm:w-6 sm:h-6 object-contain" />
                  ) : (
                    <span className="w-5 h-5 sm:w-6 sm:h-6" />
                  )}
                  <span className="text-[10px] sm:text-xs font-semibold text-gray-800">{f.title}</span>
                  {f.value && <span className="text-[10px] sm:text-xs text-gray-500">{f.value}</span>}
                </div>
              ))}
            </div>
          )}

          {/* ── Features ── */}
          {features.length > 0 && (
            <div className="mt-6 p-5 bg-gray-50 rounded-2xl space-y-4">
              {features.map((f: string, i: number) => (
                <div key={i} className="text-sm text-gray-700 leading-relaxed" dangerouslySetInnerHTML={{ __html: f }} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Video: full width, below image + buy box ── */}
          {product.video && (
            <div className="mt-8">
              <h3 className="text-base font-bold mb-3">{t('product.productVideo')}</h3>
              <div className="relative w-full rounded-2xl overflow-hidden bg-black aspect-video">
                <video
                  src={product.video}
                  controls
                  className="w-full h-full object-contain"
                  poster={typeof product.images?.[0] === "string" ? product.images[0] : undefined}
                />
              </div>
            </div>
          )}

          {/* ── Accordions: 2 columns on wide screens ── */}
          <div className="mt-6 border-t border-gray-100 grid grid-cols-1 lg:grid-cols-2 lg:gap-x-8 lg:divide-x rtl:lg:divide-x-reverse lg:divide-gray-100">
            {/* Column A: Specs + Description */}
            <div>
              {Array.isArray(product.attributes) && product.attributes.length > 0 && (
                <Accordion title={t('product.specifications')}>
                  <div className="divide-y divide-gray-200 border border-gray-200 rounded-xl overflow-hidden bg-white">
                    {product.attributes.map((attr: { name: string; value: string }, idx: number) => (
                      <div
                        key={idx}
                        className={`flex items-center text-sm ${idx % 2 === 0 ? "bg-white" : "bg-gray-50"}`}
                      >
                        <span className="w-1/2 px-4 py-2.5 font-medium text-gray-700 border-e border-gray-200">
                          {attr.name}
                        </span>
                        <span className="w-1/2 px-4 py-2.5 text-gray-600">
                          {attr.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </Accordion>
              )}

              {product.long_description && (
                <Accordion title={t('product.description')}>
                  <div
                    className="leading-relaxed prose prose-sm max-w-none text-gray-700 [&_p]:mb-3 [&_br]:block [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:list-decimal [&_ol]:ps-5"
                    dangerouslySetInnerHTML={{ __html: tLang(product.long_description, lang) }}
                  />
                </Accordion>
              )}
            </div>

            {/* Column B: Reviews + FAQ */}
            <div className="lg:ps-8">
            <Accordion title={`${t('product.reviews')} ${reviewCount > 0 ? `(${reviewCount})` : ""}`} defaultOpen={reviewCount > 0}>
              {/* Only buyers review here, like Amazon - said up front, since it is what makes the stars worth reading */}
              <p className="flex items-center gap-1.5 text-xs text-gray-500 mb-4">
                <BadgeCheck className="w-4 h-4 text-green-600 shrink-0" />
                {t('product.reviewsFromBuyersOnly')}
              </p>

              {/* Rating Summary - over every review, not just the page loaded */}
              {reviewCount > 0 && (
                <div className="flex flex-col sm:flex-row gap-6 p-5 bg-gray-50 rounded-2xl mb-6">
                  {/* Big Average */}
                  <div className="flex flex-col items-center justify-center min-w-[100px]">
                    <span className="text-5xl font-black text-gray-900">{avgRating.toFixed(1)}</span>
                    <div className="flex gap-0.5 my-1.5">
                      {[1, 2, 3, 4, 5].map(n => (
                        <Star key={n} className={`w-4 h-4 ${n <= Math.round(avgRating) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200 fill-gray-200'}`} />
                      ))}
                    </div>
                    <span className="text-xs text-gray-500">{reviewCount} {t('product.reviewsCount')}</span>
                  </div>
                  {/* Bars */}
                  <div className="flex-1 space-y-1.5">
                    {[5, 4, 3, 2, 1].map(n => {
                      const count = Number(ratingDistribution[String(n)] ?? 0);
                      const pct = reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0;
                      return (
                        <div key={n} className="flex items-center gap-2">
                          <span className="text-xs text-gray-500 w-4 text-end">{n}</span>
                          <Star className="w-3 h-3 fill-yellow-400 text-yellow-400 flex-shrink-0" />
                          <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                            <div className="h-full bg-yellow-400 rounded-full transition-all" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs text-gray-500 w-8 text-end">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Reviews List */}
              {reviewsList.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <Star className="w-10 h-10 mx-auto mb-2 text-gray-200" />
                  <p className="text-sm">{t('product.noReviewsYet')}</p>
                </div>
              ) : (
                <div className="space-y-4 mb-6">
                  {reviewsList.map((r: any) => (
                    <div key={r.id} className="p-4 bg-white border border-gray-100 rounded-2xl shadow-sm">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gray-900 text-white flex items-center justify-center text-sm font-bold flex-shrink-0">
                            {(r.user_name || r.user || r.name || t('product.anonymousInitial')).charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-800">{r.user_name || r.user || r.name || t('product.anonymousUser')}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <div className="flex gap-0.5">
                                {[1, 2, 3, 4, 5].map(n => (
                                  <Star key={n} className={`w-3 h-3 ${n <= Math.round(r.rating) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200 fill-gray-200'}`} />
                                ))}
                              </div>
                              {r.verified_purchase && (
                                <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-green-700">
                                  <BadgeCheck className="w-3.5 h-3.5" />
                                  {t('product.verifiedPurchase')}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        {r.created_at && (
                          <span className="text-xs text-gray-500 flex-shrink-0">
                            {new Date(r.created_at).toLocaleDateString(lang === 'en' ? 'en-US' : 'ar-EG', { year: 'numeric', month: 'short', day: 'numeric' })}
                          </span>
                        )}
                      </div>
                      {(r.comment || r.review) && <p className="text-sm text-gray-600 leading-relaxed ps-12">{r.comment || r.review}</p>}
                      {(r.image_url || r.image) && (
                        <div className="mt-3 ps-12">
                          <div className="w-24 h-24 relative rounded-xl overflow-hidden border border-gray-100">
                            <Image src={r.image_url || r.image} alt={t('product.reviewImageAlt')} fill className="object-cover" />
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  {reviewsData && reviewsData.page < reviewsData.lastPage && (
                    <button
                      type="button"
                      onClick={loadMoreReviews}
                      disabled={loadingMoreReviews}
                      className="w-full h-10 text-sm font-medium rounded-xl border border-gray-200 hover:border-gray-400 transition-colors disabled:opacity-50"
                    >
                      {loadingMoreReviews ? t('product.submitting') : t('product.showMoreReviews')}
                    </button>
                  )}
                </div>
              )}

              {/* Review Form - only for a customer whose order for this product was delivered */}
              <div className="border-t border-gray-100 pt-5 mt-2">
                {reviewViewer?.can_review ? (
                  <>
                  <h4 className="text-sm font-bold text-gray-800 mb-4">
                    {reviewViewer.my_review ? t('product.editYourReview') : t('product.addYourReview')}
                  </h4>
                  <form onSubmit={handleReviewSubmit} className="space-y-4">
                    {/* Stars */}
                    <div>
                      <label className="text-xs text-gray-500 mb-1.5 block">{t('product.yourRating')}</label>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onMouseEnter={() => setHoverRating(n)}
                            onMouseLeave={() => setHoverRating(0)}
                            onClick={() => setReviewRating(n)}
                          >
                            <Star className={`w-7 h-7 transition-colors ${n <= (hoverRating || reviewRating) ? "fill-yellow-400 text-yellow-400" : "text-gray-200 fill-gray-200"}`} />
                          </button>
                        ))}
                      </div>
                    </div>
                    {/* Comment */}
                    <textarea
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      placeholder={t('product.reviewPlaceholder')}
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm resize-none focus:outline-none focus:border-gray-400 transition-colors"
                      rows={3}
                    />
                    {/* Image Upload */}
                    <div>
                      <label className="text-xs text-gray-500 mb-1.5 block">{t('product.attachImageOptional')}</label>
                      <label className="flex items-center gap-3 cursor-pointer w-fit px-4 py-2.5 border-2 border-dashed border-gray-200 rounded-xl hover:border-gray-400 transition-colors">
                        <PlusIcon className="w-4 h-4 text-gray-400" />
                        <span className="text-sm text-gray-500">{reviewImage ? reviewImage.name : t('product.chooseImage')}</span>
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => setReviewImage(e.target.files?.[0] || null)} />
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="h-11 px-8 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-black transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {reviewSubmitting ? t('product.submitting') : reviewViewer.my_review ? t('product.updateReview') : t('product.submitReview')}
                    </button>
                  </form>
                  </>
                ) : (
                  <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-xl">
                    <ShieldCheck className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-gray-600 space-y-1">
                      <p className="font-semibold text-gray-800">{t('product.whoCanReviewTitle')}</p>
                      {reviewViewer?.reason === 'not_delivered_yet' ? (
                        <p>{t('product.reviewAfterDelivery')}</p>
                      ) : !authState.isAuthenticated || reviewViewer?.reason === 'login_required' ? (
                        <p>
                          {t('product.reviewBuyersOnly')}{" "}
                          <Link href={loginHref} className="font-semibold text-gray-900 hover:underline">{t('product.reviewLoginIfBought')}</Link>
                        </p>
                      ) : (
                        <p>{t('product.reviewBuyersOnly')}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </Accordion>

            {/* FAQ */}
            {faqs.length > 0 && (
              <Accordion title={t('product.faq')}>
                <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
                  {faqs.map((faq, idx) => (
                    <div key={idx} className="p-4">
                      <h3 className="flex items-start gap-2 font-semibold text-gray-900 text-sm">
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-black text-[11px] font-bold text-white">
                          {lang === "en" ? "Q" : "س"}
                        </span>
                        <span dangerouslySetInnerHTML={{ __html: faq.q }} />
                      </h3>
                      <div
                        className="mt-2 ps-7 text-gray-600 leading-relaxed [&_p]:mb-1"
                        dangerouslySetInnerHTML={{ __html: faq.a }}
                      />
                    </div>
                  ))}
                </div>
              </Accordion>
            )}
            </div>
          </div>

      {/* ═══ Complete the look (fashion, from the AI model) ═══ */}
      {outfitProducts.length > 0 && (
        <section className="mt-8 p-6 border border-gray-200 rounded-2xl bg-white shadow-sm">
          <h3 className="text-base font-bold text-gray-900">{t('product.completeTheLook')}</h3>
          <p className="text-xs text-gray-500 mt-1 mb-6">{t('product.completeTheLookHint')}</p>

          <div className="flex items-start gap-3 overflow-x-auto pb-2 scrollbar-hide">
            {/* This product */}
            <div className="flex-shrink-0 w-32 flex flex-col items-center gap-2">
              <div className="relative w-32 h-32 bg-white rounded-xl overflow-hidden ring-2 ring-black">
                <Image src={images[0]} alt={tApi(product.name, lang)} fill className="object-contain p-2" sizes="128px" />
              </div>
              <div className="text-center w-full">
                <p className="text-[11px] font-bold text-gray-900 leading-tight line-clamp-2 mb-1 h-7">{tApi(product.name, lang)}</p>
                <p className={`text-xs font-black ${discountPct > 0 ? "text-red-600" : "text-gray-900"}`}>{formatCurrency(currentPrice)}</p>
              </div>
            </div>

            {outfitProducts.map((prod) => (
              <div key={prod.id} className="flex items-start gap-3">
                <div className="flex-shrink-0 h-32 flex items-center text-gray-300">
                  <PlusIcon className="w-5 h-5" />
                </div>
                <Link
                  href={productHref(prod.id, generateSlug(tApi(prod.name, lang)), "outfit")}
                  className="flex-shrink-0 w-32 flex flex-col items-center gap-2 group"
                >
                  <div className="relative w-32 h-32 bg-white rounded-xl overflow-hidden border border-gray-100 group-hover:border-gray-300 transition-colors">
                    <Image src={prod.image || "/pl1.jpg"} alt={tApi(prod.name, lang)} fill className="object-contain p-2" sizes="128px" />
                  </div>
                  <div className="text-center w-full">
                    <p className="text-[11px] font-bold text-gray-900 leading-tight line-clamp-2 mb-1 h-7 group-hover:underline">{tApi(prod.name, lang)}</p>
                    <p className={`text-xs font-black ${(prod.discount ?? 0) > 0 ? "text-red-600" : "text-gray-900"}`}>{formatCurrency(prod.price)}</p>
                  </div>
                </Link>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between gap-4 text-sm">
            <span className="text-gray-600">{t('product.completeTheLookTotal')}</span>
            <span className="font-black text-gray-900">
              {formatCurrency(currentPrice + outfitProducts.reduce((sum, p) => sum + (Number(p.price) || 0), 0))}
            </span>
          </div>
        </section>
      )}

      {/* Frequently Bought Together Section - Larger Cards */}
      {complementaryProducts.length > 0 && (
        <div className="mt-8 p-6 border border-gray-200 rounded-2xl bg-white shadow-sm">
          <h2 className="text-base font-bold mb-6 text-gray-900">{t('product.alsoSoldWith')}</h2>

          <div className="flex items-start gap-4 overflow-x-auto pb-4 scrollbar-hide">
            {/* Main Product */}
            <div className="flex-shrink-0 w-32 flex flex-col items-center gap-3">
              <div className="relative w-32 h-32 bg-white rounded-xl overflow-hidden group">
                <input
                  type="checkbox"
                  aria-label={tApi(product.name, lang)}
                  checked={selectedBoughtTogether.includes(String(product.id))}
                  onChange={() => toggleBoughtTogether(String(product.id))}
                  className="absolute top-2 end-2 z-10 w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer shadow-sm"
                />
                <div className="relative w-full h-full p-2">
                  <Image src={images[0]} alt={tApi(product.name, lang)} fill className="object-contain" sizes="128px" />
                </div>
              </div>
              <div className="text-center w-full">
                <p className="text-[11px] font-bold text-gray-900 leading-tight line-clamp-2 mb-1 h-7">{tApi(product.name, lang)}</p>
                <p className={`text-xs font-black ${discountPct > 0 ? "text-red-600" : "text-gray-900"}`}>{formatCurrency(currentPrice)}</p>
              </div>
            </div>

            {complementaryProducts.slice(0, 3).map((prod) => (
              <div key={prod.id} className="flex items-start gap-3">
                <div className="flex items-center justify-center h-32 text-gray-300">
                  <PlusIcon className="w-4 h-4" />
                </div>
                <div className="flex-shrink-0 w-32 flex flex-col items-center gap-3">
                  <div className="relative w-32 h-32 bg-white rounded-xl overflow-hidden group">
                    <input
                      type="checkbox"
                      aria-label={tApi(prod.name, lang)}
                      checked={selectedBoughtTogether.includes(String(prod.id))}
                      onChange={() => toggleBoughtTogether(String(prod.id))}
                      className="absolute top-2 end-2 z-10 w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer shadow-sm"
                    />
                    <div className="relative w-full h-full p-2">
                      <Image src={prod.image} alt={tApi(prod.name, lang)} fill className="object-contain" sizes="128px" />
                    </div>
                  </div>
                  <div className="text-center w-full">
                    <p className="text-[11px] font-bold text-gray-900 leading-tight line-clamp-2 mb-1 h-7">{tApi(prod.name, lang)}</p>
                    <p className={`text-xs font-black ${(prod.discount ?? 0) > 0 ? "text-red-600" : "text-gray-900"}`}>{formatCurrency(prod.price)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-6 border-t border-gray-100">
            <button
              onClick={handleAddBoughtTogether}
              disabled={selectedBoughtTogether.length === 0 || addingToCart}
              className="w-full bg-white text-black border border-black hover:bg-gray-50 h-12 rounded-xl font-bold text-base transition-all focus:ring-0 focus-visible:ring-0 shadow-sm"
            >
              {t('product.buyTogether', { count: selectedBoughtTogether.length, price: formatCurrency(calculateTotalBoughtTogether()) })}
            </button>
          </div>
        </div>
      )}

      {/* ═══ Complementary Products ═══ */}
      {complementaryProducts.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold text-gray-900 mb-4">{t('product.buyTogetherSaveTitle')}</h2>
          <div className="flex gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-5 md:overflow-visible scrollbar-hide">
            {complementaryProducts.map((prod) => (
              <Link
                key={prod.id}
                href={productHref(prod.id, generateSlug(tApi(prod.name, lang)), "bundle")}
                className="shrink-0 w-44 md:w-auto bg-transparent rounded-xl p-3 transition-shadow"
              >
                <div className="relative aspect-square rounded-lg overflow-hidden bg-white mb-2 p-2">
                  <Image
                    src={prod.image || "/pl1.jpg"}
                    alt={tApi(prod.name, lang)}
                    fill
                    className="object-contain"
                    sizes="176px"
                  />
                </div>
                <p className="text-sm font-medium line-clamp-2 mb-1" style={{ color: "#212121" }}>
                  {tApi(prod.name, lang)}
                </p>
                <div className="flex items-center gap-0.5 mb-1">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`h-3 w-3 ${i < Math.floor(prod.rating || 0) ? "text-yellow-400 fill-yellow-400" : "text-gray-200"}`}
                    />
                  ))}
                  <span className="text-xs text-gray-500 ms-1">({prod.reviewsCount || 0})</span>
                </div>
                {prod.colors && prod.colors.length > 0 && (
                  <div className="flex items-center gap-1 mb-1">
                    {prod.colors.slice(0, 5).map((color: any, i: number) => (
                      <span
                        key={`${color.name}-${i}`}
                        title={color.name}
                        className="w-3 h-3 rounded-full border border-gray-200 bg-cover bg-center shrink-0"
                        style={color.code ? { backgroundColor: color.code } : { backgroundImage: `url(${color.image || "/pl1.jpg"})` }}
                      />
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-bold ${(prod.discount ?? 0) > 0 ? "text-red-600" : "text-black"}`}>
                    {formatCurrency(prod.price || 0)}
                  </span>
                  <span
                    className="w-7 h-7 bg-black text-white rounded-full flex items-center justify-center text-lg leading-none hover:bg-gray-800 transition-colors"
                    onClick={(e) => e.preventDefault()}
                  >
                    +
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ═══ Similar Products ═══ */}
      {relatedProducts.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold text-gray-900 mb-4">{t('product.similarProducts')}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {relatedProducts.map((prod) => (
              <ProductCard
                key={prod.id}
                id={prod.id}
                name={prod.name}
                price={prod.price}
                originalPrice={prod.originalPrice}
                image={prod.image}
                discount={prod.discount}
                rating={prod.rating}
                reviewsCount={prod.reviewsCount}
                source="similar"
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
