import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
const server = await preview({
  preview: { host: "127.0.0.1", port: 5487, strictPort: true },
});
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  p.setDefaultTimeout(120000);
  await p.route("**/_vercel/insights/script.js*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "window.analyticsLoaded = true",
    }),
  );
  p.on("pageerror", (e) => console.log("error", e.message));
  p.on("console", (m) => {
    if (["error", "warning"].includes(m.type()))
      console.log(m.text().slice(0, 180));
  });
  let faces = 0;
  p.context().on("request", (r) => {
    if (r.url().endsWith("/face.task")) faces++;
  });
  await p.goto("http://127.0.0.1:5487", { waitUntil: "domcontentloaded" });
  await p.locator("#startup").waitFor();
  const wait = (ms) => p.waitForTimeout(ms),
    shot = async (n) => {
      await wait(900);
      await p.screenshot({ path: ".test" + n + ".png" });
    },
    click = (t) => p.getByText(t, { exact: true }).last().click();
  await p.locator(".enable").waitFor();
  await p.waitForFunction(() => window.analyticsLoaded, null, {
    timeout: 5000,
  });
  assert.equal(faces, 1);
  await p.setViewportSize({ width: 690, height: 310 });
  await shot("land");
  const studio = await p.locator(".studio").boundingBox();
  const player = await p.locator(".player").boundingBox();
  assert.ok(studio.width > 450 && studio.x + studio.width <= player.x);
  await p.setViewportSize({ width: 1366, height: 768 });
  await shot(1);
  // A warmed tracker may finish between Playwright visibility polls.
  await p.evaluate(() => {
    const observer = new MutationObserver(() => {
      const overlay = document.querySelector("main .trackingWait");
      if (overlay?.getBoundingClientRect().height) {
        window.sawTrackingOverlay = true;
        observer.disconnect();
      }
    });
    observer.observe(document.querySelector("main"), { childList: true });
  });
  await p.locator(".enable").click();
  await p.locator(".status").filter({ hasText: "0 hands" }).waitFor();
  assert.ok(await p.evaluate(() => window.sawTrackingOverlay));
  assert.equal(await p.locator(".trackingWait").count(), 0);
  await click("Face FX");
  await p.locator(".status").filter({ hasText: "No face" }).waitFor();
  assert.equal(faces, 1);
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("portrait");
  assert.ok(
    await p.locator("main").evaluate((m) => {
      const rect = m.querySelector(".feed").getBoundingClientRect();
      return (
        rect.width >= m.clientWidth - 1 && rect.height >= m.clientHeight - 1
      );
    }),
  );
  await p.setViewportSize({ width: 1366, height: 768 });
  console.log(await p.locator(".studio").innerText());
  await shot(5);
  await p.getByTitle("Disable camera").click();
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Pop Art");
  await shot(2);
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.locator("nav [title=Settings]").click();
  await click("Simulate landmarks");
  await click("Pop Art");
  await shot(3);
  await click("Drag corners");
  const box = await p.locator(".feed").boundingBox();
  async function drag(x, y, u, v) {
    await p.mouse.move(box.x + x * box.width, box.y + y * box.height);
    await p.mouse.down();
    await p.mouse.move(box.x + u * box.width, box.y + v * box.height, {
      steps: 4,
    });
    await p.mouse.up();
  }
  await drag(0.78, 0.21, 0.82, 0.86);
  await drag(0.7, 0.8, 0.7, 0.2);
  await shot("crossed");
  await click("Drag corners");
  await drag(0.3, 0.77, 0.22, 0.2);
  await drag(0.7, 0.8, 0.78, 0.21);
  await shot("ribbon");
  await click("Fill frame");
  await wait(700);
  for (const name of [
    "Jakarta",
    "Melbourne",
    "Nashville",
    "Oslo",
    "Rio de Janeiro",
  ]) {
    await p.getByTitle("Next", { exact: true }).click();
    await p.waitForFunction(
      (expected) =>
        document.querySelector(".effects select")?.selectedOptions[0]
          ?.textContent === expected,
      name,
    );
  }
  await shot("rio");
  await p.getByTitle("Next", { exact: true }).click();
  await p.getByTitle("Puppy").waitFor();
  assert.equal(await p.locator(".carousel img").count(), 3);
  const puppy = await p.getByTitle("Puppy").boundingBox();
  const feed = await p.locator(".feed").boundingBox();
  await p.mouse.move(puppy.x + puppy.width / 2, feed.y + feed.height * 0.55);
  await p
    .locator('button[title="Puppy"][aria-pressed="true"]')
    .waitFor({ timeout: 8000 });
  console.log("Point-and-hold selected Puppy without clicking");
  await shot(4);
  await p.getByTitle("Hearts", { exact: true }).click();
  await shot("hearts");
  await p.getByTitle("Glasses", { exact: true }).click();
  await shot("glasses");
  await p.getByTitle("Hide filter circles").click();
  await p.locator(".carousel").waitFor({ state: "hidden", timeout: 3000 });
  const a = p.waitForEvent("download");
  await p.getByRole("button", { name: "Snapshot" }).click();
  const d = await a;
  assert.match(d.suggestedFilename(), /\.png$/);
  await d.saveAs(".testcap.png");
  assert.equal(await p.getByText("Record", { exact: true }).count(), 0);
  console.log("All five grades, carousel and PNG passed");
} finally {
  await b.close();
  server.httpServer.closeAllConnections();
  server.httpServer.close();
}
