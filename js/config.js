// Every number worth changing lives here.
const CONFIG = {
  ranges: {
    normal: { from: 55, to: 72 },   // G3 to C5
    full:   { from: 43, to: 79 },   // G2 to G5
  },
  noteSeconds: 3.5,        // how long a note rings before it fades out
  fadeOutSeconds: 0.35,    // length of that fade
  volume: 0.45,            // loudest peak of a single note (0 to 1); keep room for two together
  pauseAfterC: 1.1,        // seconds from C to the next note
  rhythm: [0.18, 0.35, 0.65, 1.1],   // possible waits in "Four notes" and "Five notes"
  rolledGap: 0.08,         // seconds between the notes of a rolled chord
  weakSpotsPush: 1.5,      // "Your weak spots": 0 = no push, 1.5 = at most 2.5 times as likely
  weakSpotsRest: 2,        // after coming up, a weak spot gets no push for this many questions
  weakSpotsNoRepeat: 6,    // the exact same question never returns within this many questions
  autoNextSeconds: 3,     // wait before the next question, when that is switched on
};

const ALL_INTERVALS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];   // in semitones, up to an octave

// What a first-time visitor gets. Later choices are kept in the browser.
const DEFAULTS = {
  range: "normal",
  names: "solfege",
  theme: "dark",
  color: "purple",         // purple, blue, green or yellow
  mic: true,               // listen to the real piano
  referenceC: false,
  autoNext: false,
  weakSpots: false,        // a little more of what is missed
  rolled: false,           // play the notes as a rolled chord
  realChords: false,       // four and five notes make a real chord instead of a random tune
  gap: 0.35,               // seconds between two quick notes
  categories: {
    fromC:    { on: true,  blacks: true, intervals: ALL_INTERVALS },
    quick:    { on: false, blacks: true, intervals: ALL_INTERVALS },
    together: { on: false, blacks: true, intervals: ALL_INTERVALS, start: "C" },
    melody:   { on: false, blacks: true, intervals: [1, 2, 3, 4, 5, 6, 7], start: "any", randomRhythm: true },
    five:     { on: false, blacks: true, intervals: [1, 2, 3, 4, 5, 6, 7], start: "any", randomRhythm: true },
  },
};
