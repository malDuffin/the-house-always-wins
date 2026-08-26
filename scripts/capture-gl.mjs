import { chromium } from "playwright";
import fs from "fs";
const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1000);
await page.getByRole("button", { name: /Play with touch/i }).click();
await page.waitForTimeout(4500);
// pull lever for motion
await page.getByRole("button", { name: /Pull lever/i }).click();
await page.waitForTimeout(1200);
const dataUrl = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  return c ? c.toDataURL("image/png") : null;
});
if (dataUrl) {
  const b64 = dataUrl.replace(/^data:image\/png;base64,/, "");
  fs.writeFileSync("/workspace/screenshots/gl-capture.png", Buffer.from(b64, "base64"));
  console.log("wrote gl-capture", dataUrl.length);
} else {
  console.log("no canvas");
}
// also check stacking
const stack = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  const s = getComputedStyle(c);
  return {
    z: s.zIndex,
    pos: s.position,
    opacity: s.opacity,
    bg: getComputedStyle(document.getElementById("game-root")).backgroundColor,
  };
});
console.log(JSON.stringify(stack));
await browser.close();
