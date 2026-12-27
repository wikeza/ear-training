// Connects everything: sound, piano, the two screens and the theme.
const $ = id => document.getElementById(id);
const App = { ready: false, error: "" };

const context = new AudioContext();
const sound = new PianoSound(context);
const piano = new PianoKeys($("piano"), midi => Practice.press(midi));

function showScreen(name) {
  $("home").hidden = name !== "home";
  $("practice").hidden = name !== "practice";
  scrollTo(0, 0);
}

function applyTheme() {
  const dark = settings.theme !== "light";
  document.documentElement.dataset.color = settings.color;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("theme").textContent = dark ? "Light mode" : "Dark mode";
}

$("theme").addEventListener("click", () => {
  settings.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  saveSettings();
  applyTheme();
});

$("start-button").addEventListener("click", async () => {
  $("start-button").disabled = true;
  await context.resume();   // browsers keep sound off until the first click
  if (settings.mic) {
    $("start-note").textContent = "Allow the microphone, or block it to use only the screen keys.";
    await Microphone.start();
  }
  Home.refresh();
  showScreen("practice");
  Practice.start();
});

Microphone.onNote = midi => Practice.hear(midi);
Microphone.onLevel = level => Practice.showLevel(level);

const BUTTONS = {
  back: () => { Practice.leave(); Home.refresh(); showScreen("home"); },
  again: () => Practice.play(),
  other: () => Practice.other(),
  main: () => Practice.main(),
  "mic-toggle": () => Practice.toggleMicrophone(),
};
for (const [id, action] of Object.entries(BUTTONS)) {
  $(id).addEventListener("click", event => {
    if (id === "main" && event.detail > 1) return;   // a double click must not submit and skip the result
    if (event.detail === 1) $(id).blur();       // keeps Enter and Space free for the shortcuts below
    action();
  });
}

// Keyboard: Enter = submit or next, Space = play again.
document.addEventListener("keydown", event => {
  if ($("practice").hidden || event.repeat || event.target !== document.body) return;
  if (event.key === "Enter") Practice.main();
  else if (event.key === " ") Practice.play();
  else return;
  event.preventDefault();
});

applyTheme();
Home.build();

sound.load().then(() => { App.ready = true; }).catch(error => {
  console.error(error);
  App.error = location.protocol === "file:"
    ? "Sounds can't load when the file is opened directly. Run run.py instead."
    : "The piano sounds didn't load. Refresh the page.";
}).finally(() => Home.refresh());
