function fitCanvas(canvas) {
  const d = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(innerWidth * d);
  canvas.height = Math.round(innerHeight * d);
  const g = canvas.getContext("2d");
  g.setTransform(d, 0, 0, d, 0, 0);
  return g;
}
function createSea(canvas, audio, hint, reduced) {
  const TAU = Math.PI * 2;
  let g = fitCanvas(canvas),
    drops = [],
    blooms = [],
    stars = [],
    last = 0,
    previous = null,
    number = 0,
    key = 0;
  let horizon = 0.4,
    ell = 0.42,
    speed = 145;
  function resize() {
    g = fitCanvas(canvas);
    const image = canvas.parentNode.querySelector("img");
    const rect = image.getBoundingClientRect();
    const imageHeight = Math.max(rect.height, (rect.width * 941) / 1672);
    const offset = matchMedia("(min-aspect-ratio: 2/1)").matches ? 0.43 : 0;
    horizon = Math.min(
      0.62,
      (imageHeight * 0.488 + rect.top + (rect.height - imageHeight) * offset) / innerHeight,
    );
    ell = Math.min(0.56, Math.max(0.31, (innerHeight / innerWidth) * 0.65));
    speed = Math.max(104, Math.min(innerWidth * 0.16, 244));
    drops = [];
    blooms = [];
    previous = null;
    stars = Array.from({ length: 105 }, () => [Math.random(), Math.random(), Math.random() * TAU]);
  }
  const describe = () => hint("划过海面，让相遇的波纹发光", "wave");
  function ripple(x, y, force) {
    const t = performance.now();
    const dist = previous ? Math.hypot(x - previous.x, y - previous.y) : Infinity;
    if (!force && (t - last < 106 || dist < 26)) return;
    const pressure = force ? 0.69 : Math.min(1, dist / Math.max(1, t - last));
    drops.push({ x, y: y / ell, t, r: 0, pressure, met: new WeakSet() });
    if (drops.length > 20) drops.shift();
    previous = { x, y };
    last = t;
    audio.drop(x / innerWidth, y / innerHeight, pressure);
  }
  function touch(e) {
    if (e.clientY / innerHeight > horizon || e.type === "pointerdown") {
      ripple(e.clientX, Math.max(innerHeight * (horizon + 0.025), e.clientY), e.type === "pointerdown");
    }
  }
  canvas.onpointerdown = canvas.onpointermove = touch;
  const keyboard = () => {
    key++;
    ripple(innerWidth * (key % 2 ? 0.46 : 0.54), innerHeight * Math.max(horizon + 0.08, 0.59), true);
  };
  canvas.onclick = (e) => {
    if (e.detail === 0) keyboard();
  };
  // Solve the two expanding circles in sea-plane coordinates, then project back.
  function meet(a, b, t) {
    if (a.met.has(b)) return;
    const dx = b.x - a.x,
      dy = b.y - a.y,
      d = Math.hypot(dx, dy);
    if (d < 2 || d > a.r + b.r) return;
    // On a slow stroke, a new crest can meet an older trailing ring.
    const br = [b.r, b.r * 0.86, b.r * 0.68].find((r) => d <= a.r + r && d >= Math.abs(a.r - r));
    if (br === undefined) return;
    a.met.add(b);
    const k = (a.r * a.r - br * br + d * d) / (2 * d),
      h = Math.sqrt(Math.max(0, a.r * a.r - k * k));
    const x = a.x + (k * dx - h * dy) / d,
      y = ell * (a.y + (k * dy + h * dx) / d);
    if (
      t - (blooms.at(-1)?.t || 0) < 175 ||
      blooms.some((o) => Math.hypot(o.x - x, o.y - y) < Math.min(62, innerWidth * 0.115))
    )
      return;
    blooms.push({ x, y, t, spin: Math.random() * TAU, n: 3 + (number++ % 2) });
    audio.glow(x / innerWidth);
  }
  function knot(o, t) {
    const life = (t - o.t) / 2400;
    const size = reduced.matches ? 28 : Math.min(1, life * 3.8) * Math.min(50, innerWidth * 0.066);
    g.save();
    g.translate(o.x, o.y);
    g.rotate(o.spin + (reduced.matches ? 0 : life));
    g.globalAlpha = Math.min(1, (1 - life) * 1.9);
    g.strokeStyle = "#fff3c5";
    g.lineWidth = 1.75;
    g.shadowColor = "#7df9ff";
    g.shadowBlur = 8;
    for (let i = 0; i < o.n; i++) {
      g.rotate(TAU / o.n);
      g.beginPath();
      for (let j = 0; j < 49; j++) {
        let a = (TAU * 1.65 * j) / 48,
          r = size * 0.44 * (1 - j / 50);
        g.lineTo(size * 0.5 - r * Math.cos(a), r * Math.sin(a));
      }
      g.stroke();
    }
    g.fillStyle = "#ffffcf";
    g.beginPath();
    g.arc(0, 0, 3, 0, TAU);
    g.fill();
    g.restore();
  }
  // The reflected points rise out of the water in little arcs.
  function lights(o, t) {
    const age = (t - o.t) / 2400;
    g.save();
    g.fillStyle = "#fffce2";
    g.shadowColor = "#98f9ff";
    g.shadowBlur = 8;
    for (let j = 0; j < 13; j++) {
      const p = (age - j * 0.017) * 1.35;
      if (p < 0 || p > 1) continue;
      const a = o.spin + j * 2.4;
      const x = o.x + (12 + 39 * p) * Math.sin(a) + 14 * Math.sin(5 * p + a);
      const y =
        o.y - p * innerHeight * (0.11 + 0.13 * (0.5 + 0.5 * Math.cos(a))) - 11 * Math.sin(a - p * 6);
      g.globalAlpha = Math.sin(Math.PI * p) * (0.76 + 0.21 * Math.cos(a + 12 * p));
      g.beginPath();
      g.arc(x, y, 1.1 + 1.5 * Math.cos(3 * p + a) ** 2, 0, TAU);
      g.fill();
    }
    g.restore();
  }
  function draw(t) {
    const w = innerWidth,
      h = innerHeight;
    g.clearRect(0, 0, w, h);
    if (!reduced.matches) {
      g.fillStyle = "#fff1c1";
      for (const [u, v, p] of stars) {
        g.globalAlpha = 0.35 + 0.34 * Math.cos(t * 0.002 + p * 5);
        if (p < 2.4) g.fillRect(w * u, v * h * horizon, 1.5, 1.5);
        else {
          const x = w * (0.5 + (u - 0.5) * (0.12 + v * 0.31)) + 5 * Math.cos(t * 0.001 + p);
          g.fillRect(x, h * (horizon + v * 0.255) + Math.cos(p + t * 0.0013) * 3, 2 + p * v * 2, 1.35);
        }
      }
    }
    g.save();
    g.globalAlpha = 1;
    g.beginPath();
    g.rect(0, horizon * h, w, h * (1 - horizon));
    g.clip();
    drops = drops.filter((o) => t - o.t < 2200);
    for (const o of drops) o.r = Math.max(0, (t - o.t) * 0.001 * speed);
    for (let i = 0; i < drops.length; i++) {
      const o = drops[i];
      for (let j = 0; j < i; j++) meet(o, drops[j], t);
      const age = Math.max(0, (t - o.t) / 2200);
      g.save();
      g.translate(o.x, o.y * ell);
      g.strokeStyle = "#c9f7ff";
      for (let j = 0; j < 3; j++) {
        let r = o.r * [1, 0.86, 0.68][j];
        g.lineWidth = j === 0 ? 1.7 : 0.95;
        g.globalAlpha = (1 - age) ** 1.45 * (j ? 0.6 : 1);
        g.beginPath();
        for (let k = 0; k <= 100; k++) {
          const a = (TAU * k) / 100;
          const rr = r * (1 + 0.011 * Math.sin(5 * a + age * 4) + 0.008 * Math.cos(a * 9 + o.x));
          g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * ell);
        }
        g.stroke();
      }
      g.restore();
    }
    blooms = blooms.filter((o) => t - o.t < 2400);
    for (const o of blooms) knot(o, t);
    g.restore();
    if (!reduced.matches) for (const o of blooms) lights(o, t);
  }
  return {
    describe,
    resize,
    draw,
    openness(t) {
      // A single wave opens partway. Crossings sustain the high frequencies
      // for the lifetime of the luminous pattern, then sink back underwater.
      let amount = 0;
      for (const drop of drops) {
        amount = Math.max(amount, (0.38 + 0.33 * drop.pressure) * (1 - (t - drop.t) / 1500));
      }
      for (const bloom of blooms) {
        amount = Math.max(amount, Math.min(1, (2400 - (t - bloom.t)) / 1480));
      }
      return amount;
    },
    keyboard,
    get number() {
      return number;
    },
  };
}
