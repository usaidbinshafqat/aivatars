# Plan: speaking mode

**Status: not built. Anyone can pick this up, and an AI agent can build it from this page alone.** To say you are on it, open an issue called "Speaking mode". File and function names are as of version 0.1.0.

There are two parts, and the first is useful without the second:

1. **Talking without audio.** The mouth moves in a speech-like rhythm with small nods. For text-only agents and voices you cannot get the sound from.
2. **Talking to audio.** The mouth opens with the loudness of the voice and closes in the pauses. Works with any text to speech, because it only needs the sound.

Not in this plan: a mouth shape for each sound (real lip sync).

## What it looks like to use

```html
<ai-avatar src="yeti.json" state="speaking"></ai-avatar>          <!-- the talking pose, mouth moving -->
<ai-avatar src="yeti.json" state="working" speaking></ai-avatar>  <!-- keeps typing while it talks -->
```

```js
const stop = avatar.speakFrom(audio);  // an <audio> or <video>, a MediaStream, or any Web Audio node
stop();

avatar.level = 0.6;   // or bring your own loudness, 0 to 1, as often as you like
avatar.level = null;  // hand control back
```

What moves the mouth, first match wins: a number in `level`, then `speakFrom`, then the made-up rhythm if `speaking` is set or the state is `speaking`, then the state's own mouth.

## The one design decision that matters

**Talking is a layer on top of the current state, not only a state.** Agents talk while they work, hold a coffee or report an error. The `speaking` state is just a nice pose that switches the layer on.

It also cannot go through the normal pose blending. `setState` moves everything toward `this.goal` with a spring that takes `transition` seconds (0.8 by default), and a mouth has to open and close several times in that time. So the layer writes to the per-frame copy of the pose, `D` in `Avatar.update()`, and never touches `this.pose` or `this.goal`.

## What is already there

- `Face.update(p)` in `src/rig.js` already draws a mouth at any opening: `p.mo` is how open (0 to about 1), `p.mw` how wide, `p.mc` the smile.
- We tried `mo` at 0, 0.35 and 0.8 on all 15 samples, the 15 pack characters and two numbered ones. Every character that has a mouth stayed readable, including the screens and the fur.
- Pim the penguin has `mouth: false`. The beak is part of the body, so Pim has to talk by bobbing.
- Changing the opening rebuilds the mouth's geometry. That took 0.4 to 3.4 ms, averaged per character, on a cloud machine. Fine for one talker, not for doing it more often than needed. See step 1.4.

## Part 1: talking without audio

**1.1 The state.** Add to `STATES` in `src/states.js`:

```js
speaking: { label: 'Speaking', hands: { left: 'hip', right: { at: 'hold', offset: [0.04, 0.02, 0.05] } }, mouth: 'open', turn: [0, 4, 0], motion: 'sway' },
```

We drew this pose on the same 32 characters. No hand covers a mouth and nothing leaves the frame. Two that look fine at first and are not: `belly` hides the mouth on low faces such as Taco Deck, and `out` leaves the frame on wide bodies such as Luna. The open mouth is what still pictures and reduced motion show.

**1.2 The rhythm.** New file `src/speech.js`, plain functions with no DOM so they run in Node:

```js
// 0 to 1: about 4 syllables a second, uneven, with a pause between phrases
export function babble(t) {
  const gate = Math.min(1, Math.max(0, (Math.sin(t * 0.9) + Math.sin(t * 2.3 + 1) + 0.9) * 3));
  return gate * Math.abs(Math.sin(t * 13)) * (0.6 + 0.4 * Math.sin(t * 5.1 + 2));
}
```

The numbers are a starting point. Judge them by eye.

**1.3 The layer.** In `Avatar` (`src/avatar.js`) keep `this.speaking` (boolean), `this.level` (number or null) and `this.talk` (0 to 1, how much the layer is on). In `update()`, right after the loop over `this.moves` and before `this.zoom = D.zoom`, because the lines below it use `D`:

- Move `this.talk` toward 1 or 0 over about 0.15 seconds. Skip the whole layer when `still` is true.
- Take the loudness `l` from `level` or `babble(t)`, then blend by `talk`: `D.mo` toward `0.8 * l`, `D.mw` toward `1 - 0.2 * l`. Leave `D.mc` alone, so a sad character talks sadly.
- Add a small nod that follows a smoothed `l`: `D.hx` by up to 0.04. `D.hx` already tilts the whole body on characters without a separate head.
- If the character has no mouth (`!this.face?.line`), bob instead: `D.y` by up to 0.03 and `D.sq` by up to 0.03.
- Lying down (`this.st.lie`): move the mouth only.

