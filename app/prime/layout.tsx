import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Tix Prime — شحن ببلاش ومميزات أكتر",
  alternates: { canonical: "/prime" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
