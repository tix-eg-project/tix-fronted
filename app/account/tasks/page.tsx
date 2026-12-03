"use client";
import { useCallback, useEffect, useState } from "react";
import { ListChecks, Loader2, Link2, ImageIcon, Clock, CheckCircle2, XCircle, Ban, Gift } from "lucide-react";
import { toast } from "react-toastify";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useLoyaltySummary } from "@/utils/useLoyaltySummary";
import type {
  LoyaltyTask,
  LoyaltyTaskSubmission,
  LoyaltyTaskSubmissionStatus,
  LoyaltyTaskSubmissionsResponse,
} from "@/utils/Types/loyalty";

const SUBMISSIONS_PER_PAGE = 10;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const STATUS_STYLE: Record<LoyaltyTaskSubmissionStatus, { className: string; icon: React.ReactNode }> = {
  pending: { className: "bg-amber-50 text-amber-700", icon: <Clock className="w-3 h-3" /> },
  approved: { className: "bg-success/10 text-success", icon: <CheckCircle2 className="w-3 h-3" /> },
  rejected: { className: "bg-error/10 text-error", icon: <XCircle className="w-3 h-3" /> },
  revoked: { className: "bg-surface-2 text-text-muted", icon: <Ban className="w-3 h-3" /> },
};

/** First validation message from a 422, falling back to the top-level one. */
function errorMessage(error: any, fallback: string): string {
  const errors = error?.response?.data?.errors;
  if (errors && typeof errors === "object") {
    for (const value of Object.values(errors)) {
      if (Array.isArray(value) && value[0]) return String(value[0]);
      if (typeof value === "string" && value) return value;
    }
  }
  return error?.response?.data?.message || fallback;
}

