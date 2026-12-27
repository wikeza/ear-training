.ודשע// The practice screen: play a question, let the player search, check the answer when it is submitted.
const Practice = {
  question: null,
  answer: [],        // only the latest notes, as many as the question needs
  state: "off",      // off, listening (question still playing), answering, answered
  timers: [],
  heard: null,       // the last note the microphone caught

  start() {
    const { from, to } = CONFIG.ranges[settings.range];
    piano.draw(from, to, settings.names);
    piano.center(MIDDLE_C);
    this.question = null;
    this.next();
  },

  leave() {
    this.state = "off";
    this.clearTimers();
    sound.stop();
    Microphone.stop();
  },

  next() {
    this.question = Questions.next(settings, this.question);
    this.answer = [];
    this.heard = null;
    this.state = "listening";
    piano.clearMarks();
    this.play();
  },

  clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  },

  // Plays notes with the timing of the question. Returns when the last one starts.
  playNotes(notes, withReference = false) {
    this.clearTimers();
    sound.stop();
    const { category } = this.question;
    let at = 0.1;
    if (withReference && category !== "fromC") {
      sound.play(MIDDLE_C, at, CONFIG.pauseAfterC);
      at += CONFIG.pauseAfterC;
    }
    // Rolled chord: nearly at once, and every note keeps ringing.
    const rolled = settings.rolled && (category === "quick" || CATEGORIES[category].tune);
    const gaps = rolled ? notes.slice(1).map(() => CONFIG.rolledGap) : this.question.gaps ||
      [{ fromC: CONFIG.pauseAfterC, quick: settings.gap, together: 0 }[category]];
    const volume = rolled ? Math.min(1, 2.2 / notes.length) : 1;   // many notes ringing must not distort
    notes.forEach((midi, i) => {
      if (i > 0) at += gaps[i - 1];
      const last = i === notes.length - 1;
      sound.play(midi, at, last || rolled || category === "together" ? CONFIG.noteSeconds
        : category === "fromC" ? gaps[i] : gaps[i] + CONFIG.fadeOutSeconds, volume);
    });
    return at;
  },

  // Plays the current question. Never lights a key: that would give the answer away.
  play() {
    const answered = this.state === "answered";
    const end = this.playNotes(this.question.notes, settings.referenceC && !answered);
    if (!answered) {
      this.state = "listening";
      this.timers.push(setTimeout(() => { this.state = "answering"; this.show(); }, end * 1000));
    }
    this.show();
  },

  playMine() {
    const { category } = this.question;
    this.playNotes(category === "fromC" ? [MIDDLE_C, ...this.answer] : this.answer);
  },

  // A key on the screen.
  press(midi) {
    if (this.state === "off" || this.state === "listening") return;
    sound.stop();
    sound.play(midi);
    piano.flash(midi);
    this.take(midi);
  },

  // A note from the real piano.
  hear(midi) {
    if (this.state === "off" || this.state === "listening") return;
    this.heard = midi;
    piano.flash(midi);
    this.take(midi);
    this.showMicrophone();
  },

  // Search freely: every new note pushes out the oldest one.
  take(midi) {
    if (this.state !== "answering") return;                                // after the answer: free play
    if (this.question.category === "fromC" && midi === MIDDLE_C) return;   // C is given, so it is never the answer
    if (this.answer.at(-1) === midi) return;                               // the same note again changes nothing
    this.answer = [...this.answer, midi].slice(-Questions.wanted(this.question).length);
    this.show();
  },

  canSubmit() {
    return this.state !== "answered" && this.answer.length === Questions.wanted(this.question).length;
  },

  submit() {
    if (!this.canSubmit()) return;
    this.clearTimers();
    sound.stop();
    this.state = "answered";
    History.add(this.question, this.answer);
    const notes = this.question.notes;
    piano.clearMarks();
    for (const midi of this.answer) if (!notes.includes(midi)) piano.mark(midi, "wrong");
    for (const midi of notes) piano.mark(midi, "right");
    piano.center((Math.min(...notes) + Math.max(...notes)) >> 1);
    if (settings.autoNext) {
      this.timers.push(setTimeout(() => this.next(), CONFIG.autoNextSeconds * 1000));
    }
    this.show();
  },

  // The big button is Submit before the answer and Next after it; the one beside "again" changes too.
  main() { this.state === "answered" ? this.next() : this.submit(); },
  other() { this.state === "answered" ? this.playMine() : this.next(); },

  async toggleMicrophone() {
    $("mic-toggle").disabled = true;
    if (Microphone.on) Microphone.stop();
    else await Microphone.start();
    if (this.state === "off") Microphone.stop();   // the player left while the browser was asking
    settings.mic = Microphone.on;
    saveSettings();
    $("mic-toggle").disabled = false;
    this.showMicrophone();
  },

  label(midi) { return `${Notes.name(midi, settings.names)}${Notes.octave(midi)}`; },

  show() {
    const { category, notes } = this.question;
    const { tune } = CATEGORIES[category];
    const done = this.state === "answered";
    const known = done ? notes : category === "fromC" ? [MIDDLE_C, ...this.answer] : this.answer;

    $("category").textContent = CATEGORIES[category].title;
    $("slots").classList.toggle("together", category === "together");
    $("slots").classList.toggle("many", notes.length > 2);
    $("slots").style.setProperty("--count", notes.length);
    $("slots").replaceChildren(...notes.map((_, i) => {
      const slot = document.createElement("span");
      slot.textContent = known[i] === undefined ? "?" : this.label(known[i]);
      slot.classList.toggle("empty", known[i] === undefined);
      // In a longer tune, show which places were missed.
      slot.classList.toggle("missed", Boolean(done && tune && this.answer[i] !== notes[i]));
      return slot;
    }));

    let correct = false;
    $("verdict").className = "verdict";
    $("interval").textContent = "";
    if (!done) {
      $("verdict").textContent = this.state === "listening" ? "Listen"
        : category === "fromC" ? "Search for the second note. Your last note counts."
        : category === "quick" ? "Search for both notes. Your last two count, in order."
        : tune ? `Search for the ${this.question.chord ? "chord, lowest note first" : "tune"}. Your last ${tune} notes count, in any rhythm.`
        : "Search for both, one at a time. Your last two count.";
    } else {
      const result = Questions.check(this.question, this.answer);
      correct = result.correct;
      $("verdict").classList.add(correct ? "right" : "wrong");
      $("verdict").textContent = correct ? "Correct"
        : result.onlyOrderWrong ? "Right notes, but in the other order"
        : `You played ${this.answer.map(m => this.label(m)).join(tune ? " " : " and ")}`;
      const { chord } = this.question;
      $("interval").textContent = chord ? `${Notes.name(chord.root, settings.names)} ${chord.type} chord` : notes.slice(1).map((note, i) => {
        const direction = category === "together" ? "" : note > notes[i] ? ", up" : ", down";
        return Intervals.name(Math.abs(note - notes[i])) + direction;
      }).join(" · ");
    }
    $("interval").classList.toggle("many", notes.length > 2 && !this.question.chord);

    $("again").textContent = done ? "Hear the answer" : "Play again";
    $("other").textContent = done ? "Hear yours" : "Other notes";
    $("other").hidden = done && correct;
    $("main").textContent = done ? "Next" : "Submit answer";
    $("main").disabled = !done && !this.canSubmit();
    this.showMicrophone();
  },

  showMicrophone() {
    $("mic").classList.toggle("on", Microphone.on);
    $("mic-toggle").textContent = Microphone.on ? "Turn off" : "Turn on";
    // Says only what the player played. While the question plays it must stay silent.
    $("mic-text").textContent = !Microphone.on
      ? `${Microphone.problem || "Microphone is off."} Use the keys below.`
      : this.state === "listening" ? "Microphone is on"
      : this.heard === null ? "Listening to your piano"
      : `Heard ${this.label(this.heard)}`;
  },

  showLevel(level) {
    const decibels = 20 * Math.log10(level + 1e-6);
    $("mic-level").style.transform = `scaleX(${Math.min(1, Math.max(0, (decibels + 65) / 50))})`;
  },
};
