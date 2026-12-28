import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Bag, Satchel, CharmIcon } from "./Bag";
import type { Charm } from "../charms";
import { cast, extraStar, pay, stock } from "./inventory";
import { useFlow } from "./useFlow";
import { Phonics, SoundButton } from "./Phonics";
import { patient } from "../pacing";
import { replayMode } from "../recording";
import { needsSound, latest, remember, showWord, due, payRetry, type Take, type Growth } from "../growth";
import { WordPractice } from "../WordPractice";
import { wordDeck, type ReviewCard } from "../reviewWords";
import { Icon, Star } from "../Icon";
import { Prize } from "../Prize";
import { Follow } from "../Practice";
import starts from "./timings.json";
import { Radio } from "../TalkButton";
import { Sheet } from "../Closet";
import { read, save, storage } from "../saves";
import { activeClip, subscribeSound } from "../sound";
import { assess, releaseAnalysis, type Sample } from "../assess";
import { lowerStep, nextStep, type Mode, type Step } from "../levels";
import type { useTalk } from "../useTalk";
import type { Custom } from "../useStudio";
import { credit, type State } from "../wardrobe";
import { AdventureMap, Journal } from "./Map";
import { Scene } from "./Stage";
import { Token, Compass, Hourglass } from "./Artwork";
import { world, directions, keyOf, endings, tasks, petName, diner, type Pet, type Card } from "./world";
import { listenFor, type Reply } from "./speech";
import {
  advance,
  award,
  fullNest,
  beginRound,
  cardOf,
  cardAt,
  changeTime,
  currentMark,
  done,
  hintStep,
  interval,
  merit,
  noteAt,
  pick,
  choosePath,
  spokenRoute,
  optionsFor,
  reveal,
  prepareTurn,
  unclearTurn,
  updateRound,
  recallFor,
  restoreGame,
  roundOf,
  stageFor,
  STORE,
  toggleCalm,
  usePower,
  type Journey,
  type Round,
} from "./journey";

type Props = {
  state: State;
  outfit: State["wearing"];
  custom: Custom;
  initial: Step;
  closetGrowth?: Growth;
  saveCloset: (progress: Growth) => void;
  closetBase: Step;
  mode: Mode;
  change: (v: Mode) => void;
  update: (v: State) => void;
  shopUpdate: (v: State) => void;
  sound: boolean;
  setSound: (v: boolean) => void;
  close: () => void;
  talk: ReturnType<typeof useTalk>;
};
type Overlay = "pause" | "journal" | "phonics" | "bag";
const isCounter = (r: Round) => world[r.index].timed && !r.assisted && !r.frozen && !done(r);
const actionLine = (c: Card) =>
  c.scene !== undefined
    ? world.find((ch) => ch.id === c.chapter)!.scenes![c.scene]
    : c.chapter === "picnic" && diner(c.word)
      ? "For " + petName(diner(c.word)!)
      : directions[c.chapter];

