import Link from "next/link";
import type { Metadata } from "next";
import { getLang } from "@/lib/catalog";

export const metadata: Metadata = { title: { absolute: "الصفحة غير موجودة | تيكس Tix" }, robots: { index: false, follow: true } };

export default async function NotFound() {
  const en = (await getLang()) === "en";
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center">
      <p className="text-5xl font-black text-gray-300">404</p>
      <h1 className="mt-4 text-2xl font-bold">{en ? "This page isn't available" : "الصفحة دي مش موجودة"}</h1>
      <p className="mt-2 text-gray-600">
        {en ? "The product may have been removed, or the link is wrong." : "ممكن المنتج اتشال، أو الرابط فيه غلطة."}
      </p>
      <Link href="/products" className="mt-6 inline-block rounded-lg bg-black px-6 py-3 text-sm font-bold text-white hover:bg-gray-800">
        {en ? "Browse all products" : "تصفح كل المنتجات"}
      </Link>
    </div>
  );
}
