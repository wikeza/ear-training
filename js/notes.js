// Notes are MIDI numbers everywhere: C4 (middle C) = 60, one step = one semitone.
const MIDDLE_C = 60;

const Notes = {
  SOLFEGE: ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"],
  LETTERS: ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"],

  isBlack(midi) { return [1, 3, 6, 8, 10].includes(midi % 12); },
  octave(midi) { return Math.floor(midi / 12) - 1; },
  name(midi, style) { return (style === "letters" ? this.LETTERS : this.SOLFEGE)[midi % 12]; },
  frequency(midi) { return 440 * 2 ** ((midi - 69) / 12); },
};

// Real chords, as semitones above the lowest note.
const CHORDS = {
  4: {
    "major": [0, 4, 7, 12], "minor": [0, 3, 7, 12],
    "major 7th": [0, 4, 7, 11], "dominant 7th": [0, 4, 7, 10], "minor 7th": [0, 3, 7, 10],
    "half-diminished 7th": [0, 3, 6, 10], "diminished 7th": [0, 3, 6, 9],
  },
  5: {
    "major": [0, 4, 7, 12, 16], "minor": [0, 3, 7, 12, 15],
    "major 9th": [0, 4, 7, 11, 14], "dominant 9th": [0, 4, 7, 10, 14], "minor 9th": [0, 3, 7, 10, 14],
  },
};

const Intervals = {
  NAMES: ["Unison", "Minor 2nd", "Major 2nd", "Minor 3rd", "Major 3rd", "Perfect 4th", "Tritone",
    "Perfect 5th", "Minor 6th", "Major 6th", "Minor 7th", "Major 7th", "Octave"],
  WIDE: 13,   // one choice that stands for everything wider than an octave

  group(semitones) { return Math.min(semitones, this.WIDE); },
  name(semitones) {
    if (semitones <= 12) return this.NAMES[semitones];
    const octaves = Math.floor(semitones / 12), rest = semitones % 12;
    const start = octaves === 1 ? "Octave" : `${octaves} octaves`;
    return rest ? `${start} + ${this.NAMES[rest].toLowerCase()}` : start;
  },
};
