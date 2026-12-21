// أسئلة المنتج: بتتظبط هنا قبل العرض.
// الداش بورد ساعات بيسجل الإجابة كأنها سؤال لوحدها وخانة الإجابة فاضية،
// فلو السطر سؤال (آخره ؟) واللي بعده مش سؤال، اللي بعده هو إجابته.
// ولو الأسئلة فيها عربي وإنجليزي، بنعرض لغة الصفحة بس.

export type ProductQA = { q: string; a: string };

const ARABIC = /[\u0600-\u06FF]/;
const LATIN = /[a-z]/i;

function pick(value: any, lang: "ar" | "en"): string {
  if (value == null) return "";
  if (typeof value === "object") {
    return String((lang === "en" ? value.en || value.ar : value.ar || value.en) || "");
  }
  return String(value);
}

export function plainText(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

const isQuestion = (html: string) => /[?؟]$/.test(plainText(html));

export function normalizeFaqs(raw: any, lang: "ar" | "en"): ProductQA[] {
  if (!Array.isArray(raw)) return [];
  const items = raw
    .map((f) => ({ q: pick(f?.question, lang).trim(), a: pick(f?.answer, lang).trim() }))
    .filter((i) => plainText(i.q) || plainText(i.a));

  let list = items;
  const isAr = (i: { q: string }) => ARABIC.test(plainText(i.q));
  const hasAr = items.some(isAr);
  const hasEn = items.some((i) => !isAr(i) && LATIN.test(plainText(i.q)));
  if (hasAr && hasEn) {
    const sameLang = items.filter((i) => isAr(i) === (lang === "ar"));
    if (sameLang.length) list = sameLang;
  }

  const out: ProductQA[] = [];
  for (let k = 0; k < list.length; k++) {
    const item = list[k];
    if (plainText(item.a)) {
      out.push({ q: item.q, a: item.a });
      continue;
    }
    const next = list[k + 1];
    if (isQuestion(item.q) && next && !plainText(next.a) && !isQuestion(next.q)) {
      out.push({ q: item.q, a: next.q });
      k++;
    }
    // سؤال من غير إجابة: مش بيتعرض.
  }
  return out;
}
