function createWatch(node, audio, hint) {
  const entries = [
    {
      t: 51,
      line: "23:51　救生艇不见了，吊索还在晃。",
      icon: "M-19 0H19L11 9H-11Z M-15-10L9 6 M15-10L-9 6 M-18 14q5-4 9 0t9 0 9 0 9 0",
    },
    {
      t: 34,
      line: "23:34　舱门反锁，钥匙却留在窗台上。",
      icon: "M-5-4a8 8 0 1 1-4-5L15-9V1H10V-4H5V0H1V-4Z M-14-5a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
    },
    {
      t: 14,
      line: "23:14　灯罩上，三滴海水从内侧滑落。",
      icon: "M-5-13V-18H5V-13 M-10-10L0-15L10-10V-8H-10Z M-9-8L-7 10H7L9-8 M-10 14H10 M0 7Q-5 7 0-4Q5 7 0 7 M-14-5L-18-8 M-14 2H-20 M14-5L18-8 M14 2H20",
    },
  ];
  // All the visible geometry, including the hands, snaps to the same 1-bit grid.
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 194;
  node.append(canvas);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const marks = entries.map((e) => {
    const el = document.createElement("span");
    el.className = "notch sr";
    el.textContent = e.line.slice(0, 5);
    node.append(el);
    return el;
  });
  const base = document.getElementById("deck");
  const art = [...document.querySelectorAll("#memory img")];
  const B = "#000",
    W = "#fff";
  const rad = Math.PI / 180;
  function paint() {
    const c = ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 160, 194);
    c.translate(80, 114);
    function ring(x, y, r, fill, stroke, width = 1) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      if (stroke) {
        c.lineWidth = width;
        c.strokeStyle = stroke;
        c.stroke();
      }
    }
    function line(path, stroke, width, fill) {
      const p = new Path2D(path);
      if (fill) {
        c.fillStyle = fill;
        c.fill(p);
      }
      if (stroke) {
        c.lineWidth = width;
        c.strokeStyle = stroke;
        c.stroke(p);
      }
    }
    function spin(deg, fn) {
      c.save();
      c.rotate(deg * rad);
      fn();
      c.restore();
    }
    ring(0, -96, 14, null, B, 7);
    ring(0, -96, 14, null, W, 3.3);
    ring(0, -96, 14, null, B, 1.3);
    line("M-6-74L-9-80V-86L-6-89H6L9-86V-80L6-74Z", B, 3, W);
    for (let i = -6; i <= 6; i += 3) {
      line("M" + i + " -86v7", B, 1.25);
    }
    ring(0, 0, 79, B);
    ring(0, 0, 76.5, W);
    ring(0, 0, 74, B);
    for (let i = 0; i < 144; i++) {
      spin(2.5 * i, () => line("M-1-73L1-69", W, i % 3 ? 0.9 : 1.8));
    }
    ring(0, 0, 68, null, W, 1.5);
    ring(0, 0, 65, W);
    ring(0, 0, 62.6, null, B, 1.2);
    ring(0, 0, 55.3, null, B, 1.05);
    ring(0, 0, 39.5, null, B, 1);
    for (let i = 0; i < 60; i++) {
      spin(6 * i, () => {
        line(i % 5 ? "M0-63v4" : "M0-63v8", B, i % 5 ? 1.4 : 2.7);
        if (i % 5 === 0) {
          c.fillStyle = B;
          c.font = "bold 12px Times New Roman";
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(
            ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"][i / 5],
            0,
            -47,
          );
        }
      });
    }
    // Engraved compass rose and a small logbook vignette.
    for (let i = 0; i < 16; i++)
      spin(i * 22.5, () => {
        const r = i % 2 ? 19 : i % 4 ? 27 : 35;
        line("M0 0L-3 -8 0 -" + r + " 3 -8Z", B, 1, W);
        line("M0 0L-3 -8 0 -" + r + "Z", null, 0, B);
      });
    for (let i = 0; i < entries.length; i++)
      spin(entries[i].t * 6, () => {
        line("M-8-74H8L0-53Z", B, 2, W);
        line("M-5-72H5L0-60Z", null, 0, B);
        ring(0, -70, 3, found.has(i) ? W : B);
        if (active === i) line("M-5-52H5L0-46Z", null, 0, B);
      });
    c.save();
    c.translate(0, 25);
    ring(0, 0, 14, W, B, 2);
    if (active >= 0) {
      c.scale(0.55, 0.55);
      line(entries[active].icon, B, 3);
    } else {
      c.fillStyle = B;
      c.font = "bold 10px monospace";
      c.textAlign = "center";
      c.fillText(String(Math.round(angle / 6) % 60).padStart(2, "0"), 0, 4);
    }
    c.restore();
    spin(330 + angle / 12, () => line("M0-40L-6-28 -2-23 -3 8H3L2-23 6-28Z", W, 1, B));
    spin(angle, () => {
      line("M0-61L-4-48 -2-42 -2 16 0 20 2 16 2-42 4-48Z", W, 1.4, B);
      ring(0, -45, 4, W, B, 2);
      ring(0, -45, 1.65, B);
    });
    ring(0, 0, 6, B, W, 1.3);
    ring(0, 0, 2, W);
    const pixels = c.getImageData(0, 0, 160, 194);
    const p = pixels.data;
    for (let i = 0; i < p.length; i += 4) {
      p[i] = p[i + 1] = p[i + 2] = p[i] > 142 ? 255 : 0;
      p[i + 3] = p[i + 3] > 120 ? 255 : 0;
    }
    c.putImageData(pixels, 0, 0);
  }

  const found = new Set();
  let dragId = null,
    angle = 48,
    prev = -1,
    active = -1,
    moved = false,
    lastTap = 0;
  function describe() {
    const clue = entries[active];
    if (clue) hint(clue.line, "", true);
    else if (found.size === 3) hint("三件遗物已集齐 · 转动表针重看", "rewind");
    else
      hint(!moved ? "拖动表针，回溯甲板上的一夜" : `循着三角刻度寻找线索　${found.size} / 3`, "rewind");
  }
  function set(a, play = true) {
    angle = (a + 360) % 360;
    const m = Math.round(angle / 6) % 60;
    if (prev === m && !(!moved && play)) {
      paint();
      return;
    }
    if (play) {
      moved = true;
      if (performance.now() - lastTap > 39) {
        audio.tick(m);
        lastTap = performance.now();
      }
    }
    prev = m;
    node.setAttribute("aria-valuenow", m);
    node.setAttribute("aria-valuetext", "23 时 " + m + " 分");
    const n = entries.findIndex((e) => Math.abs(m - e.t) <= 2);
    if (n !== active) {
      active = n;
      if (n >= 0) {
        found.add(n);
        marks[n].classList.add("found");
        audio.clue(n);
      }
      base.hidden = n >= 0;
      art.forEach((img, i) => (img.hidden = i !== n));
    }
    paint();
    describe();
  }
  function pointer(e) {
    const b = node.getBoundingClientRect(),
      x = e.clientX - b.x - b.width / 2,
      y = e.clientY - b.y - b.height / 2;
    if (Math.hypot(x, y) > b.width * 0.042) set((Math.atan2(x, -y) * 180) / Math.PI);
  }
  function stop() {
    if (dragId !== null && node.hasPointerCapture(dragId)) node.releasePointerCapture(dragId);
    node.classList.remove("dragging");
    dragId = null;
  }
  node.onpointerdown = (e) => {
    if (e.button !== 0 || dragId !== null) return;
    dragId = e.pointerId;
    node.setPointerCapture(dragId);
    node.classList.add("dragging");
    pointer(e);
  };
  node.onpointermove = (e) => {
    if (e.pointerId === dragId) pointer(e);
  };
  node.onlostpointercapture =
    node.onpointercancel =
    node.onpointerup =
      (e) => {
        if (e.pointerId === dragId) stop();
      };
  set(angle, false);
  return {
    stop,
    describe,
    openness() {
      if (!moved) return 0;
      if (active >= 0) return 1;
      const nearest = Math.min(...entries.map(({ t }) => Math.abs(angle / 6 - t)));
      return Math.max(0, 1 - (nearest - 2) / 6);
    },
    step: (delta) => set(6 * (Math.round(angle / 6) + delta)),
    get angle() {
      return angle;
    },
  };
}
