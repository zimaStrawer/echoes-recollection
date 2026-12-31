// Measurements are in the 1672 × 941 coordinates of the illustration.
function createRooms(frame, audio, hint, reduced) {
  const portals = frame.querySelector("#doors"),
    path = document.querySelector("#path");
  const positions = [
    [443, 704, 679],
    [704, 962, 940],
    [962, 1226, 1201],
  ];
  const names = ["纸飞机", "自行车", "贝壳"];
  const routes = [
    ["加入飞行社，纸飞机绕回了原点。", "又一次试飞，窗前多了一封信。"],
    ["追着落日骑车，又回到了四叠半。", "错过了末班车，却看见另一场日出。"],
    ["逃课去了海边，口袋里多了一枚贝壳。", "把贝壳贴近耳边，听见房间里的风扇。"],
  ];
  const stamps = [
    '<path d="M4 20L43 5 28 42 20 29 13 36 14 25ZM14 25L43 5 20 29"/>',
    '<circle cx="13" cy="31" r="9"/><circle cx="36" cy="31" r="9"/><path d="M13 31L20 17H31L23 31H13M23 31L18 13H13M31 17L36 31M31 17L30 11H36"/>',
    '<path d="M21 40L5 21Q3 12 13 12Q17 4 24 8Q31 4 35 12Q45 11 43 21L27 40ZM13 12L22 37M24 8V37M35 12L26 37"/>',
  ];
  const stamp = (i) =>
    `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">${stamps[i]}</svg>`;
  let id = null,
    held = null,
    origin = 0,
    distance = 0,
    active = null,
    start = 0,
    current = "",
    lastOrder = [0, 1, 2],
    nextOrder = lastOrder;
  let visits = [0, 0, 0],
    history = [];
  // A two-frame wing cycle is timed separately from the erratic flight.
  const moths = document.querySelector("#flock");
  const ctx = moths.getContext("2d");
  const flash = new Image();
  flash.className = "flashback";
  flash.alt = "";
  flash.hidden = true;
  frame.parentElement.insertBefore(flash, frame.nextElementSibling);
  const artNames = ["flight", "bike", "beach"];
  const wing = new Path2D("M0 0Q-10-13-22-13Q-21-7-18-2L-15 0Q-19 5-14 9Q-9 13 0 4Z");
  const scenes = ["normal", "purple", "rose", "dusk"];
  let lastFrame = -1;
  function resize() {
    moths.width = 1672;
    moths.height = 941;
    lastFrame = -1;
  }
  resize();
  function flutter(t) {
    if (reduced.matches) return;
    const step = Math.floor(t / 74);
    if (step === lastFrame) return;
    lastFrame = step;
    ctx.clearRect(0, 0, 1672, 941);
    const count = 1 + Math.min(5, history.length);
    for (let i = 0; i < count; i++) {
      const a = step * 0.054 + i * 1.96,
        b = step * 0.105 + i * 3.35;
      const x = 835 + Math.sin(a) * (150 + 22 * i) + Math.cos(b * 1.9) * 22;
      const y = 182 + Math.sin(b) * 57 + Math.cos(a * 2.2) * 16 + 52 * i;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.cos(a) * 0.62 + Math.cos(b) * 0.17);
      ctx.scale(Math.max(0.4, 1 - i * 0.08), Math.max(0.4, 1 - i * 0.08));
      ctx.fillStyle = "#1c131d";
      ctx.fillRect(-1, -6, 3, 14);
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.scale(s * [0.38, 1, 0.72, 0.98][(step + i) % 4], 1);
        ctx.fillStyle = i % 2 === 0 ? "#fff4d4" : "#201725";
        ctx.lineWidth = 1;
        ctx.strokeStyle = i % 2 === 0 ? "#1b1821" : "#fff6da";
        ctx.fill(wing);
        ctx.stroke(wing);
        ctx.fillStyle = i % 2 === 0 ? "#d31c36" : "#f9cf5a";
        ctx.beginPath();
        ctx.arc(-13, -5, 2.4, 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  const doors = positions.map(([x, end, knob], i) => {
    let el = document.createElement("button");
    el.type = "button";
    el.className = "door";
    el.setAttribute("aria-label", "推开" + names[i] + "门");
    el.style.cssText = `left:${x / 16.72}%;width:${(end - x) / 16.72}%;--p:${(x / (1672 - end + x)) * 100}%;--w:${(1672 / (end - x)) * 100}%;--handle:${((knob - x) / (end - x)) * 100}%;`;
    el.innerHTML = `<span class="beyond"></span><span class="panel"><span class="handle"></span><span class="stamp">${stamp(i)}</span></span>`;
    portals.append(el);
    el.onpointerdown = (e) => {
      if (active || held || e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      id = e.pointerId;
      held = el;
      origin = e.clientX;
      distance = 0;
    };
    el.onpointermove = (e) => {
      if (held !== el || e.pointerId !== id) return;
      distance = Math.min(1, Math.abs(origin - e.clientX) / el.offsetWidth);
      show(el, distance);
    };
    el.onpointerup = (e) => {
      if (held === el && e.pointerId === id) {
        held = null;
        id = null;
        open(i, distance);
      }
    };
    el.onlostpointercapture = el.onpointercancel = () => {
      if (held === el) cancelDrag();
    };
    el.onclick = (e) => {
      if (e.detail === 0) open(i);
    };
    return el;
  });
  const art = frame.querySelector("img");
  frame.style.setProperty("--art", "url('" + art.src + "')");
  doors.forEach((door, i) => {
    const peek = door.querySelector(".beyond");
    peek.style.backgroundImage = "url('" + document.getElementById(artNames[i]).src + "')";
    peek.style.backgroundPosition = ["60% 45%", "58% 45%", "50% 58%"][i];
  });
  let opening = 0;
  function show(el, v) {
    opening = v;
    el.querySelector(".panel").style.transform = "translateX(" + -100 * v + "%)";
    el.querySelector(".beyond").style.setProperty("--zoom", 1 + v * 1.2);
  }
  function cancelDrag() {
    if (!held) return;
    show(held, 0);
    if (held.hasPointerCapture(id)) held.releasePointerCapture(id);
    held = null;
    id = null;
  }
  function describe() {
    hint(current || "推开任意一扇门，看看另一种人生", current ? "" : "touch");
  }
  function open(n, offset = 0) {
    if (active || held) return;
    active = doors[n];
    flash.src = document.getElementById(artNames[n]).src;
    flash.dataset.shot = "choice";
    active.classList.add("moving");
    start = performance.now();
    distance = offset;
    const side = lastOrder.indexOf(n);
    audio.door(n, side);
    current = routes[n][visits[n] % 2];
    visits[n]++;
    history.push(n);
    nextOrder = n === 1 ? [lastOrder[2], lastOrder[0], lastOrder[1]] : [...lastOrder];
    if (n !== 1) {
      const j = (side + (n === 0 ? 1 : 2)) % 3;
      [nextOrder[side], nextOrder[j]] = [lastOrder[j], lastOrder[side]];
    }
    path.innerHTML = `<span>第 ${history.length} 回</span>${history.slice(-5).map(stamp).join("")}`;
    path.setAttribute(
      "aria-label",
      "第" +
        history.length +
        "回，最近的选择为" +
        history
          .slice(-5)
          .map((n) => names[n])
          .join("、"),
    );
    frame.style.setProperty("--origin", positions[side][0] / 16.72 + 8 + "% 48%");
    describe();
  }
  function reset() {
    cancelDrag();
    if (!active) return;
    frame.style.transform = "";
    flash.hidden = true;
    frame.dataset.tint = scenes[history.at(-1) + 1];
    show(active, 0);
    active.classList.remove("moving");
    active = null;
    lastOrder = nextOrder;
    lastOrder.forEach((n, k) => {
      const [x, end] = positions[k],
        door = doors[n];
      door.style.left = x / 16.72 + "%";
      door.style.width = (end - x) / 16.72 + "%";
      door.classList.toggle("visited", !!visits[n]);
      door.dataset.order = k;
    });
    frame.style.filter = "";
  }
  function draw(t) {
    flutter(t);
    if (!active) return;
    const p = Math.max(0, (t - start) / (reduced.matches ? 520 : 1450));
    if (p >= 1) {
      reset();
      return;
    }
    const out = Math.min(1, p / 0.36);
    const v = p < 0.62 ? 1 - (1 - distance) * (1 - out) ** 3 : 1 - ((p - 0.62) / 0.38) ** 2;
    show(active, v);
    if (!reduced.matches) {
      flash.hidden = p < 0.3 || p > 0.81;
      if (p > 0.64 && p <= 0.81 && flash.dataset.shot !== "hall") {
        flash.src = document.getElementById("infinite").src;
        flash.dataset.shot = "hall";
      }
      const f = Math.sin(Math.PI * p) ** 4;
      frame.style.transform = `scale(${1 + f * 0.46})`;
      if (p > 0.48) frame.dataset.tint = scenes[history.at(-1) + 1];
    }
  }
  return {
    describe,
    resize,
    openness: () => opening,
    reset,
    draw,
    openSlot: (k) => open(lastOrder[k]),
    get history() {
      return [...history];
    },
  };
}
