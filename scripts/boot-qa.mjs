import { chromium } from "playwright";
const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 900, height: 1400 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForTimeout(800);
const t1 = await page.locator("body").innerText();
await page.screenshot({ path: "/workspace/screenshots/boot-verbose.png" });
await page.waitForTimeout(8000);
const t2 = await page.locator("body").innerText();
await page.screenshot({ path: "/workspace/screenshots/boot-later.png" });
console.log(JSON.stringify({
  errors: errors.slice(0, 8),
  firstHasBoot: /Night shift/i.test(t1) || /Opening the cage/i.test(t1) || /Pit document/i.test(t1),
  firstHasPct: /\d+%/.test(t1),
  laterHasOpen: /Open the floor/i.test(t2),
  laterHasBoot: /Pit document|WebGL kit|GPU context/i.test(t2),
  snippet1: t1.slice(0, 500),
  snippet2: t2.slice(0, 700),
}, null, 2));
await browser.close();
