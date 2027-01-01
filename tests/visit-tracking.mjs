// تجربة VisitTracker و PhonePrompt على نسخة مبنية من الموقع، بردود وهمية بدل الـ API.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const BASE = "http://localhost:3123";
const server = spawn("npx", ["next", "start", "-p", "3123"], { stdio: "inherit", detached: true });
const stop = () => { try { process.kill(-server.pid); } catch { /* وقف خلاص */ } };

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`${BASE}/robots.txt`)).ok) return; } catch { /* لسه بيفتح */ }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("server did not start");
}

/** متصفح جديد، وكل نداء للـ API الحقيقي بيترد عليه هنا. */
async function open(browser, { user, visitStatus = 204, at, width = 390 } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, ...(at ? { geolocation: at, permissions: ["geolocation"] } : {}) });
  const log = { visits: [], profile: [], consent: [], errors: [] };
  await context.route("https://admin.tix-eg.com/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const json = (data) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: JSON.stringify({ status: true, data }) });
    if (req.method() === "OPTIONS") return json(null);
    if (path === "/api/events/visit") {
      log.visits.push(req.postDataJSON());
      return route.fulfill({ status: visitStatus, headers: { "access-control-allow-origin": "*" } });
    }
    if (path === "/api/profile") {
      if (req.method() === "GET") return json(user);
      log.profile.push(req.postDataJSON());
      return json({ ...user, phone: req.postDataJSON().phone });
    }
    if (path === "/api/marketing-consent") {
      log.consent.push(req.postDataJSON());
      return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } });
    }
    if (path === "/api/products") return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ status: true, data: [], pagination: { current_page: 1, last_page: 1, total: 0 } }) });
    return json([]);
  });
  await context.route(/googletagmanager|clarity\.ms|accounts\.google/, (r) => r.abort());
  if (user) {
    await context.addInitScript((u) => {
      localStorage.setItem("token", "test");
      if (!localStorage.getItem("userData")) localStorage.setItem("userData", JSON.stringify(u));
    }, user);
    await context.addCookies([{ name: "auth_token", value: "test", url: BASE }]);
  }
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

