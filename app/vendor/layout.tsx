import type { Metadata } from "next";

// صفحات المتاجر للعملاء مش لنتايج البحث: مفتوحة للزحف علشان جوجل يقرا الـ noindex.
export const metadata: Metadata = {
  title: { absolute: "متجر على تيكس Tix" },
  robots: { index: false, follow: true },
};

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
