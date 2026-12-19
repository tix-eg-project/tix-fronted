import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "الشروط والأحكام",
  alternates: { canonical: "/terms" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