export default function TasksPage() {
  const { state: authState } = useAuth();
  const { t, lang } = useLanguage();
  const { summary, loading: summaryLoading, error: summaryError } = useLoyaltySummary();

  const [tasks, setTasks] = useState<LoyaltyTask[]>([]);
  const [tasksLoading, setTasksLoading] = useState(true);

  const [submissions, setSubmissions] = useState<LoyaltyTaskSubmission[]>([]);
  const [subsMeta, setSubsMeta] = useState<LoyaltyTaskSubmissionsResponse["meta"] | null>(null);
  const [subsPage, setSubsPage] = useState(1);
  const [subsLoading, setSubsLoading] = useState(true);

  // One task form open at a time.
  const [openTaskId, setOpenTaskId] = useState<number | null>(null);
  const [link, setLink] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [sending, setSending] = useState(false);

  const active = authState.isAuthenticated && Boolean(summary?.is_active);

  const loadTasks = useCallback(() => {
    if (!active) return;
    setTasksLoading(true);
    api
      .get("/loyalty/tasks")
      .then((res) => {
        if (res.data.status) setTasks(res.data.data.items || []);
      })
      .catch(() => {})
      .finally(() => setTasksLoading(false));
  }, [active]);

  const loadSubmissions = useCallback(() => {
    if (!active) return;
    setSubsLoading(true);
    api
      .get("/loyalty/tasks/submissions", { params: { page: subsPage, per_page: SUBMISSIONS_PER_PAGE } })
      .then((res) => {
        if (res.data.status) {
          setSubmissions(res.data.data.items || []);
          setSubsMeta(res.data.data.meta || null);
        }
      })
      .catch(() => {})
      .finally(() => setSubsLoading(false));
  }, [active, subsPage]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks, lang]);

  useEffect(() => {
    loadSubmissions();
  }, [loadSubmissions, lang]);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === "en" ? "en-US" : "ar-EG", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

  const openForm = (taskId: number) => {
    setOpenTaskId(taskId);
    setLink("");
    setImage(null);
  };

  const handleImage = (file: File | null) => {
    if (file && file.size > MAX_IMAGE_BYTES) {
      toast.error(t("loyalty.taskImageTooBig"));
      setImage(null);
      return;
    }
    setImage(file);
  };

  const handleSubmit = async (e: React.FormEvent, task: LoyaltyTask) => {
    e.preventDefault();
    if (sending) return;

    const trimmed = link.trim();
    if (task.proof_type === "link" && !trimmed) return void toast.error(t("loyalty.taskNeedLink"));
    if (task.proof_type === "image" && !image) return void toast.error(t("loyalty.taskNeedImage"));
    if (task.proof_type === "link_or_image" && !trimmed && !image) return void toast.error(t("loyalty.taskNeedProof"));

    const fd = new FormData();
    if (trimmed && task.proof_type !== "image") fd.append("link", trimmed);
    if (image && task.proof_type !== "link") fd.append("image", image);

    setSending(true);
    try {
      const res = await api.post(`/loyalty/tasks/${task.id}/submissions`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (res.data.status) {
        toast.success(res.data.message || t("loyalty.taskSubmitted"));
        setOpenTaskId(null);
        loadTasks();
        if (subsPage === 1) loadSubmissions();
        else setSubsPage(1);
      } else {
        toast.error(res.data.message || t("common.error"));
      }
    } catch (error: any) {
      toast.error(errorMessage(error, t("common.error")));
    } finally {
      setSending(false);
    }
  };

  if (authState.isLoading || summaryLoading) {
    return (
      <div className="card p-6 flex justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-black" />
      </div>
    );
  }

  if (summaryError) {
    return (
      <div className="card p-10 flex flex-col items-center text-center text-text-muted gap-3">
        <Gift className="w-12 h-12 text-text-faint" />
        <p className="font-medium">{t("loyalty.loadError")}</p>
      </div>
    );
  }

  if (!summary || !summary.is_active) {
    return (
      <div className="card p-10 flex flex-col items-center text-center text-text-muted gap-3">
        <Gift className="w-12 h-12 text-text-faint" />
        <p className="font-medium">{t("loyalty.inactiveTitle")}</p>
        <p className="text-sm">{t("loyalty.inactiveDesc")}</p>
      </div>
    );
  }

  const statusBadge = (status: LoyaltyTaskSubmissionStatus) => (
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium rounded-full px-2 py-0.5 ${STATUS_STYLE[status].className}`}
    >
      {STATUS_STYLE[status].icon}
      {t(`loyalty.status_${status}`)}
    </span>
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">{t("loyalty.tasksTitle")}</h2>
        <p className="text-sm text-text-muted mt-1">{t("loyalty.tasksIntro")}</p>
      </div>

      {/* Tasks */}
      {tasksLoading ? (
        <div className="card p-6 flex justify-center py-10">
          <Loader2 className="w-6 h-6 animate-spin text-black" />
        </div>
      ) : tasks.length === 0 ? (
        <div className="card p-10 flex flex-col items-center text-center text-text-muted gap-2">
          <ListChecks className="w-10 h-10 text-text-faint" />
          <p className="font-medium">{t("loyalty.tasksEmptyTitle")}</p>
          <p className="text-sm">{t("loyalty.tasksEmptyDesc")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => {
            const isOpen = openTaskId === task.id;
            const wantsLink = task.proof_type !== "image";
            const wantsImage = task.proof_type !== "link";
            return (
              <div key={task.id} className="card p-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-black text-white flex items-center justify-center shrink-0">
                    <ListChecks className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <p className="font-bold">{task.title}</p>
                      <span className="shrink-0 text-sm font-bold text-success">
                        {t("loyalty.taskPoints", { points: task.points })}
                      </span>
                    </div>
                    {task.description && (
                      <p className="text-sm text-text-muted mt-1 whitespace-pre-line">{task.description}</p>
                    )}
                    <div className="flex items-center gap-x-3 gap-y-1 flex-wrap mt-2 text-xs text-text-faint">
                      <span>
                        {task.remaining == null
                          ? t("loyalty.taskUnlimited")
                          : t("loyalty.taskRemaining", { count: task.remaining })}
                      </span>
                      {task.ends_at && <span>{t("loyalty.taskEndsAt", { date: formatDate(task.ends_at) })}</span>}
                      {task.last_status && statusBadge(task.last_status)}
                    </div>

                    {!isOpen && (
                      <div className="mt-3">
                        {task.can_submit ? (
                          <button onClick={() => openForm(task.id)} className="btn-primary px-4 py-2 text-sm">
                            {t("loyalty.taskOpenForm")}
                          </button>
                        ) : (
                          <p className="text-xs text-text-muted">{t("loyalty.taskDone")}</p>
                        )}
                      </div>
                    )}

                    {isOpen && (
                      <form onSubmit={(e) => handleSubmit(e, task)} className="mt-3 space-y-3">
                        {wantsLink && (
                          <label className="block">
                            <span className="text-xs font-medium text-text-muted flex items-center gap-1 mb-1">
                              <Link2 className="w-3.5 h-3.5" />
                              {t("loyalty.taskLinkLabel")}
                            </span>
                            <input
                              type="url"
                              value={link}
                              onChange={(e) => setLink(e.target.value)}
                              placeholder={t("loyalty.taskLinkPlaceholder")}
                              className="input-field"
                              dir="ltr"
                              maxLength={1000}
                            />
                          </label>
                        )}
                        {wantsImage && (
                          <label className="block">
                            <span className="text-xs font-medium text-text-muted flex items-center gap-1 mb-1">
                              <ImageIcon className="w-3.5 h-3.5" />
                              {t("loyalty.taskImageLabel")}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={(e) => handleImage(e.target.files?.[0] ?? null)}
                              className="block w-full text-sm file:me-3 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-sm file:font-medium"
                            />
                          </label>
                        )}
                        {task.proof_type === "link_or_image" && (
                          <p className="text-xs text-text-faint">{t("loyalty.taskLinkOrImageHint")}</p>
                        )}
                        <div className="flex items-center gap-2">
                          <button type="submit" className="btn-primary px-4 py-2 text-sm" disabled={sending}>
                            {sending ? t("loyalty.taskSubmitting") : t("loyalty.taskSubmit")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setOpenTaskId(null)}
                            className="px-4 py-2 rounded-xl border border-divider text-sm font-medium hover:border-black transition-colors"
                            disabled={sending}
                          >
                            {t("loyalty.taskCancel")}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* My submissions */}
      <div className="card p-5">
        <h3 className="font-bold mb-4">{t("loyalty.submissionsTitle")}</h3>

        {subsLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-black" />
          </div>
        ) : submissions.length === 0 ? (
          <p className="text-sm text-text-muted text-center py-6">{t("loyalty.submissionsEmpty")}</p>
        ) : (
          <>
            <div className="space-y-2">
              {submissions.map((s) => {
                const safeLink = s.link && /^https?:\/\//i.test(s.link) ? s.link : null;
                return (
                  <div key={s.id} className="p-3 rounded-xl border border-divider">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <p className="text-sm font-medium">{s.task_title}</p>
                      {statusBadge(s.status)}
                    </div>
                    <p className="text-xs text-text-faint mt-0.5">{formatDate(s.created_at)}</p>
                    {safeLink && (
                      <a
                        href={safeLink}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="block text-xs text-text-muted underline truncate mt-1"
                        dir="ltr"
                      >
                        {safeLink}
                      </a>
                    )}
                    {s.has_image && (
                      <p className="text-xs text-text-muted mt-1 flex items-center gap-1">
                        <ImageIcon className="w-3 h-3" />
                        {t("loyalty.submissionImage")}
                      </p>
                    )}
                    {s.status === "approved" && s.points > 0 && (
                      <p className="text-xs font-bold text-success mt-1">
                        {t("loyalty.taskPoints", { points: s.points })}
                      </p>
                    )}
                    {s.note && (
                      <p className="text-xs text-error mt-1">{t("loyalty.submissionNote", { note: s.note })}</p>
                    )}
                  </div>
                );
              })}
            </div>

            {subsMeta && subsMeta.last_page > 1 && (
              <div className="flex justify-center items-center gap-2 mt-6">
                <button
                  onClick={() => setSubsPage((p) => p - 1)}
                  disabled={subsPage === 1}
                  className="px-4 py-2 rounded-xl border border-divider text-sm font-medium disabled:opacity-40 hover:border-black transition-colors"
                >
                  {t("common.previous")}
                </button>
                <span className="text-sm text-text-muted">
                  {subsPage} / {subsMeta.last_page}
                </span>
                <button
                  onClick={() => setSubsPage((p) => p + 1)}
                  disabled={subsPage === subsMeta.last_page}
                  className="px-4 py-2 rounded-xl border border-divider text-sm font-medium disabled:opacity-40 hover:border-black transition-colors"
                >
                  {t("common.next")}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
