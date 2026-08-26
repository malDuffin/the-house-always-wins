import { chromium } from "playwright";
import fs from "fs";

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2000);
await page.getByRole("button", { name: /Play with touch/i }).click();
await page.waitForTimeout(3000);

async function grab(name, x, y) {
  await page.mouse.move(x, y);
  await page.waitForTimeout(700);
  // raw CDP screenshot avoids font wait flakiness
  const client = await page.context().newCDPSession(page);
  const { data } = await client.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(`/workspace/screenshots/${name}`, Buffer.from(data, "base64"));
  console.log("wrote", name, data.length);
}

await grab("hands-v2-parallax-left.png", 80, 100);
await grab("hands-v2-parallax-right.png", 1200, 620);
await grab("hands-v2-center2.png", 640, 400);

// sample camera-ish content difference by center-top green felt vs background
const sample = await page.evaluate(() => {
  const canvas = document.querySelector("canvas");
  const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
  const w = canvas.width, h = canvas.height;
  const pts = [[0.2,0.3],[0.5,0.3],[0.8,0.3],[0.5,0.55],[0.55,0.5]];
  return pts.map(([nx,ny]) => {
    const px = new Uint8Array(4);
    gl.readPixels(Math.floor(nx*w), Math.floor((1-ny)*h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return [...px];
  });
});
console.log("samples", sample);

await browser.close();
