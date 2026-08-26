import { chromium } from "playwright";
const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 900, height: 1600 } });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForTimeout(1500);
await page.locator("button").filter({ hasText: "Open the floor" }).first().evaluate((b) => b.click());
await page.waitForTimeout(2500);
const handle = page.locator("text=Night ledger").locator("xpath=ancestor::div[contains(@class,'liquid-glass')][1]");
const count = await handle.count();
if (count) {
  await handle.first().screenshot({ path: "/workspace/screenshots/ledger-panel.png" });
  const box = await handle.first().boundingBox();
  console.log("panel", box);
} else {
  console.log("no panel");
}
const html = await page.evaluate(() => {
  const el = [...document.querySelectorAll("p")].find(p => /Night ledger/i.test(p.textContent||""));
  return el?.parentElement?.innerText ?? "missing";
});
console.log(html);
await browser.close();
