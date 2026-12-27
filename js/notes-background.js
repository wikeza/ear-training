/*
  רקע "תווים מרחפים" (וריאציה 3)
  שימוש: להוסיף בסוף ה-body:  <script src="notes-background.js"></script>
  הקובץ יוצר שכבת רקע קבועה מאחורי כל התוכן, בלי להשפיע על לחיצות.
*/
(function () {
  const CONFIG = {
    background: "#231a3a",   // סגול כהה
    noteColor: "#c9b8f0",    // לילך בהיר
    maxOpacity: 0.32,        // כמה בולטים התווים (0 עד 1). להנמיך = יותר עדין
    density: 60,             // רוחב בפיקסלים לכל תו. מספר גדול יותר = פחות תווים
    maxNotes: 24,
    minDuration: 19,         // שניות לעלייה מלמטה למעלה
    maxDuration: 33,
    fadeAway: 0.5            // share of the notes that fade away before they reach the top
  };

  const SHAPES = {
    quarter:
      '<svg viewBox="0 0 24 40"><ellipse cx="8" cy="33" rx="6.5" ry="4.6" transform="rotate(-20 8 33)"/><rect x="13.3" y="5" width="1.6" height="27"/></svg>',
    eighth:
      '<svg viewBox="0 0 24 40"><ellipse cx="8" cy="33" rx="6.5" ry="4.6" transform="rotate(-20 8 33)"/><rect x="13.3" y="5" width="1.6" height="27"/><path d="M14.9 5c1 6 8 8 6 16 1-7-4-9-6-11z"/></svg>',
    beamed:
      '<svg viewBox="0 0 40 40"><ellipse cx="8" cy="33" rx="6.5" ry="4.6" transform="rotate(-20 8 33)"/><ellipse cx="30" cy="29" rx="6.5" ry="4.6" transform="rotate(-20 30 29)"/><rect x="13.3" y="7" width="1.6" height="25"/><rect x="35.3" y="3" width="1.6" height="25"/><polygon points="13.3,7 36.9,3 36.9,7.5 13.3,11.5"/></svg>'
  };
  const SHAPE_KEYS = ["quarter", "quarter", "eighth", "eighth", "beamed"];

  const style = document.createElement("style");
  style.textContent = `
    #notes-bg{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden;background:${CONFIG.background}}
    #notes-bg .nb-note{position:absolute;bottom:0;color:${CONFIG.noteColor};opacity:0;animation:nb-rise linear infinite}
    #notes-bg .nb-sway{animation:nb-sway ease-in-out infinite alternate}
    #notes-bg svg{display:block;width:100%;height:auto;fill:currentColor}
    @keyframes nb-rise{
      0%{transform:translateY(15vh);opacity:0}
      20%{opacity:${CONFIG.maxOpacity}}
      70%{opacity:${CONFIG.maxOpacity}}
      100%{transform:translateY(-110vh);opacity:0}
    }
    @keyframes nb-fade-middle{
      0%{transform:translateY(15vh);opacity:0}
      20%,40%{opacity:${CONFIG.maxOpacity}}
      62%{opacity:0}
      100%{transform:translateY(-110vh);opacity:0}
    }
    @keyframes nb-fade-upper{
      0%{transform:translateY(15vh);opacity:0}
      20%,52%{opacity:${CONFIG.maxOpacity}}
      76%{opacity:0}
      100%{transform:translateY(-110vh);opacity:0}
    }
    @keyframes nb-sway{from{transform:translateX(-10px) rotate(-6deg)}to{transform:translateX(10px) rotate(6deg)}}
    @media (prefers-reduced-motion: reduce){
      #notes-bg .nb-note,#notes-bg .nb-sway{animation:none}
      #notes-bg .nb-note{opacity:${CONFIG.maxOpacity * 0.6}}
    }
  `;
  document.head.appendChild(style);

  const layer = document.createElement("div");
  layer.id = "notes-bg";
  layer.setAttribute("aria-hidden", "true");
  document.body.prepend(layer);

  const rand = (a, b) => a + Math.random() * (b - a);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function build() {
    layer.innerHTML = "";
    const count = Math.min(CONFIG.maxNotes, Math.max(6, Math.round(window.innerWidth / CONFIG.density)));
    for (let i = 0; i < count; i++) {
      const key = SHAPE_KEYS[Math.floor(Math.random() * SHAPE_KEYS.length)];
      const size = key === "beamed" ? rand(30, 46) : rand(18, 32);
      const duration = rand(CONFIG.minDuration, CONFIG.maxDuration);

      const note = document.createElement("div");
      note.className = "nb-note";
      note.style.left = ((i + rand(0.1, 0.9)) / count) * 100 + "%";
      note.style.width = size + "px";
      if (reduced) {
        note.style.bottom = rand(5, 90) + "%";
      } else {
        note.style.animationDuration = duration + "s";
        if (Math.random() < CONFIG.fadeAway) {
          note.style.animationName = Math.random() < 0.5 ? "nb-fade-middle" : "nb-fade-upper";
        }
        note.style.animationDelay = -rand(0, duration) + "s"; // כבר במסך כשהדף נטען
      }

      const sway = document.createElement("div");
      sway.className = "nb-sway";
      sway.style.animationDuration = rand(3, 6) + "s";
      sway.innerHTML = SHAPES[key];

      note.appendChild(sway);
      layer.appendChild(note);
    }
  }

  build();
  let t, width = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === width) return;   // a phone changes only the height while scrolling
    width = window.innerWidth;
    clearTimeout(t);
    t = setTimeout(build, 300);
  });
})();
