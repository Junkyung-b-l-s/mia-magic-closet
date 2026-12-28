# What was tested

The portfolio edition was checked on December 28, 2026. These are engineering results on a Mac and an emulator. No child recordings were collected. There is no measured child recognition rate, pronunciation assessment against human raters or longitudinal learning study.

## Does a short answer get through?

All the audio in this table is synthetic. The recognizer received a set of expected choices for each scene. That constraint is important when interpreting a high match rate.

| Inputs | Result | What the result means |
| --- | ---: | --- |
| 42 wardrobe choices at five lengths | 210 / 210 | Vosk returned the normalized script, correct choice and correct answer form for all bundled examples in this set. |
| Adventure teaching clips | 7,271 / 7,293 | The matcher selected the intended card on the first decode. 22 missed. |
| Same adventure clips | 7,230 / 7,293 | Both the card and the answer form matched. |
| Same adventure clips | 7,231 / 7,293 | The normalized transcript matched the script exactly. |
| Two other voices, 72 prompts each | 143 / 144 | Correct choice accepted. 142 received sentence credit. |
| 72 negative or unrelated alternatives to those prompts | 0 / 72 | No distractor was accepted. |
| Separate negative and unrelated set from the first island | 0 / 84 | No distractor was accepted. |

**Two different misses.** Samantha read “Draw a house” as a synthetic microphone input. The decoder returned “draw house.” The game kept the choice and withheld full sentence credit. For “Pull the rope” it returned “pull the road” and requested another try. A separate touch action or **Next** remains available.

A correct transcript and a correct form can diverge. Confidence on individual words affects form credit. The matcher can also accept a familiar short variant. The [first-pass report](decoder-results.json) lists the 22 missed targets by script and transcript.

| Prompt level | Target selected | Correct form | Exact text |
| --- | ---: | ---: | ---: |
| 1 | 429 / 429 | 429 | 427 |
| 2 | 1,711 / 1,716 | 1,707 | 1,707 |
| 3 | 1,710 / 1,716 | 1,698 | 1,700 |
| 4 | 1,710 / 1,716 | 1,698 | 1,698 |
| 5 | 1,711 / 1,716 | 1,698 | 1,699 |

## Reproduce the checks

Use Node.js 24, npm, Git, Python 3.9+ and FFmpeg. The full speech suite uses macOS voices Samantha and Daniel. Microphone inputs are generated or scripted. Test browser profiles are isolated from normal play.

```sh
npm ci
npm test
npm run audit:release
npm run build
npx playwright install chromium
npm run test:browser
```

The audited run had 148 unit tests. Chromium passed 94 tests in the default run. The one optional case also passed when run separately with the following command.

```sh
work=$(mktemp -d)
mkdir -p "$work/voices"
MIA_NEW_VOICES="$work/voices" npm run test:browser -- tests/adventure-voice.pw.ts -g "Unseen voices"
MIA_RESULTS="$work/closet.json" npm run test:browser -- tests/stages.pw.ts
```

The standard adventure decoder test checks the original 180 clips. The larger check below feeds **every** one of the 7,293 lesson clips into Vosk. It does not count the greetings, endings or short cues as test inputs. Use a new temporary directory to avoid cached decoder evidence.

```sh
work=$(mktemp -d)
node scripts/decode-islands.mjs "$work/readings"
python3 scripts/report-decoder.py "$work/readings" > "$work/results.json"
python3 scripts/sync-dialogue.py "$work/readings" --scan --report "$work/alignment.json"
node scripts/check-worlds.mjs
node scripts/check-growth.mjs
```

The simulated content walk covered 24 chapters, 96 scenes, 429 cards, 330 target words and 5,148 distinct sentences at levels 3 through 5. The simulation replays a fixed route with model answers, so it cannot predict a particular player's experience.

**Caption timing.** The fresh timing pass found 7,226 complete alignments at the default speed. Alternate pitch checks located another 29 and forced phoneme alignment located 38. All 33,448 word starts were accounted for. These extra passes do not contribute to the recognition results above. Timing estimates can move between runs. Six starts across five clips were [reviewed by ear and pinned to the audio hashes](../scripts/reviewed-onsets.json).

## Android

Use Bash, JDK 17, Android SDK Platform 36, Build Tools 36.0.0, OpenSSL, `zip` and `shasum`. Set `JAVA_HOME` and `ANDROID_HOME` to the installed locations. From the checkout run the following.

```sh
npm run apk
```

The build creates `releases/Mia-Showcase-1.7.0-showcase.1.apk` and a SHA-256 file locally. Android signing keys stay under `$HOME/.android/mia-showcase` unless `SHOWCASE_SIGNING_DIR` points elsewhere. Use the same key when upgrading this separate app. No family signing material is needed.

The resulting app ID is `kr.jk.miacloset.showcase`. The package targets Android 36 with a minimum API of 26. Its [manifest](../android/AndroidManifest.xml) omits Internet access. Signing and alignment checks passed. All 8,193 files under `public` matched their packaged bytes. An API 35 tablet emulator at 2560 by 1600 started in airplane mode with Wi-Fi off. The test picked the blue dress, opened Lava Castle, chose water and advanced. After a forced stop and relaunch, **Continue** showed one of four steps complete and one star. No microphone or camera permission was needed for that path.

The emulator run establishes offline installation, navigation and persistence. A physical tablet microphone, live household noise and actual learner pronunciation remain untested in this edition.
