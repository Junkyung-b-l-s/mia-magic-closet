# Speech and illustration inventory

The app loads audio, recognition models and images from the same origin. Android serves those assets through its own WebView. Synthesis is a build-time activity, so a new checkout can run without either TTS model or its reference audio.

| Path | Contents |
| --- | --- |
| `public/mia` | 374 wardrobe lines in Kokoro's `af_heart` voice, 7,378 Qwen3-TTS adventure lines and one original award effect. |
| `public/sounds/phonics` | 46 isolated sounds cut from synthetic speech. [Cut list](../scripts/phonics-cuts.json) and [330 spelling entries](../src/adventure/phonics.json). |
| `src/adventure/timings.json` | 33,448 word starts in 7,293 teaching clips. One recording can serve multiple sentence variants. |
| `src/timings.json` | 908 word starts for 192 wardrobe prompts. |
| `public/outfits` and `public/places` | 20 dresses, 21 overlays and companions, and 6 backgrounds. |
| `public/tales` | 24 maps, backdrops and illustration sheets plus 302 word icons. |
| `docs/images` | Four browser captures using the illustrated character. The rescue fixture starts with 60 stars to exercise the shop. |

The media audit checks the path and bytes of each reviewed file. For each group it hashes the sorted relative paths in UTF-8, each followed by a zero byte and the 32-byte SHA-256 of the file. A digest identifies a snapshot. It cannot determine whose voice appears on a recording.

## Local recognition and alignment

* [Vosk small English 0.15](https://alphacephei.com/vosk/models) is repacked as a tar archive for [vosk-browser](https://github.com/ccoreilly/vosk-browser). Both use Apache-2.0. [Model notice](../public/models/NOTICE.txt) and [license](../public/models/LICENSE.txt).
* [Pronunciada 1.6.0](https://github.com/moglearn/pronunciada) supplies the optional English sound check. Its code is Apache-2.0. Zhu et al.'s [ZIPA small CRCTC 500k](https://huggingface.co/anyspeech/zipa-small-crctc-500k) is under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The packaged version uses Pronunciada's quantized model and graph optimizations, with lossless gzip compression. [Source, revisions and hashes](../public/sounds/CREDITS.txt), [upstream notice](../public/sounds/NOTICE.txt), [CMUdict](../public/sounds/CMUdict.txt) and [ONNX Runtime](../public/sounds/ORT.txt).
* [BlazeFace](https://github.com/tensorflow/tfjs-models/tree/master/blazeface) uses the TensorFlow.js CPU backend for local still-frame placement. [Model source](../public/vision/NOTICE.txt) and [Apache-2.0 license](../public/vision/LICENSE.txt).

## Optional speech production

**Wardrobe.** The [Kokoro-82M weights](https://huggingface.co/hexgrad/Kokoro-82M) use Apache-2.0. The [kokoro-onnx wrapper](https://github.com/thewh1teagle/kokoro-onnx) uses MIT. Start with Python 3.12 in an isolated environment, FFmpeg on the path and [the v1.0 model files](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) outside the repository.

```sh
python3 -m pip install kokoro-onnx==0.7.0 onnxruntime==1.32.0 numpy==2.5.5 lameenc==1.9.0
python3 scripts/render-closet.py "$KOKORO_MODEL_DIR"
node scripts/align-closet.mjs
```

The renderer reads `kokoro-v1.0.onnx` and `voices-v1.0.bin`. It renders at 0.94 speed with four short-line adjustments to reduce article errors. The alignment step scores the actual mastered files. To preview changes without overwriting the game, give the renderer `--dest` pointing to an empty directory and omit the alignment step.

**Adventure.** [Qwen3-TTS 12Hz 1.7B Base](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base) uses a synthetic speaker reference from [VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign). Both models use Apache-2.0. The production environment used a 6-bit MLX model on Apple silicon. The reference and intermediate WAV files are deliberately outside the release. To render a new voice, supply an authorized synthetic, mono 24 kHz take of `sample_text` in [narrate.py](../scripts/narrate.py). A new reference will produce a different performance.

[The synthesis script](../scripts/narrate.py) deduplicates identical lines. [Mastering](../scripts/master-voice.py) trims and normalizes a continuous take. [Decoding](../scripts/decode-islands.mjs) writes local evidence for [synchronization](../scripts/sync-dialogue.py). A second [forced alignment pass](../scripts/align-voice.mjs) can flag words that need a retake. Modified audio requires fresh listening checks, word timings and an explicit review of the asset fingerprints.

## Other assets

* [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) supplies the word icons under [MIT](../public/tales/words/LICENSE.txt).
* [Nunito](../public/notices/nunito-OFL.txt) and [Fraunces](../public/notices/fraunces-OFL.txt) use the SIL Open Font License 1.1. Vite includes dependency notices in `assets/dependency-licenses.md` at build time.
* The game uses generated fantasy illustrations and custom SVG elements. [Wardrobe art direction](art.md) lists the reference, new designs and packaged files. The prize cue is a short nonmusical effect generated with OpenAI Sound for this edition.
* [English examples](english-cases.json) are fixed text cases with historical GPTMock labels. They exercise the local rubric. No remote scoring service runs during a turn.

The licenses above describe the named components. They do not assign one license to the entire game.
