// Fixed difficulty, in-order play, no user data. Print the distribution behind the release notes.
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
  const [j, s, w, levels, words] = await Promise.all(
    ["adventure/journey", "adventure/speech", "adventure/world", "levels", "words"].map((name) =>
      server.ssrLoadModule("/src/" + name + ".ts"),
    ),
  );
  const sentences = new Set(),
    phrases = new Set(),
    targets = new Set(),
    recent = [],
    trips = [];
  let actions = 0,
    checks = 0,
    turns = 0,
    repeats = 0,
    linkedReuses = 0;
  for (const card of w.allCards) {
    for (const variant of w.variantsOf(card)) {
      actions++;
      for (const step of levels.steps) {
        const line = variant.lines[step];
        const reply = s.matchLine(variant, line);
        assert.equal(reply?.depth, step, line);
        checks++;
        if (step >= 2) {
          assert.equal(reply.form, "sentence", line);
          sentences.add(words.cleanText(line));
        }
      }
    }
  }
  let state = j.fresh(2);
  for (let trip = 1; trip <= 32; trip++) {
    const before = targets.size,
      earlier = phrases.size;
    for (const [chapter, info] of w.world.entries()) {
      state = j.beginRound(state, chapter);
      assert(!j.done(j.roundOf(state)), info.id);
      for (let scene = 0; scene < 4; scene++) {
        const c = j.cardOf(j.roundOf(state));
        if (chapter >= 6 && recent.includes(c.word)) repeats++;
        if (c.link && targets.has(c.word)) linkedReuses++;
        recent.push(c.word);
        if (recent.length > 6) recent.shift();
        targets.add(c.word);
        phrases.add(words.cleanText(c.lines[2]));
        const result = j.award(state, 2, s.matchLine(c, c.lines[2]), ++turns * 1000, false, 2);
        assert.equal(result.gain, 2, c.action);
        state = j.advance(result.game, 2);
      }
    }
    trips.push({
      trip,
      words: targets.size,
      newWords: targets.size - before,
      distinctSentences: phrases.size,
      newSentences: phrases.size - earlier,
    });
  }
  assert.equal(targets.size, w.dictionary.length);
  assert.equal(phrases.size, actions);
  assert.equal(repeats, 0);
  console.log(
    JSON.stringify(
      {
        simulation: "Default routes, all chapters in order, level 3, model answers, no skips or reviews",
        chapters: w.world.length,
        scenes: w.world.length * 4,
        cards: w.allCards.length,
        words: w.dictionary.length,
        variants: actions,
        uniqueSentencesLevels3to5: sentences.size,
        exactMatchChecks: checks,
        turns,
        recentWordRepeatsWithinSixAfterIsland: repeats,
        linkedReuses,
        journalLengthAfterReload: j.restoreGame(state).journal.length,
        trips,
      },
      null,
      2,
    ),
  );
} finally {
  await server.close();
}
