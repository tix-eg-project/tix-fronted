import { generateSlug } from "@/utils/helpers";

export type CatalogKind = "category" | "subcategory" | "subsubcategory";

/**
 * رابط القسم الثابت: /category/21/السوبر-ماركت
 * الاسم في الرابط عربي دايمًا (رابط واحد لكل قسم). في الواجهة الإنجليزية بنبعت الرقم بس
 * والـ middleware بيكمّل الرابط.
 */
export function catalogHref(
  kind: CatalogKind,
  id: string | number,
  arabicName?: string,
  lang: "ar" | "en" = "ar",
): string {
  const slug = lang === "ar" ? generateSlug(arabicName || "") : "";
  return slug ? `/${kind}/${id}/${slug}` : `/${kind}/${id}`;
}

/**
 * سياسة الإرجاع بتستثني الأكل والملابس الداخلية والجوارب، فالأقسام دي مابيتكتبش عليها إرجاع 14 يوم.
 * بنطابق على الرابط لأنه عربي في اللغتين.
 */
export function hasNonReturnable(paths: string[]): boolean {
  return paths.some((p) => /غذائ|سناكس|حلويات|مشروبات|معلبات|داخلية|جوارب/.test(p));
}
