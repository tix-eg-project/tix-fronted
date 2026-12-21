// نصوص صفحات الأقسام (العنوان والوصف والتعريف والأسئلة). كل معلومة هنا جاية من بيانات القسم
// نفسه أو من سياسات الموقع المنشورة: التوصيل 1-3 أيام، والإرجاع خلال 14 يوم.
import type { Lang } from "@/lib/catalog";
import { fitDescription, pickTitle } from "@/lib/seo";

export type CopyInput = {
  name: string;
  parent?: string;
  isBrand?: boolean;
  total: number;
  minPrice?: number;
  brands: string[];
  children: string[];
  /** القسم مفيهوش منتجات مستثناة من الإرجاع */
  returnable: boolean;
  lang: Lang;
};

export type ListingCopy = {
  title: string;
  description: string;
  intro: string;
  faqs: { q: string; a: string }[];
};

export function listingCopy({ name, parent, isBrand, total, minPrice, brands, children, returnable, lang }: CopyInput): ListingCopy {
  const price = minPrice ? Math.round(minPrice).toLocaleString("en-US") : "";
  const count = total.toLocaleString("en-US");

  if (lang === "en") {
    const topBrands = brands.slice(0, 4).join(", ");
    const kids = children.slice(0, 6).join(", ");
    const label = isBrand ? `${name} products` : name;
    return {
      title: pickTitle(
        parent
          ? [`${name} - ${parent} Online in Egypt | Tix`, `${name} - ${parent} | Tix`, `${name} | Tix`]
          : [`${label} Online in Egypt - Prices & Offers | Tix`, `${label} Online in Egypt | Tix`, `${label} | Tix`],
      ),
      description: fitDescription(
        `Shop ${label}${parent ? ` in ${parent}` : ""} online at Tix${total ? `: ${count} products` : ""}${price ? ` from EGP ${price}` : ""}.`,
        ["Delivery across Egypt in 1-3 days.", "Cash on delivery.", ...(returnable ? ["14-day returns."] : [])],
      ),
      intro: [
        `${label}${parent ? ` (${parent})` : ""} on Tix${total ? ` has ${count} products` : ""}${price ? `, with prices starting from EGP ${price}` : ""}.`,
        kids && `It covers ${kids}.`,
        topBrands && !isBrand && `Brands include ${topBrands}.`,
        returnable
          ? "Orders reach every governorate in Egypt within 1-3 days, you can pay cash on delivery, and returns and exchanges are open for 14 days under the return policy."
          : "Orders reach every governorate in Egypt within 1-3 days, and you can pay cash on delivery.",
      ].filter(Boolean).join(" "),
      faqs: [
        ...(kids ? [{ q: `What does the ${name} section include?`, a: `The ${name} section on Tix includes ${kids}${total ? `, ${count} products in total` : ""}.` }] : []),
        ...(price ? [{ q: `How much do ${label} cost on Tix?`, a: `Prices for ${label} on Tix start from EGP ${price}. The current price is shown on every product.` }] : []),
        ...(topBrands && !isBrand ? [{ q: `Which ${name} brands does Tix sell?`, a: `Brands available in ${name} on Tix include ${topBrands}.` }] : []),
        { q: `How long does delivery of ${label} take?`, a: `1 to 3 days to every governorate in Egypt. You can pay cash on delivery, by card or mobile wallet.` },
      ],
    };
  }

  const topBrands = brands.slice(0, 4).join("، ");
  const kids = children.slice(0, 6).join("، ");
  const label = isBrand ? `منتجات ${name}` : name;
  const section = isBrand ? label : `قسم ${name}`;
  return {
    title: pickTitle(
      parent
        ? [`${name} - ${parent} أونلاين في مصر | تيكس`, `${name} - ${parent} | تيكس`, `${name} | تيكس`]
        : [`${label} أونلاين في مصر - أسعار وعروض | تيكس Tix`, `${label} أونلاين في مصر | تيكس`, `${label} | تيكس`],
    ),
    description: fitDescription(
      `تسوّق ${label}${parent ? ` من ${parent}` : ""} أونلاين على تيكس${total ? `: ${count} منتج` : ""}${price ? ` بأسعار تبدأ من ${price} جنيه` : ""}.`,
      ["توصيل لكل محافظات مصر خلال 1-3 أيام.", "الدفع عند الاستلام.", ...(returnable ? ["استبدال وإرجاع خلال 14 يوم."] : [])],
    ),
    intro: [
      `${section}${parent ? ` من ${parent}` : ""} على تيكس${total ? ` فيه ${count} منتج` : ""}${price ? ` بأسعار تبدأ من ${price} جنيه` : ""}.`,
      kids && `بيشمل ${kids}.`,
      topBrands && !isBrand && `من البراندات المتاحة: ${topBrands}.`,
      returnable
        ? "التوصيل لكل محافظات مصر خلال 1-3 أيام، والدفع عند الاستلام، والاستبدال والإرجاع خلال 14 يوم حسب سياسة الإرجاع."
        : "التوصيل لكل محافظات مصر خلال 1-3 أيام، والدفع عند الاستلام.",
    ].filter(Boolean).join(" "),
    faqs: [
      ...(kids ? [{ q: `إيه الموجود في قسم ${name}؟`, a: `قسم ${name} على تيكس بيشمل ${kids}${total ? `، بإجمالي ${count} منتج` : ""}.` }] : []),
      ...(price ? [{ q: `أسعار ${label} بتبدأ من كام؟`, a: `أسعار ${label} على تيكس بتبدأ من ${price} جنيه، والسعر الحالي مكتوب على كل منتج.` }] : []),
      ...(topBrands && !isBrand ? [{ q: `إيه البراندات المتاحة في ${name}؟`, a: `من البراندات المتاحة في ${name} على تيكس: ${topBrands}.` }] : []),
      { q: `توصيل ${label} بياخد قد إيه؟`, a: `من يوم إلى 3 أيام لكل محافظات مصر، والدفع عند الاستلام أو بالفيزا أو المحفظة الإلكترونية.` },
    ],
  };
}
