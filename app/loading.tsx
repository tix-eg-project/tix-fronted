/**
 * Site-wide navigation feedback. Every route is dynamic (the root layout reads
 * the language cookie), so each click waits on the server; this shows right
 * away between the header and footer instead of leaving the old page frozen.
 *
 * The spinner fades in after 200ms, so fast navigations don't flash it.
 * Product pages keep their own, richer loading screen.
 *
 * min-h-screen: بيحجز طول الشاشة عشان الفوتر مايظهرش في نصها وقت التحميل
 * وبعدين يتزق لتحت لما الصفحة توصل (ده كان أكبر سبب لاهتزاز الصفحة CLS).
 */
export default function Loading() {
  return (
    <div className="flex justify-center items-start pt-24 min-h-screen" aria-busy="true">
      <div
        className="h-8 w-8 rounded-full border-2 border-gray-200 border-t-black animate-spin opacity-0"
        style={{ animation: "spin 0.8s linear infinite, tix-fade-in 0.2s ease-out 0.2s forwards" }}
      />
      <style>{`@keyframes tix-fade-in { to { opacity: 1; } }`}</style>
    </div>
  );
}
