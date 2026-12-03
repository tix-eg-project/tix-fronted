/**
 * Shown the instant an account tab is clicked, inside the account layout (the
 * sidebar stays put and the clicked tab lights up at once).
 *
 * Every page here is dynamic (the root layout reads cookies), so a click waits
 * for a server round trip before the next page can render. Without this file
 * nothing on screen changed during that wait, which read as a frozen click.
 * It also lets Next prefetch the visible tabs up to this boundary.
 */
export default function AccountLoading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true">
      <div className="h-6 w-40 rounded bg-gray-200" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="card p-5 flex items-center gap-4">
          <div className="h-14 w-14 rounded-lg bg-gray-200 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-1/3 rounded bg-gray-200" />
            <div className="h-3 w-1/2 rounded bg-gray-100" />
          </div>
          <div className="h-4 w-20 rounded bg-gray-200" />
        </div>
      ))}
    </div>
  );
}
