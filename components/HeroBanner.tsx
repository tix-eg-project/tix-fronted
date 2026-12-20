"use client";
import { useState, useEffect, useMemo, useRef } from "react";
import Image from "next/image";
import imageLoader from "@/lib/imageLoader";
import api from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";

export interface Banner {
  id: string | number;
  title: string;
  subtitle?: string;
  description?: string;
  image?: string;
  /** عرض ÷ ارتفاع صورة البانر، بيتحسب على السيرفر عشان الإطار يتحجز بمقاسه الصح من أول لحظة */
  ratio?: number;
}

// Shape used for image banners until the first one loads and reports its own.
const FALLBACK_IMAGE_RATIO = 3.4;

// initialBanners: من السيرفر. null = السيرفر ماقدرش يجيبها (نجيبها من المتصفح)، [] = مفيش بانرات مرفوعة
export default function HeroBanner({ initialBanners = null }: { initialBanners?: Banner[] | null }) {
  const { t, lang } = useLanguage();
  const fromServer = initialBanners !== null;
  const serverHasBanners = fromServer && initialBanners.length > 0;
  // أول تشغيل للـeffect مش محتاج يطلب البانرات لو السيرفر جابها بنفس اللغة
  const skipFirstFetch = useRef(fromServer);

  const defaultBanners: Banner[] = useMemo(
    () => [
      { id: 1, title: t("home.heroBanner1Title"), subtitle: t("home.heroBanner1Subtitle") },
      { id: 2, title: t("home.heroBanner2Title"), subtitle: t("home.heroBanner2Subtitle") },
      { id: 3, title: t("home.heroBanner3Title"), subtitle: t("home.heroBanner3Subtitle") },
    ],
    [t],
  );

  const [banners, setBanners] = useState<Banner[]>(serverHasBanners ? initialBanners : defaultBanners);
  const [usingDefault, setUsingDefault] = useState(!serverHasBanners);
  // لحد ما نعرف البانرات، بنحجز مكان بشكل البانر بدل النص الافتراضي عشان الصفحة ماتقفزش لما توصل
  const [loaded, setLoaded] = useState(fromServer);
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    if (usingDefault) setBanners(defaultBanners);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultBanners, usingDefault]);

  useEffect(() => {
    if (skipFirstFetch.current) {
      skipFirstFetch.current = false;
      return;
    }
    async function fetchBanners() {
      try {
        const res = await api.get("/banners");
        const data = res.data?.data || res.data;
        if (Array.isArray(data) && data.length > 0) {
          const validBanners = data
            .filter((b: any) => b.title && b.title.trim().length > 0)
            .map((b: any) => ({
              id: b.id,
              title: b.title || "",
              subtitle: b.description || b.subtitle || "",
              image: b.image || undefined,
            }));
          if (validBanners.length > 0) {
            // نحتفظ بمقاس الصورة اللي عرفناه من السيرفر، عشان الإطار مايتغيرش لحظة لحد ما الصورة تتحمّل
            setBanners((prev) =>
              validBanners.map((b: Banner) => ({
                ...b,
                ratio: prev.find((p) => p.image && p.image === b.image)?.ratio,
              })),
            );
            setUsingDefault(false);
          }
        }
      } catch {
        // Keep default banners
      } finally {
        setLoaded(true);
      }
    }
    fetchBanners();
  }, [lang]);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % banners.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [banners.length]);

  const currentBannerHasImage = !!banners[currentSlide]?.image;

  // Width ÷ height of each banner image, read once it loads. Uploaded banners
  // come in different shapes (3.4:1, 4.8:1, …), so a fixed height crops them.
  const [imageRatios, setImageRatios] = useState<Record<string, number>>({});
  const allBannersAreImages = banners.length > 0 && banners.every((b) => b.image);
  const knownRatios = banners
    .map((b) => b.ratio || imageRatios[String(b.id)])
    .filter((r): r is number => !!r);
  // The tallest shape, so every banner fits whole and the frame keeps one
  // height across slides (no page jump every 5 seconds).
  const frameRatio = knownRatios.length > 0 ? Math.min(...knownRatios) : FALLBACK_IMAGE_RATIO;

  const reserveFrame = !loaded || allBannersAreImages;

  return (
    <section
      className={`relative overflow-hidden mx-3 sm:mx-5 md:mx-8 mt-3 sm:mt-5 rounded-xl sm:rounded-2xl ${
        reserveFrame ? "" : "h-[180px] sm:h-[260px] md:h-[340px] lg:h-[400px]"
      }`}
      style={{
        ...(reserveFrame ? { aspectRatio: frameRatio } : {}),
        background: currentBannerHasImage || !loaded
          ? "transparent"
          : "linear-gradient(125deg, #fb923c 0%, #f97316 35%, #ea580c 65%, #c2410c 100%)",
        transition: "background 0.7s ease",
      }}
    >
      {loaded && !currentBannerHasImage && (
        <div
          className="absolute inset-0"
          style={{
            background: "radial-gradient(ellipse at 70% 50%, rgba(255,255,255,0.08) 0%, transparent 60%)",
          }}
        />
      )}

      {loaded && banners.map((banner, index) => (
        <div
          key={banner.id}
          className="absolute inset-0 flex items-center justify-center text-center transition-all duration-700"
          style={{
            opacity: index === currentSlide ? 1 : 0,
            transform: index === currentSlide ? "scale(1)" : "scale(1.02)",
            pointerEvents: index === currentSlide ? "auto" : "none",
          }}
        >
          {banner.image && (
            <>
              {/* A banner wider than the frame leaves a strip above and below
                  it. Fill each strip with the image's own top / bottom edge,
                  stretched, so the background seems to carry on. */}
              {(["top", "bottom"] as const).map((edge) => (
                <div
                  key={edge}
                  aria-hidden="true"
                  className={`absolute inset-x-0 h-1/2 ${edge === "top" ? "top-0" : "bottom-0"}`}
                  style={{
                    // نسخة مصغّرة كفاية للحواف الممطوطة بدل الصورة الأصلية (688KB)
                    backgroundImage: `url(${JSON.stringify(imageLoader({ src: banner.image ?? "", width: 640 }))})`,
                    backgroundSize: "100% 5000%",
                    backgroundPosition: edge,
                    backgroundRepeat: "no-repeat",
                  }}
                />
              ))}
              <Image
                src={banner.image}
                alt={banner.title || "banner"}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 95vw, 90vw"
                className="object-contain"
                priority={index === 0}
                fetchPriority={index === 0 ? "high" : undefined}
                onLoad={(e) => {
                  const { naturalWidth, naturalHeight } = e.currentTarget;
                  if (!naturalWidth || !naturalHeight) return;
                  const ratio = naturalWidth / naturalHeight;
                  setImageRatios((prev) =>
                    prev[String(banner.id)] === ratio ? prev : { ...prev, [String(banner.id)]: ratio },
                  );
                }}
              />
            </>
          )}

          {!banner.image && (
            <div className="relative z-10 max-w-[280px] sm:max-w-[400px] md:max-w-[520px] lg:max-w-[600px] px-4 sm:px-6 md:px-8">
              {banner.title && (
                <h1 className="text-white text-2xl sm:text-3xl md:text-5xl lg:text-[56px] font-extrabold leading-tight mb-2 sm:mb-3" style={{ letterSpacing: "-1px" }}>
                  {banner.title}
                </h1>
              )}
              {banner.subtitle && (
                <p className="text-sm sm:text-base md:text-lg lg:text-xl text-white/90 leading-relaxed">
                  {banner.subtitle}
                </p>
              )}
            </div>
          )}
        </div>
      ))}

      {loaded && banners.length > 1 && (
        <div className="absolute bottom-3 sm:bottom-5 md:bottom-6 start-1/2 -translate-x-1/2 flex gap-1.5 sm:gap-2 z-20">
          {banners.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentSlide(index)}
              aria-label={t("home.goToSlide", { index: index + 1 })}
              className="rounded-full transition-all duration-300"
              style={{
                height: 4,
                width: index === currentSlide ? 18 : 4,
                backgroundColor: index === currentSlide ? "#fff" : "rgba(255,255,255,0.4)",
              }}
            />
          ))}
        </div>
      )}
    </section>
  );
}
