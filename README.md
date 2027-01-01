# MUM, Mash Up Maker by BeatSmith

Turns a video of someone rapping into an acapella you can play like a record. Load, trim, strip the beat, then ride it against a beat on another phone.

App: https://brentwalker.github.io/MUM/ (add it to the home screen)

## What it does

- Strips the beat once, saves the vocals piece by piece, and picks up where it left off if it is closed
- Tempo slider with 8, 16 and 50 percent ranges, fine steps, nudge, key lock
- Four cue points: hold to drag one to an empty slot, or hold and tap the arrows to shift it
- Reads the tempo and the key, with its Camelot number. With KEY off, the key on screen follows the tempo slider
- Master FX from VBM-16: LOW, MID and HIGH EQ, DRIVE and GLUE
- A grab handle under the video to change its size
- DELAY and DELAY 2X, in time with the BPM, while held
- VINYL (tap) and SLIP (hold): scratch the video with a thumb
- Sessions of several videos. Tap the title for the next one
- Big screen: sends just the video window, no sound, to a computer at https://brentwalker.github.io/MUM/screen/. VBM-16 can send to the same screen. It can be added to a home screen as its own app, Broadcast

## Files

- `index.html` the app, `deck.js` the turntable (key lock, varispeed, scratching), `strip.js` the vocal split, `sw.js` offline use
- `screen/index.html` the big screen page, `cast.js` the sending side (VBM-16 has a copy, keep them the same), `peerjs.min.js` is PeerJS 1.5.5 (MIT)
- `vocals128.onnx` is the UVR MDX-Net 1_9703 vocal model, set to 128 frame sections so it needs half the memory, by Ultimate Vocal Remover (Anjok07, aufr33): credit UVR
- `ort*` is ONNX Runtime Web 1.27 (MIT). `ort` runs on iPhones and iPads, `ort-gpu` is tried first on other devices that support WebGPU

## Sessions

The phone holds one session at a time. Saving makes a `.mum.zip` with `session.json`, the videos, and the stripped vocals as WAV files.

## Versions

The number lives in two places: `V` in `index.html` and `VERSION` in `sw.js`. Bump both. 0.1.0 is the first named version. The builds before it, numbered 0.1.1 to 0.5.2, were test builds.

Everything runs on the phone. Video only leaves it while the big screen is on: it goes phone to computer, and PeerJS's free service is used just to match the two.
