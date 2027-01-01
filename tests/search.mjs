// تجربة البحث على نسخة مبنية من الموقع، بردود وهمية بدل الـ API.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const BASE = "http://localhost:3124";
const server = spawn("npx", ["next", "start", "-p", "3124"], { stdio: "inherit", detached: true });
const stop = () => { try { process.kill(-server.pid); } catch { /* وقف خلاص */ } };

const product = (id, name) => ({ id, name, price_before: 100, price_after: 90, images: [], category: "ملابس", subcategory: "فساتين" });
const ok = { status: true, pagination: { current_page: 1, per_page: 8, last_page: 1, total: 2 } };
const answers = {
  "فست": { ...ok, data: [product(11, "فستان أسود")], did_you_mean: null, alternatives: false, suggestions: { queries: ["فستان سواريه"], places: [{ type: "subcategory", id: 35, name: "فساتين" }, { type: "brand", id: 7, name: "Zara" }] } },
  "زرافة": { ...ok, data: [product(12, "لعبة")], did_you_mean: null, alternatives: true },
  "ولاحاجة": { ...ok, data: [product(14, "الأكثر طلباً")], did_you_mean: null, alternatives: true, popular: true },
  // رد البحث القديم: من غير الخانات الجديدة
  "قديم": { ...ok, data: [product(13, "منتج قديم")], did_you_mean: null },
};

async function open(browser, width = 390) {
  const context = await browser.newContext({ viewport: { width, height: 844 } });
  const log = { clicks: [], visits: [], errors: [] };
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  await context.route("https://admin.tix-eg.com/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const json = (body) => route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (req.method() === "OPTIONS") return json({});
    const body = () => { const b = req.postDataJSON(); return b; };
    if (url.pathname === "/api/search/click") { log.clicks.push(body()); return route.fulfill({ status: 204, headers: cors }); }
    if (url.pathname === "/api/events/visit") { log.visits.push(body()); return route.fulfill({ status: 204, headers: cors }); }
    if (url.pathname === "/api/search") return json(answers[url.searchParams.get("q")] ?? { ...ok, data: [] });
    if (url.pathname === "/api/products") return json(answers[url.searchParams.get("search")] ?? { ...ok, data: [] });
    return json({ status: true, data: [] });
  });
  await context.route(/googletagmanager|clarity\.ms|accounts\.google/, (r) => r.abort());
  const page = await context.newPage();
  page.on("pageerror", (e) => log.errors.push(e.message));
  return { context, page, log };
}

const until = async (check, what) => {
  for (let i = 0; i < 60; i++) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`timed out: ${what}`);
};
const box = (page) => page.locator('input[type="search"]:visible').first();

const tests = {
  async "phones get words, sections, brands and products while typing"(browser) {
    const { context, page, log } = await open(browser);
    await page.goto(`${BASE}/terms`);
    await box(page).fill("فست");
    const list = page.locator("[data-search-box]:visible");
    await list.getByRole("button", { name: "فستان سواريه" }).waitFor();
    await list.getByRole("button", { name: /Zara/ }).waitFor();
    const size = await list.getByRole("button", { name: /فستان أسود/ }).boundingBox();
    assert.ok(size.x >= 0 && size.x + size.width <= 390, "fits a phone screen");
    await list.getByRole("button", { name: /^فساتين/ }).click();
    await page.waitForURL(/\/subcategory\/35\//);
    assert.deepEqual(log.errors, []);
    await context.close();
  },
  async "a suggested word opens its results"(browser) {
    const { context, page } = await open(browser, 1280);
    await page.goto(`${BASE}/terms`);
    await box(page).fill("فست");
    await page.locator("[data-search-box]:visible").getByRole("button", { name: "فستان سواريه" }).click();
    await page.waitForURL((u) => u.searchParams.get("q") === "فستان سواريه");
    await page.waitForTimeout(1500);
    assert.equal(await page.locator("[data-search-box]:visible").getByText("عرض كل نتائج").count(), 0, "the list stays closed over the results");
    await context.close();
  },
  async "opening a product tells the search which word it came from"(browser) {
    const { context, page, log } = await open(browser, 1280);
    await page.goto(`${BASE}/terms`);
    await box(page).fill("فست");
    await page.locator("[data-search-box]:visible").getByRole("button", { name: /فستان أسود/ }).click();
    await until(() => log.clicks.length === 1, "click from the box");
    assert.deepEqual([log.clicks[0].q, log.clicks[0].product_id], ["فست", 11]);
    await page.goto(`${BASE}/products?q=${encodeURIComponent("قديم")}`);
    await page.locator('main a[href^="/product/13"]').first().click();
    await until(() => log.clicks.length === 2, "click from the results page");
    assert.deepEqual([log.clicks[1].q, log.clicks[1].product_id], ["قديم", 13]);
    await context.close();
  },
  async "the closest products are labelled, and count as nothing found"(browser) {
    const { context, page, log } = await open(browser);
    await page.goto(`${BASE}/products?q=${encodeURIComponent("زرافة")}`);
    await page.getByText("دي أقرب حاجة ليه").waitFor();
    await until(() => log.visits.some((v) => v.search), "search beat");
    assert.equal(log.visits.find((v) => v.search).results, 0);
    await page.goto(`${BASE}/products?q=${encodeURIComponent("ولاحاجة")}`);
    await page.getByText("دي أكتر منتجات مطلوبة").waitFor();
    await context.close();
  },
  async "the old search answer still works"(browser) {
    const { context, page, log } = await open(browser);
    await page.goto(`${BASE}/terms`);
    await box(page).fill("قديم");
    await page.locator("[data-search-box]:visible").getByRole("button", { name: /منتج قديم/ }).waitFor();
    await box(page).fill("مفيش");
    await page.locator("[data-search-box]:visible").getByText("لا توجد نتائج").waitFor();
    assert.deepEqual(log.errors, []);
    await context.close();
  },
};

let failed = 0;
try {
  for (let i = 0; ; i++) {
    try { if ((await fetch(`${BASE}/robots.txt`)).ok) break; } catch { /* لسه بيفتح */ }
    if (i > 60) throw new Error("server did not start");
    await new Promise((r) => setTimeout(r, 1000));
  }
  const browser = await chromium.launch();
  for (const [name, run] of Object.entries(tests)) {
    try {
      await run(browser);
      console.log(`PASS ${name}`);
    } catch (e) {
      failed++;
      console.log(`::error::FAIL ${name}: ${String(e.message).split("\n").slice(0, 6).join(" | ")}`);
    }
  }
  await browser.close();
} finally {
  stop();
}
process.exit(failed ? 1 : 0);
