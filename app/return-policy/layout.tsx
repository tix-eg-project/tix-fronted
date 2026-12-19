import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "سياسة الإرجاع والاستبدال",
  alternates: { canonical: "/return-policy" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
