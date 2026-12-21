import Link from "next/link";

// قسم "عن تيكس" + الأسئلة الشائعة في آخر الصفحة الرئيسية.
// بيدّي جوجل والذكاء الاصطناعي (ChatGPT / Gemini / Perplexity) إجابات مباشرة
// عن تيكس، ومعاه بيانات FAQPage منظّمة بنفس النص الظاهر للعميل.

type QA = { q: string; a: string; link?: { href: string; label: string } };

const content: Record<"ar" | "en", { title: string; intro: string; faqTitle: string; aboutLink: string; items: QA[] }> = {
  ar: {
    title: "تيكس Tix — منصة تسوق أونلاين في مصر",
    intro:
      "تيكس منصة تسوق إلكتروني مصرية تجمع منتجات من تجار متعددين في مكان واحد: ملابس رجالي وحريمي وأطفال، أحذية وشنط، مستحضرات تجميل وعناية شخصية، إلكترونيات، سوبر ماركت، وكتب وأدوات مكتبية. نوصّل لجميع محافظات مصر خلال 1 إلى 3 أيام، مع الدفع عند الاستلام وإمكانية الاستبدال والإرجاع خلال 14 يومًا.",
    faqTitle: "الأسئلة الشائعة",
    aboutLink: "اعرف أكثر عن تيكس",
    items: [
      {
        q: "ما هو تيكس (Tix)؟",
        a: "تيكس منصة تسوق أونلاين مصرية متعددة التجار، تقدر تشتري منها الملابس ومستحضرات التجميل والإلكترونيات ومنتجات السوبر ماركت والكتب وغيرها، بأسعار منافسة وتوصيل لكل المحافظات.",
      },
      {
        q: "كم يستغرق التوصيل؟",
        a: "يصل طلبك خلال 1 إلى 3 أيام لجميع محافظات مصر.",
      },
      {
        q: "ما طرق الدفع المتاحة؟",
        a: "الدفع نقدًا عند الاستلام، أو بالبطاقة البنكية (فيزا)، أو بالمحفظة الإلكترونية.",
      },
      {
        q: "هل يمكنني إرجاع أو استبدال المنتج؟",
        a: "نعم، خلال 14 يومًا من تاريخ الاستلام بشرط أن يكون المنتج غير مستخدم وفي عبوته الأصلية، ويُسترد المبلغ خلال 5 إلى 7 أيام عمل بعد استلام المنتج المرتجع وفحصه.",
        link: { href: "/return-policy", label: "سياسة الاستبدال والإرجاع" },
      },
      {
        q: "كيف أتواصل مع خدمة العملاء؟",
        a: "على رقم 01070691673 أو البريد الإلكتروني support.tix.eg.com@gmail.com، أو من صفحة تواصل معنا.",
        link: { href: "/contact", label: "تواصل معنا" },
      },
      {
        q: "هل يمكنني البيع على تيكس؟",
        a: "نعم، يمكن للتجار وأصحاب البراندات التسجيل كبائعين على تيكس وعرض منتجاتهم لعملاء في كل مصر.",
        link: { href: "/vendor/register", label: "سجّل كتاجر" },
      },
    ],
  },
  en: {
    title: "Tix — Online Shopping in Egypt",
    intro:
      "Tix is an Egyptian multi-vendor online shopping platform that brings products from many sellers together in one place: men's, women's and kids' clothing, shoes and bags, cosmetics and personal care, electronics, supermarket items, and books and stationery. We deliver to every governorate in Egypt within 1 to 3 days, with cash on delivery and 14-day returns and exchanges.",
    faqTitle: "Frequently Asked Questions",
    aboutLink: "Learn more about Tix",
    items: [
      {
        q: "What is Tix?",
        a: "Tix is an Egyptian multi-vendor online shopping platform where you can buy clothing, cosmetics, electronics, supermarket products, books and more, at competitive prices with delivery to every governorate.",
      },
      {
        q: "How long does delivery take?",
        a: "Your order arrives within 1 to 3 days anywhere in Egypt.",
      },
      {
        q: "Which payment methods are available?",
        a: "Cash on delivery, bank card (Visa), or mobile wallet.",
      },
      {
        q: "Can I return or exchange a product?",
        a: "Yes, within 14 days of delivery, as long as the product is unused and in its original packaging. Refunds are issued within 5 to 7 business days after the returned product is received and inspected.",
        link: { href: "/return-policy", label: "Return & exchange policy" },
      },
      {
        q: "How do I contact customer service?",
        a: "Call 01070691673, email support.tix.eg.com@gmail.com, or use the Contact Us page.",
        link: { href: "/contact", label: "Contact us" },
      },
      {
        q: "Can I sell on Tix?",
        a: "Yes, merchants and brands can register as sellers on Tix and offer their products to customers across Egypt.",
        link: { href: "/vendor/register", label: "Register as a seller" },
      },
    ],
  },
};

export default function HomeFaq({ lang }: { lang: "ar" | "en" }) {
  const c = content[lang];
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: lang === "en" ? "en" : "ar-EG",
    mainEntity: c.items.map((it) => ({
      "@type": "Question",
      name: it.q,
      acceptedAnswer: { "@type": "Answer", text: it.a },
    })),
  };

  return (
    <section aria-labelledby="home-about-title" className="container mx-auto px-4 py-10 border-t border-gray-100">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <div className="max-w-3xl mx-auto">
        <h2 id="home-about-title" className="text-2xl font-bold mb-3">{c.title}</h2>
        <p className="text-gray-600 leading-relaxed mb-2">{c.intro}</p>
        <Link href="/about" className="text-sm font-semibold text-red-600 hover:underline">
          {c.aboutLink}
        </Link>

        <h3 className="text-xl font-bold mt-8 mb-4">{c.faqTitle}</h3>
        <div className="divide-y divide-gray-100 rounded-xl border border-gray-100">
          {c.items.map((it) => (
            <details key={it.q} className="group px-4 py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                <span>{it.q}</span>
                <span aria-hidden="true" className="text-gray-400 transition-transform group-open:rotate-45 text-xl leading-none">+</span>
              </summary>
              <p className="mt-2 text-sm text-gray-600 leading-relaxed">
                {it.a}
                {it.link && (
                  <>
                    {" "}
                    <Link href={it.link.href} className="font-semibold text-red-600 hover:underline">
                      {it.link.label}
                    </Link>
                  </>
                )}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