export function Adventure({
  state,
  outfit,
  custom,
  initial,
  closetGrowth,
  saveCloset,
  closetBase,
  mode,
  change,
  update,
  shopUpdate,
  sound,
  setSound,
  close,
  talk,
}: Props) {
  const [game, setGame] = useState(() => restoreGame(read(STORE, null), initial));
  const live = useRef(game);
  const [deck, showDeck] = useState<ReviewCard[]>();
  const [map, showMap] = useState(true);
  const [overlay, open] = useState<Overlay>();
  const [override, setStep] = useState<Step>();
  const [wrong, setWrong] = useState<string>();
  const [unclear, missed] = useState(0);
  const [lastTake, respond] = useState<Reply | null>();
  const [cheer, celebrate] = useState<{ at: number; count: number }>();
  const [narrating, reading] = useState(false);
  const [effect, flash] = useState<{ id: Charm; label: string; at: number }>();
  useEffect(() => {
    if (!effect) return;
    const timer = window.setTimeout(() => flash(undefined), 1820);
    return () => window.clearTimeout(timer);
  }, [effect]);
  const flow = useFlow();
  const [intro, showIntro] = useState(false);
  const [masked, mask] = useState(false);
  const clip = useSyncExternalStore(subscribeSound, activeClip);
  const session = useRef(0);
  const [hidden, setHidden] = useState(document.hidden);
  const book = world[game.page],
    r = roundOf(game);
  const end = r && done(r);
  const mark = r && currentMark(r);
  const inTurn = !map && !end && !overlay;
  const resting =
    masked ||
    hidden ||
    !!talk.playing ||
    !!clip ||
    narrating ||
    talk.phase !== "idle" ||
    intro ||
    !!mark ||
    unclear > 0 ||
    !!talk.notice;
  const clock = inTurn && !!r && isCounter(r) && !resting;

  function commit(next: Journey) {
    if (live.current === next) return next;
    live.current = next;
    setGame(next);
    save(STORE, next);
    return next;
  }
  const stop = useCallback(
    (discard = false) => {
      flow.stay();
      session.current++;
      reading(false);
      showIntro(false);
      if (discard) talk.discard();
      else talk.stop();
    },
    [talk.discard, talk.stop, flow.stay],
  );
  function clear() {
    stop(true);
    respond(undefined);
    mask(false);
    setStep(undefined);
    setWrong(undefined);
    missed(0);
    celebrate(undefined);
    flash(undefined);
  }
  const release = talk.discard;
  useEffect(() => {
    const visibility = () => {
      setHidden(document.hidden);
      if (document.hidden) {
        stop(true);
        save(STORE, live.current);
      }
    };
    const leave = () => save(STORE, live.current);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", leave);
      session.current++;
      release();
      releaseAnalysis();
    };
  }, [release, stop]);
  useEffect(() => {
    if (!clock) return;
    let last = performance.now();
    const t = window.setInterval(() => {
      const now = performance.now(),
        passed = Math.max(0, Math.min(500, Math.round(now - last)));
      last = now;
      if (document.hidden || activeClip()) return;
      const before = live.current;
      const after = changeTime(before, passed);
      if (after === before) return;
      live.current = after;
      setGame(after);
      const a = roundOf(before),
        b = roundOf(after);
      if (Math.floor(b.remaining / 1000) !== Math.floor(a.remaining / 1000) || b.assisted) save(STORE, after);
      if (a.shield && !b.shield && b.shieldSaved) flash({ id: "shield", label: "+18s", at: Date.now() });
      if (b.assisted) {
        setWrong(undefined);
        setStep(0);
      }
    }, interval);
    return () => clearInterval(t);
  }, [clock, game.page, r?.cursor]);
  useEffect(() => {
    if (!cheer) return;
    const t = setTimeout(() => celebrate(undefined), 1650);
    return () => clearTimeout(t);
  }, [cheer]);
  useEffect(() => {
    if (!intro) return;
    const t = setTimeout(() => showIntro(false), 5600);
    return () => clearTimeout(t);
  }, [intro, game.page]);

  function hear(ids: string[] | string, force = false) {
    const id = ++session.current;
    reading(true);
    return talk.speak(ids, sound || force).finally(() => {
      if (session.current === id) reading(false);
    });
  }
  // Wait for the story to finish. An unassisted word gets a chance to
  // come first, then Mia gently supplies the full sentence on her own.
  const pictureOnly = masked && r?.offer?.prompt === "picture";
  const waitingForRecall =
    masked &&
    inTurn &&
    !!r &&
    !intro &&
    !hidden &&
    !clip &&
    !narrating &&
    talk.phase === "idle" &&
    !talk.playing;
  useEffect(() => {
    if (!waitingForRecall) return;
    const timer = window.setTimeout(
      () => {
        const scene = roundOf(live.current);
        const item = cardOf(scene);
        if (pictureOnly && scene.offer && scene.offer.step > 0) {
          commit(updateRound(live.current, { ...scene, offer: { ...scene.offer, prompt: "gap" } }));
          return;
        }
        mask(false);
        const current = commit(reveal(live.current));
        hear(keyOf(item, stageFor(current, item, mode)));
      },
      patient() ? 13000 : 9000,
    );
    return () => window.clearTimeout(timer);
  }, [waitingForRecall, pictureOnly, game.page, r?.cursor, mode]);
  function mute() {
    stop();
    setSound(!sound);
    save("sound", !sound);
  }
  function modal(value?: Overlay) {
    stop();
    open(value);
  }
  function toMap() {
    clear();
    open(undefined);
    showMap(true);
  }
  function leave() {
    clear();
    close();
  }
  const charm =
    outfit.wand || custom.wand
      ? "wand"
      : outfit.wings || custom.wings
        ? "wings"
        : outfit.crown || custom.crown
          ? "crown"
          : undefined;
  function begin(index: number, branch?: boolean) {
    const next = prepareTurn(
      beginRound(live.current, index, outfit.crown || custom.crown ? 10000 : 0, branch),
      mode,
    );
    const scene = roundOf(next);
    if (!scene || scene.index !== index || done(scene)) return;
    clear();
    commit(next);
    showMap(false);
    if (scene.unclear) missed(1);
    open(undefined);
    const item = cardOf(scene);
    const first = scene.cursor === 0 && !scene.marks.length && !scene.picked;
    const step =
      scene.shortSpell || (scene.assisted && !next.calm)
        ? 0
        : hintStep(stageFor(next, item, mode), scene.unclear ? 1 : 0);
    showIntro(first);
    const recall = recallFor(next, mode);
    mask(recall);
    if (!currentMark(scene))
      hear([
        ...(first ? ["trail-" + item.chapter + "-start"] : []),
        recall ? "friend-ready" : keyOf(item, step),
      ]);
  }
  function switchMode(next: Mode) {
    mask(false);
    if (!map && r && !end && !mark && next !== mode)
      commit(reveal(updateRound(live.current, { ...roundOf(live.current), offer: undefined })));
    change(next);
    setStep(undefined);
  }
  const waiting =
    (map || overlay === "journal") && mode === "auto"
      ? wordDeck(game.growth, closetGrowth, game.adaptation.step, closetBase, Date.now())
      : [];
  function submitReview(c: ReviewCard, take?: Take, uncertain = false) {
    const progress = c.from === "island" ? live.current.growth : closetGrowth;
    const last = latest(progress?.trials ?? [], c.word);
    const at = take?.at ?? Date.now();
    if (!progress || !last || last.at !== c.prior.at || !due(last, at)) return false;
    const next = take
      ? uncertain
        ? payRetry(progress, last, at)
        : remember(progress, take)
      : showWord(progress, c.word, at);
    if (!next) return false;
    if (c.from === "island") commit({ ...live.current, growth: next });
    else saveCloset(next);
    if (take) update(credit(state, "", at, take.sentence ? 2 : 1));
    return true;
  }
  const journal = deck ? (
    <WordPractice
      cards={deck}
      sound={sound}
      stars={state.stars}
      submit={submitReview}
      extend={() => update(credit(state, "", Date.now(), 1))}
      close={() => showDeck(undefined)}
    />
  ) : (
    overlay === "journal" && (
      <Journal
        game={game}
        ready={waiting.length}
        review={() => {
          stop(true);
          showDeck(waiting);
        }}
        preview={(word) =>
          commit({ ...live.current, growth: showWord(live.current.growth, word, Date.now()) })
        }
        mode={mode}
        change={switchMode}
        close={() => modal()}
        toggle={() => commit(toggleCalm(live.current))}
      />
    )
  );
  function checkout(wallet: State, progress?: Journey) {
    if (!pay(storage(), state, wallet, progress)) return false;
    shopUpdate(wallet);
    if (progress) {
      live.current = progress;
      setGame(progress);
    }
    return true;
  }
  const shop = (step?: Step) =>
    overlay === "bag" && (
      <Bag
        state={state}
        step={step}
        game={game}
        update={checkout}
        preview={(id) => {
          if (clip === "friend-shop-" + id) stop();
          else void hear("friend-shop-" + id, true);
        }}
        audio={clip}
        close={() => modal()}
        use={map || end ? undefined : useItem}
        choose={(n) => {
          if (live.current.dragons?.includes(n)) {
            commit({ ...live.current, companion: live.current.companion === n ? undefined : n });
          }
        }}
      />
    );
  if (map || !r)
    return (
      <main className="quest">
        <AdventureMap
          game={game}
          begin={begin}
          close={leave}
          ready={waiting.length > 0}
          report={() => modal("journal")}
          shop={() => modal("bag")}
          count={stock(state)}
          stars={state.stars}
          sound={sound}
          mute={mute}
        />
        {journal}
        {shop()}
      </main>
    );

  const card = cardOf(r),
    oneWord = r.shortSpell || (r.assisted && !game.calm),
    goal = oneWord ? 0 : stageFor(game, card, mode);
  const base = mark ? mark.goal : hintStep(goal, unclear);
  const step = override ?? base;
  const model = keyOf(card, step);
  const highlightSound = needsSound(game.growth?.trials ?? [], card.word);
  const words = card.lines[step].split(" ");
  const gap = masked ? words.findIndex((t) => t.toLowerCase().replace(/[^a-z]/g, "") === card.word) : -1;
  if (gap >= 0) words[gap] = "?";
  const line = words.join(" ");
  const finished = merit(r);
  function expose() {
    if (masked) {
      mask(false);
      commit(reveal(live.current));
    }
  }
  const hint = r.picked || r.revealed || r.assisted || unclear > 0 || !!wrong;
  const options = optionsFor(r);
  const listening = talk.phase !== "idle";
  const last = game.page === world.length - 1;
  const guide: Pet =
    book.id === "sky" || book.id === "trail"
      ? "puppy"
      : book.id === "moon"
        ? "unicorn"
        : book.id === "river"
          ? "bunny"
          : book.guide;

  function greet(pet: Pet) {
    if (listening) return;
    stop();
    hear("friend-" + pet, true);
  }
  function help() {
    if (!inTurn || listening || mark) return;
    stop();
    setWrong(undefined);
    mask(false);
    commit(reveal(live.current));
    hear(keyOf(card, 0), true);
  }
  function useItem(id: Charm) {
    const item = cast(live.current, state, id, step);
    if (!item || map || !r) return false;
    const progress = id === "bell" ? award(item.game, goal, undefined, Date.now()).game : item.game;
    const seconds = Math.ceil((roundOf(progress).remaining - r.remaining) / 1000);
    if (!checkout(item.state, progress)) return false;
    stop();
    setWrong(undefined);
    open(undefined);
    if (roundOf(item.game).revealed) mask(false);
    if (id !== "bell")
      flash({
        id,
        at: Date.now(),
        label:
          id === "breeze"
            ? "+" + seconds + "s"
            : id === "freeze"
              ? "Frozen!"
              : id === "shield"
                ? "Shield!"
                : id === "feather"
                  ? "One word!"
                  : id === "prism"
                    ? "Rainbow!"
                    : id === "carpet"
                      ? "Let’s fly!"
                      : id === "berry"
                        ? "Double hearts!"
                        : id === "shell"
                          ? "Echo!"
                          : id === "shuffle"
                            ? "New words!"
                            : id === "magnet"
                              ? "+3"
                              : "Look!",
      });
    const voice = "friend-" + id;
    if (id === "bell") {
      // Commit the assisted move before playing it. Interruption leaves a
      // completed turn with a working Next button and no speech credit.
      respond(null);
      missed(0);
      const reading = Promise.all([
        hear([voice, keyOf(card, 0)]),
        new Promise((resolve) => window.setTimeout(resolve, 1440)),
      ]);
      const token = session.current;
      void reading.then(() => {
        if (token === session.current && !document.hidden) next(true);
      });
      return true;
    }
    if (id === "shuffle") {
      hear([voice, keyOf(cardOf(roundOf(item.game)), step)]);
      return true;
    }
    if (id === "feather") setStep(0);
    hear(id === "feather" || id === "glass" ? [voice, keyOf(card, 0)] : voice);
    return true;
  }
  function power() {
    if (!inTurn || listening || mark) return;
    stop();
    setWrong(undefined);
    mask(false);
    commit(usePower(live.current));
    hear(
      [keyOf(card, 0), model].filter((s, i, a) => a.indexOf(s) === i),
      true,
    );
  }
  function playModel(next: Step) {
    stop();
    expose();
    if (!mark) commit(reveal(live.current));
    setStep(next);
    hear(keyOf(card, next), true);
  }
  function select(word: string) {
    if (!inTurn || listening || mark) return;
    expose();
    const target = options.find((x) => x.word === word);
    if (!target) {
      stop();
      setWrong(word);
      commit(reveal(live.current));
      hear(keyOf(card, 0));
      return;
    }
    stop();
    setWrong(undefined);
    const next = commit(prepareTurn(pick(choosePath(live.current, word)), mode));
    if (target !== card) {
      setStep(undefined);
      missed(0);
    }
    hear(
      keyOf(
        target,
        card === target
          ? step
          : r.shortSpell || (r.assisted && !game.calm)
            ? 0
            : stageFor(next, target, mode),
      ),
    );
  }
  function next(together = false) {
    const here = roundOf(live.current);
    if (!here || here.index !== r.index || here.cursor !== r.cursor || done(here)) return;
    const pass = !currentMark(here);
    const recorded = pass ? award(live.current, goal, undefined, Date.now()).game : live.current;
    const after = prepareTurn(advance(recorded, mode), mode);
    const result = roundOf(after);
    clear();
    commit(after);
    if (done(result)) {
      const gotEgg = result.hatched;
      hear(["trail-" + book.id + "-end", ...(gotEgg ? ["friend-dragon"] : [])]);
      return;
    }
    const item = cardOf(result);
    const recall = recallFor(after, mode);
    mask(recall);
    hear([
      ...(pass && !together && !unclear ? [keyOf(card, 0)] : []),
      recall
        ? "friend-ready"
        : keyOf(
            item,
            result.shortSpell || (result.assisted && !after.calm) ? 0 : stageFor(after, item, mode),
          ),
    ]);
  }
  function received(target: Card, reply?: Reply, sample?: Sample, voiced?: boolean) {
    if (document.hidden) return;
    respond(reply ?? null);
    setWrong(undefined);
    setStep(reply ? step : undefined);
    if (!reply) {
      if (!voiced) {
        hear("friend-ready");
        return;
      }
      expose();
      commit(unclearTurn(live.current));
      missed((n) => n + 1);
      // One genuine attempt is enough to keep the story moving. If neither
      // pass could identify the answer, the friend steps in without credit.
      flow.follow(hear(keyOf(card, 0)), () => next(true), true);
      return;
    }
    const at = Date.now();
    const route = spokenRoute(live.current, target.word, goal);
    mask(false);
    const result = award(
      route,
      oneWord ? 0 : stageFor(route, target, mode),
      reply,
      at,
      masked && target === card,
      mode,
    );
    const gain = result.gain,
      updated = commit(result.game);
    const best = currentMark(roundOf(updated));
    missed(0);
    if (gain) {
      const paid = extraStar(credit(state, "", at, gain), !currentMark(roundOf(route))?.reply);
      update(paid);
      celebrate({ at, count: paid.stars - state.stars });
      talk.award();
    }
    if (sample && !reply.keyOnly && best?.at === at)
      assess(sample, reply.heard, (note) => commit(noteAt(live.current, at, note)));
    // Keep the same visual celebration and a predictable first and final
    // cheer. Vary the middle two turns without extra instructions to repeat.
    const midway = ["friend-nice-work", "friend-yes", "friend-you-did-it", "friend-yay", "friend-perfect"];
    const cheerId =
      !r.cursor || r.cursor === 3 || reply.keyOnly
        ? "friend-wonderful"
        : midway[(2 * (game.visits[r.index] + r.index) + r.cursor - 1) % midway.length];
    flow.follow(hear(cheerId), next);
  }
  function start(fromSounds = false) {
    if (!inTurn && !fromSounds) return;
    stop();
    setWrong(undefined);
    const token = session.current;
    const job = listenFor(options, step);
    let target = card;
    void talk.adventure(
      {
        grammar: job.grammar,
        valid: job.valid,
        canRetry: job.canRetry,
        assess: (evidence) => {
          const result = job.assess(evidence);
          if (result) target = result.card;
          return result?.answer;
        },
        target: () => ({
          word: target.word,
          wordKey: keyOf(target, 0),
          example: target === card ? model : keyOf(target, step),
        }),
        received: (a, s, v) => {
          if (token === session.current) received(target, a, s, v);
        },
      },
      sound,
    );
  }
  const shell = !listening && r.shell && talk.review && replayMode() !== "off";
  const powerReady = book.timed && !r.boost && !r.assisted && !r.frozen;
  const score = mark?.reply;
  const cue = masked
    ? pictureOnly
      ? "Try it on your own!"
      : "Can you finish it?"
    : unclear
      ? "Together!"
      : score
        ? "Wonderful!"
        : wrong
          ? "Try the glowing picture"
          : r.picked
            ? "Now try saying it!"
            : r.assisted
              ? "We can do it together!"
              : options.length > 1
                ? "Pick one or say it!"
                : "Tap Record to speak";
  const closePause = () => modal();
  return (
    <main className="quest" data-scene={book.id} data-rest={!!overlay || hidden || undefined}>
      <section className="q-play" aria-label={book.title}>
        <header className="q-nav">
          <button className="q-back" aria-label="Adventure map" onClick={toMap}>
            <Compass />
            <span>Map</span>
          </button>
          <div className="q-title">
            <span className="q-number">{game.page + 1}</span>
            <h1>{book.title}</h1>
            <div className="q-dots" aria-label={r.marks.length + " of 4"}>
              {[0, 1, 2, 3].map((i) => (
                <i
                  key={i}
                  className={
                    r.marks[i]?.reply?.form === "sentence"
                      ? "gold"
                      : r.marks[i]
                        ? "lit"
                        : r.cursor === i
                          ? "now"
                          : ""
                  }
                />
              ))}
            </div>
          </div>
          <div className="q-actions">
            <Satchel open={() => modal("bag")} count={stock(state)} />
            <div className="wallet" aria-label="Stars" key={state.stars}>
              <Star count={state.stars} />
            </div>
            <button className="q-quiet" aria-label={sound ? "Mute" : "Sound on"} onClick={mute}>
              <Icon name={sound ? "sound" : "mute"} size={22} />
            </button>
            <button className="q-quiet" aria-label="Pause" onClick={() => modal("pause")}>
              <i className="q-pause" />
            </button>
          </div>
        </header>
        <div className="q-shot">
          <Scene
            r={r}
            visit={game.visits[r.index]}
            companion={game.companion}
            hearts={game.dragonHearts}
            nestFull={fullNest(game)}
            dragon={() => {
              if (!listening) {
                stop();
                hear("friend-dragon", true);
              }
            }}
            wardrobe={{ ...state, wearing: outfit }}
            lastTake={lastTake}
            custom={custom}
            pose={narrating && !mark ? "reading" : talk.phase}
            responding={talk.phase === "listening" && (talk.ready || !!talk.live)}
            select={select}
            hint={!!hint}
            wrong={wrong}
            disabled={listening}
            help={help}
            greet={greet}
          />
          {effect && !listening && !mark && (
            <span className="q-cast" role="status" key={effect.at}>
              <CharmIcon id={effect.id} />
              {effect.label}
            </span>
          )}
          {r.prism && cheer && (
            <div key={cheer.at} aria-hidden="true" className="q-confetti">
              {[0, 1, 2].map((i) => (
                <div key={i}>
                  {Array.from({ length: 14 }, (_, j) => (
                    <i
                      key={j}
                      style={{
                        rotate: (j * 360) / 14 + "deg",
                        background: "hsl(" + (j * 360) / 14 + " 98% 65%)",
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>
          )}
          {!end && (
            <>
              {intro && !mark && (
                <button className="q-intro" onClick={() => showIntro(false)}>
                  {book.start}
                </button>
              )}
              {!mark &&
                (r.shortSpell ||
                  r.spotlight ||
                  r.shield ||
                  r.prism ||
                  r.berry ||
                  r.shell ||
                  !!state.magnet) && (
                  <span className="q-support">
                    {r.shortSpell && <CharmIcon id="feather" />}
                    {r.prism && <CharmIcon id="prism" />}
                    {r.shell && <CharmIcon id="shell" />}
                    {r.berry && <CharmIcon id="berry" />}
                    {!!state.magnet && (
                      <b className="q-magnet" aria-label={"Magnet " + state.magnet}>
                        <CharmIcon id="magnet" />×{state.magnet}
                      </b>
                    )}
                    {r.spotlight && <CharmIcon id="glass" />}
                    {r.shield && !r.assisted && <CharmIcon id="shield" />}
                  </span>
                )}
              {shell && (
                <button
                  aria-label="Echo"
                  aria-pressed={talk.playing === "echo"}
                  className="q-echo"
                  data-timed={!!(book.timed && !mark) || undefined}
                  onClick={() => {
                    flow.stay();
                    reading(false);
                    ++session.current;
                    talk.replay("echo");
                  }}
                >
                  <CharmIcon id="shell" />
                  {talk.playing === "echo" ? "Stop" : "Echo"}
                </button>
              )}
              {book.timed && !mark && (
                <div
                  className={
                    "q-clock" + (!clock ? " rest" : "") + (r.frozen || r.shield ? " q-protected" : "")
                  }
                  role="timer"
                  aria-label={r.assisted ? "Friends are helping" : r.frozen ? "Frozen" : "Time left"}
                  data-running={clock}
                >
                  {r.assisted ? (
                    <>
                      <Icon name="heart" size={18} />
                      Together
                    </>
                  ) : (
                    <>
                      {r.frozen ? (
                        <span className="q-frozen-clock">
                          <CharmIcon id="freeze" /> Frozen
                        </span>
                      ) : (
                        <Hourglass />
                      )}
                      <span className="q-sands">
                        <i style={{ width: (r.remaining / r.capacity) * 100 + "%" }} />
                      </span>
                      <b>{Math.ceil(r.remaining / 1000)}s</b>
                    </>
                  )}
                </div>
              )}
              {!mark && (
                <button
                  className="q-power"
                  aria-label={powerReady ? "Magic help" : "Hint"}
                  onClick={powerReady ? power : help}
                  disabled={listening}
                >
                  {charm && powerReady ? (
                    <img src={custom[charm]?.url ?? "/outfits/" + outfit[charm] + ".webp"} alt="" />
                  ) : (
                    <img src={"/outfits/pet-" + guide + ".webp"} alt="" />
                  )}
                  <span>{powerReady ? "+12s" : "Hint"}</span>
                </button>
              )}
            </>
          )}
        </div>
        {end ? (
          <div className="q-finale" key="finale">
            <div className="q-final-copy">
              <span className="q-eyebrow">
                {finished.perfect
                  ? "Wonderful!"
                  : book.timed && (r.assisted || r.marks.some((m) => !m.reply))
                    ? "Team rescue"
                    : book.timed
                      ? "Rescue complete"
                      : "Chapter complete"}
              </span>
              <h2>{endings[book.id]}</h2>
              <p>{book.end.split("! ").slice(1).join("! ") || book.end}</p>
            </div>
            <div className="q-seals" aria-label={finished.sentences + " sentences"}>
              {r.route.map((id, i) => (
                <button
                  title={cardAt(r, id).lines[2]}
                  key={i}
                  aria-label={"Hear " + book.cards[id].word}
                  onClick={() => {
                    stop();
                    hear(keyOf(cardAt(r, id), 2), true);
                  }}
                >
                  <Token word={book.cards[id].word} />
                  {r.marks[i].reply?.form === "sentence" && <Icon name="star" size={20} />}
                </button>
              ))}
            </div>
            <div className="q-onward">
              <button className="q-go" onClick={() => begin(last ? 0 : game.page + 1)}>
                {last ? "New journey" : tasks[world[game.page + 1].id]} <Icon name="next" />
              </button>
              <button className="q-retry" onClick={() => begin(game.page)}>
                {" "}
                <Icon name="repeat" size={17} /> Play again
              </button>
            </div>
          </div>
        ) : (
          <div className="q-dock" key="practice">
            <div className="q-target">
              <div className="q-purpose">
                <span>
                  {masked
                    ? pictureOnly
                      ? "Your turn"
                      : "Remember?"
                    : r.offer?.task === "stretch" && !hint && !mark && !r.shortSpell
                      ? "Try a little more"
                      : options.length > 1 && !r.picked && book.id === "picnic"
                        ? "Who goes first?"
                        : actionLine(card)}
                </span>
                <button
                  className="q-wordchip"
                  aria-label={masked ? "Hear the word" : "Hear " + card.word}
                  onClick={() => playModel(0)}
                  disabled={listening}
                >
                  <Token word={card.word} />
                  {masked ? "?" : card.word}
                  <span lang="ko">{card.meaning}</span>
                </button>
              </div>
              <button
                className="q-model"
                data-prompt={pictureOnly ? "picture" : masked ? "gap" : "model"}
                data-practice={r.offer?.task}
                onClick={() => playModel(step)}
                disabled={listening}
                aria-label={masked ? "Hear the example" : "Example " + card.lines[step]}
                data-long={card.lines[step].length > 30 || undefined}
              >
                {pictureOnly ? (
                  <span className="q-picture-cue">
                    <Icon name="mic" size={26} />
                    <span data-gap>?</span>
                    <span lang="ko">{step >= 2 ? "문장으로 말해 볼까?" : "뭐라고 할까?"}</span>
                  </span>
                ) : (
                  <Follow
                    key={model}
                    id={model}
                    text={line}
                    gap={gap}
                    focus={card.word}
                    spoken={talk.live}
                    timingsForLine={(starts as Record<string, number[]>)[model]}
                  />
                )}
              </button>
              <div className="q-ladder">
                <SoundButton
                  disabled={listening}
                  onClick={() => {
                    stop();
                    mask(false);
                    if (!mark) commit(reveal(live.current));
                    open("phonics");
                  }}
                />
                <button
                  onClick={() => playModel(lowerStep(step))}
                  disabled={listening || step === 0}
                  aria-label="Easier"
                >
                  <Icon name="prev" size={16} />
                  Easier
                </button>
                <span aria-label={"Level " + (step + 1)} className="q-rungs">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <b key={i} className={i <= step ? "on" : ""} style={{ height: 6 + i * 3 }} />
                  ))}
                </span>
                <button
                  onClick={() => playModel(nextStep(step))}
                  disabled={listening || step === 4}
                  aria-label="More"
                >
                  More
                  <Icon name="next" size={16} />
                </button>
              </div>
            </div>
            <div className="q-practice">
              <Radio
                talk={talk}
                start={() => start()}
                listen={() => playModel(step)}
                skip={() => next()}
                advance={flow.action}
                cue={talk.phase === "listening" ? "I’m listening…" : cue}
                hold={() => {
                  flow.stay();
                  reading(false);
                  showIntro(false);
                  ++session.current;
                }}
              />
              {talk.review && (
                <div className="q-compare">
                  {talk.review.pair && (
                    <button
                      className="q-pair"
                      data-practice-sound={highlightSound || undefined}
                      aria-pressed={talk.playing === "both"}
                      aria-label={"Compare " + card.word}
                      onClick={() => {
                        flow.stay();
                        reading(false);
                        talk.replay("both");
                      }}
                    >
                      <Icon name="repeat" size={16} />
                      {highlightSound ? "Try " + card.word : card.word}
                    </button>
                  )}
                  <button onClick={() => stop(true)} aria-label="Clear recording">
                    <Icon name="close" size={17} />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
      {cheer && <Prize count={cheer.count} key={cheer.at} />}
      {overlay === "phonics" && (
        <Phonics
          card={card}
          close={closePause}
          record={() => {
            open(undefined);
            start(true);
          }}
        />
      )}
      {overlay === "pause" && (
        <Sheet name="q-break" title="Take a break" close={closePause}>
          <div className="q-menu">
            <button className="q-go" onClick={closePause}>
              <Icon name="play" />
              Continue
            </button>
            <button onClick={() => modal("journal")}>
              <Icon name="book" /> My words <small>보호자</small>
            </button>
            <button onClick={() => commit(toggleCalm(live.current))} aria-pressed={game.calm}>
              <Hourglass />
              {game.calm ? "No timer" : "Timer on"}
            </button>
            <button aria-label="Auto next" aria-pressed={flow.auto} onClick={flow.toggle}>
              <Icon name="next" /> Auto next <small>{flow.auto ? "ON" : "OFF"}</small>
            </button>
            <button onClick={toMap}>
              <Compass />
              Map
            </button>
            <button onClick={leave}>
              <Icon name="hanger" />
              Closet
            </button>
          </div>
        </Sheet>
      )}
      {journal}
      {shop(step)}
    </main>
  );
}
