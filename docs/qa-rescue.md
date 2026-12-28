# 1.7.0 | Rescue Valley

Each chapter has four problems. The player sees three tools for each one. Saying a plausible choice can change the route. One clear word can resolve the scene even when the model sentence is longer.

![A balloon needs a patch. The game offers three tools and a spoken example.](images/rescue-balloon-0.webp)

| Chapter | First task |
| --- | --- |
| Lava Castle | Cool the lava below the king. |
| Storm Bay | Spot the danger near the puppy. |
| Ice Tower | Warm the kitten. |
| Bunny in the Sky | Patch the balloon. |
| Moonlit Maze | Find a path to the unicorn. |
| Moon Express | Signal the train before it reaches a broken track. |

## How to check a rescue

1. Select **Adventure > Rescue > Play**. Touch a tool and advance. Check that the scenery changes and no spoken success is credited.
2. Say the name of one of the three tools. Check the action and the single reward. Wait for the automatic transition. Replaying an answer must not produce another reward.
3. Tap **Phonics**. Listen to the ordered sounds followed by the word. The clock pauses, and the microphone should stay off.
4. Pause, return to the map and reopen the same chapter. Check completed actions. Let a timer expire and check that the earlier work remains.
5. Open **Shop**. The 12 items include a time crystal, an easier prompt, another sentence, a shield and a replay aid. A purchase and its star debit must survive a reload together.
6. Finish by voice and inspect the hatchling. Finish a different run using taps only. The second run must not be recorded as independent speaking.

## Reproducible checks

* [Game rules](../src/adventure/rescue.test.ts) exercise all 72 choices, inventory constraints, save migration and hatchling state.
* [Browser tests](../tests/rescue.pw.ts) cover six sets of scenery, purchases, speech, rewards and resuming a round.
* [Spoken feedback](../tests/friend.pw.ts) covers a short accepted answer, phonics playback and automatic progression. [The transition code](../src/adventure/useFlow.ts) stops a pending move when the page is hidden.

See the [evaluation notes](verification.md) for the distinction between text inputs, scripted microphone events and decoded audio.
