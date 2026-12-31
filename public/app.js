"use strict";
const $ = (q) => document.querySelector(q);
const body = document.body,
  worlds = [...document.querySelectorAll(".world")];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const names = [
  ["奥伯拉丁的回归", "Return of the Obra Dinn", "2018"],
  ["四叠半神话大系", "The Tatami Galaxy", "2010"],
  ["海洋之歌", "Song of the Sea", "2014"],
  ["星际拓荒", "Outer Wilds", "2019"],
  ["极乐迪斯科", "Disco Elysium", "2019"],
];
const songs = [
  ["Return of the Obra Dinn", "Lucas Pope"],
  ["明石さんのテーマ", "大島ミチル"],
  ["Le chant de la mer", "Nolwenn Leroy"],
  ["Travelers", "Andrew Prahlow"],
  ["Cleaning out the Rooms (Wandering Horn)", "Sea Power"],
];
const lessons = [
  ["转动怀表", "，让指针停在三角刻度上。"],
  ["推开一扇门", "，走进另一种人生。"],
  ["划过海面", "，让两圈波纹相遇。"],
  ["移动信号镜", "，对准星球稍作停留。"],
  ["调查码头上的三处标记", "，听听内心的声音。"],
];
const hold = $("#hold"),
  reel = $("#reel"),
  intro = $("#intertitle"),
  dialog = $("dialog");
const audio = new Foley((on, label) => {
  const text = label || (on ? "声音开" : "开启声音");
  $("#sound").setAttribute("aria-pressed", on);
  $("#sound").setAttribute("aria-label", on ? "关闭声音" : "开启声音");
  $("#sound").title = (on ? "关闭声音" : "开启声音") + " (M)";
  $("#soundLabel").textContent = text;
});
function hint(text, icon, clue = false) {
  const h = $("#hint");
  if (h.lastElementChild.textContent === text) return;
  h.lastElementChild.textContent = text;
  clearTimeout(hint.timer);
  const reading = clue || (body.dataset.scene === "1" && !icon);
  h.classList.toggle("visible", reading);
  if (reading) hint.timer = setTimeout(() => h.classList.remove("visible"), 3900);
  h.classList.toggle("clue", clue);
  h.firstElementChild.style.display = icon ? "block" : "none";
  if (icon) h.querySelector("use").setAttribute("href", "#" + icon);
}
const watch = createWatch($("#watch"), audio, hint);
const rooms = createRooms($("#roomFrame"), audio, hint, reduced);
const sea = createSea($("#water"), audio, hint, reduced);

const sky = createReceiver($("#camp"), audio, hint, reduced);
const harbor = createHarbor($("#harbor"), audio, reduced);
const scenes = [watch, rooms, sea, sky, harbor];
const total = scenes.length;
const wrap = (index) => (index + total) % total;
// Only the untouched opening uses the slow sequence.
// A two-second physical hold completes even if a frame was late.
const HOLD_MS = 2000;
const montage = createReel(worlds, reduced);
let scene = 0,
  visited = false,
  origin = null,
  started = 0,
  charged = false,
  showTimer = 0,
  mode = "waiting";
const lesson = $("#lesson"),
  helpButton = $("#help");
for (const el of [helpButton, $("#lesson p")]) {
  el.prepend($("#assistant").content.cloneNode(true));
}
let cueTimer = 0,
  colorTimer = 0,
  infoTimer = 0,
  readyTimer = 0;

