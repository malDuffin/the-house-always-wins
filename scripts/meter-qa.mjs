import { chromium } from "playwright";
const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});

await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForTimeout(2000);
const buttons = await page.locator("button").allTextContents();
await page.locator("button").filter({ hasText: "Open the floor" }).first().evaluate((b) => b.click());
await page.waitForTimeout(2500);
await page.screenshot({ path: "/workspace/screenshots/meters-floor.png" });
const afterOpen = await page.locator("button").allTextContents();

const cal = page.locator("button").filter({ hasText: "Calibrate meters" });
const calN = await cal.count();
if (calN) await cal.first().evaluate((b) => b.click());
await page.waitForTimeout(800);
await page.screenshot({ path: "/workspace/screenshots/meters-panel.png" });

const unlock = page.locator("label").filter({ hasText: "Unlock Board floor" });
if (await unlock.count()) {
  await unlock.first().evaluate((el) => el.querySelector("input")?.click());
}
await page.waitForTimeout(300);

const sliders = page.locator("input[type=range]");
const n = await sliders.count();
if (n > 0) {
  await sliders.nth(0).evaluate((el) => {
    const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    proto.set.call(el, "60");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
await page.waitForTimeout(400);
const body = await page.locator("body").innerText();
await page.screenshot({ path: "/workspace/screenshots/meters-calibrate.png" });
console.log(
  JSON.stringify(
    {
      errors,
      buttons,
      afterOpen,
      calN,
      sliders: n,
      illegal: (body.match(/ILLEGAL/g) || []).length,
      snippet: body.slice(0, 800),
    },
    null,
    2,
  ),
);
await browser.close();
