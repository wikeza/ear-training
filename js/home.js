// The first screen: what to practise, and the settings.
const Home = {
  // Tiny pictures of each category: time runs left to right, height is pitch.
  PICTURES: {
    fromC: '<circle cx="6" cy="28" r="6"/><circle class="ask" cx="66" cy="12" r="6"/>',
    quick: '<circle class="ask" cx="6" cy="28" r="6"/><circle class="ask" cx="24" cy="12" r="6"/>',
    together: '<circle class="ask" cx="6" cy="30" r="6"/><circle class="ask" cx="6" cy="10" r="6"/>',
    melody: '<circle class="ask" cx="6" cy="30" r="6"/><circle class="ask" cx="20" cy="20" r="6"/>' +
      '<circle class="ask" cx="52" cy="10" r="6"/><circle class="ask" cx="80" cy="24" r="6"/>',
    five: '<circle class="ask" cx="6" cy="20" r="6"/><circle class="ask" cx="20" cy="32" r="6"/>' +
      '<circle class="ask" cx="46" cy="22" r="6"/><circle class="ask" cx="60" cy="8" r="6"/><circle class="ask" cx="82" cy="16" r="6"/>',
  },

  build() {
    for (const id of Object.keys(CATEGORIES)) {
      const card = document.createElement("article");
      card.className = "card";
      card.dataset.category = id;
      const chips = [...ALL_INTERVALS, Intervals.WIDE].map(n => `
        <label class="chip" data-interval="${n}"><input type="checkbox" value="${n}">
        <span>${n === Intervals.WIDE ? "Wider than an octave" : Intervals.name(n)}</span></label>`).join("");
      card.innerHTML = `
        <label class="pick">
          <input type="checkbox" class="on">
          <span class="text"><strong>${CATEGORIES[id].title}</strong><span>${CATEGORIES[id].about}</span></span>
          <svg viewBox="0 0 88 40" aria-hidden="true">${this.PICTURES[id]}</svg>
        </label>
        <details>
          <summary></summary>
          ${DEFAULTS.categories[id].start ? `<label class="row">${id === "together" ? "Lower note" : "First note"}
            <select class="first"><option value="C">Always C</option><option value="any">Any note</option></select></label>` : ""}
          ${CATEGORIES[id].tune ? `<label class="check"><input type="checkbox" class="rhythm"> Random rhythm</label>` : ""}
          <div class="chips">${chips}</div>
          <div class="row pickers"><button type="button" class="quiet all">Select all</button>
            <button type="button" class="quiet none">Clear</button></div>
          <label class="check"><input type="checkbox" class="blacks"> Include black keys</label>
        </details>
        <p class="problem" role="alert"></p>`;
      $("cards").append(card);
      this.listen(card, id);
    }

    // Not an exercise of its own: it changes what the chosen exercises ask.
    const weak = document.createElement("article");
    weak.className = "card addon";
    weak.innerHTML = `
      <label class="pick"><input type="checkbox" class="on" data-setting="weakSpots">
        <span class="text"><strong>Your weak spots</strong>
        <span>Slips a little more of what you miss into the exercises you chose.</span></span></label>
      <p id="weak-note" class="hint"></p>`;
    $("cards").append(weak);

    $("history-reset").addEventListener("click", () => {
      if (!confirm("Forget everything about what you miss, and start again?")) return;
      History.reset();
      History.render();
    });

    for (const input of document.querySelectorAll("[data-setting]")) {
      input.addEventListener("input", () => {
        const key = input.dataset.setting;
        settings[key] = input.type === "checkbox" ? input.checked
          : input.type === "range" ? Number(input.value) : input.value;
        saveSettings();
        applyTheme();
        this.refresh();
      });
    }
    this.refresh();
  },

  listen(card, id) {
    const choice = settings.categories[id];
    const update = change => { change(); saveSettings(); this.refresh(); };
    const find = selector => card.querySelector(selector);

    find(".on").addEventListener("change", e => update(() => { choice.on = e.target.checked; }));
    find(".blacks").addEventListener("change", e => update(() => { choice.blacks = e.target.checked; }));
    find(".first")?.addEventListener("change", e => update(() => { choice.start = e.target.value; }));
    find(".rhythm")?.addEventListener("change", e => update(() => { choice.randomRhythm = e.target.checked; }));
    find(".chips").addEventListener("change", () => update(() => {
      choice.intervals = [...card.querySelectorAll(".chip input:checked")].map(i => Number(i.value));
    }));
    find(".all").addEventListener("click", () => update(() => {
      choice.intervals = settings.range === "full" ? [...ALL_INTERVALS, Intervals.WIDE] : [...ALL_INTERVALS];
    }));
    find(".none").addEventListener("click", () => update(() => { choice.intervals = []; }));
  },

  // Makes the screen match the settings.
  refresh() {
    const full = settings.range === "full";
    let picked = 0, broken = 0;

    for (const card of document.querySelectorAll(".card[data-category]")) {
      const choice = settings.categories[card.dataset.category];
      const shown = choice.intervals.filter(n => full || n !== Intervals.WIDE);
      const possible = Questions.possible(card.dataset.category, settings);
      const chords = Questions.usesChords(card.dataset.category, settings);
      card.classList.toggle("chords", chords);   // hides the interval choices: a chord has its own

      card.querySelector(".on").checked = choice.on;
      card.querySelector(".blacks").checked = choice.blacks;
      const first = card.querySelector(".first"), rhythm = card.querySelector(".rhythm");
      if (first) first.value = choice.start;
      if (rhythm) rhythm.checked = choice.randomRhythm;
      for (const chip of card.querySelectorAll(".chip")) {
        const n = Number(chip.dataset.interval);
        chip.querySelector("input").checked = choice.intervals.includes(n);
        chip.hidden = n === Intervals.WIDE && !full;
      }
      const count = chords ? "Real chords" : ALL_INTERVALS.every(n => shown.includes(n)) ? "All intervals"
        : shown.length === 1 ? Intervals.NAMES[shown[0]] || "Wider than an octave"
        : `${shown.length} intervals`;
      card.querySelector("summary").textContent = `${count}, ${choice.blacks ? "with" : "no"} black keys`;
      card.querySelector(".problem").textContent = !choice.on || possible ? ""
        : chords ? "No chord fits these choices. Try the full range, or First note: Any note."
        : shown.length ? "No notes fit these choices. Add an interval or the black keys."
        : "Choose at least one interval.";
      if (choice.on) { picked++; if (!possible) broken++; }
    }

    for (const input of document.querySelectorAll("[data-setting]")) {
      const value = settings[input.dataset.setting];
      if (input.type === "checkbox") input.checked = value;
      else if (input.type === "radio") input.checked = input.value === value;
      else input.value = value;
    }
    History.render();
    const known = Object.keys(History.data.notes).length > 0;
    $("weak-note").textContent = settings.weakSpots && !known ? "Starts working after your first answers." : "";
    $("gap-value").textContent = `${settings.gap.toFixed(2)} s`;
    $("start-button").disabled = !App.ready || !picked || broken > 0;
    $("start-note").textContent = App.error || (!App.ready ? "Loading the piano…"
      : !picked ? settings.weakSpots ? "Choose at least one exercise too. Your weak spots only adds to it."
      : "Choose at least one exercise." : "");
  },
};
