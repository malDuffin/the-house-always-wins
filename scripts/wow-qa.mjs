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
await page.waitForTimeout(1500);
await page.getByRole("button", { name: /Play with touch/i }).click();
await page.waitForTimeout(4500);
// juice: pull lever + dice
await page.getByRole("button", { name: /Pull lever|Lever/i }).first().click();
await page.waitForTimeout(1800);
await page.getByRole("button", { name: /Throw dice|Dice/i }).first().click();
await page.waitForTimeout(2000);
const dataUrl = await page.evaluate(() => document.querySelector("canvas")?.toDataURL("image/png"));
if (dataUrl) fs.writeFileSync("/workspace/screenshots/wow-desktop.png", Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ""), "base64"));
await page.screenshot({ path: "/workspace/screenshots/wow-desktop-hud.png" });
// mobile
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(1000);
const dataUrl2 = await page.evaluate(() => document.querySelector("canvas")?.toDataURL("image/png"));
if (dataUrl2) fs.writeFileSync("/workspace/screenshots/wow-mobile.png", Buffer.from(dataUrl2.replace(/^data:image\/png;base64,/, ""), "base64"));
await page.screenshot({ path: "/workspace/screenshots/wow-mobile-hud.png" });
const px = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  if (!c) return null;
  const gl = c.getContext("webgl2") || c.getContext("webgl");
  const buf = new Uint8Array(4);
  gl.readPixels((c.width/2)|0,(c.height/2)|0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf);
  return Array.from(buf);
});
console.log(JSON.stringify({ errors: errors.slice(0,12), px }, null, 2));
await browser.close();
