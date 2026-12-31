// The banjo and horn have less energy below 250 Hz than the orchestral track.
// Retain the bass of each recording while restoring the same full range at 1.
const toneSettings = [
  { floor: 250, trim: 1.12 },
  { floor: 300, trim: 1.2 },
  { floor: 250, trim: 1.08 },
  { floor: 420, trim: 1.36 },
  { floor: 275, trim: 1.42 },
];

class SceneTone {
  constructor(c, index, output) {
    this.c = c;
    this.index = index;
    this.floor = toneSettings[index].floor;
    this.trim = toneSettings[index].trim;
    this.ceiling = Math.min(22000, 0.499 * c.sampleRate);
    this.filter = c.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.Q.value = 0;
    this.filter.frequency.value = this.floor;
    this.bus = c.createGain();
    this.bus.gain.value = this.trim;
    this.filter.connect(this.bus).connect(output);
    this.amount = 0;
  }
  move(progress) {
    const p = Math.max(0, Math.min(1, progress));
    if (p === this.amount || (p > 0 && p < 1 && Math.abs(p - this.amount) < 0.002)) return;
    const t = this.c.currentTime,
      end = t + (p < this.amount ? 0.085 : 0.058);
    this.amount = p;
    const glide = (param, value) => {
      const current = param.value;
      param.cancelScheduledValues(t);
      param.setValueAtTime(Math.max(0.001, current), t);
      param.exponentialRampToValueAtTime(value, end);
    };
    glide(this.filter.frequency, this.floor * (this.ceiling / this.floor) ** p);
    glide(this.bus.gain, this.trim ** (1 - p));
  }
  disconnect() {
    this.filter.disconnect();
    this.bus.disconnect();
  }
}
// The transition is shared across all scenes. Keep ambience downloads
// behind the transition and the selected soundtrack.
async function loadLoop(context, url, onHeaders) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, { priority: atmospheres.includes(url) ? "low" : "high" });
      if (!response.ok) throw new Error("Audio HTTP " + response.status);
      onHeaders?.(response.headers);
      return await context.decodeAudioData(await response.arrayBuffer());
    } catch (error) {
      if (attempt) throw error;
      await new Promise((resolve) => setTimeout(resolve, 450));
    }
  }
}
class Score {
  constructor(context, output, filter, notify) {
    this.c = context;
    this.notify = notify;
    this.output = output;
    this.filter = filter;
    this.serial = 0;
    this.resumeAt = null;
    // WebKit can report playback while its MediaElementSource outputs silence.
    // Decode just the selected theme there, using the same graph as the cue.
    this.bufferThemes = navigator.vendor?.startsWith("Apple") || !context.createMediaElementSource;
    this.canSeek = false;
    this.loop = this.getLoop();
  }
  getLoop() {
    return loadLoop(this.c, interlude.url, (headers) => {
      // Content-Length alone does not mean byte ranges are supported.
      this.canSeek = headers.get("accept-ranges") === "bytes";
    }).catch(() => {
      this.loop = null;
      return null;
    });
  }
  preload(index) {
    const file = musicFiles[index];
    // A server may return 200 for a Range request and silently ignore seeks.
    // Decode when we must skip a silent lead-in.
    const decode = this.bufferThemes || (!this.canSeek && file.start > 0);
    if (this.cache?.index === index && !this.cache.media?.error && (!decode || this.cache.buffer))
      return this.cache;
    this.discard(this.cache);
    if (decode) {
      const buffer = loadLoop(this.c, file.url).catch(() => null);
      this.cache = { index, buffer };
      return this.cache;
    }
    const media = new Audio();
    media.preload = "auto";
    media.loop = true;
    media.src = file.url;
    media.ontimeupdate = () => {
      if (media.currentTime >= file.end && media.seekable.length) media.currentTime = file.start;
    };
    this.cache = { index, media };
    return this.cache;
  }
  discard(track, keepMedia = false) {
    if (!track) return;
    clearTimeout(track.stopTimer);
    if (track.media) {
      track.media.pause();
      if (!keepMedia) {
        track.media.ontimeupdate = null;
        track.media.removeAttribute("src");
        track.media.load();
      }
    } else if (track.source) {
      track.source.stop();
    }
    track.source?.disconnect();
    track.gain?.disconnect();
    track.tone?.disconnect();
  }
  position(track) {
    if (track.media) return track.media.currentTime;
    const seconds = track.offset + this.c.currentTime - track.started;
    return track.start + ((seconds - track.start) % (track.end - track.start));
  }
  async select(index, resume = false) {
    const cue = index === null;
    const key = cue ? "transition" : "scene-" + index;
    if (this.request === key) return;
    this.request = key;
    const token = ++this.serial;
    this.discard(this.pending);
    this.pending = null;
    const previous = this.current;
    // A short visit to a slow-loading scene can end while the cue is
    // still audible. Continue the same loop in that case.
    if (previous?.key === key) return;
    const file = cue ? interlude : musicFiles[index];
    const c = this.c;
    const track = {
      key,
      kind: cue ? "transition" : "scene",
      name: file.name,
      index,
      gain: c.createGain(),
    };
    this.pending = track;
    track.gain.gain.value = 0;
    try {
      const saved = !cue && resume && this.resumeAt?.index === index ? this.resumeAt : null;
      track.start = cue ? 0 : file.start;
      track.offset = saved ? saved.time : track.start;
      let asset;
      if (cue) {
        asset = { buffer: (this.loop ??= this.getLoop()) };
      } else if (saved) {
        asset = saved.asset;
        // Esc can beat the fade timer. Detach the old graph before reusing
        // this element, and keep the already preloaded next scene intact.
        if (asset.media) this.discard(asset, true);
        this.resumeAt = null;
      } else {
        asset = this.preload(index);
        this.cache = null;
      }
      if (asset.buffer) {
        const buffer = await asset.buffer;
        if (token !== this.serial) return;
        if (!buffer) throw Error("Audio unavailable");
        track.source = c.createBufferSource();
        track.source.buffer = buffer;
        track.source.loop = true;
        track.end = cue ? buffer.duration : Math.min(file.end, buffer.duration);
        track.source.loopStart = track.start;
        track.source.loopEnd = track.end;
        if (!cue) track.tone = new SceneTone(c, index, this.output);
        track.source.connect(track.gain).connect(cue ? this.filter : track.tone.filter);
        track.source.start(0, track.offset);
      } else {
        const { media } = asset;
        track.media = media;
        track.source = asset.source ?? c.createMediaElementSource(media);
        track.tone = new SceneTone(c, index, this.output);
        track.source.connect(track.gain).connect(track.tone.filter);
        track.end = file.end;
        if (!saved && track.offset > 0) media.currentTime = track.offset;
        // play() stays in the input handler. Keep the cue going until
        // the browser really starts rendering the new soundtrack.
        await media.play();
        if (token !== this.serial) return;
      }
    } catch (error) {
      if (token !== this.serial) return;
      this.discard(track);
      this.pending = null;
      this.request = null;
      this.notify(false, "点按重试声音");
      return;
    }
    this.pending = null;
    const t = c.currentTime;
    track.started = t;
    const attack = cue ? 0.042 : 0.025;
    const length = index === 3 ? 40 : index === 2 ? 7 : 0;
    const lift = track.offset + attack < length;
    const level = track.gain.gain;
    level.setValueAtTime(0, t);
    level.linearRampToValueAtTime(file.level * (lift ? (index === 3 ? 2.35 : 1.85) : 1), t + attack);
    if (lift) level.setTargetAtTime(file.level, t + length - track.offset, index === 3 ? 10 : 2.6);
    // Retain only the last scene while the montage is visible. This avoids
    // fetching and decoding a full song again just to cancel a switch.
    if (cue && previous?.kind === "scene") {
      this.resumeAt = {
        index: previous.index,
        time: this.position(previous),
        asset: previous.media ? previous : { buffer: previous.source.buffer },
      };
    } else if (!cue && this.resumeAt) {
      if (this.resumeAt.asset.media) this.discard(this.resumeAt.asset);
      this.resumeAt = null;
    }
    this.current = track;
    if (previous) {
      const fade = cue ? 0.055 : 0.07;
      const g = previous.gain.gain,
        value = g.value;
      g.cancelScheduledValues(t);
      g.setValueAtTime(value, t);
      g.linearRampToValueAtTime(0, t + fade);
      previous.stopTimer = setTimeout(
        () => this.discard(previous, this.resumeAt?.asset === previous),
        fade * 1000 + 15,
      );
    }
  }
}
