<p align="center"><a href="https://usaid.sh/aivatars"><img src="docs/banner.jpg" alt="Aivatars: a line of 3D characters, including a red panda, a robot, a dragon and a yeti"></a></p>

<p align="center"><b><a href="https://usaid.sh/aivatars">Play with it</a></b> &nbsp;·&nbsp; <a href="#quick-start">Quick start</a> &nbsp;·&nbsp; <a href="#let-any-ai-make-one">Make one</a> &nbsp;·&nbsp; <a href="#theme-packs">Theme packs</a> &nbsp;·&nbsp; <a href="AGENTS.md">For agents</a></p>

Give your agent a body. A character is one small JSON file, and any strong model can write it. Aivatars turns that file into a lit, animated 3D character that waves, thinks, works, naps and holds things, right on the device. No image generator, no model files, no calls to an AI while it runs.

<p align="center"><img src="docs/poses.webp" alt="Four characters moving through their poses"></p>

## Quick start

It is not on npm yet, so install a tagged release from GitHub:

```sh
npm install github:usaidbinshafqat/aivatars#v0.1.0
# or follow 0.1.x updates:
npm install github:usaidbinshafqat/aivatars#semver:^0.1.0
```

```html
<script type="module">import 'aivatars'</script>

<ai-avatar src="/dragon.json" state="thinking"></ai-avatar>
<ai-avatar seed="8675309"></ai-avatar>
```

Your agent only has to set one word:

```js
document.querySelector('ai-avatar').state = 'working';
```

