import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "بيع على Tix — سجّل متجرك",
  alternates: { canonical: "/vendor/register" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
