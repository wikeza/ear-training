# Ear Training

## How to run

In PyCharm: right-click `run.py`, then Run. The browser opens by itself.

Or in a terminal, inside the `music` folder:

    python -m http.server

then open `http://localhost:8000`.

Don't open `index.html` directly: the sounds won't load.

## Answering

Search on your piano or on the screen for as long as you like. Only the last notes count
(one in "Note against C", four or five in the tunes, two in the others). Then press Submit.
Keyboard: Enter = submit or next, Space = play again.

What you miss is kept only in this browser. Skipped questions don't count.
The microphone sound stays on this computer; nothing is recorded or sent.

## Where to change things

- Exercises, intervals, range, speed, note names: on the site's first screen. Choices are kept in the browser.
- Volume, note length, pauses, the tune rhythms, rolled chord speed, first-time defaults: `js/config.js`.
- How strongly "Your weak spots" pushes: `weakSpots...` in `js/config.js`.
- Background colour: the four circles at the top of the site.
- Floating notes in the background (how many, how visible, how fast, how many fade away): `js/notes-background.js`.

## Progress

1. Sounds and on-screen piano: done
2. The five exercises: done
3. Free search with Submit, and the microphone: ready to test
4. What you miss and what you hear well: ready to test
5. "Your weak spots", an add-on to the chosen exercises: ready to test

Credits for the sounds and font: `CREDITS.md`
