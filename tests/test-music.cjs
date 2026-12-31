// Test real playback on the music buses before the final device output.
// The Foley bus is deliberately excluded from these measurements.
const { chromium, webkit } = require("playwright-core");
const site = process.env.SITE_URL || "http://127.0.0.1:8792/";
const assert = require("node:assert/strict");
async function run(engine, file) {
  const b = await engine.launch(
    engine === webkit
      ? { headless: true }
      : { channel: "chrome", headless: true, args: ["--mute-audio"] },
  );
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    await p.addInitScript(() => {
      const make = AudioContext.prototype.createDynamicsCompressor;
      AudioContext.prototype.createDynamicsCompressor = function () {
        const node = make.call(this);
        const connect = node.connect.bind(node);
        node.connect = function (target, ...args) {
          if (target === this.context.destination) {
            const silent = this.context.createGain();
            silent.gain.value = 0;
            silent.connect(target);
            return connect(silent);
          }
          return connect(target, ...args);
        };
        return node;
      };
    });
    console.log(engine.name(), b.version(), file);
    await p.goto(site);
    if (!(await p.evaluate(() => audio.ctx?.state === "running"))) await p.locator("#sound").click();
    async function measure(key) {
      await p.waitForFunction((k) => audio.score?.current?.key === k, key, { timeout: 6000 });
      const data = await p.evaluate(async () => {
        const music = audio.score.current;
        const analyzer = audio.ctx.createAnalyser();
        analyzer.fftSize = 4096;
        const samples = new Float32Array(analyzer.fftSize);
        // Use the actual track gain, before it shares a filter with transition noise.
        music.gain.connect(analyzer);
        let sum = 0;
        for (let i = 0; i < 8; i++) {
          await new Promise((resolve) => setTimeout(resolve, 39));
          analyzer.getFloatTimeDomainData(samples);
          for (const x of samples) sum += x * x;
        }
        music.gain.disconnect(analyzer);
        return [
          music.name,
          +Math.sqrt(sum / 8 / samples.length).toFixed(6),
          Math.round(audio.filter.frequency.value),
          +music.started.toFixed(3),
          (music.media?.duration ?? music.source.buffer.duration).toFixed(2),
        ];
      });
      console.log(key, ...data);
      assert(data[1] > 0.0001, key + " silent");
      return data;
    }
    const delay = (t) => p.waitForTimeout(t);
    const hit = (key) => p.keyboard.press(key);
    // Compare the same instant at the input and the output of the scene filter.
    // This isolates real changes in the song from UI sounds and orchestration.
    async function spectrum() {
      return p.evaluate(async () => {
        const track = audio.score.current;
        const nodes = [track.gain, track.tone.bus];
        const meters = nodes.map((bus) => {
          const meter = audio.ctx.createAnalyser();
          meter.fftSize = 2048;
          meter.smoothingTimeConstant = 0;
          bus.connect(meter);
          return meter;
        });
        const samples = new Float32Array(1024),
          power = [0, 0];
        // Fill both 2048-sample windows before measuring. A partial first window would leak bass into treble bins.
        await new Promise((r) => setTimeout(r, 80));
        for (let k = 0; k < 5; k++) {
          await new Promise((r) => setTimeout(r, 29));
          meters.forEach((meter, j) => {
            meter.getFloatFrequencyData(samples);
            for (let b = Math.ceil((2000 * 2048) / audio.ctx.sampleRate); b < samples.length; b++)
              power[j] += 10 ** (samples[b] / 10);
          });
        }
        nodes.forEach((bus, i) => bus.disconnect(meters[i]));
        return {
          hz: Math.round(track.tone.filter.frequency.value),
          highDb: +(10 * Math.log10(power[1] / power[0])).toFixed(2),
          start: track.started,
        };
      });
    }
    const opening = await measure("transition");
    assert.equal(opening[0], "Electron");
    assert(Math.abs(+opening[4] - 29.313) < 0.02);
    await p.keyboard.press("Space", { delay: 810 });
    const standby = await measure("transition");
    assert(standby[2] < 390);
    assert.equal(standby[3], opening[3]);
    for (let i = 0; i < 5; i++) {
      const beforeChange = await p.evaluate(() => audio.score.current.started);
      if (i > 0) {
        await p.keyboard.press("Space", { delay: 135 });
        const tap = await measure("transition");
        assert.equal(tap[0], "Electron");
        assert(tap[2] < 360);
        assert(tap[3] > beforeChange);
      }
      const waitingAt = await p.evaluate(() => audio.score.current.started);
      await p.keyboard.down("Space");
      const cue = await measure("transition");
      assert.equal(cue[0], "Electron");
      assert.equal(await p.evaluate(() => audio.score.current.started), waitingAt);
      assert(cue[2] > 400 && cue[2] < 5500);
      await p.waitForFunction(() => charged, undefined, { timeout: 3500 });
      await delay(80);
      assert((await p.evaluate(() => audio.filter.frequency.value)) > 19000);
      assert.equal(await p.evaluate(() => audio.score.current.key), "transition");
      await p.keyboard.up("Space");
      const main = await measure("scene-" + i);
      assert.equal(main[0], ["obra-dinn", "tatami-galaxy", "song-of-sea", "Intro", "disco-elysium"][i]);
      assert(Number(main[4]) > 95);
      assert.deepEqual(await p.evaluate(() => [mode, scene]), ["idle", i]);
      await hit("Escape");
      const closed = await spectrum();
      assert(closed.hz <= 425);
      if (i === 0) {
        for (let j = 0; j < 6; j++) await hit("ArrowRight");
      } else if (i === 1) {
        const r = await p.locator(".door").first().boundingBox();
        await p.mouse.move(r.x + r.width * 0.79, r.y + r.height * 0.5);
        await p.mouse.down();
        await p.mouse.move(r.x + r.width * 0.29, r.y + r.height * 0.5);
        await delay(140);
        const half = await spectrum();
        console.log("half open", half);
        assert(half.hz > 1700 && half.hz < 3800);
        await p.mouse.move(r.x - r.width * 0.23, r.y + r.height * 0.5);
        await delay(150);
        const held = await spectrum();
        assert(held.hz > 19000 && held.start === half.start);
        await p.mouse.move(r.x + r.width * 0.79, r.y + r.height * 0.5);
        await delay(150);
        const closedByHand = await spectrum();
        assert(closedByHand.hz < 330 && closedByHand.start === half.start);
        await p.mouse.up();
        await delay(480);
      } else if (i === 2) {
        await hit("Enter");
        await hit("Enter");
        await delay(520);
      } else if (i === 3) {
        await hit("2");
      } else await hit("1");
      await delay(130);
      const open = await spectrum();
      if (i === 0) for (let j = 0; j < 9; j++) await hit("ArrowLeft");
      if (i === 1) await delay(800);
      if (i === 2) await delay(2450);
      if (i === 3) await p.mouse.move(197, 453);
      if (i === 4) await delay(2180);
      await delay(180);
      const shut = await spectrum();
      console.log("tone", i, closed, open, shut);
      assert(open.hz > 18000 && shut.hz < 620);
      assert.equal(open.start, closed.start);
      assert.equal(shut.start, closed.start);
      assert(open.highDb > -4 && closed.highDb < -10 && shut.highDb < -8);
      if (i === 4) {
        await hit("ArrowRight");
        await delay(180);
        assert((await spectrum()).hz > 19000);
        await hit("2");
        await hit("3");
        await p.locator("#verdict button").first().click();
        await delay(200);
        assert((await spectrum()).hz > 19000);
        await p.locator("#reopen").click();
        await delay(210);
        assert((await spectrum()).hz < 400);
      }
    }
    await p.evaluate(() => {
      const track = audio.score.current;
      window.playingAsset = track.media ?? track.source.buffer;
    });
    await p.keyboard.press("Space", { delay: 250 });
    await hit("Escape");
    await measure("scene-4");
    assert(await p.evaluate(() => audio.score.current.offset > 2));
    assert(
      await p.evaluate(() => {
        const track = audio.score.current;
        return window.playingAsset === (track.media ?? track.source.buffer);
      }),
      "Esc should reuse the existing track",
    );

    assert.deepEqual(errors, []);
    console.log("PASS", engine.name(), file);
  } finally {
    await b.close();
  }
}
(async () => {
  for (const engine of process.argv.includes("--webkit") ? [chromium, webkit] : [chromium])
    await run(engine, site);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
