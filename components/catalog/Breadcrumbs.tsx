import Link from "next/link";

export type Crumb = { name: string; path: string };

/** مسار الصفحة. آخر عنصر هو الصفحة الحالية. */
export default function Breadcrumbs({ items, className = "" }: { items: Crumb[]; className?: string }) {
  return (
    <nav className={`flex items-center gap-2 text-sm text-text-muted flex-wrap ${className}`}>
      {items.map((c, i) =>
        i < items.length - 1 ? (
          <span key={c.path} className="flex items-center gap-2">
            <Link href={c.path} className="hover:text-text transition-colors">{c.name}</Link>
            <span>/</span>
          </span>
        ) : (
          <span key={c.path} className="text-text">{c.name}</span>
        ),
      )}
    </nav>
  );
}