// The automatic demonstration is part of the title sequence. Replaying it
// from Help leaves the key, cover and current piece of music in place.
function showLesson(replay = false) {
  if (mode !== "idle" || dialog.open) return;
  clearTimeout(infoTimer);
  if (replay && body.classList.contains("review")) {
    lesson.classList.remove("fading");
    return;
  }
  clearIntro();
  const action = document.createElement("em");
  action.textContent = lessons[scene][0];
  lesson.querySelector("p span").replaceChildren(action, lessons[scene][1]);
  lesson.hidden = false;
  if (replay) {
    body.classList.add("review");
    return;
  }
  body.classList.add("teaching");
  cueTimer = setTimeout(() => {
    hold.classList.add("unfold");
    body.classList.add("controls");
  }, 2800);
  colorTimer = setTimeout(() => body.classList.add("revealing"), 4600);
  infoTimer = setTimeout(clearIntro, 5700);
}
function leaveHelp() {
  if (!body.classList.contains("review")) return;
  clearTimeout(infoTimer);
  if (reduced.matches) return clearIntro();
  lesson.classList.add("fading");
  infoTimer = setTimeout(clearIntro, 600);
}
function clearIntro() {
  clearTimeout(cueTimer);
  clearTimeout(colorTimer);
  clearTimeout(infoTimer);
  clearTimeout(showTimer);
  lesson.hidden = true;
  intro.hidden = true;
  lesson.classList.remove("fading");
  body.classList.remove("teaching", "controls", "intro", "review", "revealing");
}
function change(index, show = true) {
  clearIntro();
  watch.stop();
  rooms.reset();
  visited = true;
  body.dataset.entered = "true";
  scenes[scene].leave?.();
  scene = wrap(index);
  body.dataset.scene = scene;
  const [title, english, year] = names[scene];
  hold.classList.remove("unfold");
  document.title = title + " · 回响集";
  $("#discover span").textContent = "走近\n" + title;
  const backdrop = [$("#mast"), $("#infinite"), $("#shell"), $("#camp .back"), $("#quay .back")][scene];
  $("#discover img").src = backdrop.src;
  $("#record .backdrop").src = backdrop.src;
  worlds.forEach((w, i) => {
    w.hidden = i !== scene;
    w.inert = i !== scene;
  });
  scenes[scene].resize?.();
  scenes[scene].enter?.();
  document.querySelectorAll("#cover img").forEach((el, i) => (el.hidden = i !== scene));
  $(".byline span").textContent = title + " (" + year + ")";
  $("#cover").setAttribute("aria-label", "查看曲目 · " + title);
  scenes[scene].describe();
  audio.enter(scene, show);
  $("#live").textContent = title;
  if (show) {
    // Move focus off the last navigation button before a scene handles Enter.
    worlds[scene].tabIndex = -1;
    worlds[scene].focus({ preventScroll: true });
    $("#intertitle span").textContent = year;
    $("#intertitle b").textContent = title;
    $("#intertitle i").textContent = "“" + english + "”";
    body.classList.add("intro");
    intro.hidden = false;
    showTimer = setTimeout(reduced.matches ? clearIntro : showLesson, reduced.matches ? 640 : 3200);
  }
}
function progress(p) {
  const val = Math.max(0, Math.min(100, p * 100));
  $("#chargeInk").setAttribute("gradientTransform", "translate(" + val * 1.4 + " 0)");
  $("#progress").setAttribute("stroke-dasharray", val + " " + (100 - val));
}
function promptKey(a, b) {
  $("#verb").textContent = a;
  $("#what").textContent = b;
}
function nextIndex() {
  return visited ? wrap(scene + 1) : 0;
}
function stageReel() {
  clearTimeout(readyTimer);
  clearIntro();
  scenes[scene].leave?.();
  watch.stop();
  rooms.reset();
  body.classList.add("switching");
  worlds[scene].inert = true;
  worlds[scene].hidden = true;
  $("#hint").hidden = true;
  reel.hidden = false;
}
function waitAtTitle(fraction = null) {
  const fresh = fraction === null;
  stageReel();
  origin = null;
  charged = false;
  mode = "waiting";
  body.classList.toggle("waiting", fresh);
  body.classList.toggle("standby", !fresh);
  document.title = "回响集 · Echoes";
  hold.classList.remove("pressed", "ready");
  hold.classList.toggle("unfold", fresh);
  hold.setAttribute(
    "aria-label",
    "长按空格约两秒，看到松开提示后放手" + (visited ? "进入下一幕" : "进入第一幕"),
  );

  progress(0);
  promptKey("长按", visited ? "切换主题" : "开启回响集");
  audio.wait(fraction);
  if (fresh) montage.start(0, false);
  else montage.release(fraction);
}
function begin(source, eventTime) {
  if (origin !== null || dialog.open) return;
  const now = performance.now();
  const stamp = eventTime > 0 && eventTime <= now && now - eventTime < 500 ? eventTime : now;
  if (source === "key" && document.activeElement instanceof HTMLButtonElement)
    document.activeElement.blur();
  stageReel();
  const resume = body.classList.contains("standby");
  body.classList.remove("waiting", "standby");
  mode = "holding";
  origin = source;
  started = stamp;
  charged = false;
  hold.classList.remove("unfold");
  hold.classList.add("pressed");
  promptKey("长按", visited ? "切换主题" : "开启回响集");

  progress(0);

  if (resume) montage.resume();
  else montage.start(nextIndex(), true);
  const remaining = Math.max(1, HOLD_MS - (performance.now() - started));
  readyTimer = setTimeout(ready, Math.ceil(remaining));
  audio.charge(remaining, nextIndex());
}
function ready() {
  if (charged || mode !== "holding") return;
  charged = true;
  progress(1);

  hold.classList.add("ready");
  const label = visited ? "进入下一幕" : "进入第一幕";
  promptKey("松开", label);
  $("#live").textContent = "已就绪，松开空格" + label;
  audio.ready();
}
function leaveReel() {
  clearTimeout(readyTimer);
  origin = null;
  charged = false;
  mode = "idle";
  reel.hidden = true;
  body.classList.remove("switching", "waiting", "standby");
  $("#hint").hidden = false;
  hold.classList.remove("pressed", "ready");
  promptKey("长按", "切换主题");
  progress(0);
  hold.setAttribute("aria-label", "长按空格约两秒，看到松开提示后放手进入下一幕");
}
function release(source, eventTime) {
  if (source !== origin || mode !== "holding") return;
  const now = performance.now();
  const end = eventTime >= started && eventTime <= now ? eventTime : now;
  const fraction = (end - started) / HOLD_MS;
  if (!charged && fraction >= 1) ready();
  if (charged) {
    const index = nextIndex();
    leaveReel();
    change(index);
  } else {
    waitAtTitle(fraction);
    $("#live").textContent = visited
      ? "切换暂停，重新长按或按 Esc 返回上一幕"
      : "重新长按空格约两秒，松开进入第一幕";
  }
}
function cancel() {
  if (mode === "idle") return;
  if (!visited) {
    waitAtTitle();
    return;
  }
  leaveReel();
  change(scene, false);
  $("#live").textContent = "已返回" + names[scene][0];
}

