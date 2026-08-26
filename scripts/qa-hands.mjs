import { chromium } from "playwright";

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
await page.waitForTimeout(1500);

const texts = await page.locator("button").allTextContents();
console.log("buttons:", texts);

const btn = page.getByRole("button", { name: /Play with touch/i });
if (await btn.count()) {
  await btn.first().click();
  console.log("clicked touch play");
} else {
  console.log("no touch button");
}
await page.waitForTimeout(3000);

await page.mouse.move(640, 400);
await page.waitForTimeout(400);
await page.mouse.move(780, 380);
await page.waitForTimeout(500);
await page.screenshot({ path: "/workspace/screenshots/hands-playing.png" });

const sample = await page.evaluate(() => {
  const canvas = document.querySelector("canvas");
  if (!canvas) return { err: "no canvas" };
  const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
  if (!gl) return { err: "no gl" };
  const w = canvas.width, h = canvas.height;
  const pts = [
    [0.5, 0.5], [0.55, 0.55], [0.62, 0.52], [0.45, 0.55], [0.5, 0.65], [0.7, 0.45],
    [0.58, 0.48], [0.52, 0.58]
  ];
  const out = [];
  for (const [nx, ny] of pts) {
    const x = Math.floor(nx * w);
    const y = Math.floor((1 - ny) * h);
    const px = new Uint8Array(4);
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    out.push({ x, y, rgba: [...px] });
  }
  // scan for bright yellow-ish pixels (hand color #ffd24a ~ 255,210,74)
  let yellowHits = 0, cyanHits = 0, total = 0;
  const step = 16;
  const buf = new Uint8Array(4);
  for (let yy = 0; yy < h; yy += step) {
    for (let xx = 0; xx < w; xx += step) {
      gl.readPixels(xx, yy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      total++;
      if (buf[0] > 180 && buf[1] > 140 && buf[2] < 120) yellowHits++;
      if (buf[2] > 180 && buf[1] > 140 && buf[0] < 120) cyanHits++;
    }
  }
  return { w, h, samples: out, yellowHits, cyanHits, total };
});
console.log(JSON.stringify(sample, null, 2));

await page.mouse.move(150, 180);
await page.waitForTimeout(600);
await page.screenshot({ path: "/workspace/screenshots/hands-parallax-left.png" });
await page.mouse.move(1150, 520);
await page.waitForTimeout(600);
await page.screenshot({ path: "/workspace/screenshots/hands-parallax-right.png" });

await browser.close();
