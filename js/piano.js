// Draws the on-screen piano. It knows nothing about sound: it only reports which key was pressed.
class PianoKeys {
  constructor(element, onPress) {
    this.element = element;
    this.onPress = onPress;
    this.keys = new Map();   // midi -> button
  }

  draw(from, to, names) {
    this.element.replaceChildren();
    this.keys.clear();
    // On a real piano black keys are not centred between the white ones.
    const nudge = { 1: -0.09, 3: 0.09, 6: -0.13, 8: 0, 10: 0.13 };
    let whites = 0;

    for (let midi = from; midi <= to; midi++) {
      const black = Notes.isBlack(midi);
      const name = Notes.name(midi, names);
      const key = document.createElement("button");
      key.type = "button";
      key.className = `key ${black ? "black" : "white"}`;
      key.dataset.midi = midi;
      key.setAttribute("aria-label", `${name} ${Notes.octave(midi)}`);
      if (black) {
        key.style.setProperty("--at", whites + nudge[midi % 12]);
      } else {
        key.style.setProperty("--at", whites++);
        const label = document.createElement("span");
        label.textContent = name;
        if (midi % 12 === 0) {
          const octave = document.createElement("small");
          octave.textContent = Notes.octave(midi);
          label.append(octave);
        }
        key.append(label);
      }
      this.listen(key, midi);
      this.keys.set(midi, key);
      this.element.append(key);
    }
    this.element.style.setProperty("--whites", whites);
  }

  listen(key, midi) {
    let handled = false;
    key.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      // On a phone, when the piano scrolls, wait for a real tap so a swipe plays nothing.
      const scroller = this.element.parentElement;
      handled = event.pointerType === "mouse" || scroller.scrollWidth <= scroller.clientWidth + 1;
      if (handled) this.onPress(midi);
    });
    key.addEventListener("click", event => {
      if (!handled || event.detail === 0) this.onPress(midi);   // detail 0 = Enter or Space
      handled = false;
    });
  }

  flash(midi, seconds = 0.45) {
    const key = this.keys.get(midi);
    if (!key) return;
    key.classList.add("down");
    clearTimeout(key.timer);
    key.timer = setTimeout(() => key.classList.remove("down"), seconds * 1000);
  }

  // Shows the result: "right" (green) or "wrong" (orange).
  mark(midi, kind) { this.keys.get(midi)?.classList.add(kind); }
  clearMarks() {
    for (const key of this.keys.values()) key.classList.remove("right", "wrong", "down");
  }

  // Brings a note to the middle when the piano is wider than the screen.
  center(midi) {
    const key = this.keys.get(midi);
    const scroller = this.element.parentElement;
    if (key) scroller.scrollLeft = key.offsetLeft + key.offsetWidth / 2 - scroller.clientWidth / 2;
  }
}
