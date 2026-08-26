import { chromium } from "playwright";
const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(1200);
await page.getByRole("button", { name: /Play with touch/i }).click();
await page.waitForTimeout(4000);
await page.screenshot({ path: "/workspace/screenshots/bright-play.png" });

// pull lever
const lever = page.getByRole("button", { name: /Pull lever/i });
if (await lever.count()) {
  await lever.click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: "/workspace/screenshots/bright-lever.png" });
}

const px = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  if (!c) return null;
  const gl = c.getContext("webgl2") || c.getContext("webgl");
  if (!gl) return null;
  const sample = (x, y) => {
    const buf = new Uint8Array(4);
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    return Array.from(buf);
  };
  return {
    center: sample((c.width / 2) | 0, (c.height / 2) | 0),
    midUp: sample((c.width * 0.6) | 0, (c.height * 0.55) | 0),
    left: sample((c.width * 0.3) | 0, (c.height * 0.4) | 0),
  };
});
console.log(JSON.stringify({ errors, px }, null, 2));
await browser.close();
