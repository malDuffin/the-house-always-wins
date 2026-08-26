import { chromium } from "playwright";
const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
page.on("pageerror", (e) => console.log("PAGEERROR", String(e)));
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForTimeout(1800);
await page.locator("button").filter({ hasText: "Open the floor" }).first().evaluate((b) => b.click());
await page.waitForTimeout(2500);
await page.screenshot({ path: "/workspace/screenshots/no-roof.png" });
const buttons = await page.locator("button").allTextContents();
console.log(JSON.stringify({ buttons }));
await browser.close();
