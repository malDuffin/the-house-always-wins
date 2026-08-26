import { chromium } from "playwright";
import fs from "fs";

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2000);
await page.getByRole("button", { name: /Play with touch/i }).click();
await page.waitForTimeout(3500);
await page.mouse.move(200, 420);
await page.waitForTimeout(500);

const client = await page.context().newCDPSession(page);
const { data } = await client.send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("/workspace/screenshots/hands-v2-mobile.png", Buffer.from(data, "base64"));

const sample = await page.evaluate(() => {
  const canvas = document.querySelector("canvas");
  const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
  const w = canvas.width, h = canvas.height;
  let y = 0, c = 0, t = 0;
  const buf = new Uint8Array(4);
  for (let yy = 0; yy < h; yy += 12) {
    for (let xx = 0; xx < w; xx += 12) {
      gl.readPixels(xx, yy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      t++;
      if (buf[0] > 200 && buf[1] > 150 && buf[2] < 130) y++;
      if (buf[2] > 180 && buf[1] > 140 && buf[0] < 130) c++;
    }
  }
  return { y, c, t, w, h, text: document.body.innerText.includes("3D Hands") };
});
console.log(JSON.stringify(sample));
await browser.close();
