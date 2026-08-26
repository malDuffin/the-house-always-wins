import { chromium } from "playwright";
const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 900, height: 1600 } });
page.on("pageerror", (e) => console.log("PAGEERROR", String(e)));
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForTimeout(1800);
await page.locator("button").filter({ hasText: "Open the floor" }).first().evaluate((b) => b.click());
await page.waitForTimeout(7000);
const text = await page.locator("body").innerText();
await page.screenshot({ path: "/workspace/screenshots/night-ledger.png", fullPage: false });
console.log(JSON.stringify({
  hasLedger: /Night ledger/i.test(text),
  hasTaken: /Taken in/i.test(text),
  hasPL: /P\/L/i.test(text),
  hasCover: /To cover/i.test(text),
  hasProfit: /Profit/i.test(text),
  snippet: text.split("\n").filter(l => /ledger|taken|cover|profit|p\/l|nut|house float/i.test(l)).slice(0, 20),
}));
await browser.close();