function resize() {
  if (mode === "idle") scenes[scene].resize?.();
}
function animate(t) {
  if (!document.hidden) {
    if (mode !== "idle") {
      montage.draw(t, mode === "holding" ? Math.min(1, Math.max(0, (t - started) / HOLD_MS)) : 0);
      if (mode === "holding" && !charged) {
        const p = (t - started) / HOLD_MS;
        if (p >= 1) ready();
        else progress(p);
      }
    } else if (!dialog.open) {
      const world = scenes[scene];
      world.draw?.(t);
      audio.reveal(scene, world.openness(t));
    }
  }
  requestAnimationFrame(animate);
}
function help(record = false) {
  if (dialog.open) {
    dialog.close();
    return;
  }
  if (mode === "holding") return;
  clearIntro();
  watch.stop();
  rooms.reset();
  sky.leave();
  $("#record").hidden = !record;
  $("#guide").hidden = record;
  dialog.setAttribute("aria-labelledby", record ? "trackTitle" : "helptitle");
  if (record) {
    const album = $("#record");
    album.querySelector(".albumArt").src = $("#cover img:not([hidden])").src;
    const h = album.querySelector("h2");
    h.id = "trackTitle";
    h.textContent = names[scene][0];
    album.querySelector("p").textContent = songs[scene][0];
    album.querySelector("span").textContent = songs[scene][1];
  }
  dialog.showModal();
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $("#live").textContent = "浏览器未允许全屏，请使用浏览器的全屏菜单";
  }
}
if (!document.fullscreenEnabled) $("#full").hidden = true;
document.addEventListener("fullscreenchange", () => {
  const full = !!document.fullscreenElement;
  $("#full use").setAttribute("href", full ? "#shrink" : "#expand");
  $("#full").setAttribute("aria-label", full ? "退出全屏" : "全屏");
  $("#full").title = full ? "退出全屏 (F)" : "全屏 (F)";
});
$("#full").onclick = fullscreen;
$("#sound").onclick = () => audio.toggle();
$("#about").onclick = () => help();
helpButton.addEventListener("pointerenter", (e) => {
  if (e.pointerType === "mouse") showLesson(true);
});
helpButton.addEventListener("pointerleave", (e) => {
  if (e.pointerType === "mouse") leaveHelp();
});
helpButton.addEventListener("focus", () => {
  if (helpButton.matches(":focus-visible")) showLesson(true);
});
helpButton.addEventListener("blur", leaveHelp);
helpButton.onclick = (e) => {
  showLesson(true);
  if (e.pointerType !== "mouse") infoTimer = setTimeout(leaveHelp, reduced.matches ? 3000 : 5100);
};
$("#cover").onclick = () => help(true);
$("#closeHelp").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) {
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientY < b.top || e.clientX > b.right || e.clientY > b.bottom)
      dialog.close();
  }
};
for (const item of dialog.querySelectorAll("[data-index]")) {
  item.onclick = () => {
    dialog.close();
    audio.unlock();
    leaveReel();
    change(Number(item.dataset.index));
  };
}
hold.oncontextmenu = (e) => e.preventDefault();
hold.onpointerdown = (e) => {
  if (e.button !== 0 || origin !== null) return;
  e.preventDefault();
  begin(e.pointerId, e.timeStamp);
  try {
    hold.setPointerCapture(e.pointerId);
  } catch {
    /* Window still receives pointerup. */
  }
};
window.addEventListener("pointerup", (e) => release(e.pointerId, e.timeStamp), true);
window.addEventListener(
  "pointercancel",
  (e) => {
    if (origin === e.pointerId) cancel();
  },
  true,
);
hold.onclick = (e) => {
  if (e.detail === 0) {
    if (mode === "holding") return;
    audio.unlock();
    const index = nextIndex();
    leaveReel();
    change(index);
  }
};
window.addEventListener(
  "pointerdown",
  (e) => {
    if (dialog.open) return;
    if (e.target.closest(".world")) clearIntro();
    if (!e.target.closest("#sound,#hold") && e.button === 0) audio.unlock();
  },
  true,
);
// Some touch browsers only grant audio activation on pointerup.
window.addEventListener(
  "pointerup",
  (e) => {
    if (e.pointerType === "touch" && audio.ctx?.state === "suspended" && !e.target.closest("#sound"))
      audio.unlock();
  },
  true,
);
function space(e) {
  return e.code === "Space" || e.key === " " || e.key === "Spacebar" || e.keyCode === 32;
}
window.addEventListener(
  "keydown",
  (e) => {
    if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
    if (space(e)) {
      e.preventDefault();
      if (!e.repeat) begin("key", e.timeStamp);
      return;
    }
    if (e.key === "Escape") {
      cancel();
      clearIntro();
      return;
    }
    if (e.key === "?" && !e.repeat) {
      help(false);
      return;
    }
    if (e.code === "KeyM" && !e.repeat) {
      audio.toggle();
      return;
    }
    if (e.code === "KeyF" && !e.repeat) {
      fullscreen();
      return;
    }
    if (mode !== "idle") return;
    if (scenes[scene].key?.(e)) {
      e.preventDefault();
      clearIntro();
      return;
    }
    const dir = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (scene === 0 && dir) {
      e.preventDefault();
      clearIntro();
      audio.unlock();
      watch.step(dir);
    }
    if (scene === 1 && /^[123]$/.test(e.key) && !e.repeat) {
      clearIntro();
      audio.unlock();
      rooms.openSlot(+e.key - 1);
    }
    if (e.key === "Enter") {
      if (!e.target.closest("#sound,#full,#help")) audio.unlock();
      if (scene === 2 && !e.target.closest("button")) {
        e.preventDefault();
        clearIntro();
        sea.keyboard();
      }
    }
  },
  true,
);
window.addEventListener(
  "keyup",
  (e) => {
    if (space(e)) {
      e.preventDefault();
      release("key", e.timeStamp);
    }
  },
  true,
);
function blur() {
  leaveHelp();
  if (mode === "holding") cancel();
  watch.stop();
  rooms.reset();
  sky.leave();
  audio.focus(false);
}
window.addEventListener("blur", blur);
window.addEventListener("focus", () => audio.focus(true));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) blur();
  else if (document.hasFocus()) audio.focus(true);
});
window.addEventListener("resize", resize);
waitAtTitle();
requestAnimationFrame(animate);
// Let the browser decide whether the title can already play audio.
audio.unlock(true);
