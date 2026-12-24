# MUM, Mash Up Maker by BeatSmith

Turns a video of someone rapping into an acapella you can play like a record. Load, trim, strip the beat, then ride it against a beat on another phone.

- `index.html` the app, `deck.js` the turntable (key lock and varispeed), `strip.js` the vocal split
- `vocals128.onnx` is the UVR MDX-Net 1_9703 vocal model, set to 128 frame sections so it needs half the memory, by Ultimate Vocal Remover (Anjok07, aufr33): credit UVR
- `ort*` is ONNX Runtime Web 1.27 (MIT). `ort` runs on iPhones and iPads, `ort-gpu` is tried first on other devices that support WebGPU

A session is a set of videos, each with its own trim, vocals, cues and tempo. The phone holds one session at a time. Saving makes a `.mum.zip` with `session.json`, the videos, and the stripped vocals as WAV files.

Everything runs on the phone. No video leaves it. The version number lives in two places: `V` in `index.html` and `VERSION` in `sw.js`. Bump both.
