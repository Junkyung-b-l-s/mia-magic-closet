// Synthetic curriculum traces. This never opens the game or reads any player's storage.
import { createServer } from "vite";
import assert from "node:assert/strict";

const server = await createServer({
  configFile: false,
  envDir: false,
  appType: "custom",
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
});
try {
  const [j, s, g] = await Promise.all(
    ["adventure/journey", "adventure/speech", "growth"].map((p) => server.ssrLoadModule("/src/" + p + ".ts")),
  );
  function travel(policy, start, rounds = 4) {
    let state = j.fresh(start - 1),
      stars = 0,
      measured = 0;
    const steps = [],
      hint = [],
      events = [];
    const profile = {
      word: () => 0,
      sentence: () => 2,
      target: (step) => step,
      model: (step) => step,
      retry: (step) => j.hintStep(step, 1),
      recovery: (step, i) => (i < 12 ? 0 : i < 24 ? 2 : step),
      noRecognition: (step, i) => (i % 2 === 0 ? j.hintStep(step, 1) : undefined),
    }[policy];
    for (let i = 0; i < 24 * rounds; i++) {
      const at = new Date(2026, 10, 1 + Math.floor(i / 24), 12, 0, (i % 24) * 8).getTime();
      if (i % 4 === 0) state = j.beginRound(state, Math.floor(i / 4) % 6);
      state = j.prepareTurn(state, "auto", at);
      const before = state.adaptation,
        r = j.roundOf(state),
        card = j.cardOf(r);
      const step = j.stageFor(state, card, "auto"),
        cue = j.recallFor(state, "auto");
      const retry = policy === "retry" || policy === "noRecognition";
      if (policy === "model" && cue) state = j.reveal(state);
      if (retry) state = j.unclearTurn(state);
      const depth = profile(step, i);
      const reply = depth === undefined ? undefined : s.matchLine(card, card.lines[depth]);
      const scored = j.award(state, step, reply, at, cue && !retry && policy !== "model");
      stars += scored.gain;
      state = j.advance(scored.game, "auto");
      if (i % 3 === 0) state = j.restoreGame(JSON.parse(JSON.stringify(state)));
      if (retry) assert.deepEqual(state.adaptation, before);
      if (state.adaptation.step !== before.step) events.push([i + 1, state.adaptation.step + 1]);
      if (state.journal.at(-1)?.first) measured++;
      assert.ok(Math.abs(before.step - state.adaptation.step) <= 1);
      steps.push(state.adaptation.step + 1);
      hint.push(step + 1);
    }
    const data = state.growth?.trials || [];
    assert.equal(data.length, measured);
    const seen = [...new Set(steps)];
    const mix = g.mix(data);
    const observed = {};
    for (const t of data) observed[t.source] = (observed[t.source] || 0) + 1;
    return {
      policy,
      scenes: steps.length,
      start,
      end: steps.at(-1),
      levelsSeen: seen,
      exampleRange: [Math.min(...hint), Math.max(...hint)],
      changes: events,
      measured,
      stars,
      observed,
      mix,
    };
  }
  const cases = [
    travel("target", 1),
    travel("word", 3),
    travel("sentence", 3),
    travel("model", 3),
    travel("retry", 3),
    travel("noRecognition", 5),
    travel("recovery", 3),
  ];
  const [ready, word, short, echo, retry, uncertain, recover] = cases;
  assert.deepEqual(ready.levelsSeen, [1, 2, 3, 4, 5]);
  assert.deepEqual(ready.mix, { total: 20, practice: 12, stretch: 5, review: 3 });
  assert.equal(word.end, 1);
  assert.equal(short.end, 3);
  assert.deepEqual(echo.levelsSeen, [3]);
  assert.equal(retry.measured + uncertain.measured, 0);
  assert.ok(recover.changes.some(([, level]) => level === 1) && recover.end > 1);
  process.stdout.write(JSON.stringify({ type: "simulated", cases }, null, 2) + "\n");
} finally {
  await server.close();
}
