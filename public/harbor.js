function createHarbor(root, audio, reduced) {
  const quay = root.querySelector("#quay"),
    book = root.querySelector("aside");
  const clues = [...quay.querySelectorAll("button")],
    voices = [...book.querySelectorAll("#voices button")];
  const endings = root.querySelector("#verdict"),
    again = root.querySelector("#reopen");
  const report = root.querySelector("#statement"),
    meter = book.querySelector("output");
  // Each row is one object, read in turn by logic, empathy and vigilance.
  const evidence = [
    [
      "电话亭",
      "硬币还卡在投币口。有人拨过号，没等接通就挂了。",
      "听筒还是暖的。你也练习过一整夜，最后只说出一声「喂」。",
      "别碰拨盘。铃锤在抖，线那头还有人。",
    ],
    [
      "黄伞",
      "伞骨朝海，伞柄却挂在铁轨上。是风把它一路送到这里的。",
      "伞柄系着两张旧票。有人在一把伞下，保存了整整一个夏天。",
      "伞下那小块干地还没湿透。人刚走，没几步。",
    ],
    [
      "售票窗",
      "账簿上划掉了两张往返票，补开了一张单程票。",
      "窗口留了杯加奶的茶。卖票人记得她的习惯，今天却没等到她。",
      "听。汽笛响过两声，跳板还架在岸上。你有半分钟。",
    ],
  ];
  const starts = [
    "她没回家。最后见到她的人说，她在等船。查查码头上的三处标记。",
    "她讨厌坐船。每次晕船，她都说是海太想念陆地。看看那把伞。",
    "雨会冲走脚印。快，从码头上的三个标记查起。",
  ];
  const results = [
    ["离岸", "你踩上湿滑的跳板。甲板尽头，她拎着两杯热茶。“你怎么才来？”"],
    ["来电", "船开了。第三声铃响时，你接起电话。“我在家。你去哪儿了？”"],
  ];
  const seen = new Set();
  let heardAt = -Infinity;
  let voice = 0,
    clue = -1,
    end = -1,
    ctx;
  function describe() {
    const done = end !== -1;
    book.dataset.voice = voice;
    book.classList.toggle("closed", done);
    meter.textContent = done ? "结案" : "线索　" + seen.size + " / 3";
    voices.forEach((v, i) => v.setAttribute("aria-pressed", i === voice));
    clues.forEach((el, i) => {
      el.disabled = done;
      el.classList.toggle("checked", seen.has(i));
      el.setAttribute("aria-pressed", !done && clue === i);
    });
    endings.hidden = done || seen.size < 3;
    again.hidden = !done;
    const heading = done
      ? results[end][0]
      : voices[voice].textContent + (clue !== -1 ? "　／　" + evidence[clue][0] : "");
    const message = done ? results[end][1] : clue === -1 ? starts[voice] : evidence[clue][voice + 1];
    report.querySelector("b").textContent = heading;
    report.querySelector("p").textContent = message;
    if (!reduced.matches)
      report.animate(
        [
          { opacity: 0.3, transform: "translateY(4px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 230 },
      );
  }
  function examine(i) {
    if (end >= 0) return;
    root.classList.add("investigating");
    resize();
    seen.add(i);
    clue = i;
    heardAt = performance.now();
    audio.thought(voice);
    describe();
  }
  function listen(i) {
    if (end >= 0) return;
    voice = i;
    heardAt = performance.now();
    audio.thought(i);
    describe();
  }
  clues.forEach((el, i) => (el.onclick = () => examine(i)));
  voices.forEach((el, i) => (el.onclick = () => listen(i)));
  [...endings.children].forEach(
    (button, i) =>
      (button.onclick = () => {
        end = i;
        audio.verdict(i);
        describe();
        again.focus({ preventScroll: true });
      }),
  );
  again.onclick = () => {
    end = clue = -1;
    heardAt = -Infinity;
    seen.clear();
    root.classList.remove("investigating");
    resize();
    voice = 0;
    audio.thought(0);
    describe();
    clues[0].focus({ preventScroll: true });
  };
  function key(e) {
    if (end !== -1 || !["1", "2", "3", "ArrowLeft", "ArrowRight"].includes(e.key)) return false;
    if (!e.repeat) {
      audio.unlock();
      if (e.key.length === 1) examine(Number(e.key) - 1);
      else listen((voice + (e.key === "ArrowLeft" ? 2 : 1)) % 3);
    }
    return true;
  }
  function resize() {
    ctx = fitCanvas(root.querySelector("canvas"));
    // Anchor the interactive controls to one undistorted painting, even on rotation.
    const portrait = matchMedia("(orientation: portrait)").matches;
    const reading = root.classList.contains("investigating");
    const w = innerWidth,
      h = innerHeight;
    // Fill the stage until the first clue opens the casebook. Cap the
    // portrait crop so all three clues stay within reach on narrow screens.
    const scale = portrait
      ? Math.min(
          (w * (reading ? 1.59 : 1.86)) / 840,
          Math.max(w / 840, (h * (reading ? 0.456 : 0.84)) / 473),
        )
      : Math.min(
          (w * (reading ? 1.13 : 1.56)) / 840,
          Math.max((w * (reading ? 0.85 : 1)) / 840, h / 473),
        );
    const left =
      portrait || reading
        ? (portrait ? 0.5 : 0.361) * w - 0.459 * 840 * scale
        : (w - 840 * scale) * 0.48;
    const top =
      portrait || reading
        ? (portrait ? (reading ? 0.233 : 0.42) : 0.45) * h - 0.46 * 473 * scale
        : (h - 473 * scale) * 0.48;
    Object.assign(quay.style, {
      left: left + "px",
      top: top + "px",
      width: 840 * scale + "px",
      height: 473 * scale + "px",
    });
  }
  function draw(t) {
    if (reduced.matches) return;
    const w = innerWidth,
      h = innerHeight;
    ctx.clearRect(0, 0, w, h);
    const drops = Math.min(640, (w * h) / 2700);
    ctx.lineWidth = 1;
    for (let l = 0; l < 3; l++) {
      ctx.strokeStyle = ["#c4e8f219", "#e9f4ef40", "#fff2d950"][l];
      ctx.beginPath();
      for (let i = l; i < drops; i += 3) {
        const depth = (i * 0.637) % 1;
        const y = ((i * 829 + t * (0.34 + depth * 0.38)) % (h + 60)) - 30;
        const x = ((i * 951 - y * 0.267) % (w + 40)) - 20;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 2 - depth * 3, y + 7 + depth * 11);
      }
      ctx.stroke();
    }
  }
  return {
    resize,
    draw,
    key,
    describe,
    openness(t) {
      if (end !== -1) return 1;
      const floor = seen.size * 0.15;
      const decay = [1400, 2600, 780][voice];
      const remaining = Math.min(1, Math.max(0, 1 - (t - heardAt - 740) / decay));
      return floor + (1 - floor) * remaining;
    },
    get found() {
      return seen.size;
    },
    get ending() {
      return end;
    },
  };
}
