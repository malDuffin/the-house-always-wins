import { chromium } from "playwright";

const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-gpu", "--use-gl=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});

await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(1500);

const playBtn = page.getByRole("button", { name: /Play with touch/i });
await playBtn.click();
await page.waitForTimeout(3000);
await page.screenshot({ path: "/workspace/screenshots/playing.png", fullPage: false });

const lever = page.getByRole("button", { name: /Pull lever/i });
if (await lever.count()) {
  await lever.click();
  await page.waitForTimeout(2200);
  await page.screenshot({ path: "/workspace/screenshots/after-lever.png", fullPage: false });
}

const dice = page.getByRole("button", { name: /Throw dice/i });
if (await dice.count()) {
  await dice.click();
  await page.waitForTimeout(2200);
  await page.screenshot({ path: "/workspace/screenshots/after-dice.png", fullPage: false });
}

const house = page.getByRole("button", { name: /Be the House/i });
if (await house.count()) {
  await house.click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "/workspace/screenshots/house-side.png", fullPage: false });
  const rake = page.getByRole("button", { name: /Rake chips/i });
  if (await rake.count()) {
    await rake.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: "/workspace/screenshots/rake.png", fullPage: false });
  }
}

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(600);
await page.screenshot({ path: "/workspace/screenshots/mobile.png", fullPage: false });

const body = await page.evaluate(() => document.body.innerText.slice(0, 800));
const canvas = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  if (!c) return null;
  return { w: c.width, h: c.height };
});

console.log(JSON.stringify({ errors, body: body.slice(0, 500), canvas }, null, 2));
await browser.close();
