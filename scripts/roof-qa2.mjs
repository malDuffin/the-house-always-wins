import { chromium } from "playwright";
import fs from "node:fs";
const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForTimeout(2000);
await page.locator("button").filter({ hasText: "Open the floor" }).first().evaluate((b) => b.click());
await page.waitForTimeout(3000);
const data = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  if (!c) return null;
  return c.toDataURL("image/png");
});
if (data) {
  const b64 = data.split(",")[1];
  fs.writeFileSync("/workspace/screenshots/no-roof-canvas.png", Buffer.from(b64, "base64"));
  console.log("canvas bytes", Buffer.from(b64, "base64").length);
} else {
  console.log("no canvas");
}
await browser.close();
