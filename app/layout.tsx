import type { Metadata } from "next";
import Script from "next/script";
import { cookies } from "next/headers";
import "./globals.css";
import { Tajawal } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { ChatProvider } from "@/context/ChatContext";
import { LanguageProvider } from "@/context/LanguageContext";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AppToastContainer from "@/components/AppToastContainer";
import VisitTracker from "@/components/VisitTracker";
import PhonePrompt from "@/components/PhonePrompt";
import { API_BASE_URL } from "@/lib/api";

const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700", "900"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://tix-eg.com"),
  verification: {
    google: '8amSq9TaQsJ0PbXU4C6IjkY-jrcCgleav',
  },
  title: {
    default: "تيكس Tix | تسوق أونلاين في مصر - ملابس وإلكترونيات وتجميل",
    template: "%s | تيكس Tix",
  },
  description:
    "تيكس Tix منصة تسوق أونلاين في مصر: ملابس، مستحضرات تجميل، إلكترونيات وأجهزة منزلية بأسعار منافسة. توصيل لكل المحافظات خلال 1-3 أيام ودفع عند الاستلام.",
  keywords: [
    // أسماء المنصة بكل الصيغ
    "تيكس", "تكس", "tix", "Tix", "TIX", "منصة تيكس", "موقع تيكس", "شركة تيكس", "شركه تيكس", "tix egypt", "تيكس مصر", "موقع تيكس مصر",
    // الشرقية والزقازيق
    "تيكس الشرقية", "تيكس الشرقيه", "الشرقية", "الشرقيه", "تيكس الزقازيق", "الزقازيق", "موقع تيكس الزقازيق", "شركة تيكس الزقازيق", "تسوق اونلاين الشرقية", "تسوق اونلاين الزقازيق", "محافظة الشرقية",
    // عبارات النية الشرائية
    "أفضل منصة لبيع الملابس", "أفضل منصة لبيع الهدوم", "أفضل موقع لبيع الملابس في مصر",
    "أفضل منصة لبيع مستحضرات التجميل", "أفضل منصة لبيع الكوزمتكس", "أفضل موقع مكياج في مصر",
    "أفضل منصة لبيع الإلكترونيات", "أفضل موقع تسوق أونلاين في مصر",
    // عام
    "تسوق اون لاين", "تسوق أونلاين مصر", "منتجات مصر", "شحن سريع مصر", "دفع عند الاستلام",
  ],
  // مفيش canonical هنا: كل صفحة ليها رابطها الأساسي (lib/seo.ts)، ولو اتحط هنا
  // كل الصفحات بتقول لجوجل إنها الصفحة الرئيسية.
  openGraph: {
    title: "Tix تيكس | أفضل منصة تسوق أونلاين في مصر",
    description:
      "أفضل منصة لبيع الملابس ومستحضرات التجميل والإلكترونيات في مصر — أسعار منافسة وتوصيل سريع ودفع عند الاستلام.",
    url: "https://tix-eg.com",
    siteName: "تيكس Tix",
    locale: "ar_EG",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "تيكس Tix" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Tix تيكس | أفضل منصة تسوق أونلاين في مصر",
    description: "أفضل منصة لبيع الملابس ومستحضرات التجميل والإلكترونيات في مصر",
    images: ["/og.png"],
  },
  icons: {
    icon: [
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/logo-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

// ── Google Analytics (GA4) ──
const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID || "G-2CSGFKLBVN";

// ── Microsoft Clarity (تسجيل جلسات + خرائط حرارية) ──
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID || "xpwgrpe837";

// ── بيانات منظّمة (JSON-LD) — يقرأها جوجل والـ AI ولا تظهر للعميل ──
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": ["OnlineStore", "Organization"],
      "@id": "https://tix-eg.com/#store",
      name: "تيكس",
      alternateName: ["tix", "Tix", "TIX", "تكس", "منصة تيكس", "موقع تيكس", "شركة تيكس", "شركه تيكس", "تيكس مصر", "موقع تيكس مصر", "تيكس الشرقية", "تيكس الزقازيق", "tix egypt"],
      url: "https://tix-eg.com",
      logo: "https://tix-eg.com/logo.png",
      image: "https://tix-eg.com/logo.png",
      // حسابات تيكس الرسمية على السوشيال — بتساعد جوجل والـAI يربطوها بالموقع
      sameAs: [
        "https://www.facebook.com/tix.eg.co",
        "https://www.instagram.com/tix.egypt",
        "https://www.tiktok.com/@tix.egypt.com",
        "https://www.youtube.com/@Tix-eg",
        "https://www.linkedin.com/company/tix-eg/",
      ],
      description:
        "تيكس (tix) أفضل منصة تسوق إلكتروني في مصر لبيع الملابس والهدوم ومستحضرات التجميل والكوزمتكس والإلكترونيات والأجهزة المنزلية، بأسعار منافسة، توصيل سريع خلال 1-3 أيام، ودفع عند الاستلام، مع إمكانية الاستبدال والإرجاع خلال 14 يوم.",
      slogan: "أفضل منصة تسوق أونلاين في مصر",
      areaServed: [
        { "@type": "Country", name: "Egypt", alternateName: "مصر" },
        { "@type": "AdministrativeArea", name: "الشرقية", alternateName: "Sharqia" },
        { "@type": "City", name: "الزقازيق", alternateName: "Zagazig" },
      ],
      telephone: "+201070691673",
      email: "support.tix.eg.com@gmail.com",
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer service",
        telephone: "+201070691673",
        email: "support.tix.eg.com@gmail.com",
        areaServed: "EG",
        availableLanguage: ["ar", "en"],
      },
      currenciesAccepted: "EGP",
      paymentAccepted: "نقدي عند الاستلام، فيزا، محفظة إلكترونية",
      // سياسة الاستبدال والإرجاع — 14 يوم
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "EG",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: 14,
        returnMethod: "https://schema.org/ReturnByMail",
        merchantReturnLink: "https://tix-eg.com/return-policy",
      },
      // مدة التوصيل — من يوم إلى 3 أيام لكل محافظات مصر
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "EG" },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
          transitTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 2, unitCode: "DAY" },
        },
      },
      knowsAbout: [
        "بيع الملابس والهدوم أونلاين",
        "بيع مستحضرات التجميل والكوزمتكس",
        "بيع الإلكترونيات والأجهزة المنزلية",
        "منتجات العناية الشخصية",
        "منتجات الأطفال والرضع",
        "الأحذية والحقائب",
      ],
    },
    {
      "@type": "WebSite",
      "@id": "https://tix-eg.com/#website",
      url: "https://tix-eg.com",
      name: "تيكس tix",
      alternateName: ["tix", "Tix", "TIX", "تيكس", "موقع تيكس", "تيكس مصر", "تيكس الشرقية", "تيكس الزقازيق"],
      inLanguage: "ar-EG",
      publisher: { "@id": "https://tix-eg.com/#store" },
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: "https://tix-eg.com/products?q={search_term_string}",
        },
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const lang = cookieStore.get("lang")?.value === "en" ? "en" : "ar";
  const dir = lang === "en" ? "ltr" : "rtl";

  return (
    <html lang={lang} dir={dir} suppressHydrationWarning>
      <head>
        {/* تسريع الاتصال بسيرفر الـAPI والصور — بيبدأ DNS/TCP/TLS بدري بدل ما يستنى أول طلب فعلي */}
        <link rel="preconnect" href={API_BASE_URL} crossOrigin="anonymous" />
        <link rel="preconnect" href="https://wsrv.nl" />
        <link rel="preconnect" href="https://cdn.tix-eg.com" />
        <link rel="dns-prefetch" href={API_BASE_URL} />
        {/* أمان: لو خدمة تصغير الصور (wsrv.nl) ماردّتش، نرجع للصورة الأصلية من cdn تلقائيًا */}
        <script
          dangerouslySetInnerHTML={{
            __html: `document.addEventListener("error",function(e){var t=e.target;if(!t||t.tagName!=="IMG"||t.dataset.fb)return;var s=t.currentSrc||t.src||"";if(s.indexOf("wsrv.nl/")<0)return;try{var u=new URL(s).searchParams.get("url");if(!u)return;t.dataset.fb="1";t.removeAttribute("srcset");t.removeAttribute("sizes");t.src=u;}catch(_){}},true);`,
          }}
        />
        {/* بعد كل نشر، أول زائر ممكن ياخد نسخة قديمة مخزّنة من الصفحة وملفاتها اتمسحت:
            بنعيد تحميلها مرة واحدة فتيجي النسخة الجديدة بدل صفحة خطأ */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){function r(){try{var k="tix_reload",n=Date.now();if(n-(+sessionStorage.getItem(k)||0)<60000)return;sessionStorage.setItem(k,n);location.reload()}catch(_){}}addEventListener("error",function(e){var t=e.target;if(t&&t.tagName==="SCRIPT"&&(t.src||"").indexOf("/_next/static/")>0)r()},true);addEventListener("unhandledrejection",function(e){var x=e.reason;if(x&&x.name==="ChunkLoadError")r()})})();`,
          }}
        />
        {/* ملف كل المنتجات بأسعارها (RSS)، لـ Google Merchant Center وأدوات الذكاء الاصطناعي */}
        <link rel="alternate" type="application/rss+xml" title="تيكس Tix - منتجات" href="/feed.xml" />
        {/* بيانات منظّمة لمحركات البحث والـ AI */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        {/* Google Analytics — بعد ما الصفحة تخلص تحميل، علشان مايبطّأش أول عرض */}
        {GA_MEASUREMENT_ID && !GA_MEASUREMENT_ID.includes("XXXX") && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
              strategy="lazyOnload"
            />
            <Script id="ga4-init" strategy="lazyOnload">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${GA_MEASUREMENT_ID}');
              `}
            </Script>
          </>
        )}
        {/* Microsoft Clarity — بيبدأ مع أول حركة للزائر (لمس، سكرول، ماوس، كيبورد)، فمايبطّأش فتح الصفحة */}
        {CLARITY_ID && (
          <Script id="ms-clarity" strategy="lazyOnload">
            {`
              (function(){
                var events=["pointerdown","touchstart","scroll","mousemove","keydown"];
                function start(){
                  events.forEach(function(e){window.removeEventListener(e,start)});
                  (function(c,l,a,r,i,t,y){
                    c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                    t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                    y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
                  })(window, document, "clarity", "script", "${CLARITY_ID}");
                }
                events.forEach(function(e){window.addEventListener(e,start,{passive:true})});
              })();
            `}
          </Script>
        )}
      </head>
      <body className={`${tajawal.className} min-h-screen flex flex-col`} suppressHydrationWarning>
        <LanguageProvider initialLang={lang}>
          <AuthProvider>
            <CartProvider>
              <WishlistProvider>
                <ChatProvider>
                  <Header />
                  <main className="flex-1">{children}</main>
                  <Footer />
                  <AppToastContainer />
                  <VisitTracker />
                  <PhonePrompt />
                </ChatProvider>
              </WishlistProvider>
            </CartProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
