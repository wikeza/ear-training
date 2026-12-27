// Listens to the real piano and reports each note that is played.

// The listening itself: gets short pieces of sound, says when a new note starts and which one it is.
class NoteDetector {
  constructor(sampleRate) {
    this.sampleRate = sampleRate;
    this.recent = [];        // loudness over the last moments
    this.noise = 0.002;      // how loud the room is when nobody plays
    this.pending = null;     // a note that started and is not named yet
    this.lastAttack = -1;
    this.past = [];          // the last few pieces of sound, to know what was already ringing
  }

  // samples: the latest ~85 ms. deaf: ignore this moment (the site itself is making sound).
  process(samples, now, deaf = false) {
    let sum = 0;
    const tail = Math.floor(this.sampleRate * 0.02);
    for (let i = samples.length - tail; i < samples.length; i++) sum += samples[i] ** 2;
    const level = Math.sqrt(sum / tail);

    this.recent = this.recent.filter(r => now - r.at < 0.12);
    const before = this.recent.length ? Math.min(...this.recent.map(r => r.level)) : level;
    this.recent.push({ at: now, level });
    this.noise = Math.min(0.02, level < this.noise ? level : this.noise * 1.0005 + 1e-7);
    this.past.push(samples.slice());
    if (this.past.length > 4) this.past.shift();

    if (deaf) { this.pending = null; return { level }; }

    // A new note is a sudden jump in loudness, not just sound that is still ringing.
    const attack = level > Math.max(0.002, this.noise * 3) && level > before * 1.5 &&
      now - this.lastAttack > 0.13;
    if (attack) {
      this.lastAttack = now;
      this.pending = { from: now + samples.length / this.sampleRate + 0.01, until: now + 0.8, seen: [], before: this.past[0] };
    }

    let note = null;
    if (this.pending && now >= this.pending.from) {
      const { seen, before } = this.pending;
      seen.push(this.pitch(samples, before));
      const last = seen.slice(-3);
      if (last.length === 3 && last[0] !== null && last.every(m => m === last[0])) {
        note = last[0];
        this.pending = null;
      } else if (now > this.pending.until) this.pending = null;
    }
    return { level, attack, note };
  }

  // Waits a little longer before naming the note, until the site's own sound has faded.
  delay(seconds) {
    if (this.pending) { this.pending.from += seconds; this.pending.until += seconds; }
  }

  // How strong one frequency is.
  strength(samples, frequency) {
    const step = 2 * Math.PI * frequency / this.sampleRate, turn = 2 * Math.PI / samples.length;
    let x = 0, y = 0;
    for (let i = 0; i < samples.length; i++) {
      const v = samples[i] * (1 - Math.cos(turn * i));
      x += v * Math.cos(step * i);
      y += v * Math.sin(step * i);
    }
    return Math.hypot(x, y);
  }

  // Two notes ringing together look like one much lower note. The new note is the one whose
  // overtones just appeared, so look only at what was added since before the attack.
  overtone(samples, before, frequency) {
    const added = [];
    for (let n = 1; n <= 12 && n * frequency < 5000; n++) {
      added.push(Math.max(0, this.strength(samples, n * frequency) - this.strength(before, n * frequency)) ** 2);
    }
    const all = added.reduce((a, b) => a + b, 0);
    for (const n of [6, 5, 4, 3, 2]) {
      const own = added.reduce((a, b, i) => (i + 1) % n ? a : a + b, 0);
      if (own > all * 0.95) return n;
    }
    return 1;
  }

  // YIN: finds how long one vibration takes. Returns a MIDI number, or null when unsure.
  pitch(samples, before = null) {
    const longest = Math.ceil(this.sampleRate / 85), shortest = Math.floor(this.sampleRate / 1000);
    const size = samples.length - longest - 1;
    const difference = new Float32Array(longest + 2);
    let total = 0, best = -1;
    for (let lag = 1; lag <= longest + 1; lag++) {
      let sum = 0;
      for (let i = 0; i < size; i++) { const d = samples[i] - samples[i + lag]; sum += d * d; }
      total += sum;
      difference[lag] = total ? sum * lag / total : 1;
    }
    for (let lag = shortest; lag <= longest; lag++) {
      if (difference[lag] < 0.12) {
        while (lag < longest && difference[lag + 1] < difference[lag]) lag++;
        best = lag;
        break;
      }
      if (best < 0 || difference[lag] < difference[best]) best = lag;
    }
    if (difference[best] > 0.14) return null;   // unsure: better to miss a note than to name a wrong one

    const [a, b, c] = [difference[best - 1], difference[best], difference[best + 1]];
    const bend = a - 2 * b + c;
    const period = best + (bend ? (a - c) / (2 * bend) : 0);
    let frequency = this.sampleRate / period;
    if (before) frequency *= this.overtone(samples, before, frequency);
    const exact = 69 + 12 * Math.log2(frequency / 440);
    const midi = Math.round(exact);
    return Math.abs(exact - midi) < 0.4 ? midi : null;
  }
}

// The connection to the real microphone.
const Microphone = {
  on: false,
  problem: "",
  onNote: () => {},
  onLevel: () => {},

  async start() {
    if (this.on) return;
    this.problem = "";
    try {
      // The browser's speech clean-up damages piano sound, so it is switched off.
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (error) {
      this.problem = error.name === "NotFoundError" ? "No microphone found."
        : error.name === "NotAllowedError" ? await this.blockedBy(error)
        : error.name === "NotReadableError" ? "Another app may be using the microphone. Close it and press Turn on."
        : `The microphone didn't start (${error.name}).`;
      return;
    }
    this.source = context.createMediaStreamSource(this.stream);
    const rumble = new BiquadFilterNode(context, { type: "highpass", frequency: 60 });
    let size = 2048;
    while (size < context.sampleRate * 0.085) size *= 2;
    const analyser = new AnalyserNode(context, { fftSize: size });
    this.source.connect(rumble).connect(analyser);   // not connected to the speakers

    const samples = new Float32Array(size);
    const detector = new NoteDetector(context.sampleRate);
    // How late the site's own sound reaches the microphone. Phones can be later than they report.
    const late = () => Math.max(0.2, context.outputLatency || 0);
    this.on = true;
    this.timer = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      const now = context.currentTime;
      const deaf = now < sound.lastStart + 0.35 + late();
      const { level, attack, note } = detector.process(samples, now, deaf);
      if (attack && sound.playing.size) { sound.stop(); detector.delay(0.15 + late()); }
      this.onLevel(level);
      if (note !== null && note !== undefined) this.onNote(note);
    }, 20);
    this.stream.getAudioTracks()[0].onended = () => {
      this.stop();
      this.problem = "The microphone was disconnected.";
      Practice.showMicrophone();
    };
  },

  // A site can't lift a block, so say where the player can. Chrome mentions "system" when the device blocks it.
  async blockedBy(error) {
    let site = "unknown";   // what the browser remembers for this site: granted, denied or prompt
    try { site = (await navigator.permissions.query({ name: "microphone" })).state; } catch { /* not supported */ }
    const where = /system/i.test(error.message)
      ? "This device doesn't let the browser use the microphone. Allow it in the device settings, under the browser app's permissions, then press Turn on."
      : "The microphone is blocked. Tap the icon beside the web address and allow it under Permissions. Not listed there? Allow it for the browser app in the device settings. Then press Turn on.";
    return `${where} (Details: ${error.message}; site: ${site}.)`;
  },

  stop() {
    if (!this.on) return;
    this.on = false;
    clearInterval(this.timer);
    this.source.disconnect();
    this.stream.getTracks().forEach(track => track.stop());
  },
};
