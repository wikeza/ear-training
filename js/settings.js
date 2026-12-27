// The user's choices, kept in this browser.
const STORE = "claude-music-settings-v2";

function loadSettings() {
  const settings = structuredClone(DEFAULTS);
  try {
    const saved = JSON.parse(localStorage.getItem(STORE)) || {};
    const { categories = {}, ...simple } = saved;
    Object.assign(settings, simple);
    for (const id of Object.keys(settings.categories)) {
      Object.assign(settings.categories[id], categories[id]);
    }
  } catch { /* nothing saved, or unreadable: use the defaults */ }
  if (!CONFIG.ranges[settings.range]) settings.range = DEFAULTS.range;
  if (!["purple", "blue", "green", "yellow"].includes(settings.color)) settings.color = DEFAULTS.color;
  return settings;
}

function saveSettings() {
  try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* private window */ }
}

const settings = loadSettings();
