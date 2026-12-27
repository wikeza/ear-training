// Plays recorded piano notes. Only every third note has a recording;
// the ones between are made from the nearest recording, shifted by one semitone.
const SAMPLES = {
  42: "Fs2", 45: "A2", 48: "C3", 51: "Ds3", 54: "Fs3", 57: "A3", 60: "C4",
  63: "Ds4", 66: "Fs4", 69: "A4", 72: "C5", 75: "Ds5", 78: "Fs5", 81: "A5",
};

class PianoSound {
  constructor(context) {
    this.context = context;
    this.recordings = new Map();   // midi -> { buffer, start, gain }
    this.playing = new Set();
    this.lastStart = -1;           // when the latest note starts; the microphone ignores that moment
  }

  async load() {
    await Promise.all(Object.entries(SAMPLES).map(async ([midi, file]) => {
      const response = await fetch(`samples/${file}.mp3`);
      if (!response.ok) throw new Error(`samples/${file}.mp3: ${response.status}`);
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
      this.recordings.set(Number(midi), { buffer, ...PianoSound.measure(buffer) });
    }));

    // Same loudness for every note, then scale all together so the highest peak is CONFIG.volume.
    const all = [...this.recordings.values()];
    const highest = Math.max(...all.map(r => r.peak / r.loudness));
    for (const r of all) r.gain = CONFIG.volume / highest / r.loudness;
  }

  // Finds where the note really begins (files open with a little silence) and how loud it is.
  static measure(buffer) {
    const channels = [];
    for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(buffer.getChannelData(c));
    let peak = 0;
    for (const data of channels) for (const v of data) peak = Math.max(peak, Math.abs(v));

    const limit = peak * 0.02;
    let first = 0;
    while (first < buffer.length && !channels.some(d => Math.abs(d[first]) > limit)) first++;

    const count = Math.min(buffer.length - first, Math.floor(buffer.sampleRate * 0.8));
    let sum = 0;
    for (const data of channels) for (let i = first; i < first + count; i++) sum += data[i] ** 2;
    return {
      peak,
      loudness: Math.sqrt(sum / (count * channels.length)),
      start: Math.max(0, first / buffer.sampleRate - 0.004),
    };
  }

  // when: seconds from now. Two calls with the same "when" sound exactly together.
  play(midi, when = 0, seconds = CONFIG.noteSeconds, volume = 1) {
    let base = null;
    for (const m of this.recordings.keys()) {
      if (base === null || Math.abs(m - midi) < Math.abs(base - midi)) base = m;
    }
    const recording = this.recordings.get(base);
    const loud = recording.gain * volume;
    const begin = this.context.currentTime + when;
    const rate = 2 ** ((midi - base) / 12);
    const length = Math.min(seconds, (recording.buffer.duration - recording.start) / rate);
    const fade = Math.min(CONFIG.fadeOutSeconds, length / 2);

    const source = this.context.createBufferSource();
    source.buffer = recording.buffer;
    source.playbackRate.value = rate;

    const envelope = this.context.createGain();   // short fades at both ends prevent clicks
    envelope.gain.setValueAtTime(0, begin);
    envelope.gain.linearRampToValueAtTime(loud, begin + 0.003);
    envelope.gain.setValueAtTime(loud, begin + length - fade);
    envelope.gain.linearRampToValueAtTime(0, begin + length);

    const mute = this.context.createGain();       // used only when a note is cut early
    source.connect(envelope).connect(mute).connect(this.context.destination);
    source.start(begin, recording.start);
    source.stop(begin + length + 0.02);

    this.lastStart = Math.max(this.lastStart, begin);
    const voice = { midi, source, mute };
    this.playing.add(voice);
    source.onended = () => this.playing.delete(voice);
  }

  // Quickly fades out what is sounding: one note, or everything.
  stop(midi = null) {
    const now = this.context.currentTime;
    if (midi === null) this.lastStart = Math.min(this.lastStart, now);
    for (const voice of this.playing) {
      if (midi !== null && voice.midi !== midi) continue;
      voice.mute.gain.setValueAtTime(1, now);
      voice.mute.gain.linearRampToValueAtTime(0, now + 0.06);
      voice.source.stop(now + 0.07);
      this.playing.delete(voice);
    }
  }
}
