"use client";
import Link from "next/link";
import { Flag, ImageOff, Loader2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { formatCurrency, generateSlug } from "@/utils/helpers";
import type { ChatMessage } from "@/utils/Types/chat";

function productHref(p: NonNullable<ChatMessage["product"]>) {
  return `/product/${p.id}/${p.slug || generateSlug(p.name || "")}`;
}

export default function ChatMessageBubble({
  message,
  mine,
  seen,
  failed,
  onRetry,
  onReport,
  onImageError,
}: {
  message: ChatMessage;
  mine: boolean;
  seen: boolean;
  failed?: boolean;
  onRetry?: () => void;
  onReport?: () => void;
  onImageError?: () => void;
}) {
  const { t, lang } = useLanguage();
  const time = message.created_at
    ? new Date(message.created_at).toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-GB", { hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <div className={`group flex items-end gap-1.5 ${mine ? "justify-end" : "justify-start"}`}>
      {!mine && onReport && (
        <button
          onClick={onReport}
          title={t("chat.report")}
          aria-label={t("chat.report")}
          className="order-last opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-gray-400 hover:text-red-600 transition-opacity"
        >
          <Flag className="w-3.5 h-3.5" />
        </button>
      )}
      <div className={`max-w-[78%] sm:max-w-[65%] ${mine ? "items-end" : "items-start"} flex flex-col`}>
        <div
          className={`rounded-2xl px-3 py-2 text-sm break-words whitespace-pre-wrap ${
            mine ? "bg-black text-white rounded-ee-md" : "bg-gray-100 text-gray-900 rounded-es-md"
          } ${message.pending ? "opacity-70" : ""} ${failed ? "ring-2 ring-red-400" : ""}`}
        >
          {message.type === "product" &&
            (message.product ? (
              <Link
                href={productHref(message.product)}
                className={`block rounded-xl overflow-hidden mb-1 ${mine ? "bg-white/10" : "bg-white"} border ${mine ? "border-white/20" : "border-gray-200"}`}
              >
                {message.product.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={message.product.image} alt={message.product.name} className="w-56 max-w-full aspect-square object-cover" />
                )}
                <div className="p-2">
                  <div className="font-semibold line-clamp-2">{message.product.name}</div>
                  <div className="text-xs mt-0.5 flex items-center gap-1.5">
                    <span className="font-bold">{formatCurrency(message.product.price_after)}</span>
                    {message.product.price_before > message.product.price_after && (
                      <span className="line-through opacity-60">{formatCurrency(message.product.price_before)}</span>
                    )}
                  </div>
                  <div className="text-xs underline mt-1 opacity-80">{t("chat.viewProduct")}</div>
                </div>
              </Link>
            ) : (
              <div className="text-xs italic opacity-70 mb-1">{t("chat.productUnavailable")}</div>
            ))}

          {message.type === "image" &&
            (message.image_url ? (
              <a href={message.image_url} target="_blank" rel="noopener noreferrer" className="block -mx-1 -mt-0.5 mb-0.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={message.image_url}
                  alt={t("chat.image")}
                  onError={onImageError}
                  className="rounded-xl max-h-72 w-auto max-w-full object-contain bg-gray-200"
                />
              </a>
            ) : (
              <div className="flex items-center gap-1.5 text-xs opacity-70">
                <ImageOff className="w-4 h-4" />
                {t("chat.image")}
              </div>
            ))}

          {message.body && <div dir="auto">{message.body}</div>}
        </div>

        <div className="text-[10px] text-gray-400 mt-0.5 px-1 flex items-center gap-1">
          {message.pending && !failed ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin" />
              {t("chat.sending")}
            </>
          ) : failed ? (
            <button onClick={onRetry} className="text-red-600 underline">
              {t("chat.sendFailed")}
            </button>
          ) : (
            <>
              {time}
              {mine && seen && <span>· {t("chat.seen")}</span>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
