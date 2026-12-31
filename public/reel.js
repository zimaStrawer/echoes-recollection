// Two distinct editing speeds, sharing one set of full-bleed illustrations.
// The short montage runs on a media clock independent of the browser frame rate.
function createReel(worlds, reduced) {
  const display = document.querySelector("#cuts");
  const grain = document.querySelector("#grain");
  const originals = worlds
    .slice(0, 3)
    .map((w) => w.querySelector("img"))
    .concat(
      [
        "mast",
        "flight",
        "bike",
        "shell",
        "seals",
        "boat",
        "lock",
        "lamp",
        "beach",
        "infinite",
        "light",
        "lantern",
      ].map((id) => document.getElementById(id)),
      worlds.slice(3).map((w) => w.querySelector("img")),
    );
  const slides = originals.map((original, i) => {
    const index = [0, 1, 2, 0, 1, 1, 2, 2, 0, 0, 0, 1, 1, 1, 1, 3, 4][i];
    const image = original.cloneNode();
    image.removeAttribute("id");
    image.alt = "";
    image.className = "shot";
    image.dataset.subject = index;
    image.hidden = true;
    display.appendChild(image);
    return image;
  });
  const tile = document.createElement("canvas");
  tile.width = tile.height = 192;
  const ctx = tile.getContext("2d"),
    pixels = ctx.createImageData(tile.width, tile.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = Math.random() * 255;
    pixels.data[i + 3] = 165;
  }
  ctx.putImageData(pixels, 0, 0);
  grain.style.backgroundImage = "url(" + tile.toDataURL() + ")";
  // A shot contains the source image, focal point and field of view.
  // The two reels have independent clocks, as in the reference. The short
  // montage keeps its place on release, including while the sound closes.
  const wide = [
    [0, 48, 50, 1],
    [1, 50, 48, 1],
    [2, 58, 48, 1],
    [15, 50, 40, 1],
    [16, 46, 50, 1],
    [3, 50, 43, 1],
    [12, 48, 48, 1],
    [7, 49, 51, 1],
    [16, 25, 43, 1.52],
    [15, 71, 48, 1.26],
    [10, 54, 45, 1],
    [5, 60, 48, 1],
    [6, 52, 57, 1],
  ];
  const close = [
    [8, 27, 40, 1.15],
    [4, 63, 36, 1.16],
    [7, 62, 50, 1.08],
    [15, 50, 40, 1.12],
    [16, 45, 50, 1.08],
    [0, 74, 53, 1.72],
    [5, 63, 47, 1.07],
    [2, 72, 56, 2.13],
    [16, 24, 38, 1.95],
    [15, 73, 42, 2.1],
    [3, 52, 23, 1.05],
    [13, 43, 41, 1.03],
    [6, 43, 58, 1.22],
    [15, 31, 79, 2.04],
    [16, 68, 33, 1.84],
    [9, 85, 50, 1.14],
    [12, 50, 55, 1],
    [7, 72, 41, 1.83],
    [16, 43, 68, 2.02],
    [15, 50, 23, 2.28],
    [10, 17, 37, 1.13],
    [11, 48, 46, 1.04],
    [2, 9, 20, 1.61],
    [0, 8, 27, 1.9],
    [14, 51, 59, 1.09],
  ];
  let then = 0,
    elapsed = 0,
    lastGrain = -1,
    frame = -1,
    first = 0,
    fast = false,
    coast = false,
    fall = 0,
    drift = 0;
  function cut([id, x, y, zoom]) {
    const el = slides[id],
      index = Number(el.dataset.subject);
    for (const other of slides) other.hidden = other !== el;
    el.style.objectPosition = x + "% " + y + "%";
    el.style.transformOrigin = x + "% " + y + "%";
    el.style.transform = "scale(" + zoom + ")";
    display.dataset.subject = index;
    display.dataset.shot = id;
    display.dataset.frame = frame;
  }
  function start(index, isFast) {
    fast = isFast;
    coast = false;
    elapsed = 0;
    then = performance.now();
    frame = -1;
    first = fast ? index : 0;
    display.dataset.tempo = fast ? "rush" : "slow";
    draw(then, 0);
  }
  function release(fraction) {
    coast = true;
    drift = Math.min(1, Math.max(0, fraction));
    fall = performance.now();
    display.dataset.tempo = "coast";
  }
  function resume() {
    coast = false;
    display.dataset.tempo = "rush";
  }
  function draw(now, p) {
    const dt = Math.max(0, now - then);
    then = now;
    if (coast) p = Math.max(0, drift - Math.max(0, now - fall) * 0.003);
    elapsed += dt * (1 + p * 0.5);
    if (!reduced.matches) {
      const step = Math.floor(now / 96);
      if (step !== lastGrain) {
        lastGrain = step;
        grain.style.backgroundPosition = ((step * 17) % 192) + "px " + ((step * 37) % 192) + "px";
      }
    }
    const list = fast && !reduced.matches ? close : wide;
    const next = reduced.matches ? 0 : Math.floor(elapsed / (fast ? 400 : 3000));
    if (frame !== next) {
      frame = next;
      cut(list[(first + frame) % list.length]);
    }
    if (fast) {
      // Match the early return of color independently from the audio ramp.
      const saturation = coast
        ? Math.min(1, Math.max(0, drift * 1.75 - (now - fall) / 135))
        : Math.min(1, p * 1.75);
      const color = coast && p === 0 ? 0 : saturation;
      display.style.setProperty("--saturation", color.toFixed(3));
      display.style.setProperty("--light", (0.58 + 0.19 * color).toFixed(3));
    }
  }
  return { start, draw, release, resume };
}
