# Could an adult use ElevenAgents for coaching?

**Feasibility assessment only.** No agent or server is connected in this edition. The current parent report is computed on the device.

An adult might want to ask, “What can I practice after a one-word answer?” A separate adult-facing guide could offer a general exercise. The device could put that exercise next to its local report. Sending the report to a hosted model would carry substantially more information than this task needs.

## Proposed first test

| Boundary | Choice |
| --- | --- |
| Access | A separate adult-authenticated experience with an AI disclosure before the session. No microphone or camera. |
| Agent input | A short menu of fixed general questions written by adults. Use synthetic examples only. No free-form input, learner-specific parameters or analytics. |
| Local state | Keep names, recordings, transcripts, portraits, scores, timestamps, word history and the entire progress report on the tablet. Give the guide no read or write access to the game. |
| Session | Server-side credentials and a short-lived authenticated session. Text-only agent, explicit retention configuration, no webhooks or training exports. |
| Failure | Keep the existing offline report accessible when the service is unavailable. A suggestion cannot spend stars, grade an answer or alter difficulty. |

Before any product integration, confirm the intended scope with the provider. Putting an adult control inside a child-directed product does not by itself resolve the [written review requirement](https://elevenlabs.io/use-policy). The [privacy policy, section 10](https://elevenlabs.io/privacy-policy) also covers data about minors.

**Engineering estimate.** Allow half to one engineer-day for a synthetic text demonstration. A separately authenticated pilot with a server, disclosure, input restrictions, retention checks and failure tests would take roughly three to five engineer-days, assuming an existing adult sign-in system. Provider review and procurement time are excluded.

[Chat mode](https://elevenlabs.io/docs/eleven-agents/guides/chat-mode) / [Authentication](https://elevenlabs.io/docs/eleven-agents/customization/authentication) / [Retention](https://elevenlabs.io/docs/eleven-agents/customization/privacy/retention) / [Agent terms, section 3.5](https://elevenlabs.io/agents-terms)
