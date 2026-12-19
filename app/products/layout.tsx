import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "كل المنتجات",
  alternates: { canonical: "/products" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
