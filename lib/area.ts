/**
 * اسم المنطقة من موقع الجهاز. الحساب كله هنا في المتصفح: الإحداثيات مابتخرجش
 * من الجهاز، واللي بيتبعت للوحة هو الاسم بس.
 */

/**
 * مقفول: صاحب الموقع مش عايز العميل يتسأل عن مكانه. وهو مقفول مفيش زرار،
 * والمتصفح مابيسألش عن الموقع، واسم المنطقة المحفوظ قبل كده مابيتبعتش.
 */
export const AREA_ENABLED: boolean = false;

export const AREA_EVENT = "tix:area";
const AREA_KEY = "tix_area";
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;
/** أبعد من كده عن أي مكان معروف = برا مصر أو في الصحرا. */
const MAX_KM = 40;
/** أبعد من كده عن مركز المنطقة: المحافظة بس. */
const AREA_KM = 12;

export type Area = { governorate: string; area?: string };
export type AreaData = {
  governorates: string[];
  /** [رقم المحافظة، الاسم، خط العرض × 1000، خط الطول × 1000] */
  areas: [number, string, number, number][];
  /** قرى ومدن من غير أسماء، عشان نعرف المحافظة صح: [رقم المحافظة، × 100، × 100] */
  places: [number, number, number][];
};

/** مسافة تقريبية بالكيلو، كفاية جوه مصر. */
function km(lat: number, lng: number, toLat: number, toLng: number): number {
  const y = (toLat - lat) * 111;
  const x = (toLng - lng) * 111 * Math.cos((lat * Math.PI) / 180);
  return Math.hypot(x, y);
}

/** المحافظة من أقرب مكان معروف، وبعدين أقرب منطقة جواها. null برا مصر. */
export function areaAt(lat: number, lng: number, data: AreaData): Area | null {
  let governorate = -1;
  let nearest = MAX_KM;
  const consider = (g: number, distance: number) => {
    if (distance < nearest) {
      nearest = distance;
      governorate = g;
    }
  };
  for (const [g, y, x] of data.places) consider(g, km(lat, lng, y / 100, x / 100));
  for (const [g, , y, x] of data.areas) consider(g, km(lat, lng, y / 1000, x / 1000));
  if (governorate < 0) return null;

  let area = "";
  nearest = AREA_KM;
  for (const [g, name, y, x] of data.areas) {
    const distance = km(lat, lng, y / 1000, x / 1000);
    if (g === governorate && distance < nearest) {
      nearest = distance;
      area = name;
    }
  }
  const name = data.governorates[governorate];
  return area && area !== name ? { governorate: name, area } : { governorate: name };
}

/** المنطقة اللي العميل حددها قبل كده، لمدة 30 يوم. */
export function savedArea(): Area | null {
  if (!AREA_ENABLED) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(AREA_KEY) || "null");
    if (!saved?.governorate || !(Date.now() - Number(saved.at) < KEEP_MS)) return null;
    return { governorate: String(saved.governorate), ...(saved.area ? { area: String(saved.area) } : {}) };
  } catch {
    return null;
  }
}

/** بيحفظها (أو يمسحها بـ null) ويقول لباقي الموقع. */
export function saveArea(area: Area | null): void {
  try {
    if (area) localStorage.setItem(AREA_KEY, JSON.stringify({ ...area, at: Date.now() }));
    else localStorage.removeItem(AREA_KEY);
  } catch {
    // تخزين مقفول: بتفضل للصفحة دي بس
  }
  window.dispatchEvent(new CustomEvent<Area | null>(AREA_EVENT, { detail: area }));
}
