import { chromium } from "playwright";
import fs from "fs";
const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForTimeout(1200);
await page.getByRole("button", { name: /Play with touch/i }).click();
await page.waitForTimeout(3000);
// move mouse to show virtual hand
await page.mouse.move(640, 400);
await page.waitForTimeout(200);
await page.mouse.move(800, 350);
await page.waitForTimeout(200);
await page.mouse.move(500, 450);
await page.waitForTimeout(400);
const dataUrl = await page.evaluate(() => document.querySelector("canvas")?.toDataURL("image/png"));
if (dataUrl) fs.writeFileSync("/workspace/screenshots/hands-viz.png", Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ""), "base64"));
// drag for hand
await page.mouse.move(700, 420);
await page.mouse.down();
await page.mouse.move(750, 380, { steps: 8 });
await page.waitForTimeout(300);
const dataUrl2 = await page.evaluate(() => document.querySelector("canvas")?.toDataURL("image/png"));
if (dataUrl2) fs.writeFileSync("/workspace/screenshots/hands-drag.png", Buffer.from(dataUrl2.replace(/^data:image\/png;base64,/, ""), "base64"));
await page.mouse.up();
console.log(JSON.stringify({ errors: errors.slice(0, 15) }, null, 2));
await browser.close();