const tests = {
  async "a visitor's pages are one visit, with the source once and no query string"(browser) {
    const { context, page, log } = await open(browser);
    await page.goto(`${BASE}/terms?utm_source=facebook&secret=1`, { referer: "https://l.facebook.com/x?y=1" });
    await until(() => log.visits.length >= 1, "first beat");
    await page.goto(`${BASE}/privacy`);
    await until(() => log.visits.some((v) => v.path === "/privacy"), "second page");
    const [first] = log.visits;
    assert.equal(first.path, "/terms");
    assert.equal(first.utm_source, "facebook");
    assert.equal(first.device, "mobile");
    assert.equal(new Set(log.visits.map((v) => v.visit_id)).size, 1);
    assert.equal(log.visits.filter((v) => v.utm_source).length, 1);
    assert.ok(!JSON.stringify(log.visits).includes("secret"));
    assert.equal(await page.getByRole("dialog").count(), 0, "no phone window for visitors");
    await context.close();
  },
  async "cart is step 1 and an empty search is reported"(browser) {
    const { context, page, log } = await open(browser);
    await page.goto(`${BASE}/cart`);
    await until(() => log.visits.some((v) => v.step === 1), "cart step");
    await page.goto(`${BASE}/products?q=zzzz`);
    await until(() => log.visits.some((v) => v.search), "search");
    const beat = log.visits.find((v) => v.search);
    assert.deepEqual([beat.search, beat.results], ["zzzz", 0]);
    await context.close();
  },
  async "checkout is step 2, and a header search there is not a confirmed order"(browser) {
    const user = { id: 1, name: "Sara", email: "sara@example.test", phone: "01012345678" };
    const { context, page, log } = await open(browser, { user });
    await page.goto(`${BASE}/checkout`);
    await until(() => log.visits.some((v) => v.step === 2), "checkout step");
    const submit = (where) => page.evaluate((selector) => {
      const form = document.createElement("form");
      form.addEventListener("submit", (e) => e.preventDefault());
      document.querySelector(selector).append(form);
      form.requestSubmit();
    }, where);
    await submit("header");
    await page.waitForTimeout(1000);
    assert.ok(!log.visits.some((v) => v.step === 4), "header search");
    await submit("main");
    await until(() => log.visits.some((v) => v.step === 4), "order form");
    await context.close();
  },
  async "the area is asked for only on click, and only its name is sent"(browser) {
    const { context, page, log } = await open(browser, { at: { latitude: 29.96, longitude: 31.26, accuracy: 30 } });
    await page.goto(`${BASE}/terms`);
    await until(() => log.visits.length >= 1, "first beat");
    await page.waitForTimeout(1500);
    assert.ok(!log.visits.some((v) => v.governorate), "nothing before the click");
    await page.getByRole("button", { name: "حدد منطقتي" }).filter({ visible: true }).click();
    await until(() => log.visits.some((v) => v.governorate), "area beat");
    const beat = log.visits.find((v) => v.governorate);
    assert.deepEqual([beat.governorate, beat.area], ["القاهرة", "المعادي"]);
    assert.ok(!/29\.9|31\.2|latitude|longitude/.test(JSON.stringify(log.visits)), "no coordinates");
    await page.getByRole("button", { name: "المعادي" }).filter({ visible: true }).waitFor();
    assert.ok(!/29\.9|31\.2/.test(await page.evaluate(() => JSON.stringify(localStorage))), "none stored");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "fits a phone screen");

    // زيارة جديدة بعدها: المنطقة بتتبعت معاها من غير سؤال تاني.
    await page.evaluate(() => localStorage.removeItem("tix_visit"));
    const before = log.visits.length;
    await page.goto(`${BASE}/privacy`);
    await until(() => log.visits.slice(before).some((v) => v.area === "المعادي"), "next visit");
    await page.getByRole("button", { name: "امسح منطقتي" }).filter({ visible: true }).click();
    await page.getByRole("button", { name: "حدد منطقتي" }).filter({ visible: true }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("tix_area")), null);
    assert.deepEqual(log.errors, []);
    await context.close();
  },
  async "saying no, or being abroad, sends nothing and the site goes on"(browser) {
    for (const at of [undefined, { latitude: 24.71, longitude: 46.67, accuracy: 30 }]) {
      const { context, page, log } = await open(browser, { at, width: 1280 });
      await page.goto(`${BASE}/terms`);
      await page.getByRole("button", { name: "حدد منطقتي" }).filter({ visible: true }).click();
      await page.getByText(at ? "جوه مصر بس" : "مفيش مشكلة").waitFor();
      assert.ok(!log.visits.some((v) => v.governorate));
      await page.getByRole("button", { name: "حدد منطقتي" }).filter({ visible: true }).waitFor();
      assert.deepEqual(log.errors, []);
      await context.close();
    }
  },
  async "a broken tracking API changes nothing for the visitor"(browser) {
    const { context, page, log } = await open(browser, { visitStatus: 500 });
    await page.goto(`${BASE}/terms`);
    await until(() => log.visits.length >= 1, "beat");
    await page.locator("h1").first().waitFor();
    assert.deepEqual(log.errors, []);
    await context.close();
  },
  async "the phone window checks the number, saves it, and asks for consent only if ticked"(browser) {
    const user = { id: 1, name: "Sara", email: "sara@example.test", username: "sara" };
    const { context, page, log } = await open(browser, { user });
    await page.goto(`${BASE}/terms`);
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ timeout: 15000 });
    const box = await dialog.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 390, "fits a phone screen");
    assert.equal(await dialog.getByRole("checkbox").isChecked(), false);
    await dialog.locator("input[type=tel]").fill("12345");
    await dialog.locator("button[type=submit]").click();
    await dialog.getByRole("alert").waitFor();
    assert.equal(log.profile.length, 0);
    await dialog.locator("input[type=tel]").fill("+20 101 234 5678");
    await dialog.locator("button[type=submit]").click();
    await dialog.waitFor({ state: "detached" });
    assert.deepEqual(log.profile, [{ name: "Sara", email: "sara@example.test", username: "sara", phone: "01012345678" }]);
    assert.equal(log.consent.length, 0);
    await context.close();
  },
  async "consent is sent when ticked, with Arabic digits"(browser) {
    const { context, page, log } = await open(browser, { user: { id: 1, name: "Sara", email: "sara@example.test" } });
    await page.goto(`${BASE}/terms`);
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ timeout: 15000 });
    await dialog.getByRole("checkbox").check();
    await dialog.locator("input[type=tel]").fill("٠١٠١٢٣٤٥٦٧٨");
    await dialog.locator("button[type=submit]").click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(log.profile[0].phone, "01012345678");
    assert.deepEqual(log.consent, [{ agree: true }]);
    await context.close();
  },
  async "later hides it on the next page, and it never shows on the cart or with a phone"(browser) {
    const user = { id: 1, name: "Sara", email: "sara@example.test" };
    const one = await open(browser, { user });
    await one.page.goto(`${BASE}/cart`);
    await one.page.waitForTimeout(6000);
    assert.equal(await one.page.getByRole("dialog").count(), 0, "cart");
    await one.page.goto(`${BASE}/terms`);
    const dialog = one.page.getByRole("dialog");
    await dialog.waitFor({ timeout: 15000 });
    await dialog.getByRole("button", { name: "بعدين" }).last().click();
    await one.page.goto(`${BASE}/privacy`);
    await one.page.waitForTimeout(6000);
    assert.equal(await one.page.getByRole("dialog").count(), 0, "after later");
    await one.context.close();

    const two = await open(browser, { user: { ...user, phone: "01012345678" } });
    await two.page.goto(`${BASE}/terms`);
    await two.page.waitForTimeout(6000);
    assert.equal(await two.page.getByRole("dialog").count(), 0, "has a phone");
    await two.context.close();
  },
};

let failed = 0;
try {
  await waitForServer();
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
