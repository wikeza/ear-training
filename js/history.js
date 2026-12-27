// Remembers, in this browser only, which intervals and notes are missed. No points, no percentages.
const History = {
  STORE: "claude-music-history-v1",
  SHOWN: 3,        // how many to show in each list
  ENOUGH: 3,       // asked fewer times than this: too early to say anything
  data: { intervals: {}, notes: {} },   // each: { asked, missed }, by semitones or by MIDI note

  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.STORE));
      if (saved?.intervals && saved?.notes) this.data = saved;
    } catch { /* nothing saved yet, or unreadable */ }
  },

  save() {
    try { localStorage.setItem(this.STORE, JSON.stringify(this.data)); } catch { /* private window */ }
  },

  reset() {
    this.data = { intervals: {}, notes: {} };
    this.save();
  },

  count(list, key, right) {
    const entry = list[key] ||= { asked: 0, missed: 0 };
    // Trouble leans on the latest answers, so it fades as the player improves.
    entry.trouble = this.trouble(entry) * 0.75 + (right ? 0 : 0.25);
    entry.asked++;
    if (!right) entry.missed++;
  },

  // From 0 (no problem, or never asked) to 1 (always missed lately).
  trouble(entry) {
    if (!entry?.asked) return 0;
    return entry.trouble ?? entry.missed / entry.asked;
  },

  // Called once for every submitted answer.
  add(question, answer) {
    const { category, notes } = question;
    let asked = notes, given = category === "fromC" ? [MIDDLE_C, ...answer] : answer;
    if (category === "together") given = [...answer].sort((a, b) => a - b);

    asked.forEach((note, i) => {
      const isGivenC = category === "fromC" && i === 0;
      const right = category === "together" ? answer.includes(note) : given[i] === note;
      if (!isGivenC) this.count(this.data.notes, note, right);
      if (i === 0) return;
      // An interval was heard well if the distance is right, even when both notes are too high or low.
      const step = note - asked[i - 1];
      this.count(this.data.intervals, Intervals.group(Math.abs(step)), given[i] - given[i - 1] === step);
    });
    this.save();
  },

  // Splits into missed more and missed less. The +1 and +4 keep one unlucky answer from ranking first.
  sorted(list) {
    const rate = e => (e.missed + 1) / (e.asked + 4);
    const all = Object.entries(list).map(([key, e]) => ({ key: Number(key), ...e }))
      .filter(e => e.asked >= this.ENOUGH).sort((a, b) => rate(b) - rate(a));
    const more = all.filter(e => e.missed > 0).slice(0, this.SHOWN);
    const less = all.filter(e => !more.includes(e) && e.missed * 4 <= e.asked).reverse().slice(0, this.SHOWN);
    return { more, less };
  },

  render() {
    const box = $("history");
    const kinds = [
      ["Intervals", this.data.intervals, n => (n === Intervals.WIDE ? "Wider than an octave" : Intervals.name(n))],
      ["Notes", this.data.notes, m => `${Notes.name(m, settings.names)}${Notes.octave(m)}`],
    ];
    const row = (e, name) => `<li><span>${name(e.key)}</span>
      <span class="bar" aria-hidden="true"><span style="width:${100 * e.missed / e.asked}%"></span></span>
      <span class="count">missed ${e.missed} of ${e.asked}</span></li>`;
    const part = (title, list, name) =>
      list.length ? `<h4>${title}</h4><ul>${list.map(e => row(e, name)).join("")}</ul>` : "";

    let any = false;
    box.innerHTML = kinds.map(([title, list, name]) => {
      const { more, less } = this.sorted(list);
      if (!more.length && !less.length) return "";
      any = true;
      return `<section><h3>${title}</h3>${part("You miss these more", more, name)}${part("You hear these well", less, name)}</section>`;
    }).join("");
    if (!any) box.innerHTML = '<p class="hint">Answer some questions and you\'ll see here what you miss more and what you miss less.</p>';
    $("history-reset").hidden = !Object.keys(this.data.notes).length;
  },
};

History.load();
