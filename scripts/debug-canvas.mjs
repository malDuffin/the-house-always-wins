import { chromium } from "playwright";

const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const logs = [];
page.on("pageerror", (e) => logs.push("PAGE: " + e));
page.on("console", (m) => logs.push(`${m.type()}: ${m.text()}`));

await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(1000);
await page.getByRole("button", { name: /Play with touch/i }).click();
await page.waitForTimeout(4000);

const info = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  if (!c) return { err: "no canvas" };
  // sample center and a few points via gl read is hard; use 2d copy
  const gl = c.getContext("webgl2") || c.getContext("webgl");
  let pixel = null;
  if (gl) {
    const w = c.width, h = c.height;
    const buf = new Uint8Array(4);
    // read center pixel (WebGL origin bottom-left)
    gl.readPixels(Math.floor(w/2), Math.floor(h/2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    pixel = Array.from(buf);
    const err = gl.getError();
    return {
      w, h,
      pixel,
      glErr: err,
      renderer: gl.getParameter(gl.RENDERER),
      vendor: gl.getParameter(gl.VENDOR),
      calls: null,
    };
  }
  return { w: c.width, h: c.height, noGl: true };
});

// also check r3f state via three
const threeInfo = await page.evaluate(() => {
  // @ts-ignore
  const r = window.__R3F;
  return typeof r;
});

console.log(JSON.stringify({ info, threeInfo, logs: logs.slice(0, 40) }, null, 2));
await page.screenshot({ path: "/workspace/screenshots/debug-play.png" });
await browser.close();
