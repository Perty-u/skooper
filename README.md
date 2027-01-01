# Skooper

A groovebox. Loops, synths, samples, MIDI: a five-track loop maker that runs in the browser, for any MIDI keyboard. It uses the sounds, loop packs and sailboat of Skoop, a custom firmware for the M-VAVE FM-1.

**Play it: https://perty-u.github.io/skooper/**

Use Chrome or Edge on a computer or an Android phone. Plug the keyboard in by USB, open the page and allow MIDI. The first tap or key turns the sound on. Touch, a mouse and the computer's keys work too.

- Five tracks that share one clock, each with record, clear, mute, volume and its own voice or drum kit, or two stacked ones with a blend fader
- Attack and release for every voice but the drum kits. Each voice remembers what you set
- 45 sampled instruments and 3 sampled drum kits, recorded from real ones, in a Sampled list of their own. Each downloads once, when you pick it (0.2 to 3.7 MB), and then stays in the browser
- Records a sound with the microphone, trims it, finds its note and spreads it over the keys. The samples stay in the browser
- Chops a recorded beat, or a sound file, at every hit and puts the pieces on the keys and pads
- 43 loop packs, with effects set to suit each genre. 24 of them are 16 bars long and use sampled instruments; the others are 4 bars. They fill tracks 1 to 4 and leave track 5 for you
- Opens MIDI files (.mid) from your device and spreads the parts over tracks 1 to 4. They stay in the browser
- Chords from one key, and arpeggios that stay in time with the loop
- Scale steps: white keys, numbered 1 to 7, walk the chosen scale and black keys pick the chord type, as on Skoop's Chords page
- On a drum track, the keys show which drum they play
- On an M-VAVE SMK-37, the 16 pads play drums, and their second bank mutes and picks tracks and steps through the loops

## Files

- `docs/` is the site. `worklet.js` holds the looper, `app.js` the page, `boat.js` the boat scene, `midifile.js` the MIDI file reader, `mic.js` what finds the edges, note, loop and hits of a recorded sound, `engine.wasm` the sound engine and `data.json` the loop packs and voice names. There is no build step.
- **Revision number:** run `node tools/rev.js` once for every publish. It raises the `?v=` numbers in `index.html`, which the page shows as “Rev 5” in the footer, and the Perty Projects page on its card. Without it, browsers keep the old files for a while.
- `docs/samples/` holds the sampled voices, one file each, and `docs/samples.json` lists them. `tools/samples.py` makes both from the original recordings: it fetches them, trims, tunes, loops and levels them (needs ffmpeg and numpy). New voices go at the end of its lists, or saved songs point to the wrong ones.
- `tools/genre.js` lists the effects of every loop. After a change, run `levels.js` (keeps the volume the same) and `data.js`.
- `tools/arrange.js` holds the 16-bar loops as chords, melodies and drum fills. After a change, run `data.js`, `levels16.js` (balances the sampled tracks, needs ffmpeg) and `data.js` again. `tools/long.js` tests them.
- `tools/` holds the scripts that made `engine.wasm` and `data.json` from the browser version of Skoop (`patch.js`, `extract.js`, `data.js`; they expect that file in `/tmp/ref`), and the tests (`test.js`, `ui.js`, `steps.js`, `sizes.js` for phones, `desk.js` for computers, `env.js` for attack and release, `midi.js` for the MIDI button, `pads.js` for the SMK-37’s pads, `stack.js` for stacked voices, `sampled.js` for the sampled voices, `mic.js` for recording with the microphone, `touch.js` for several fingers at once, `jam.js` for effects, saved loops, the position strip, loop keys, the keyboard and the boat; run them from the repo root). `icon.js` draws the page icons and `share.png`, the picture for shared links, from the boat scene in `boat.js`. `loops.json` is the output of `extract.js`, which the tests and `data.js` read.

## License and credits

GPL-3.0-only, see `LICENSE`. Skoop is built on [SLOOP](https://github.com/isod89/sloop-fm1), [Skiff](https://github.com/illuminus5/skiff) and [CoralFlower](https://github.com/FicusFicusov/CoralFlower), which come from [Felucca](https://github.com/hugelton/Felucca) by Leo Kuroshita.

The sampled voices come from free recordings by Alexander Holm, Jeff Learman, Greg Sullivan, Versilian Studios, Karoryfer Samples and others. Sources and licenses: [CREDITS.txt](docs/samples/CREDITS.txt).
