import type { ListingCopy } from "@/lib/catalogCopy";

/** تعريف القسم وأسئلته تحت المنتجات. الأسئلة مقفولة لحد ما العميل يفتحها. */
export default function ListingInfo({ heading, copy, faqTitle }: { heading: string; copy: ListingCopy; faqTitle: string }) {
  return (
    <section className="max-w-6xl mx-auto px-4 pb-12">
      <div className="border-t border-gray-200 pt-6">
        <h2 className="text-lg font-bold mb-2">{heading}</h2>
        <p className="text-sm text-gray-600 leading-relaxed">{copy.intro}</p>
        <details className="mt-4 rounded-xl border border-gray-200 bg-white">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">{faqTitle}</summary>
          <div className="px-4 pb-2">
            {copy.faqs.map((f) => (
              <div key={f.q} className="border-t border-gray-100 py-3">
                <h3 className="text-sm font-semibold text-gray-900">{f.q}</h3>
                <p className="mt-1 text-sm text-gray-600 leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </details>
      </div>
    </section>
  );
}
