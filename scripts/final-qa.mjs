import { chromium } from "playwright";
import fs from "fs";
const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(1000);
await page.screenshot({ path: "/workspace/screenshots/final-menu.png" });
await page.getByRole("button", { name: /Play with touch/i }).click();
await page.waitForTimeout(4000);
// capture GL
const dataUrl = await page.evaluate(() => document.querySelector("canvas")?.toDataURL("image/png"));
if (dataUrl) fs.writeFileSync("/workspace/screenshots/final-table.png", Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ""), "base64"));
// actions
await page.getByRole("button", { name: /Throw dice/i }).click();
await page.waitForTimeout(2000);
await page.getByRole("button", { name: /Pull lever/i }).click();
await page.waitForTimeout(1800);
const dataUrl2 = await page.evaluate(() => document.querySelector("canvas")?.toDataURL("image/png"));
if (dataUrl2) fs.writeFileSync("/workspace/screenshots/final-action.png", Buffer.from(dataUrl2.replace(/^data:image\/png;base64,/, ""), "base64"));
// page screenshot for HUD
await page.screenshot({ path: "/workspace/screenshots/final-hud.png" });
// house side
await page.getByRole("button", { name: /Be the House/i }).click();
await page.waitForTimeout(1500);
const dataUrl3 = await page.evaluate(() => document.querySelector("canvas")?.toDataURL("image/png"));
if (dataUrl3) fs.writeFileSync("/workspace/screenshots/final-house.png", Buffer.from(dataUrl3.replace(/^data:image\/png;base64,/, ""), "base64"));
// mobile
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(800);
const dataUrl4 = await page.evaluate(() => document.querySelector("canvas")?.toDataURL("image/png"));
if (dataUrl4) fs.writeFileSync("/workspace/screenshots/final-mobile.png", Buffer.from(dataUrl4.replace(/^data:image\/png;base64,/, ""), "base64"));
await page.screenshot({ path: "/workspace/screenshots/final-mobile-hud.png" });
const text = await page.evaluate(() => document.body.innerText.slice(0, 300));
console.log(JSON.stringify({ errors, text }, null, 2));
await browser.close();
