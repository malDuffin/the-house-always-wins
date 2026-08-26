import { chromium } from "playwright";

const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});

async function shot(path) {
  try {
    await page.screenshot({ path, timeout: 4000 });
  } catch (e) {
    errors.push("screenshot " + path + ": " + e.message);
  }
}

await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 20000 });
await page.getByRole("button", { name: /Open the floor/i }).waitFor({ timeout: 15000 });
await shot("/workspace/screenshots/night-menu.png");

const open = page.getByRole("button", { name: /Open the floor/i });
const openCount = await open.count();
if (!openCount) {
  console.log(JSON.stringify({ errors, fail: "no Open the floor button" }));
  await browser.close();
  process.exit(1);
}
await open.click();
await page.waitForTimeout(2500);
await shot("/workspace/screenshots/night-floor.png");

const body1 = await page.evaluate(() => document.body.innerText);
const yankBefore = await page.getByRole("button", { name: /Yank lever/i }).count();
const vince = page.getByText("Vince Cole");
if (await vince.count()) {
  try {
    await vince.first().click({ timeout: 3000 });
  } catch (e) {
    errors.push("vince click: " + e.message);
  }
  await page.waitForTimeout(1200);
}
await shot("/workspace/screenshots/night-possess.png");
const yankAfter = await page.getByRole("button", { name: /Yank lever/i }).count();
if (yankAfter) {
  await page.getByRole("button", { name: /Yank lever/i }).click();
  await page.waitForTimeout(800);
  await shot("/workspace/screenshots/night-spin.png");
}

const body2 = await page.evaluate(() => document.body.innerText.slice(0, 1400));
const canvas = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  if (!c) return null;
  return { w: c.width, h: c.height };
});

console.log(
  JSON.stringify(
    {
      errors,
      openCount,
      hasNut: /\$830/.test(body1) || /Daily nut/.test(body1),
      hasVince: /Vince Cole/.test(body1),
      hasHouseFloat: /House float/.test(body1),
      yankBefore,
      yankAfter,
      body2,
      canvas,
    },
    null,
    2,
  ),
);
await browser.close();
