// Art coordinates are shared by the optics, target detection and touch controls.
function createReceiver(root, audio, hint, reduced) {
  const sky = root.querySelector("img"),
    lens = root.querySelector("canvas");
  const meter = root.querySelector("output"),
    dots = root.querySelectorAll("i");
  const bodies = [
    [236, 175, 32, "风暴星　·　风眼里，有人在吹气。"],
    [420, 120, 54, "熔岩星　·　地底传来两下叩门声。"],
    [608, 198, 33, "冰环星　·　碎冰擦过一根天线。"],
  ];
  const found = new Set();
  const tau = 2 * Math.PI;
  let ctx,
    scale,
    left,
    top,
    radius,
    x,
    y,
    last = 0,
    soundAt = 0;
  let reception = 0;
  let candidate = -1,
    elapsed = 0,
    active = false,
    locked = false,
    pinned = false,
    replyAt = 0;
  const echoes = [0, 0, 0];
  const center = (i) => [left + bodies[i][0] * scale, top + bodies[i][1] * scale];
  function describe() {
    if (locked) hint(bodies[candidate][3], null, true);
    else if (found.size === 3) hint("三路信号，汇进了营火旁的收音机。", null, true);
    else hint("移动信号镜，对准星球稍作停留");
  }
  function leave() {
    reception = 0;
    candidate = -1;
    active = locked = pinned = false;
    last = elapsed = soundAt = replyAt = 0;
    if (!root.hidden) describe();
  }
  function resize() {
    ctx = fitCanvas(lens);
    const w = innerWidth,
      h = innerHeight;
    // Limit the crop in portrait so that the two outer planets remain reachable.
    scale = Math.min(Math.max(w / 840, h / 473), (w * 1.57) / 840);
    left = (w - 840 * scale) / 2;
    top = (h - 473 * scale) * (h > 473 * scale ? 0.32 : 0.33);
    Object.assign(sky.style, {
      left: left + "px",
      top: top + "px",
      width: 840 * scale + "px",
      height: 473 * scale + "px",
    });
    sky.classList.toggle("letterbox", h - 473 * scale > 1);
    radius = Math.max(38, Math.min(72 * scale, w * 0.137, h * 0.147));
    leave();
  }
  function aim(px, py, snap) {
    const d = bodies.map((b, i) => {
      const [cx, cy] = center(i);
      return Math.hypot(px - cx, py - cy);
    });
    const near = d.indexOf(Math.min(...d));
    const n = d[near] <= Math.max(24, bodies[near][2] * scale * 1.08) ? near : -1;
    if (n !== candidate) {
      elapsed = soundAt = replyAt = 0;
      locked = false;
      candidate = n;
      describe();
    }
    x = px;
    y = py;
    active = true;
    pinned = snap && n >= 0;
    if (pinned) {
      [x, y] = center(n);
      if (!locked) lock();
    }
  }
  function lock() {
    locked = true;
    if (found.size === 2 && !found.has(candidate)) {
      replyAt = performance.now() + 1650;
      echoes.fill(replyAt);
    }
    found.add(candidate);
    dots[candidate].classList.add("lit");
    meter.textContent = found.size + " / 3";
    audio.scan(candidate, 1, (candidate - 1) * 0.62, true);
    soundAt = performance.now() + 750;
    describe();
  }
  lens.onpointermove = (e) => {
    if (root.hidden || (document.body.classList.contains("intro") && !e.buttons)) return;
    aim(e.clientX, e.clientY, false);
  };
  lens.onpointerdown = (e) => {
    if (e.button !== 0) return;
    lens.setPointerCapture(e.pointerId);
    aim(e.clientX, e.clientY, true);
  };
  lens.onpointerleave = (e) => {
    if (e.pointerType === "mouse" && !pinned && !root.hidden) leave();
  };
  lens.onpointercancel = leave;
  function key(e) {
    if (!/^[123]$/.test(e.key)) return false;
    if (!e.repeat) {
      audio.unlock();
      aim(...center(Number(e.key) - 1), true);
    }
    return true;
  }
  function arc(r, from = 0, to = tau) {
    ctx.beginPath();
    ctx.arc(0, 0, r, from, to);
    ctx.stroke();
  }
  function draw(t) {
    const dt = Math.min(64, t - (last || t));
    last = t;
    const clock = reduced.matches ? 0 : t;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    // Sparks rise from the hearth. The glass shows a true enlarged crop of the sky.
    if (!reduced.matches) {
      ctx.save();
      ctx.translate(left + 423 * scale, top + 392 * scale);
      ctx.scale(scale, scale);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 87);
      glow.addColorStop(0, "#ff9428");
      glow.addColorStop(1, "#ff5a0100");
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = glow;
      ctx.globalAlpha = 0.23 + 0.065 * Math.sin(t * 0.023) + 0.05 * Math.sin(t * 0.009);
      ctx.fillRect(-88, -88, 176, 176);
      ctx.fillStyle = "#ff922c";
      for (let j = 1; j <= 22; j++) {
        const a = (t / (1700 + (j % 5) * 283) + j * 0.618) % 1;
        ctx.globalAlpha = 0.92 * (1 - a);
        ctx.fillRect(
          16 * Math.cos(41 * j) + 7 * Math.sin(7 * a + j) + 12 * a * a,
          -16 - 129 * a,
          1.3,
          2.6,
        );
      }
      ctx.restore();
    }
    for (let i = 0; i < bodies.length; i++) {
      if (candidate === i) continue;
      const picked = found.has(i);
      ctx.save();
      ctx.translate(...center(i));
      ctx.strokeStyle = picked ? "#9fe8d7" : "#ffbb78";
      ctx.globalAlpha = picked ? 0.92 : 0.68 + Math.sin(clock * 0.002 + i) * 0.2;
      const r = bodies[i][2] * scale + 8;
      for (let j = 0; j < 4; j++) arc(r, (j * tau) / 4 - 0.09, (j * tau) / 4 + 0.09);
      if (picked) {
        ctx.translate(0, r + 7);
        ctx.rotate(tau / 8);
        ctx.fillStyle = "#9fe8d7";
        ctx.fillRect(-2, -2, 4, 4);
      }
      ctx.restore();
    }
    if (!active) return;
    const d = bodies.map((_, i) => {
      const [u, v] = center(i);
      return Math.hypot(x - u, y - v);
    });
    const i = d.indexOf(Math.min(...d));
    const strength = Math.max(0, 1 - Math.max(0, d[i] - bodies[i][2] * scale * 0.7) / (radius * 2.05));
    if (candidate !== -1 && !locked && (elapsed += dt) >= 620) lock();
    reception = locked ? 1 : strength * 0.84;
    if (replyAt && t >= replyAt) {
      if (t < replyAt + 3400) {
        hint("三路信号，汇进了营火旁的收音机。", null, true);
        for (let n = 0; n < 3; n++) {
          if (t < echoes[n]) continue;
          audio.scan(n, 0.86, (n - 1) * 0.62, false);
          echoes[n] = t + [1180, 1720, 980][n];
        }
        ctx.save();
        ctx.translate(left + 228 * scale, top + 262 * scale);
        ctx.strokeStyle = "#aafde5";
        ctx.lineWidth = 1.4;
        for (let j = 0; j < 3; j++) {
          const phase = (j / 3 + (reduced.matches ? 0 : (t - replyAt) / 1320)) % 1;
          ctx.globalAlpha = 1 - phase;
          arc(5 + 33 * phase * scale, -tau * 0.4, -tau * 0.1);
        }
        ctx.restore();
      } else {
        replyAt = 0;
        describe();
      }
    } else if (t >= soundAt) {
      audio.scan(i, strength, (i - 1) * 0.62, false);
      soundAt = t + (locked ? [1180, 1720, 980][i] : 155 + 75 * strength);
    }
    ctx.save();
    ctx.translate(x, y);
    const r = radius,
      color = locked ? "#8ff4da" : "#ffc188";
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, tau);
    ctx.clip();
    ctx.fillStyle = "#070d15";
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    if (sky.naturalWidth) {
      const zoom = 1.58;
      ctx.drawImage(sky, (left - x) * zoom, (top - y) * zoom, 840 * scale * zoom, 473 * scale * zoom);
    }
    ctx.fillStyle = "#14354422";
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    ctx.restore();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#090e15c9";
    arc(r);
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = color;
    arc(r);
    ctx.lineWidth = 2.6;
    if (candidate >= 0) arc(r + 5, -tau / 4, tau * ((locked ? 1 : elapsed / 620) - 0.25));
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let j = 0; j < 48; j++) {
      ctx.moveTo(0, r + 9);
      ctx.lineTo(0, r + (j % 6 === 0 ? 18 : 11));
      ctx.rotate(tau / 48);
    }
    for (let j = 0; j < 4; j++) {
      ctx.moveTo(0, 4);
      ctx.lineTo(0, 13);
      ctx.rotate(tau / 4);
    }
    ctx.stroke();
    // A capsule trace follows the same proximity envelope as the radio noise.
    ctx.translate(0, y < innerHeight * 0.52 ? r + 35 : -r - 35);
    ctx.fillStyle = "#050c14d9";
    ctx.fillRect(-r, -14, 2 * r, 28);
    ctx.beginPath();
    for (let j = -r * 0.9; j <= r * 0.9; j++) {
      const signal = Math.sin(j * [0.21, 0.11, 0.38][i] + clock * 0.009);
      const hiss = Math.sin(j * 6.75 + clock * 0.037) * Math.cos(j * 1.14 + clock * 0.03);
      const amplitude = (1 - strength) * hiss * 4 + signal * (0.5 + strength * 8.5);
      ctx.lineTo(j, amplitude * Math.cos((j / r) * 1.5));
    }
    ctx.stroke();
    ctx.restore();
  }
  return {
    resize,
    draw,
    key,
    describe,
    leave,
    openness: () => reception,
    get found() {
      return found.size;
    },
  };
}
