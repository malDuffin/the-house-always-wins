import { chromium } from "playwright";

const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("console", (m) => {
  if (m.type() === "error" || m.type() === "warning") console.log(m.type(), m.text());
});

await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle", timeout: 60000 });
await page.getByRole("button", { name: /Play with touch/i }).click();
await page.waitForTimeout(3500);

// inject scene probe via r3f root
const probe = await page.evaluate(() => {
  const canvas = document.querySelector("canvas");
  if (!canvas) return { err: "no canvas" };
  // Find fiber state
  const keys = Object.keys(canvas);
  const fiberKey = keys.find((k) => k.startsWith("__reactFiber") || k.startsWith("__reactInternalInstance"));
  // Walk up to find R3F store - alternative: use three's global
  // Check if WebGLRenderer exists on canvas
  // @ts-expect-error
  const r3f = canvas.__r3f;
  return {
    keys: keys.slice(0, 10),
    hasR3f: !!r3f,
    r3fKeys: r3f ? Object.keys(r3f) : [],
  };
});
console.log("probe", JSON.stringify(probe));

// Force a simple render test by checking computed style of canvas
const style = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  if (!c) return null;
  const s = getComputedStyle(c);
  const r = c.getBoundingClientRect();
  return {
    display: s.display,
    visibility: s.visibility,
    opacity: s.opacity,
    width: s.width,
    height: s.height,
    rect: { w: r.width, h: r.height, t: r.top, l: r.left },
    zIndex: s.zIndex,
  };
});
console.log("style", JSON.stringify(style));

// Try to capture with preserveDrawingBuffer by reloading with patched gl
await browser.close();
