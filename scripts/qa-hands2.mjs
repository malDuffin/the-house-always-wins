import { chromium } from "playwright";

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
page.on("console", (m) => {
  if (m.type() === "error") console.log("CONSOLE", m.text());
});

await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(2000);

const btn = page.getByRole("button", { name: /Play with touch/i });
await btn.first().click();
console.log("clicked play");
await page.waitForTimeout(3500);

// Move mouse so hands track + face parallax
await page.mouse.move(700, 420);
await page.waitForTimeout(400);
await page.mouse.move(850, 360);
await page.waitForTimeout(600);
await page.screenshot({ path: "/workspace/screenshots/hands-v2-center.png" });

const sample = await page.evaluate(() => {
  const canvas = document.querySelector("canvas");
  if (!canvas) return { err: "no canvas" };
  const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
  if (!gl) return { err: "no gl" };
  const w = canvas.width, h = canvas.height;
  let yellowHits = 0, cyanHits = 0, faceGold = 0, total = 0;
  const buf = new Uint8Array(4);
  const step = 12;
  for (let yy = 0; yy < h; yy += step) {
    for (let xx = 0; xx < w; xx += step) {
      gl.readPixels(xx, yy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      total++;
      // gold hand #ffd24a
      if (buf[0] > 200 && buf[1] > 160 && buf[1] < 230 && buf[2] < 120) yellowHits++;
      // cyan left #4ec8ff
      if (buf[2] > 180 && buf[1] > 140 && buf[0] < 120) cyanHits++;
      // face glow pale skin-ish
      if (buf[0] > 200 && buf[1] > 160 && buf[2] > 120 && buf[2] < 200) faceGold++;
    }
  }
  // badges
  const text = document.body.innerText;
  return { w, h, yellowHits, cyanHits, faceGold, total, hasHandsBadge: text.includes("3D Hands"), hasFaceBadge: text.includes("Parallax") || text.includes("Face") };
});
console.log(JSON.stringify(sample, null, 2));

// Parallax extremes
await page.mouse.move(80, 120);
await page.waitForTimeout(700);
await page.screenshot({ path: "/workspace/screenshots/hands-v2-parallax-left.png" });
await page.mouse.move(1200, 600);
await page.waitForTimeout(700);
await page.screenshot({ path: "/workspace/screenshots/hands-v2-parallax-right.png" });

// Mobile
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(800);
await page.mouse.move(200, 400);
await page.waitForTimeout(400);
await page.screenshot({ path: "/workspace/screenshots/hands-v2-mobile.png" });

await browser.close();
console.log("done");
