import { chromium } from "playwright";
import fs from "fs";
const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto("http://127.0.0.1:8090/", { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(1500);
const title = await page.title();
await page.getByRole("button", { name: /Play with touch/i }).click();
await page.waitForTimeout(5000);
const dataUrl = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  return c ? c.toDataURL("image/png") : null;
});
if (dataUrl) {
  fs.writeFileSync("/workspace/screenshots/prod-play.png", Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ""), "base64"));
}
const px = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  if (!c) return null;
  const gl = c.getContext("webgl2") || c.getContext("webgl");
  const buf = new Uint8Array(4);
  gl.readPixels((c.width/2)|0, (c.height/2)|0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  return Array.from(buf);
});
// mobile
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(800);
const dataUrl2 = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  return c ? c.toDataURL("image/png") : null;
});
if (dataUrl2) {
  fs.writeFileSync("/workspace/screenshots/prod-mobile.png", Buffer.from(dataUrl2.replace(/^data:image\/png;base64,/, ""), "base64"));
}
console.log(JSON.stringify({ title, errors: errors.slice(0, 15), px, hasCanvas: !!dataUrl }, null, 2));
await browser.close();
