"use client";
import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import api from "@/lib/api";
import { formatCurrency, t as tApi } from "@/utils/helpers";
import { Package, ArrowRight, ArrowLeft, RotateCcw, X, XCircle, Loader2, Star, Plus } from "lucide-react";
import Link from "next/link";
import { toast } from "react-toastify";
import OrderTracker from "@/components/OrderTracker";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-gray-100 text-gray-700",
  confirmed: "bg-gray-100 text-gray-700",
  processing: "bg-gray-100 text-gray-700",
  shipped: "bg-gray-100 text-gray-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
  returned: "bg-gray-100 text-gray-500",
};

// Only these statuses allow cancellation — matches the API's own rule
// (it rejects with 422 past this point, e.g. once shipped).
const CANCELLABLE_STATUSES = ["pending", "confirmed"];

const RETURN_REASON_CODES = [1, 2, 3, 4, 5] as const;

interface ReturnModalProps {
  item: any;
  orderId: string;
  onClose: () => void;
  onSuccess: () => void;
}

function ReturnModal({ item, orderId, onClose, onSuccess }: ReturnModalProps) {
  const { t, lang } = useLanguage();
  const [quantity, setQuantity] = useState(1);
  const [reasonCode, setReasonCode] = useState<number | "">("");
  const [reasonText, setReasonText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // What is left to return on this line, not what was bought: part of it may
  // already be returned or asked for.
  const maxQty = item.returnable_quantity || item.quantity || 1;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reasonCode) { toast.error(t('account.selectReturnReason')); return; }
    setSubmitting(true);
    try {
      await api.post(`/orders/${orderId}/returns`, {
        order_item_id: item.item_id ?? item.id,
        quantity,
        reason_code: reasonCode,
        ...(reasonText.trim() ? { reason_text: reasonText.trim() } : {}),
      });
      toast.success(t('account.returnRequestSent'));
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('account.returnRequestError'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="font-bold text-base flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-black" />
            {t('account.returnProductRequest')}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Product info */}
        <div className="flex items-center gap-3 px-5 py-4 bg-gray-50 border-b border-gray-100">
          <Image
            src={item.image || item.product?.image || "/product-placeholder.jpg"}
            alt=""
            width={48}
            height={48}
            className="rounded-lg object-cover w-12 h-12 bg-white border border-gray-200"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{tApi(item.name || item.product_name || item.product?.name, lang)}</p>
            <p className="text-xs text-gray-500">{t('account.requestedQuantity')}: {item.quantity}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Quantity */}
          <div>
            <label className="text-sm font-medium block mb-1.5">{t('account.returnedQuantity')}</label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setQuantity(q => Math.max(1, q - 1))}
                className="w-9 h-9 rounded-lg border border-gray-200 flex items-center justify-center text-lg font-bold hover:bg-gray-50 transition-colors"
              >−</button>
              <span className="w-10 text-center font-bold text-base">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity(q => Math.min(maxQty, q + 1))}
                className="w-9 h-9 rounded-lg border border-gray-200 flex items-center justify-center text-lg font-bold hover:bg-gray-50 transition-colors"
              >+</button>
            </div>
          </div>

          {/* Reason code */}
          <div>
            <label className="text-sm font-medium block mb-1.5">
              {t('account.returnReason')} <span className="text-red-500">*</span>
            </label>
            <div className="space-y-2">
              {RETURN_REASON_CODES.map((code) => (
                <label key={code} className="flex items-center gap-2.5 cursor-pointer group">
                  <input
                    type="radio"
                    name="reason"
                    value={code}
                    checked={reasonCode === code}
                    onChange={() => setReasonCode(code)}
                    className="accent-black w-4 h-4"
                  />
                  <span className="text-sm text-gray-700 group-hover:text-black transition-colors">{t(`account.returnReason_${code}`)}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Reason text */}
          <div>
            <label className="text-sm font-medium block mb-1.5">
              {t('account.additionalDetails')} <span className="text-gray-400 font-normal text-xs">({t('common.optional')})</span>
            </label>
            <textarea
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              placeholder={t('account.returnDetailsPlaceholder')}
              rows={3}
              maxLength={2000}
              className="w-full border border-gray-200 rounded-lg p-3 text-sm resize-none focus:outline-none focus:border-black transition-colors"
            />
            <p className="text-xs text-gray-400 text-end mt-0.5">{reasonText.length}/2000</p>
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 border border-gray-200 rounded-lg py-2.5 text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting || !reasonCode}
              className="flex-1 bg-black text-white rounded-lg py-2.5 text-sm font-medium hover:bg-gray-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
              {t('account.sendReturnRequest')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ReviewModalProps {
  item: any;
  onClose: () => void;
  onSaved: (review: { rating: number; comment: string | null }) => void;
}

/** A buyer rates what they bought from the order page (the order was delivered). */
function ReviewModal({ item, onClose, onSaved }: ReviewModalProps) {
  const { t, lang } = useLanguage();
  const mine = item.my_review;
  const [rating, setRating] = useState<number>(mine?.rating || 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState<string>(mine?.comment || "");
  const [image, setImage] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) { toast.error(t('product.yourRating')); return; }
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("rating", String(rating));
      form.append("comment", comment.trim());
      if (image) form.append("image", image);
      await api.post(`/products/${item.product_id}/reviews`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success(t('product.reviewSaved'));
      onSaved({ rating, comment: comment.trim() || null });
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('product.reviewSubmitFailed'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={onClose}>
      <div className="card p-5 max-w-md w-full shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold">{mine ? t('product.editYourReview') : t('extras.rateProduct')}</h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-gray-100" aria-label={t('common.cancel')}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3 mb-4">
          <Image
            src={item.image || item.product?.image || "/product-placeholder.jpg"}
            alt=""
            width={48}
            height={48}
            className="rounded-lg object-cover w-12 h-12 bg-surface-2 shrink-0"
          />
          <p className="text-sm font-medium line-clamp-2">{tApi(item.name || item.product_name || item.product?.name, lang)}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs text-gray-500 mb-1.5 block">{t('product.yourRating')}</label>
            <div className="flex gap-1" dir="ltr">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onMouseEnter={() => setHover(n)}
                  onMouseLeave={() => setHover(0)}
                  onClick={() => setRating(n)}
                  aria-label={`${n}`}
                >
                  <Star className={`w-8 h-8 transition-colors ${n <= (hover || rating) ? "fill-yellow-400 text-yellow-400" : "text-gray-200 fill-gray-200"}`} />
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t('product.reviewPlaceholder')}
            maxLength={2000}
            rows={3}
            className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm resize-none focus:outline-none focus:border-gray-400 transition-colors"
          />

          <div>
            <label className="text-xs text-gray-500 mb-1.5 block">{t('product.attachImageOptional')}</label>
            <label className="flex items-center gap-3 cursor-pointer w-fit px-4 py-2.5 border-2 border-dashed border-gray-200 rounded-xl hover:border-gray-400 transition-colors">
              <Plus className="w-4 h-4 text-gray-400" />
              <span className="text-sm text-gray-500">{image ? image.name : t('product.chooseImage')}</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setImage(e.target.files?.[0] || null)} />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting || !rating}
            className="w-full h-11 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-black transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? t('product.submitting') : mine ? t('product.updateReview') : t('product.submitReview')}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function OrderDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { state: authState } = useAuth();
  const { t, lang, dir } = useLanguage();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [orderId, setOrderId] = useState("");
  const [returnItem, setReturnItem] = useState<any>(null);
  const [reviewItem, setReviewItem] = useState<any>(null);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    params.then((p) => setOrderId(p.id));
  }, [params]);

  const fetchOrder = useCallback(async () => {
    if (!orderId) return;
    try {
      const res = await api.get(`/orders/${orderId}`);
      if (res.data.status) setOrder(res.data.data);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (!orderId || !authState.isAuthenticated) return;
    fetchOrder();
  }, [orderId, authState.isAuthenticated, lang, fetchOrder]);

  // Keeps the review on the line without reloading the order.
  function rememberReview(itemId: number, review: { rating: number; comment: string | null }) {
    setOrder((o: any) => o && ({
      ...o,
      items: (o.items || []).map((it: any) =>
        (it.item_id ?? it.id) === itemId ? { ...it, my_review: { ...(it.my_review || {}), ...review } } : it
      ),
    }));
  }

  async function handleCancelOrder() {
    if (cancelling) return;
    setCancelling(true);
    try {
      const res = await api.post(`/orders/${orderId}/cancel`);
      if (res.data.status) {
        setOrder(res.data.data);
        setShowCancelConfirm(false);
        toast.success(t('account.orderCancelled'));
      } else {
        toast.error(res.data.message || t('account.cancelOrderError'));
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('account.cancelOrderError'));
    } finally {
      setCancelling(false);
    }
  }

  if (loading) return <div className="skeleton h-60 rounded-xl" />;

  if (!order) {
    return (
      <div className="card p-10 text-center">
        <p className="text-lg font-bold">{t('account.orderNotFound')}</p>
      </div>
    );
  }

  const items = order.items || order.products || [];


  return (
    <div className="space-y-4">
      <Link
        href="/account/orders"
        className="text-sm text-black hover:underline flex items-center gap-1"
      >
        {dir === 'rtl' ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
        {t('account.backToOrders')}
      </Link>

      <div className="card p-5">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Package className="w-5 h-5 text-black" />
            {t('account.orderDetails')} {t('account.orderHash')}{order.id}
          </h2>
          {CANCELLABLE_STATUSES.includes(order.status) && (
            <button
              onClick={() => setShowCancelConfirm(true)}
              className="flex items-center gap-1.5 text-xs font-medium text-error border border-error/30 rounded-lg px-3 py-1.5 hover:bg-red-50 transition-colors"
            >
              <XCircle className="w-3.5 h-3.5" />
              {t('account.cancelOrder')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-4">
          <div>
            <span className="text-text-muted">{t('account.status')}:</span>{" "}
            {(() => {
              const color = STATUS_COLORS[order.status] || "bg-gray-100 text-gray-600";
              const label = STATUS_COLORS[order.status] ? t(`account.status_${order.status}`) : order.status;
              return <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${color}`}>{label}</span>;
            })()}
          </div>
          <div>
            <span className="text-text-muted">{t('account.total')}:</span>{" "}
            <span className="font-bold text-black">{formatCurrency(order.total || 0)}</span>
          </div>
          <div>
            <span className="text-text-muted">{t('account.date')}:</span>{" "}
            <span>{new Date(order.created_at).toLocaleDateString(lang === 'en' ? 'en-US' : 'ar-EG', { year: "numeric", month: "short", day: "numeric" })}</span>
          </div>
        </div>

        <div className="mb-4">
          <OrderTracker status={order.status} deliveredAt={order.delivered_at} />
        </div>

        {items.length > 0 && (
          <div className="border-t border-divider pt-4 space-y-3">
            {items.map((item: any, idx: number) => (
              <div key={idx} className="flex items-center gap-3">
                <Image
                  src={item.image || item.product?.image || "/product-placeholder.jpg"}
                  alt=""
                  width={50}
                  height={50}
                  className="rounded-lg object-cover w-12 h-12 bg-surface-2 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  {item.product_id ? (
                    <Link href={`/product/${item.product_id}`} className="text-sm font-medium truncate block hover:underline">
                      {tApi(item.name || item.product_name || item.product?.name, lang)}
                    </Link>
                  ) : (
                    <p className="text-sm font-medium truncate">
                      {tApi(item.name || item.product_name || item.product?.name, lang)}
                    </p>
                  )}
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="text-xs text-text-muted">{t('account.quantity')}: {item.quantity}</span>
                    {item.points_price != null ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-black/5 text-black border border-black/10">
                        {t('loyalty.pointsProductLabel')}
                      </span>
                    ) : item.is_returnable === true ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100">
                        <RotateCcw className="w-2.5 h-2.5" />
                        {t('account.returnable')}
                      </span>
                    ) : item.is_returnable === false ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-gray-50 text-gray-400 border border-gray-100">
                        {t('account.notReturnable')}
                      </span>
                    ) : null}
                  </div>
                  {item.can_review && (
                    <button
                      type="button"
                      onClick={() => setReviewItem(item)}
                      className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-gray-700 hover:text-black"
                    >
                      {item.my_review ? (
                        <>
                          <span className="flex gap-0.5" dir="ltr">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Star key={n} className={`w-3.5 h-3.5 ${n <= item.my_review.rating ? "fill-yellow-400 text-yellow-400" : "text-gray-200 fill-gray-200"}`} />
                            ))}
                          </span>
                          <span className="underline">{t('product.editYourReview')}</span>
                        </>
                      ) : (
                        <>
                          <Star className="w-3.5 h-3.5 text-yellow-500" />
                          <span className="underline">{t('extras.rateProduct')}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-bold text-black">
                    {item.points_price != null
                      ? `${item.points_price} ${t("loyalty.pointsUnit")}`
                      : formatCurrency(item.price_after || item.price || 0)}
                  </span>
                  {item.points_price == null && item.is_returnable && (
                    <button
                      onClick={() => setReturnItem(item)}
                      className="flex items-center gap-1 text-xs text-emerald-600 hover:text-white hover:bg-emerald-600 border border-emerald-200 hover:border-emerald-600 rounded-lg px-2.5 py-1.5 transition-all"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {t('account.return')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {returnItem && (
        <ReturnModal
          item={returnItem}
          orderId={orderId}
          onClose={() => setReturnItem(null)}
          onSuccess={() => { setReturnItem(null); fetchOrder(); }}
        />
      )}

      {reviewItem && (
        <ReviewModal
          item={reviewItem}
          onClose={() => setReviewItem(null)}
          onSaved={(review) => rememberReview(reviewItem.item_id ?? reviewItem.id, review)}
        />
      )}

      {showCancelConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="card p-6 max-w-sm w-full text-center space-y-4 shadow-xl">
            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto">
              <XCircle className="w-5 h-5 text-error" />
            </div>
            <div>
              <p className="font-semibold">{t('account.cancelOrder')}</p>
              <p className="text-sm text-text-muted mt-1">{t('account.cancelOrderConfirm')}</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowCancelConfirm(false)}
                className="flex-1 btn-outline !py-2 text-sm"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={handleCancelOrder}
                disabled={cancelling}
                className="flex-1 bg-error text-white rounded-lg py-2 text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-60 flex items-center justify-center"
              >
                {cancelling ? <Loader2 className="w-4 h-4 animate-spin" /> : t('account.confirmCancelOrder')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
