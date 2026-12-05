"use client";
import { useState, useEffect } from "react";
import api from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";

export default function ReturnPolicyPage() {
  const { t } = useLanguage();
  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetch() {
      try {
        const res = await api.get("/return-policy");
        const data = res.data?.data || res.data;
        if (data?.content) setContent(data.content);
      } catch {} finally { setLoading(false); }
    }
    fetch();
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 md:py-14">
      <h1 className="section-title mb-6">{t('legal.returnPolicyTitle')}</h1>
      <div className="card p-6 md:p-8 prose prose-sm max-w-none text-text-muted leading-relaxed">
        {loading ? (
          <div className="space-y-3">
            {[1,2,3,4].map(i => <div key={i} className="skeleton h-4 rounded" style={{width: `${90-i*10}%`}} />)}
          </div>
        ) : content ? (
          <div dir="rtl" dangerouslySetInnerHTML={{ __html: content }} />
        ) : (
          <div dir="rtl" className="space-y-4">
            <p>نحرص على رضاك التام. إذا لم تكن راضياً عن أي منتج، يمكنك إرجاعه وفقاً للشروط التالية:</p>
            <h3 className="text-text font-bold">1. فترة الإرجاع</h3>
            <p>يمكنك إرجاع المنتج خلال 14 يوماً من تاريخ الاستلام بشرط أن يكون المنتج في حالته الأصلية.</p>
            <h3 className="text-text font-bold">2. شروط الإرجاع</h3>
            <p>يجب أن يكون المنتج غير مستخدم وفي عبوته الأصلية مع جميع الملحقات والفاتورة.</p>
            <h3 className="text-text font-bold">3. استرداد المبلغ</h3>
            <p>يتم استرداد المبلغ خلال 5-7 أيام عمل بعد استلام وفحص المنتج المرتجع.</p>
          </div>
        )}
      </div>
    </div>
  );
}
