"use client";
import { useState } from "react";
import { toast } from "react-toastify";
import api from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";

const REASONS = ["spam", "harassment", "inappropriate", "scam", "other"] as const;

/** Report one message to the team. Only that message reaches them. */
export default function ChatReportDialog({ messageId, onClose }: { messageId: number; onClose: () => void }) {
  const { t } = useLanguage();
  const [reason, setReason] = useState<(typeof REASONS)[number]>("spam");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async () => {
    setSending(true);
    try {
      const res = await api.post(`/chat/messages/${messageId}/report`, { reason, note: note.trim() || null });
      toast.success(res.data?.message || t("chat.reportSend"));
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("common.error"));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-sm p-5 space-y-3" onClick={(e) => e.stopPropagation()} role="dialog">
        <h3 className="font-bold">{t("chat.reportTitle")}</h3>
        <p className="text-xs text-gray-500">{t("chat.reportHint")}</p>
        <label className="block text-sm font-medium">
          {t("chat.reportReason")}
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as (typeof REASONS)[number])}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {t(`chat.reasons_${r}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          {t("chat.reportNote")}
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
        </label>
        <div className="flex justify-end gap-2 pt-1">
          <button onClick={onClose} className="rounded-lg border border-gray-300 px-4 py-2 text-sm">
            {t("chat.cancel")}
          </button>
          <button
            onClick={submit}
            disabled={sending}
            className="rounded-lg bg-red-600 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            {t("chat.reportSend")}
          </button>
        </div>
      </div>
    </div>
  );
}