No bundler? Download `aivatars.js` (or `player.html` for native views) from [Releases](https://github.com/usaidbinshafqat/aivatars/releases), or run `npm run build` and use `dist/aivatars.js`.

## What is in the box

**15 characters**, each with a move of its own. They live in [`characters/`](characters).

<img src="docs/cast.jpg" alt="The 15 sample characters">

**9 poses on every character:** `ready` `idle` `thinking` `working` `needsYou` `done` `error` `sleeping` `listening`. A character can add its own, and the movement between them is automatic: any pose blends into any other in 0.8 seconds. Set `transition="1.5"` for slower, `"0.3"` for snappier or `"0"` for none.

**31 materials**, all worked out by the renderer, so there are no texture files.

<img src="docs/materials.jpg" alt="31 materials, from vinyl and fur to magma and pearl">

**A billion more.** Every number from 1 to 1,000,000,000 is a different character, and the same number always gives you the same one. Good for giving each user their own.

```js
import { fromSeed } from 'aivatars';
const spec = fromSeed(user.id);
```

## Give it something to hold

```html
<ai-avatar src="/dragon.json" hold="chai"></ai-avatar>
```

<img src="docs/hold.jpg" alt="Characters holding chai, a tablet, a camera, a guitar and an umbrella">

40 things are ready made, and each one fits any character. It uses the free hand, or both for big things, and keeps hold of it from pose to pose. A pose that needs that hand for something else, such as typing, wins. `npx github:usaidbinshafqat/aivatars items` lists them, and everyday words work too, so `hold="cup of tea"` finds the chai.

For anything else, have a model make it:

```js
import { buildItemPrompt, readItem } from 'aivatars';

const { ok, item, errors } = readItem(await yourModel(buildItemPrompt('a snow globe')));
if (ok) document.querySelector('ai-avatar').hold = item;
```

It can also live in the character file, as `"hold": "chai"` or `"hold": { ...item }`. That is the way to do it in the iOS, Android and Windows views.

## Let any AI make one

The easy way: open [the website](https://usaid.sh/aivatars#make), copy the prompt into Claude, ChatGPT, Gemini or whatever you use, and paste the answer back.

In code, with any model:

```js
import { buildPrompt, readJSON, validate } from 'aivatars';

const spec = readJSON(await yourModel(buildPrompt('a nervous toaster')));
const { ok, errors } = validate(spec); // plain sentences you can send straight back to the model
```

From a terminal:

```sh
npx github:usaidbinshafqat/aivatars prompt "a nervous toaster"
npx github:usaidbinshafqat/aivatars validate toaster.json
```

The whole format is in [AGENTS.md](AGENTS.md), written so a coding agent can pick it up and go.

## Theme packs

One theme in, a matching crew out. They share a palette, materials, a face style and one group pose.

<img src="docs/yellow-plastic-figurines.jpg" alt="Yellow Plastic Figurines: an astronaut, pirate, chef, knight and disco dancer">
<img src="docs/neon-night-market.jpg" alt="Neon Night Market: a bao, ramen bowl, bubble tea, chili and taco">
<img src="docs/retro-desk.jpg" alt="Retro Desk: a television, lamp, phone, trackball and cactus">

```js
import { createPack } from 'aivatars';

const pack = await createPack('retro desk setup', { count: 5, ask: (prompt) => yourModel(prompt) });
pack.characters; // ordinary characters, plus the pose and prop they share
```

`createPack` plans the look, has your model write each character, checks every answer and sends mistakes back to be fixed. From a terminal, `ask` is any command that reads a prompt and prints the answer:

```sh
npx github:usaidbinshafqat/aivatars pack "retro desk setup" --count 5 --ask "claude -p"
```

Working in a chat window instead? `buildCrewPrompt(theme)` puts the whole job in one prompt, and `readCrew(answer)` reads what comes back. Show one member of a pack with `<ai-avatar src="retro-desk.json#tubey">`.

## Where it runs

| Surface | Use | Status |
| --- | --- | --- |
| Web | `<ai-avatar>` | Tested in Chrome at phone and desktop sizes |
| React | `AiAvatar` from `aivatars/react` | Builds, not tried in an app yet |
| iOS, macOS | [`AvatarView.swift`](platforms/apple/AvatarView.swift) with `dist/player.html` | Written, never compiled |
| Android | [`AvatarView.kt`](platforms/android/AvatarView.kt) with `dist/player.html` | Written, never compiled |
| Windows | [`AvatarView.cs`](platforms/windows/AvatarView.cs) with `dist/player.html` | Written, never compiled |
| No GPU, email, watch, firmware | `avatar.sheet()` or `avatar.snapshot()` for transparent PNGs | Works in the browser |

The native views are thin wrappers around `player.html`, one file that works offline. If you have a device and an hour, trying one of these is the most useful thing you can do here.

## Eye tracking

Aivatars gives you the gaze controls without attaching any window or input listeners, so your app decides how to track the cursor, touch, or text caret on each platform.

Coordinates are normalized to `[-1, 1]` (`x`: viewer's left to right, `y`: down to up). Eyes track quickly and the head follows gently (set `head: 0` for eyes only). Pass `null` to glide back to the state's own gaze; sleeping characters stay asleep.

```js
import { gazeFromPoint, gazeFromTyping } from 'aivatars';

// Cursor tracking
window.addEventListener('pointermove', (e) => {
  avatar.look(gazeFromPoint(e, avatar.getBoundingClientRect()));
});
window.addEventListener('pointerleave', () => avatar.look(null));

// Typing tracking (progress 0..1 across the field, or 2D caret point with mode: 'typing')
input.addEventListener('input', () => {
  avatar.lookTyping(Math.min(1, (input.selectionStart ?? input.value.length) / 40));
});
input.addEventListener('blur', () => avatar.look(null));
```

- **HTML**: `<ai-avatar gaze="0.5,-0.3">` or `<ai-avatar gaze="typing:0.6">`
- **React**: `<AiAvatar spec={dragon} gaze={gaze} />` (pass `[x, y]`, `gazeFromPoint(...)`, `gazeFromTyping(p)`, or `null`)
- **iOS / macOS**: `AvatarView(spec: json, gaze: .cursor(x: x, y: y))` or `.typing(progress)` / `.typing(x: x, y: y)` / `nil`
- **Android**: `AvatarView(spec = json, gaze = AvatarGaze.cursor(x, y))` or `AvatarGaze.typing(progress)` / `null`
- **Windows**: `await avatar.LookAsync(x, y)`, `await avatar.LookTypingAsync(progress)`, `await avatar.ClearLookAsync()`

## The element

| | |
| --- | --- |
| Attributes | `src`, `seed`, `state`, `hold`, `gaze`, `transition` (seconds), `paused`, `quality` (0.3 to 1) |
| Properties | `spec`, `state`, `states`, `hold` (a name or an item), `gaze` |
| Methods | `load(spec)`, `look(x, y, opts?)`, `lookTyping(progress, opts?)`, `snapshot()`, `sheet()`, `turn(radians)` |
| Events | `ready`, `invalid` |

All avatars on a page share one WebGL context, only the visible ones draw, and `prefers-reduced-motion` gives still poses.

## Good to know

- Speed has only been measured without a graphics card, so there are no honest frame rates to quote yet.
- The prompt was tried on Claude Opus, Sonnet and Haiku. Opus and Sonnet did well every time. Haiku's files were valid, but some of its characters were hard to recognise. Other models have not been tried, and reports are welcome.
- It is version 0.1, so the format may still change.

## Up for grabs

**Speaking mode.** They cannot talk yet. [docs/speaking.md](docs/speaking.md) is a full plan for a mouth that moves on its own and one that follows any voice, written so you can hand it to an AI agent.

## Build it

```sh
npm install      # also builds dist/ and the website's engine
npm test
npx serve site   # the website
node scripts/host.mjs ../my-site/public/aivatars /aivatars   # put it inside another site
```

The samples are written in `scripts/author.mjs`. `npm run posters` and `npm run pictures` redraw the images and need Chrome. Found a bug or made a character you love? [CONTRIBUTING.md](CONTRIBUTING.md) has the short version.

[MIT licensed](LICENSE).
