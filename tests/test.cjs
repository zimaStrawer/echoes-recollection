const captures = require("node:fs").mkdtempSync(
  require("node:path").join(require("node:os").tmpdir(), "echoes-"),
);
console.log("Screenshots", captures);
const { chromium } = require("playwright-core");
const site = process.env.SITE_URL || "http://127.0.0.1:8792/";
const assert = require("node:assert/strict");
const url = site;
(async () => {
  const b = await chromium.launch({ channel: "chrome", headless: true, args: ["--mute-audio"] });
  console.log("Chrome", b.version());
  let errors = [];
  async function use(opts) {
    const p = await b.newPage(opts);
    p.on("pageerror", (e) => {
      errors.push(e.stack);
      console.log(e.message);
    });
    p.on("request", (req) => {
      if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== new URL(site).origin)
        errors.push("network request " + req.url());
    });
    await p.goto(url);
    await p.waitForFunction(() => document.querySelector("#watch canvas") != null);
    await p.evaluate(() => {
      window.times = [];
      window.stamp = 0;
      const el = document.getElementById("hold");
      new MutationObserver(() => {
        if (el.classList.contains("ready") && !window.announced) {
          window.announced = true;
          times.push(Math.round(performance.now() - stamp));
        }
      }).observe(el, { attributes: true });
      window.addEventListener(
        "keydown",
        (e) => {
          if (e.code === "Space" && !e.repeat) {
            stamp = performance.now();
            window.announced = false;
          }
        },
        true,
      );
      el.addEventListener(
        "pointerdown",
        () => {
          stamp = performance.now();
          window.announced = false;
        },
        true,
      );
    });
    return p;
  }
  let p = await use({ viewport: { width: 1366, height: 768 } });
  let sleep = (t) => p.waitForTimeout(t),
    q = (fn) => p.evaluate(fn),
    hit = (k) => p.keyboard.press(k),
    snap = async (n) => p.screenshot({ path: captures + "/" + n + ".jpg", quality: 88 });
  const pick = async (i) => {
    await p.locator("#about").click();
    await p.locator('dialog button[data-index="' + i + '"]').click();
  };
  const checkMusic = async (key) => {
    await p.waitForFunction((k) => audio.score?.current?.key === k, key, { timeout: 4800 });
    const [track, duration, at, level] = await q(() => {
      const { name, source, media, started, gain } = audio.score.current;
      return [
        name,
        media?.duration ?? source.buffer.duration,
        audio.ctx.currentTime - started,
        gain.gain.value,
      ];
    });
    console.log("music", key, track, duration.toFixed(2), at.toFixed(2), level.toFixed(3));
    assert.equal(
      track,
      key === "transition"
        ? "Electron"
        : ["obra-dinn", "tatami-galaxy", "song-of-sea", "Intro", "disco-elysium"][Number(key.at(-1))],
    );
    assert(duration > (key === "transition" ? 29 : 95));
  };
  const down = () => p.keyboard.down("Space"),
    up = () => p.keyboard.up("Space");
  async function state(s, m = "idle") {
    const r = await q(() => [scene, mode]);
    assert.deepEqual(r, [s, m]);
  }
  const level = () =>
    q(() => [
      audio.ctx?.state,
      audio.loaded,
      audio.master?.gain.value,
      ...audio.layers.map((n) => n.gain.value.toFixed(3)),
      audio.sweep?.gain.value.toFixed(3),
    ]);
  async function rms() {
    return q(async () => {
      const c = audio.ctx,
        g = c.createAnalyser();
      g.fftSize = 4096;
      audio.compressor.connect(g);
      let sum = 0,
        count = 0,
        peak = 0;
      const x = new Float32Array(g.fftSize);
      for (let i = 0; i < 7; i++) {
        await new Promise((r) => setTimeout(r, 38));
        g.getFloatTimeDomainData(x);
        for (let sample of x) {
          sum += sample * sample;
          count++;
          peak = Math.max(peak, Math.abs(sample));
        }
      }
      audio.compressor.disconnect(g);
      return [+Math.sqrt(sum / count).toFixed(6), +peak.toFixed(4)];
    });
  }
  await state(0, "waiting");
  assert(
    await q(
      () =>
        !visited &&
        musicFiles.length === 5 &&
        !reel.hidden &&
        document.querySelectorAll(".world:not([hidden])").length === 0,
    ),
  );
  await snap("prologue");
  const subjects = [await q(() => document.querySelector("#cuts").dataset.subject)];
  for (let i = 1; i <= 4; i++) {
    await p.waitForFunction((id) => document.querySelector("#cuts").dataset.subject === id, String(i), {
      timeout: 4050,
    });
    subjects.push(await q(() => document.querySelector("#cuts").dataset.subject));
  }
  const at = await q(() => performance.now());
  assert.deepEqual(subjects, ["0", "1", "2", "3", "4"]);
  if (!(await q(() => audio.ctx?.state === "running"))) await p.locator("#sound").click();
  await checkMusic("transition");
  const openingTime = await q(() => audio.score.current.started);
  assert(
    await q(
      () =>
        document.querySelector("#cuts").dataset.tempo === "slow" && body.classList.contains("waiting"),
    ),
  );
  const samples = await q(async () => {
    const deck = [...document.querySelectorAll("#voyage img,#mast")];
    await Promise.all(deck.map((img) => img.decode()));
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 360;
    const g = c.getContext("2d", { willReadFrequently: true });
    const result = [];
    for (let img of deck.concat([document.querySelector("#watch canvas")])) {
      g.clearRect(0, 0, 640, 360);
      g.drawImage(img, 0, 0);
      const data = g.getImageData(0, 0, 640, 360).data;
      const colors = new Set();
      for (let i = 0; i < data.length; i += 4)
        if (data[i + 3]) {
          if (data[i + 3] !== 255) throw Error("Blended alpha");
          colors.add((data[i] << 16) + (data[i + 1] << 8) + data[i + 2]);
        }
      result.push([
        img.id || "watch",
        img.naturalWidth || img.width,
        img.naturalHeight || img.height,
        [...colors].sort((a, b) => a - b),
      ]);
    }
    return result;
  });
  assert.equal(samples.length, 6);
  for (const [name, w, h, colors] of samples) {
    if (name !== "watch") assert.deepEqual([w, h], [640, 360]);
    assert.deepEqual(colors, [0, 16777215]);
  }
  console.log("Verified 1-bit", samples);
  console.log("hands off", subjects, Math.round(at), "ms");
  await hit("Space");
  await p.waitForFunction(() => audio.loaded === 5);
  await sleep(420);
  assert(
    await q(
      () =>
        audio.ctx.state === "running" &&
        !visited &&
        mode === "waiting" &&
        document.body.classList.contains("standby") &&
        document.querySelector("#cuts").dataset.tempo === "coast" &&
        audio.filter.frequency.value < 340,
    ),
  );
  console.log(
    "first tap, waiting",
    await level(),
    "filter",
    await q(() => audio.filter.frequency.value),
    await rms(),
  );
  await checkMusic("transition");
  assert.equal(await q(() => audio.score.current.started), openingTime);
  const cueStart = await q(() => audio.score.current.started);
  const frameBefore = await q(() => Number(document.querySelector("#cuts").dataset.frame));
  await down();
  assert((await q(() => Number(document.querySelector("#cuts").dataset.frame))) >= frameBefore);
  await sleep(1230);
  assert.equal(await q(() => audio.score.current.started), cueStart);
  const half = await q(() => audio.filter.frequency.value);
  await up();
  await sleep(360);
  await state(0, "waiting");
  const shut = await q(() => audio.filter.frequency.value);
  console.log("partial hold, return Hz", half, shut);
  assert(half > 3200 && half < 6700 && shut < 330);
  await down();
  const data = [];
  for (const delay of [15, 485, 500, 500, 635]) {
    await sleep(delay);
    data.push(
      await q(() => [Math.round(performance.now() - started), Math.round(audio.filter.frequency.value)]),
    );
  }
  console.log("ms, low-pass Hz", JSON.stringify(data));
  assert(data.every(([ms, f], i) => f > 0 && (i === 0 || f > data[i - 1][1])));
  assert(data.at(-1)[1] > 19000);
  await state(0, "holding");
  assert(await q(() => charged && !visited));
  await up();
  await sleep(90);
  await state(0);
  assert(await q(() => visited && reel.hidden));
  await checkMusic("scene-0");

  await p.mouse.move(750, 312);
  await p.mouse.down();
  const dial = await p.locator("#watch").boundingBox();
  let t = 0;
  for (const m of [14, 34, 51]) {
    let a = (2 * Math.PI * m) / 60;
    await p.mouse.move(
      dial.x + dial.width * (0.5 + 0.39 * Math.sin(a)),
      dial.y + dial.height * (0.5 - 0.39 * Math.cos(a)),
      { steps: 6 },
    );
    await sleep(125);
    console.log("clue", await p.locator("#hint").innerText());
    assert.equal(await p.locator(".notch.found").count(), ++t);
    assert.equal(
      await p.locator("#memory img:visible").getAttribute("id"),
      { 14: "lamp", 34: "lock", 51: "boat" }[m],
    );
  }
  await p.mouse.up();
  await snap("clue");
  await p.waitForFunction(() => audio.loaded === 5);
  console.log("watch", await level(), "rms/peak", await rms());
  await p.locator("#sound").click();
  await sleep(290);
  let muted = await rms();
  console.log("muted", muted);
  assert(muted[0] < 0.0001);
  await hit("m");
  await sleep(300);
  assert((await rms())[0] > 0.0001);
  await p.locator("#help").click();
  assert(await p.locator("#lesson").isVisible());
  await hit("Escape");
  await p.locator("#cover").click();
  assert.equal(await p.locator("#record p").innerText(), "Return of the Obra Dinn");
  await hit("Space");
  assert(await q(() => dialog.open));
  await hit("Escape");
  await state(0);
  await down();
  await sleep(100);
  await up();
  await sleep(470);
  await state(0, "waiting");
  await snap("repress");
  assert(
    await q(
      () =>
        document.body.classList.contains("standby") &&
        document.querySelector("#cuts").dataset.tempo === "coast" &&
        audio.filter.frequency.value < 340,
    ),
  );
  const count = () => q(() => Number(document.querySelector("#cuts").dataset.frame));
  const atTap = await count();
  await sleep(1700);
  const atRetry = await count();
  assert(atRetry - atTap >= 3 && atRetry - atTap <= 5);
  console.log("frames after early release", atTap, atRetry);
  await state(0, "waiting");
  assert.equal(await p.locator("#progress").getAttribute("stroke-dasharray"), "0 100");
  await hit("Escape");
  await state(0);
  await down();
  await sleep(780);
  await up();
  await state(0, "waiting");
  await sleep(900);
  await state(0, "waiting");
  await hit("Escape");
  await state(0);
  await down();
  await sleep(520);
  await q(() => window.dispatchEvent(new Event("blur")));
  await sleep(1670);
  await up();
  await state(0);
  await q(() => window.dispatchEvent(new Event("focus")));
  console.log("tap, early release, dialog, blur ok");
  await down();
  await sleep(670);
  await down();
  await down();
  console.log("holding", await level(), await rms());
  await p.waitForFunction(() => charged);
  await sleep(1290);
  await down();
  await state(0, "holding");
  await up();
  await state(1);
  await checkMusic("scene-1");
  await sleep(1120);
  await snap("chapter");
  console.log("room", await level(), "rms/peak", await rms());
  await sleep(2100);
  for (const n of [0, 2, 1]) {
    const btn = p.locator(".door").nth(n),
      r = await btn.boundingBox();
    if (n === 0) {
      await p.mouse.move(r.x + 0.74 * r.width, r.y + 0.58 * r.height);
      await p.mouse.down();
      await p.mouse.move(r.x + 0.15 * r.width, r.y + 0.58 * r.height, { steps: 8 });
      await p.mouse.up();
    } else await btn.click();
    await sleep(600);
    assert(await p.locator(".flashback").isVisible());
    await sleep(1020);
    assert(!(await p.locator(".flashback").isVisible()));
    console.log("door", await p.locator("#hint").innerText(), await q(() => rooms.history));
  }
  assert.deepEqual(await q(() => rooms.history), [0, 2, 1]);
  assert.equal(await p.locator(".door.visited").count(), 3);
  await snap("history");
  await down();
  await sleep(2190);
  await up();
  await state(2);
  await checkMusic("scene-2");
  await sleep(900);
  await p.mouse.move(340, 465);
  await p.mouse.move(894, 500, { steps: 36 });
  await sleep(580);
  console.log("sea", await level(), "rms/peak", await rms(), "knots", await q(() => sea.number));
  assert(await q(() => sea.number > 0));
  await snap("knots");
  const holdNext = async (index) => {
    await down();
    assert.equal(await q(() => $("#cuts").dataset.subject), String(index));
    await p.waitForFunction(() => charged);
    await up();
    await state(index);
  };
  const planet = async (u, v) => {
    const box = await p.locator("#camp img").boundingBox();
    return [box.x + (box.width * u) / 840, box.y + (box.height * v) / 473];
  };
  await holdNext(3);
  await checkMusic("scene-3");
  await hit("Escape");
  await p.mouse.move(...(await planet(236, 175)));
  await sleep(300);
  assert.equal(await q(() => sky.found), 0);
  await sleep(510);
  assert.equal(await q(() => sky.found), 1);
  await p.mouse.click(...(await planet(420, 120)));
  await sleep(240);
  await snap("receiver");
  await hit("3");
  assert.equal(await q(() => sky.found), 3);
  await sleep(1920);
  assert.match(await p.locator("#hint").innerText(), /三路信号/);
  await snap("reply");
  console.log("signals", await level(), "rms/peak", await rms());
  await hit("Space");
  await state(3, "waiting");
  await hit("Escape");
  assert.equal(await q(() => sky.found), 3);
  await holdNext(4);
  await checkMusic("scene-4");
  const interpretations = new Set();
  for (let i = 0; i < 3; i++) {
    await p.locator("#quay button").nth(i).click();
    for (let k = 0; k < 3; k++) {
      await hit("ArrowRight");
      interpretations.add(await p.locator("#statement p").innerText());
    }
  }
  assert.equal(interpretations.size, 9);
  assert.equal(await q(() => harbor.found), 3);
  await p.locator("#voices button").nth(1).click();
  await sleep(320);
  await snap("ferry");
  console.log("harbor", await level(), "rms/peak", await rms());
  await p.locator("#verdict button").nth(0).click();
  assert.equal(await q(() => harbor.ending), 0);
  await p.locator("#reopen").click();
  assert.equal(await q(() => harbor.found), 0);
  for (const k of ["2", "1", "3"]) await hit(k);
  await p.locator("#verdict button").nth(1).click();
  assert.equal(await q(() => harbor.ending), 1);
  await snap("call");
  console.log("9 readings, both endings and restart passed");
  await down();
  await sleep(2170);
  await up();
  await state(0);
  await sleep(500);
  assert.equal(await p.locator(".notch.found").count(), 3);
  console.log("cycle 1-2-3-4-5-1. keydown to visible ready (ms)", await q(() => times));
  await down();
  await sleep(2150);
  await q(() => window.dispatchEvent(new Event("blur")));
  await up();
  await state(0);
  await q(() => window.dispatchEvent(new Event("focus")));
  await pick(1);
  await state(1);
  assert.equal(await p.locator(".door.visited").count(), 3);
  await hit("1");
  await sleep(1600);
  assert.equal(await q(() => rooms.history.length), 4);
  await pick(0);
  await state(0);
  await hit("ArrowRight");
  assert.equal(await p.locator("#watch").getAttribute("aria-valuenow"), "52");
  await hit("Space");
  await state(0, "waiting");
  await hit("Escape");
  await state(0);
  await pick(4);
  await state(4);
  assert.equal(await q(() => harbor.ending), 1);
  await hit("Space");
  await p.waitForTimeout(150);
  await p.locator("#hold").hover();
  await p.mouse.down();
  await sleep(2240);
  await p.mouse.up();
  await state(0);
  await p.close();
  p = await use({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  const cdp = await p.context().newCDPSession(p);
  const send = (type, x, y) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }],
    });
  const key = await p.locator("#key").boundingBox();
  await state(0, "waiting");
  await p.touchscreen.tap(key.x + key.width / 2, key.y + key.height / 2);
  await state(0, "waiting");
  await sleep(560);
  await send("touchStart", key.x + key.width / 2, key.y + key.height / 2);
  await sleep(2250);
  await send("touchEnd");
  await sleep(810);
  await state(0);
  await p.touchscreen.tap(288, 250);
  assert(await q(() => audio.enabled));
  for (let i = 0; i < 5; i++) {
    await send("touchStart", key.x + key.width / 2, key.y + key.height / 2);
    await sleep(2190);
    await send("touchEnd");
    await sleep(850);
    await state((i + 1) % 5);
    if (i === 0) {
      await p.touchscreen.tap(160, 353);
      await sleep(620);
      assert.equal(await q(() => rooms.history.length), 1);
    }
    if (i === 1) {
      await send("touchStart", 80, 429);
      for (let j = 1; j < 7; j++) {
        await sleep(135);
        await send("touchMove", 80 + 35 * j, 429);
      }
      await send("touchEnd");
      await sleep(490);
      assert(await q(() => sea.number > 0));
    }
    if (i === 2) {
      for (const xy of [
        [236, 175],
        [420, 120],
        [608, 198],
      ])
        await p.touchscreen.tap(...(await planet(...xy)));
      assert.equal(await q(() => sky.found), 3);
    }
    if (i === 3) {
      for (const btn of await p.locator("#quay button").all()) await btn.tap();
      await p.locator("#voices button").nth(2).tap();
      assert.equal(await q(() => harbor.found), 3);
      await p.locator("#verdict button").nth(1).tap();
      assert.equal(await q(() => harbor.ending), 1);
    }
    await snap("touch" + i);
  }
  console.log("touch cycle incl. reduced motion", await q(() => times));
  await p.close();
  p = await use({ viewport: { width: 1024, height: 768 } });
  await pick(2);
  await state(2);
  // Play three different paths from the same physical slot after reshuffling.
  // Monitor only the scene effects, keeping the ambient recordings out of the comparison.
  await pick(1);
  await state(1);
  await sleep(950);
  await q(() => {
    const c = audio.ctx,
      splitter = c.createChannelSplitter(2);
    audio.fx.connect(splitter);
    const channels = [0, 1].map((i) => {
      const analyser = c.createAnalyser();
      analyser.fftSize = 4096;
      splitter.connect(analyser, i);
      return analyser;
    });
    window.channelEnergy = async (ms) => {
      const bins = new Float32Array(channels[0].fftSize);
      const sum = [0, 0];
      const until = performance.now() + ms;
      while (performance.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, 25));
        channels.forEach((ch, i) => {
          ch.getFloatTimeDomainData(bins);
          for (const v of bins) sum[i] += v * v;
        });
      }
      return sum;
    };
  });
  for (let i = 0; i < 3; i++) {
    await hit("1");
    const [left, right] = await q(() => window.channelEnergy(160));
    console.log("left slot: path, L/R energy", i, left, right);
    assert(left > right * 2 && left > 0.001);
    if (i < 2) await sleep(1420);
  }
  assert.deepEqual(await q(() => rooms.history), [0, 1, 2]);
  await pick(2);
  await state(2);
  await sleep(750);
  const tail = await q(() => window.channelEnergy(720));
  console.log("room effects remaining in sea", tail);
  assert(tail.every((v) => v < 0.00001));
  await pick(1);
  await sleep(950);
  await hit("3");
  const [left, right] = await q(() => window.channelEnergy(160));
  console.log("right slot: L/R energy", left, right);
  assert(right > left * 2 && right > 0.001);
  await hit("m");
  await sleep(220);
  await hit("m");
  assert((await q(() => window.channelEnergy(1040))).every((v) => v < 0.00001));
  await p.close();
  assert.deepEqual(errors, []);
  console.log("PASS");
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