**1.4 Keep it cheap.** Round `mo` and `mw` to steps of 0.05 inside the layer. `Face.update` already skips the rebuild when nothing changed. Also, `AvatarElement.draw()` calls `update()` several times per frame on slow devices, and each call would rebuild the mouth, so make only the last one do it.

**1.5 The element.** In `src/element.js` add `speaking` to `observedAttributes`, a matching property, and `level`. Apply both again in `build()`, since a new spec makes a new `Avatar`. With `paused` or `prefers-reduced-motion`, `level` must not wake the draw loop.

**1.6 Everywhere the shared states are listed.** `README.md` (it says 8 poses), `index.d.ts`, `LINES` in `site/page.js`, the lists in `scripts/posters.mjs` and `scripts/shot.mjs`, and `platforms/react/index.jsx` (`speaking` and `level` props). The prompt and `AGENTS.md` pick the state up from `npm run build`. Two side effects to put in the release note: `sheet()` gets one more picture, and a character that already has its own state called `speaking` will now be merged over the shared one.

**1.7 Native apps.** Add `avatarHost.setSpeaking(on)` and `avatarHost.setLevel(n)` to `platforms/player.src.html`, then a matching argument in the Swift, Kotlin and C# views.

## Part 2: talking to audio

**2.1 Loudness to mouth.** In `src/speech.js`, also free of the DOM:

- `loudness(samples)`: root mean square, turned into decibels, then -50 to -15 dB mapped to 0 to 1 and clamped. Below that is silence, so the mouth fully closes.
- `follow(now, target, dt)`: `now + (target - now) * (1 - Math.exp(-dt / tau))`, with `tau` 0.04 s when opening and 0.11 s when closing. Fast open and slower close is what stops it from chattering.

These are starting values too. Try a quiet voice and a loud one.

**2.2 `speakFrom(source)`** on the element. Make an `AnalyserNode` (`fftSize` 1024) and read it with `getFloatTimeDomainData` inside `draw()`. No timer of its own, so avatars that are off screen cost nothing. It returns a function that stops it.

| Source | Connect | Watch out |
| --- | --- | --- |
| `<audio>`, `<video>` | element → analyser, and element → `destination` | The sound now runs through Web Audio, so without the second connection the voice goes silent. An element can only be wrapped once, so keep its node in a `WeakMap`. When stopping, disconnect the analyser only. |
| `MediaStream` (WebRTC, realtime voice APIs) | stream → analyser only | Do not connect it to `destination`, or the voice plays twice. Chrome has given silence for remote streams unless the stream is also on an `<audio>` element. |
| Web Audio node | node → analyser only | Make the analyser from `node.context`. Nodes from different contexts cannot be joined. |

Share one `AudioContext` for the first two. Browsers start it suspended until the person taps or presses something, so call `resume()` in `speakFrom` and say in the README to call it from a tap. Do not reroute an `<audio>` element while the context is still suspended, because that would mute it.

**2.3 When there is no sound to read.** Fall back to part 1:

- The browser's own `speechSynthesis` gives pages no access to its audio. Set `speaking` on the utterance's `start` event, clear it on `end` and `error`.
- Audio from another domain without CORS headers reads as pure silence, with only a console warning. Document `crossorigin="anonymous"`.

**2.4 Native apps.** The voice usually plays outside the web view, so the page cannot hear it. The app measures loudness and calls `setLevel` about 30 times a second. On Apple platforms `AVAudioPlayer` has metering in decibels. On Android, `Visualizer` can measure playback but check which permission it asks for. An app that has the raw samples can measure them itself and avoid that.

## Done means

- [ ] `node scripts/test.mjs` covers: `babble` stays in 0 to 1 and does pause, silence gives exactly 0, `loudness` rises with volume, `follow` opens faster than it closes, and two updates of the same length give the same result as before when nobody is speaking.
- [ ] `node scripts/shot.mjs out.jpg 200 8 "*:speaking"` looks right on every sample. Set `CHROME` to your Chrome if it is not at `/usr/bin/google-chrome`.
- [ ] In a browser: talking over `working`, while holding an item, and while asleep. Pim bobs. Changing state mid-sentence does not freeze the mouth.
- [ ] In a browser with real audio: the voice is still audible once, the mouth shuts in the pauses, `stop()` leaves the audio playing, and calling `speakFrom` twice on the same element works.
- [ ] `prefers-reduced-motion` and `paused` stay still.
- [ ] README has a short "Make it talk" section, and the website's "Teach them to talk" part becomes a live demo with a play button.
- [ ] `npm run build && npm test` pass.

Ship part 1 as its own pull request. It is the smaller one, and part 2 only adds a better source for the same `level`.
