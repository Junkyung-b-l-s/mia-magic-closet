# Mia’s Magic Closet

An English speaking game for a Korean-speaking family. The player can dress Mia, choose a path through a story and rescue a stranded friend by saying what to do next.

The hardest decision was when to let a player move on. A recognizer can miss an article or mistake *rope* for *road*. Repeating the entire sentence after each miss made the game stall. A clear “Blue!” now changes the dress. “I want blue” is an optional second turn worth one more star. A tap can keep the story moving without counting as spoken English.

![A rescue turn where the player can say “Turn the key!” or choose a tool on screen.](docs/images/rescue-cave-2.webp)

## Try a turn

Use Node.js 24 and npm. The checkout includes the speech models and prerecorded audio. No API keys or cloud account are needed.

```sh
npm ci
npm run dev
```

1. Open [the closet](http://127.0.0.1:5196/). Pick **Blue** or choose **Record**, grant microphone permission and say “Blue.” Try **My voice** to hear the take. **Next** is always available.
2. Choose **Adventure**, then **Rescue** and **Play**. Tap the opening line. Say a visible tool or choose one by touch. Use **Phonics** to hear a word in parts and **Easier** to shorten the prompt.
3. Try [the adventure map](http://127.0.0.1:5196/?adventure) directly. The four regions contain 24 chapters. The 6 rescue chapters each offer four decisions with three possible tools. Stars buy help as well as outfits.

| Pick a color | Choose a rescue |
| --- | --- |
| ![The two dress choices and the microphone controls](docs/images/closet.webp) | ![The six chapters in Rescue Valley](docs/images/rescue-map.webp) |

## What used ElevenLabs

| Stage | Implementation | Evidence |
| --- | --- | --- |
| Web prototype | ElevenAgents with the React SDK and a WebRTC session path. Four client tools read the closet, award a star, unlock an item and equip it. | Archived source establishes the integration. [Offline replay](tests/prototype.test.ts) exercises the original operations. A successful live conversation was never verified. |
| Family Android 1.7.0 | **287** prerecorded ElevenLabs lines using Jessica, **87** more wardrobe lines using Kokoro and **7,378** adventure lines using Qwen3-TTS. Vosk handled speech locally. | [How the files were counted](docs/playtest.md). The earliest archived Android package, 1.0.0, already used local recognition. |
| This portfolio edition | **374** wardrobe lines rendered locally with Kokoro and **7,378** adventure lines rendered with Qwen3-TTS. **Zero** ElevenLabs recordings, agent sessions or API requests. | [Asset fingerprints](docs/asset-manifest.json) and `npm run audit:release`. |

Moving recognition onto the tablet let the game wait through pauses, give immediate feedback on a small set of expected answers and replay a turn without uploading speech. Playing the packaged game consumes no ElevenLabs credits. Its trade-off is a larger download and a vocabulary constrained by each scene. The original provider recordings and private deployment history stay out of this edition. See the [voice and privacy decisions](docs/playtest.md) and the [adult-only agent feasibility note](docs/adult-agent.md).

## How a turn works

| Decision | Implementation |
| --- | --- |
| When has the speaker finished? | [Microphone](src/mic.ts) and [turn state](src/turn.ts) track voice activity, pauses, partial text and cancellation. A late result cannot claim a turn after **Next**. |
| Which action did the player choose? | [Vosk](src/localVoice.ts) decodes a scene-specific grammar. [Speech matching](src/adventure/speech.ts) checks competing options and negation. [Second attempts](src/adventure/secondChance.ts) allow selected near sounds. |
| Did the player form a sentence? | [Growth history](src/growth.ts) distinguishes picture recall, filling a gap, hearing a model and requesting help. [Five lengths](src/levels.ts) range from “Blue!” to “Can I wear the blue dress to the party?” |
| What should happen next? | [Journey](src/adventure/journey.ts) records the choice and reward. [Auto-advance](src/adventure/useFlow.ts) follows a successful live turn. The [sound check](src/soundWorker.ts) is separate from winning. |

**Measurement boundary.** The checks cover scripted inputs, synthesized speech, UI behavior and offline packaging. Real child speech recognition accuracy, pronunciation validity and learning gains were not measured. [Evaluation and reproduction](docs/verification.md) lists misses as well as successes.

## What changed across releases

The private download service recorded **11 deployments** on December 26 and 27, 2026. The archive contains **10 distinct signed APK versions**. A deployment record does not establish a distinct release or an installation.

| Family release | Problem and change |
| --- | --- |
| 1.0.0 | Pauses ended turns too soon. Added local recognition with partial results, a patient listening window and touch controls. |
| 1.1.0 and 1.1.1 | Added replay, a more visible star reward and an optional portrait. Fixed portrait persistence and removal across restarts. |
| 1.2.0 | Added automatic length adjustment and comparison with the example voice. |
| [1.3.0](docs/android-1.3.0.md) and [1.3.1](docs/android-1.3.1.md) | Made the speaking controls familiar, added five lengths and kept long prompts from pushing the controls out of reach. |
| [1.4.0](docs/android-1.4.0.md) | Collecting every outfit exhausted the main goal. Six linked adventures gave the same words consequences in a story. |
| 1.5.0 | Separated independent recall from imitation. Pictures, gaps and modeled answers provide different levels of help. |
| [1.6.0](docs/android-1.6.0.md) | Added new locations, alternative sentences and a reason to spend stars on saved designs. |
| [1.7.0](docs/qa-rescue.md) | Added six rescues, twelve power-ups, phonics, smoother narration and automatic advancement after a good attempt. |

## Verify or package

```sh
npm test
npm run audit:release
npm run build
npx playwright install chromium
npm run test:browser
```

The release audit needs Python 3.9+ and Git. Some speech tests use macOS system voices and FFmpeg. [Test instructions](docs/verification.md) include the optional voice comparison. [Android packaging](docs/verification.md#android) uses JDK 17, Android SDK 36 and `npm run apk`. It creates a separate local showcase app without Internet permission. No installable package, signing credentials or private update link is tracked here.

## Models and artwork

| Component | Role and license |
| --- | --- |
| [Vosk small US English 0.15](https://alphacephei.com/vosk/models) and [vosk-browser](https://github.com/ccoreilly/vosk-browser) | On-device recognition, Apache-2.0. |
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) and [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) | Offline wardrobe synthesis, Apache-2.0 weights and MIT wrapper. |
| [Qwen3-TTS Base](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base) and [VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) | Offline adventure narration and synthetic reference, Apache-2.0. |
| [Pronunciada](https://github.com/moglearn/pronunciada) and [ZIPA](https://huggingface.co/anyspeech/zipa-small-crctc-500k) | Optional sound alignment, Apache-2.0 code and a modified CC BY 4.0 acoustic model. |
| [BlazeFace](https://github.com/tensorflow/tfjs-models/tree/master/blazeface) | Optional on-device face placement, Apache-2.0. |

[Asset notes and notices](docs/assets.md) cover the phonics cuts, dictionary, runtime, fonts and illustrations. [Art direction](docs/art.md) documents eight original gowns and the observatory courtyard created for this edition.
