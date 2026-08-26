import { chromium } from "playwright";

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({
  viewport: { width: 1280, height: 720 },
  // skip webfont hang
  reducedMotion: "reduce",
});
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
page.on("console", (m) => {
  if (m.type() === "error") console.log("CONSOLE", m.text().slice(0, 200));
});

await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(2500);

const btn = page.getByRole("button", { name: /Play with touch/i });
await btn.first().click();
console.log("clicked");
await page.waitForTimeout(4000);

await page.mouse.move(720, 400);
await page.waitForTimeout(500);

const sample = await page.evaluate(() => {
  const canvas = document.querySelector("canvas");
  if (!canvas) return { err: "no canvas" };
  const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
  if (!gl) return { err: "no gl" };
  const w = canvas.width, h = canvas.height;
  let yellowHits = 0, cyanHits = 0, total = 0;
  const buf = new Uint8Array(4);
  const step = 10;
  for (let yy = 0; yy < h; yy += step) {
    for (let xx = 0; xx < w; xx += step) {
      gl.readPixels(xx, yy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      total++;
      if (buf[0] > 200 && buf[1] > 150 && buf[2] < 130) yellowHits++;
      if (buf[2] > 180 && buf[1] > 140 && buf[0] < 130) cyanHits++;
    }
  }
  const text = document.body.innerText;
  return {
    w, h, yellowHits, cyanHits, total,
    hasHandsBadge: /3D Hands|Skeleton/i.test(text),
    hasFaceBadge: /Parallax|Face/i.test(text),
    textSnippet: text.slice(0, 300),
  };
});
console.log(JSON.stringify(sample, null, 2));

// Use CDP for screenshot to avoid font wait issues
const buf = await page.screenshot({
  path: "/workspace/screenshots/hands-v2-center.png",
  timeout: 10000,
  animations: "disabled",
});
console.log("shot bytes", buf.length);

await page.mouse.move(100, 100);
await page.waitForTimeout(600);
await page.screenshot({
  path: "/workspace/screenshots/hands-v2-parallax-left.png",
  timeout: 10000,
  animations: "disabled",
});
await page.mouse.move(1180, 620);
await page.waitForTimeout(600);
await page.screenshot({
  path: "/workspace/screenshots/hands-v2-parallax-right.png",
  timeout: 10000,
  animations: "disabled",
});

await browser.close();
console.log("ok");
