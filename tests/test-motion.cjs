// Check the rendered controls, including the pseudo-element keycap and the
// individual SVG hands. A running timeline alone doesn't prove they're visible.
const { chromium, webkit } = require("playwright-core");
const site = process.env.SITE_URL || "http://127.0.0.1:8792/";
const assert = require("node:assert/strict");

async function run(engine) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome", args: ["--mute-audio"] } : {},
  );
  try {
    const p = await browser.newPage({ viewport: { width: 1200, height: 760 } });
    const issues = [];
    p.on("pageerror", (e) => issues.push(e.message));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(site).origin)
        issues.push(r.url());
    });
    // Keep the test silent even when a browser has no --mute-audio flag.
    await p.addInitScript(() => {
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (to, ...args) {
        if (to === this.context.destination) return to;
        return connect.call(this, to, ...args);
      };
    });
    await p.goto(site);
    const key = (k) => p.keyboard.press(k);
    const until = (fn, timeout = 4500) => p.waitForFunction(fn, null, { timeout });
    const alpha = (sel) => p.locator(sel).evaluate((e) => +getComputedStyle(e).opacity);
    await until(() => parseFloat(getComputedStyle($("#key"), "::after").width) > 70);
    await until(() => +getComputedStyle($("#what")).opacity > 0.99);
    assert.equal(await alpha("#verb"), 1);
    await p.keyboard.down("Space");
    await until(() => parseFloat($("#progress").getAttribute("stroke-dasharray")) > 15);
    await p.keyboard.up("Space");
    assert.equal(await p.locator("#progress").getAttribute("stroke-dasharray"), "0 100");
    assert.equal(await p.locator("#hold.unfold").count(), 0);
    await p.keyboard.down("Space");
    await until(() => !!document.querySelector("#hold.ready"));
    assert.equal(await p.locator("#verb").innerText(), "松开");
    await until(() => +getComputedStyle($("#what")).opacity > 0.95);
    await p.keyboard.up("Space");
    const start = Date.now();
    const beats = {};
    assert.equal(await alpha("#intertitle i"), 0);
    await until(() => +getComputedStyle($("#intertitle i")).opacity === 1);
    beats.subtitle = Date.now() - start;
    await until(() => +getComputedStyle($("#intertitle span")).opacity === 1);
    beats.year = Date.now() - start;
    assert.equal(await alpha("#intertitle div"), 0);
    await until(() => $("#lesson").getBoundingClientRect().height > 0);
    beats.instruction = Date.now() - start;
    async function checkHand(selector) {
      assert.equal(await p.locator("#gesture > g:visible").count(), 1);
      const part = p.locator("#gesture " + selector);
      assert(await part.isVisible(), selector);
      const first = await part.evaluate((el) => getComputedStyle(el).transform);
      await p.waitForFunction(
        ([sel, a]) => getComputedStyle(document.querySelector(sel)).transform !== a,
        [selector, first],
        { timeout: 1500 },
      );
    }
    await checkHand(".dialHand");
    await until(() => !!document.querySelector(".controls #hold.unfold"));
    beats.key = Date.now() - start;
    assert.equal(await alpha("#verb"), 0);
    await until(() => parseFloat(getComputedStyle($("#key"), "::after").width) > 65);
    assert.equal(await alpha("#what"), 0);
    await until(() => +getComputedStyle($("#what")).opacity > 0.99);
    await until(() => $("#cover").getBoundingClientRect().height > 0);
    beats.cover = Date.now() - start;
    assert.equal(await alpha(".byline path"), 0);
    await until(() => +getComputedStyle($(".byline path")).opacity > 0.99);
    console.log(engine.name(), beats);
    for (const [i, t] of [1000, 2200, 3200, 6000, 8900].entries())
      assert(Math.abs(Object.values(beats)[i] - t) < 250);
    const startTime = await p.evaluate(() => audio.score?.current?.started);
    await p.locator("#help").hover();
    assert(await p.locator("#lesson").isVisible());
    assert(await p.locator("#hold").isVisible());
    assert(await p.locator("#cover").isVisible());
    await p.mouse.move(300, 380);
    await p.locator("#lesson").waitFor({ state: "hidden", timeout: 1400 });
    await p.locator("#cover .byline").hover();
    await until(() => +getComputedStyle($("#discover")).opacity > 0.95);
    await p.locator("#cover .byline").click();
    await until(() => +getComputedStyle($("#record .albumArt")).opacity > 0.95);
    assert.equal(await p.evaluate(() => audio.score?.current?.started), startTime);
    await key("Escape");
    await p.mouse.move(300, 380);
    for (const [i, part] of [".demoPanel", ".waterHand", ".scope", ".portHand"].entries()) {
      await key("?");
      await p.locator('button[data-index="' + (i + 1) + '"]').click();
      await key("Escape");
      await p.locator("#help").hover();
      await checkHand(part);
      await key("Space");
      assert(!(await p.locator("#lesson").isVisible()));
      assert(!(await p.locator("#help").isVisible()));
      await key("Escape");
      await p.mouse.move(300, 380);
    }
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.setViewportSize({ width: 375, height: 812 });
    await p.locator("#help").click();
    assert(await p.locator("#lesson").isVisible());
    assert.equal(
      await p.locator(".portHand").evaluate((el) => getComputedStyle(el).animationName),
      "none",
    );
    assert.equal(await alpha("#what"), 1);
    await key("Escape");
    await p.mouse.move(170, 90);
    for (const [width, height] of [
      [320, 568],
      [375, 812],
      [540, 300],
      [667, 375],
      [740, 1024],
      [1024, 768],
      [1280, 720],
      [1470, 788],
      [1600, 900],
    ]) {
      await p.setViewportSize({ width, height });
      const intersections = await p.evaluate(() => {
        const boxes = ["#cover", "#hold", "#help", ".credits", ".utility"].map((sel) => [
          sel,
          $(sel).getBoundingClientRect(),
        ]);
        return boxes.flatMap(([name, a], i) =>
          boxes
            .slice(0, i)
            .filter(
              ([, b]) =>
                Math.min(a.right, b.right) > Math.max(a.left, b.left) + 0.5 &&
                Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 0.5,
            )
            .map(([other]) => name + " overlaps " + other),
        );
      });
      assert.deepEqual(intersections, [], width + " x " + height + " " + intersections.join(", "));
    }
    assert.deepEqual(issues, []);
    console.log("PASS", engine.name(), "five demonstrations, hover, interruption, reduced motion");
  } finally {
    await browser.close();
  }
}
(async () => {
  await run(chromium);
  if (process.argv.includes("--webkit")) await run(webkit);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
