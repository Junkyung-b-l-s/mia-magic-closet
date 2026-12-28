# From a live prototype to a local speech game

In the first design the conversation controlled a wardrobe. The React client used `useConversation` and `useConversationClientTool` from `@elevenlabs/react`. It could start a WebRTC session and expose four typed actions. The client kept ownership and the star balance in local game state.

| Client tool | Input | Rule retained in [wardrobe.ts](../src/wardrobe.ts) |
| --- | --- | --- |
| `give_star` | `word` | Award one star, with a short guard against double calls. |
| `get_wardrobe` | None | State what the player has, is wearing and can afford. |
| `unlock_item` | `item` | Check the balance and charge once. An already owned item can be worn again. |
| `wear_item` | `item` | Change the corresponding slot only when the item is owned. |

The original prototype source was inspected separately. This clean repository contains an [offline replay of the tool behavior](../tests/prototype.test.ts). Run `npm test -- tests/prototype.test.ts`. No recorded conversation or provider event log was available to show that the live session completed or called a tool.

## What the archive shows

The ten archived family APK versions from 1.0.0 through 1.7.0 contain a local recognizer and bundled speech. The source evidence does not place the switch to offline recognition at 1.3.1. In 1.7.0 the two wardrobe script files together had 374 keys. Counting all of them as ElevenLabs would overstate its role.

| Source in family 1.7.0 | Count | Basis |
| --- | ---: | --- |
| ElevenLabs Jessica | 287 | Original synthesis manifests and comparison against 19 retained synthesis files. Every clip had at least two matching 140 ms speech windows above a normalized correlation of 0.81. |
| Kokoro | 87 | The wardrobe expansion script and packaged outputs. |
| Qwen3-TTS | 7,378 | 7,293 teaching lines, 48 chapter openings and endings, and 37 short cues. |
| Additional assets | 47 | 46 sound segments and one success effect, counted separately from dialogue. |

These are counts of packaged files. They are not counts of API requests, distinct utterances, children or play sessions. The private sources stay outside Git. The [showcase audit](../scripts/audit-release.py) verifies the new package independently of that history.

## Why keep the microphone local?

A short pause used to split an answer. Low confidence could turn practice into repeated retries. The microphone now holds the floor through pauses and shows provisional words. The game accepts a clear short answer, offers a voluntary longer turn and gives the player a skip. Hearing a model, selecting a picture and recalling a sentence independently produce different records.

The original playtest note gave no citation for its restriction on sending a minor's voice to a live agent. Two provider rules now clarify the scope, checked December 28, 2026.

* [ElevenLabs Privacy Policy, section 10](https://elevenlabs.io/privacy-policy) expressly bars users from providing voice data from or about anyone under 18. This covers sending speech for live recognition as well as other voice processing.
* [Prohibited Use Policy, section 1](https://elevenlabs.io/use-policy) requires ElevenLabs assessment and written approval for experiences directed at people under 18. Parental consent and record keeping are separate obligations where applicable. The clause gives no explicit exception for narration made in advance from a script.

This edition uses local speech processing and independently rendered speech. No provider approval is claimed. The earlier decision to use a narrow grammar, keep a short replay buffer and avoid ongoing per-turn costs was a product choice.

## Data on the tablet

* **Record** starts a local turn. **My voice** replays the current take. The clear control, leaving the page or hiding the game clears the in-memory take. The local save keeps progress and practice history.
* **Camera** is optional. The still is processed locally, and saving a portrait across sessions requires a separate choice. Use **Camera > Remove my face** to clear it.
* **Create** composes a pattern on the device. This edition has no remote artwork endpoint. Its saved games, Android package ID and signing key are separate from the family release.
* The bundled screenshots use an illustrated character, preset game states and scripted interactions. No family save, portrait, microphone recording, support correspondence or access link is distributed.
