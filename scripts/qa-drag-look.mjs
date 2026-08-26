import { chromium } from "playwright";

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 20000 });
await page.waitForTimeout(1500);
await page.getByRole("button", { name: /Play with touch/i }).click();
await page.waitForTimeout(2500);

async function sampleCenter() {
  return page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    const w = canvas.width, h = canvas.height;
    const pts = [[0.25,0.35],[0.5,0.35],[0.75,0.35],[0.5,0.55]];
    return pts.map(([nx,ny]) => {
      const px = new Uint8Array(4);
      gl.readPixels(Math.floor(nx*w), Math.floor((1-ny)*h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return [...px];
    });
  });
}
function diff(u, v) {
  let s = 0;
  for (let i = 0; i < u.length; i++) for (let k = 0; k < 3; k++) s += Math.abs(u[i][k] - v[i][k]);
  return s;
}

// Click canvas center first so focus is on 3d
await page.locator("canvas").click({ position: { x: 640, y: 400 } });
await page.waitForTimeout(300);
const a = await sampleCenter();

// Hover only
await page.mouse.move(100, 100);
await page.waitForTimeout(500);
const b = await sampleCenter();

// Drag look
await page.mouse.move(640, 400);
await page.mouse.down();
await page.mouse.move(120, 180, { steps: 8 });
await page.waitForTimeout(500);
const c = await sampleCenter();
await page.mouse.up();
await page.waitForTimeout(300);
const d = await sampleCenter();

console.log(JSON.stringify({ hoverDiff: diff(a,b), dragDiff: diff(a,c), holdDiff: diff(c,d) }));
await browser.close();
