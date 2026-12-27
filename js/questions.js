// Decides what to ask. No sound and no screen here.
// tune: how many notes, for the exercises that play a short tune.
const CATEGORIES = {
  fromC:    { title: "Note against C", about: "C plays, then another note. Find the second one." },
  quick:    { title: "Two quick notes", about: "Two notes, one right after the other. Find both, in order." },
  together: { title: "Two notes together", about: "Both notes at the same moment. Find both, in any order." },
  melody:   { title: "Four notes", tune: 4, about: "A short tune with a changing rhythm. Find all four, in order." },
  five:     { title: "Five notes", tune: 5, about: "A longer tune with a changing rhythm. Find all five, in order." },
};

const Questions = {
  recent: [],      // the latest questions, newest last
  weakSpots: false,

  // Every [first, second] pair a category may ask with the current settings.
  pairs(id, settings, fixedC = this.startsOnC(id, settings)) {
    const { from, to } = CONFIG.ranges[settings.range];
    const { blacks, intervals } = settings.categories[id];
    const allowed = new Set(intervals);
    if (settings.range !== "full") allowed.delete(Intervals.WIDE);

    const result = [];
    for (let first = from; first <= to; first++) {
      if (fixedC && first !== MIDDLE_C) continue;
      for (let second = from; second <= to; second++) {
        if (id === "together" && second < first) continue;   // lowest note first
        if (!blacks && (Notes.isBlack(first) || Notes.isBlack(second))) continue;
        if (allowed.has(Intervals.group(Math.abs(second - first)))) result.push([first, second]);
      }
    }
    return result;
  },

  // Every real chord that fits the range, the black keys choice and the first note choice.
  chords(id, settings) {
    const { from, to } = CONFIG.ranges[settings.range];
    const { blacks, start } = settings.categories[id];
    const result = [];
    for (const [type, shape] of Object.entries(CHORDS[CATEGORIES[id].tune])) {
      for (let root = from; root + shape.at(-1) <= to; root++) {
        if (start === "C" && root !== MIDDLE_C) continue;
        const notes = shape.map(step => root + step);
        if (blacks || !notes.some(note => Notes.isBlack(note))) result.push({ type, root, notes });
      }
    }
    return result;
  },

  usesChords(id, settings) { return Boolean(settings.realChords && CATEGORIES[id].tune); },
  possible(id, settings) {
    return (this.usesChords(id, settings) ? this.chords(id, settings) : this.pairs(id, settings)).length > 0;
  },

  startsOnC(id, settings) { return id === "fromC" || settings.categories[id].start === "C"; },

  // Category first, then interval, then notes: so every chosen interval comes up equally often.
  next(settings, previous = null) {
    const active = Object.keys(CATEGORIES).filter(id => settings.categories[id].on);
    this.weakSpots = settings.weakSpots;
    let question;
    for (let attempt = 0; attempt < 20; attempt++) {
      const category = this.random(active);
      if (this.usesChords(category, settings)) {
        const chords = this.chords(category, settings);
        const type = this.random([...new Set(chords.map(c => c.type))]);
        const chord = this.pick(chords.filter(c => c.type === type), c => this.noteWeight(c.notes));
        question = { category, notes: chord.notes, chord };
      } else {
        question = { category, notes: this.randomPair(this.pairs(category, settings)) };
        if (CATEGORIES[category].tune) this.extend(question, settings);
      }
      if (CATEGORIES[category].tune) this.addRhythm(question, settings);
      const same = previous && previous.category === category &&
        previous.notes.join() === question.notes.join();
      const tooSoon = this.weakSpots && this.recent.slice(-CONFIG.weakSpotsNoRepeat)
        .some(old => old.category === category && old.notes.join() === question.notes.join());
      if (!same && !tooSoon) break;   // never the same question twice in a row, unless it is the only one
    }
    this.recent = [...this.recent, question].slice(-10);
    return question;
  },

  randomPair(pairs) {
    const interval = this.pick([...new Set(pairs.map(this.groupOf))], n => this.intervalWeight(n));
    return this.pick(pairs.filter(pair => this.groupOf(pair) === interval), pair => this.noteWeight(pair));
  },

  // "Your weak spots": what is missed becomes a little more likely, unless it came up a moment ago.
  // Everything else keeps coming too, so the next question can't be guessed.
  intervalWeight(interval) {
    if (!this.weakSpots) return 1;
    const rested = !this.recent.slice(-CONFIG.weakSpotsRest).some(({ notes }) =>
      notes.some((note, i) => i > 0 && this.groupOf([notes[i - 1], note]) === interval));
    return rested ? 1 + CONFIG.weakSpotsPush * History.trouble(History.data.intervals[interval]) : 1;
  },

  noteWeight(notes) {
    if (!this.weakSpots) return 1;
    const latest = this.recent.slice(-CONFIG.weakSpotsRest).flatMap(old => old.notes);
    const troubles = notes.map(n => (latest.includes(n) ? 0 : History.trouble(History.data.notes[n])));
    return 1 + CONFIG.weakSpotsPush * Math.max(...troubles);
  },

  // Random choice where a weight of 2 is twice as likely as a weight of 1.
  pick(list, weight) {
    const weights = list.map(weight);
    let left = Math.random() * weights.reduce((sum, w) => sum + w, 0);
    return list.find((_, i) => (left -= weights[i]) < 0) ?? list.at(-1);
  },

  // Turns two notes into a tune: each note is one allowed interval away from the one before.
  extend(question, settings) {
    const { category } = question;
    const steps = this.pairs(category, settings, false);
    const notes = [...question.notes];
    while (notes.length < CATEGORIES[category].tune) {
      notes.push(this.randomPair(steps.filter(([first]) => first === notes.at(-1)))[1]);
    }
    question.notes = notes;
  },

  addRhythm(question, settings) {
    const { category, notes } = question;
    // The rhythm belongs to the question, so "Play again" repeats it exactly.
    question.gaps = settings.categories[category].randomRhythm
      ? this.randomRhythm(notes.length - 1)
      : Array(notes.length - 1).fill(settings.gap);
  },

  // Always mixes quick and slow, so the change can be felt.
  randomRhythm(count) {
    let gaps;
    do gaps = Array.from({ length: count }, () => this.random(CONFIG.rhythm));
    while (Math.max(...gaps) < Math.min(...gaps) * 3);
    return gaps;
  },

  groupOf([first, second]) { return Intervals.group(Math.abs(second - first)); },
  random(list) { return list[Math.floor(Math.random() * list.length)]; },

  // The notes the player still has to find. C is given away in "Note against C".
  wanted({ category, notes }) { return category === "fromC" ? notes.slice(1) : notes; },

  check(question, answer) {
    const wanted = this.wanted(question);
    const sameNotes = [...wanted].sort().join() === [...answer].sort().join();
    const sameOrder = wanted.join() === answer.join();
    const anyOrder = question.category === "together";
    return {
      correct: anyOrder ? sameNotes : sameOrder,
      onlyOrderWrong: !anyOrder && sameNotes && !sameOrder,
    };
  },
};
