import { useEffect, useRef, useState } from "react";
import { Studio } from "./Studio";
import { useStudio } from "./useStudio";
import { Mirror } from "./Mirror";
import { Face } from "./portrait";
import { readSavedFace, writeSavedFace } from "./faceStore";
import { Prize } from "./Prize";
import { Replay } from "./Replay";
import { Princess } from "./Princess";
import { Icon, Star } from "./Icon";
import { Closet, Picture } from "./Closet";
import { itemOf, label, tint } from "./items";
import { wardrobe, storeWardrobe, read, save } from "./saves";
import { buyDesign, credit, initialState, type State, type Item } from "./wardrobe";
import { lines, say } from "./sound";
import { useTalk } from "./useTalk";
import { Radio } from "./TalkButton";
import { Confetti, Invitation, Mystery, StoryShelf } from "./StoryArt";
import { costume, narration, nextStory, storyById } from "./stories";
import { cleanText, shortName, lineFor, interpret, type Match } from "./words";
import {
  answerLesson,
  restartStory,
  goalStep,
  lessonPlan,
  assisted,
  skipLesson,
  currentTurn,
  lessonStart,
  loadLesson,
  promptLine,
  makeWish,
  frame,
  withStarter,
  type Lesson,
} from "./lesson";
import { addSound, needsSound, showWord } from "./growth";
import { assess, releaseAnalysis, type Sample } from "./assess";
import { loadMode, levelClip, nextStep, spokenModel, wordClip, type Step, type Mode } from "./levels";
import { Practice } from "./Practice";
import { Parent } from "./Parent";
import "./lesson.css";
import "./steps.css";
import { loadBook, remember } from "./collection";
import { Book } from "./Book";
import { Adventure } from "./adventure/Adventure";
import { Compass } from "./adventure/Artwork";
import { STORE } from "./adventure/journey";

type Panel = "adventure" | "studio" | "mirror" | "closet" | "parent" | "stories" | "book";
type Reward = {
  line: string;
  stars: number;
  advanced?: boolean;
  reply?: string;
  more?: Step;
  again?: Step;
  paid?: boolean;
};
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function App() {
  const [face, setFace] = useState<string>();
  const [welcome, welcomeOn] = useState(() => !read("mirrorSeen", false));
  const faceRevision = useRef(0);
  const remembered = useRef<boolean>();
  useEffect(() => {
    let active = true;
    const revision = faceRevision.current;
    void readSavedFace()
      .then((saved) => {
        if (!active || revision !== faceRevision.current) return;
        remembered.current = !!saved;
        if (saved) {
          setFace(saved);
          welcomeOn(false);
        }
      })
      .catch(() => {
        if (active && revision === faceRevision.current && !read("face", null)) remembered.current = false;
      });
    return () => {
      active = false;
    };
  }, []);
  function dismissHello() {
    welcomeOn(false);
    save("mirrorSeen", true);
  }
  async function updateFace(src?: string, persist = false) {
    const revision = ++faceRevision.current;
    if (persist || remembered.current !== false || (!src && !face)) {
      try {
        await writeSavedFace(persist ? src : undefined);
      } catch {
        return false;
      }
    }
    if (revision !== faceRevision.current) return false;
    remembered.current = persist && !!src;
    setFace(src);
    dismissHello();
    return true;
  }
  const [state, setState] = useState(wardrobe);
  const studio = useStudio(state);
  const [sound, setSound] = useState(() => read("sound", true) === true);
  const [panel, setPanel] = useState<Panel | undefined>(() =>
    new URLSearchParams(window.location.search).has("adventure") || read<boolean>("onIsland", false) === true
      ? "adventure"
      : undefined,
  );
  const [lesson, setLesson] = useState(() => loadLesson(read("lesson", null)));
  const [book, setBook] = useState(() => loadBook(read("book", null)));
  const [reward, celebrate] = useState<Reward>();
  const encouragement = useRef<{ key: string; finished: Promise<void> }>();
  const [mode, setMode] = useState(loadMode);
  const [help, setHelp] = useState<{ confirm?: string; take?: "word" | "long" }>();
  const [miss, setMiss] = useState("");
  const lock = useRef(false);
  const generation = useRef(0);
  const talk = useTalk();

  const { trip, practice } = lesson;
  const story = storyById(trip.id);
  const turn = currentTurn(lesson);
  const hidden = turn?.kind === "recall" && !trip.hint && !practice;
  const over = !turn && !reward;
  const model = promptLine(lesson, mode);
  const step = help || miss ? 0 : goalStep(lesson, mode);
  const latest = useRef(lesson);
  latest.current = lesson;

  useEffect(
    () => () => {
      generation.current++;
      releaseAnalysis();
    },
    [],
  );
  useEffect(() => {
    const settle = () => {
      generation.current++;
      lock.current = false;
      celebrate(undefined);
      setHelp(undefined);
      setMiss("");
    };
    const hide = () => {
      if (document.hidden) settle();
    };
    window.addEventListener("pagehide", settle);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", settle);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  function dress(next: State) {
    setState(next);
    storeWardrobe(next);
  }
  function travel(next: Lesson) {
    latest.current = next;
    setLesson(next);
    save("lesson", next);
    if (!next.practice && next.trip.picks.length === 4 && (practice || trip.picks.length < 4)) {
      const pages = remember(book, next.trip, state.wearing);
      setBook(pages);
      save("book", pages);
    }
  }
  function wish(match: Match) {
    const now = Date.now();
    const { next, stars } = makeWish(lesson, match, now);
    travel(next);
    const updated = credit(state, "", now, stars);
    const item = match.item;
    if (updated.owned.includes(item.id)) {
      updated.wearing = { ...updated.wearing, [item.slot]: item.id };
      studio.choose(item.slot, updated);
    }
    dress(updated);
    return stars;
  }
  function cancel() {
    generation.current++;
    lock.current = false;
    celebrate(undefined);
    setMiss("");
    setHelp(undefined);
    talk.discard();
  }
  function open(next?: Panel) {
    if (next === "mirror" || next === "studio") dismissHello();
    cancel();
    if (next === "adventure" || panel === "adventure") save("onIsland", next === "adventure");
    setPanel(next);
  }
  function start(id: string) {
    const next = restartStory(
      lesson,
      id,
      trip.id === id ? !trip.flip : Math.random() < 0.5,
      book.some((p) => p.id === id),
    );
    open();
    travel(next);
    void say(narration(next.trip), sound);
  }
  function play(ids: string[], rate = 1) {
    talk.stop();
    setSound(true);
    save("sound", true);
    void say(ids, true, rate);
  }
  function hint() {
    talk.stop();
    travel({ ...lesson, trip: { ...trip, hint: true } });
    void say(turn!.question, sound);
  }
  function showLine(rate: number) {
    if (!practice || !model) return;
    travel({ ...lesson, practice: { ...practice, partial: false } });
    play([model.key], rate);
  }
  function shift(nextStep: Step) {
    if (!practice) return;
    const next = { ...lesson, practice: { ...practice, step: nextStep, partial: false } };
    travel(next);
    setHelp(undefined);
    setMiss("");
    play([promptLine(next, mode)!.key]);
  }
  function changeMode(value: Mode) {
    setMode(value);
    save("speakingStep", value);
    if (practice) travel({ ...lesson, practice: { ...practice, step: undefined, partial: false } });
  }
  function unclear(confirm?: string, take?: "word" | "long") {
    const current = latest.current;
    const question = currentTurn(current);
    if (!question) return;
    setHelp({ confirm, take });
    setMiss("");
    const next = assisted(current, "unclear", Date.now());
    if (current.practice) next.practice = { ...current.practice, step: 0, partial: false };
    else if (question.kind === "recall") next.trip = { ...current.trip, hint: true };
    travel(next);
  }
  function prompt(next: Lesson, prompts: string[], mic: boolean, easier = false) {
    const question = currentTurn(next);
    const level = easier ? 0 : goalStep(next, mode);
    if (question && mic) {
      void talk.ask(
        level >= 1
          ? next.practice || !prompts.length
            ? prompts
            : lessonPlan(next, mode).prompt === "picture"
              ? [question.question]
              : withStarter(next, [question.question], level)
          : !next.practice && prompts.length
            ? [question.question]
            : prompts,
        question.ids,
        sound,
        (item, match, sample) => handle.current(item, match, sample),
        {
          example: (item, match) => {
            const target = question.target ? itemOf(question.target) : item;
            const actual = spokenModel(question.kind, match);
            if (match.form === "sentence") {
              const key = levelClip(question.kind, target, actual ?? (level >= 2 ? level : 2));
              return lines[key] ? key : lineFor(question.kind, target);
            }
            return (
              promptLine(next, mode)?.key ??
              levelClip(question.kind, target, match.form === "word" || level === 0 ? 1 : 2)
            );
          },
          practice: !!next.practice,
          retry: promptLine(next, mode)?.key ?? question.question,
          story: { easy: level === 0, longer: level >= 3, onUnclear: unclear },
        },
      );
    } else {
      talk.stop();
      void talk.speak(prompts, sound);
    }
  }
  function replaceArt(next: Lesson, item: Item) {
    const replace = [item.slot];
    if (next.trip.picks.length === 2) replace.push("place", itemOf(story.guest).slot);
    if (next.trip.picks.length === 4) replace.push(itemOf(story.reward).slot);
    studio.takeOff(...replace);
  }
  function skip() {
    if (!turn) return;
    generation.current++;
    lock.current = false;
    celebrate(undefined);
    setMiss("");
    setHelp(undefined);
    talk.stop();
    const next = skipLesson(lesson, Date.now(), mode);
    if (!practice) replaceArt(next, itemOf(next.trip.picks[next.trip.picks.length - 1]));
    travel(next);
    prompt(next, narration(next.trip), false);
  }
  function dismissReward(more?: Step) {
    const token = ++generation.current;
    lock.current = false;
    celebrate(undefined);
    if (more !== undefined) {
      const next = {
        ...lesson,
        practice: { step: more, tries: 0, partial: false, extra: true, paid: reward?.paid || undefined },
      };
      travel(next);
      const key = promptLine(next, mode)!.key;
      const cue = encouragement.current;
      if (cue?.key === key && talk.active()) {
        // The child just pressed the mic. Finish the current example once, then listen.
        void cue.finished.then(() => {
          if (generation.current === token && talk.active() && !document.hidden) prompt(next, [], true);
        });
      } else prompt(next, [key], true);
    } else prompt(lesson, narration(trip), false);
  }
  function listenForSounds(sample: Sample, match: Match, at: number) {
    assess(sample, match.word, (note) => {
      const current = latest.current;
      const pos = current.attempts.findIndex(
        (a) => a.at === at && a.id === match.item.id && a.heard === match.word,
      );
      if (pos < 0) return;
      const attempts = current.attempts.slice();
      attempts[pos] = { ...attempts[pos], sound: note };
      const next = { ...current, attempts, growth: addSound(current.growth, at, note) };
      latest.current = next;
      setLesson(next);
      save("lesson", next);
    });
  }
  async function choose(item: Item, match?: Match, sample?: Sample) {
    if (lock.current || !turn || panel) return;
    const now = Date.now();
    const answer = answerLesson(lesson, item, match, now, mode);
    if (!answer) return;
    if (welcome) dismissHello();
    if (!match) {
      if (help) talk.stop();
      else talk.discard();
    }
    const { result, stars } = answer;
    const touchAfterHelp = !match && !!help && result === "model";
    if (touchAfterHelp && help?.take) talk.helpReplay(wordClip(item), shortName(item), help.take === "word");
    const next = touchAfterHelp ? skipLesson(answer.next, now, mode) : answer.next;
    setHelp(undefined);
    travel(next);
    if (sample && match) listenForSounds(sample, match, now);
    if (!practice && result !== "wrong") replaceArt(next, item);
    if (stars) {
      dress(credit(state, "", now, stars));
      talk.award();
    }
    const line = promptLine(next, mode);
    if (result === "wrong") {
      setMiss(item.id);
      const id = line?.item.id ?? turn.target;
      prompt(next, id ? [wordClip(itemOf(id))] : [turn.question], false);
      return;
    }
    setMiss("");
    if (line) {
      if (stars) {
        const gain = { stars, line: line.key };
        celebrate(gain);
        setTimeout(() => celebrate((old) => (old === gain ? undefined : old)), 1330);
      }
      prompt(next, [line.key], false);
      return;
    }
    lock.current = true;
    const token = ++generation.current;
    const sentence = match?.form === "sentence" && !match.keywordOnly;
    const actual = match ? spokenModel(turn.kind, match) : undefined;
    const target = goalStep(lesson, mode);
    const again: Step = actual ?? (sentence ? (Math.max(target, 2) as Step) : match?.form === "word" ? 0 : 1);
    const higher: Step = nextStep(again);
    const extend = sentence && !practice && again < target;
    const example = touchAfterHelp
      ? wordClip(item)
      : levelClip(turn.kind, item, sentence && !extend ? again : higher);
    const alternative = sentence && !extend && cleanText(lines[example]) !== match.word;
    const reply = alternative ? label(match.word) + (/^(can|may) /.test(match.word) ? "?" : ".") : undefined;
    // Offer one manageable extension. Repeating a sentence never mints another star.
    const more =
      match && !practice
        ? !sentence
          ? interpret([item.id], lines[example])?.form === "sentence"
            ? higher
            : 2
          : extend
            ? higher
            : undefined
        : undefined;
    const paid = !!sentence || !!practice?.paid;
    celebrate({ stars, line: example, advanced: true, reply, more, again, paid });
    const voice = practice || alternative ? "wonderful" : example;
    const finished = talk.speak(voice, sound);
    encouragement.current = { key: voice, finished };
    // Leave a short opening to press Say more after the example, or hear the word again.
    await Promise.all([
      finished.then(() => (sound && !touchAfterHelp ? wait(more ? 1250 : 500) : undefined)),
      wait(touchAfterHelp ? 950 : more ? 3500 : 1450),
    ]);
    if (generation.current !== token) return;
    celebrate(undefined);
    lock.current = false;
    if (!document.hidden && talk.active()) prompt(next, narration(next.trip), true);
    else if (!document.hidden && touchAfterHelp) prompt(next, narration(next.trip), false);
  }
  const handle = useRef(choose);
  handle.current = choose;
  const outfit = { ...costume(state.wearing, trip), ...studio.selected };
  const favorite = state.wearing.dress && itemOf(state.wearing.dress).theme;
  const independent =
    mode === "auto" &&
    !help &&
    !miss &&
    !practice &&
    !trip.hint &&
    !lesson.starterGiven &&
    lessonPlan(lesson, mode).prompt === "picture";
  const template = turn ? frame(turn, step) : undefined;
  const listenQuestion = () => {
    if (turn) {
      if (independent) travel({ ...lesson, starterGiven: true });
      play([turn.question, ...(template?.starter ? [template.starter] : [])]);
    }
  };
  function holdReward() {
    // A replay is deliberate. Pause auto-advance so the next mic cannot steal it.
    generation.current++;
    lock.current = false;
  }
  if (panel === "adventure")
    return (
      <Face.Provider value={face}>
        <Adventure
          state={state}
          outfit={favorite ? { ...outfit, dress: state.wearing.dress } : outfit}
          custom={studio.custom}
          sound={sound}
          setSound={setSound}
          talk={talk}
          initial={lesson.adaptation?.step ?? 2}
          closetGrowth={lesson.growth}
          closetBase={lesson.adaptation?.step ?? 0}
          saveCloset={(growth) => travel({ ...latest.current, growth })}
          mode={mode}
          change={(v) => {
            setMode(v);
            save("speakingStep", v);
          }}
          update={dress}
          shopUpdate={setState}
          close={() => {
            if (location.search.includes("adventure")) history.replaceState(null, "", location.pathname);
            open();
          }}
        />
      </Face.Provider>
    );
  return (
    <Face.Provider value={face}>
      <main className="app">
        <header className="top">
          <h1>
            <img src="/crown.svg" alt="" />
            Mia’s Magic Closet
          </h1>
          <button className="q-entrance" onClick={() => open("adventure")} aria-label="Adventure">
            <Compass size={30} />
            <span>Adventure</span>
          </button>
          <div className="tools">
            <div className="wallet" aria-label="Stars" aria-live="polite" key={state.stars}>
              <Star count={state.stars} />
            </div>
            <button
              className="round"
              aria-label={sound ? "Mute" : "Sound on"}
              onClick={() => {
                cancel();
                setSound(!sound);
                save("sound", !sound);
                if (!sound) void say(model?.key ?? narration(trip), true);
              }}
            >
              <Icon name={sound ? "sound" : "mute"} />
            </button>
            <button className="round" aria-label="For grown-ups" onClick={() => open("parent")}>
              <Icon name="parent" />
            </button>
          </div>
        </header>
        <section className="storybook" aria-hidden={panel ? true : undefined}>
          <div className="world" data-pose={reward?.advanced ? "happy" : talk.phase}>
            {hidden && !reward?.advanced ? (
              <Mystery scene={story.scene} open={hint} />
            ) : (
              <Princess wearing={outfit} custom={studio.custom} greet={(name) => play(["see-" + name])} />
            )}
            <button className="closet-button" onClick={() => open("closet")}>
              <Icon name="hanger" />
              My closet
            </button>
            <div className="studio-tools">
              <button className="round" aria-label="Magic mirror" onClick={() => open("mirror")}>
                {face ? <img src={face} alt="" /> : <Icon name="camera" size={22} />}
              </button>
              <button
                className="round open-studio"
                aria-label="Magic studio"
                data-job={studio.job?.kind}
                onClick={() => open("studio")}
              >
                <Icon name={studio.job?.kind === "ready" ? "star" : "wand"} size={22} />
                <small>
                  {studio.job?.kind === "ready"
                    ? "Ready!"
                    : studio.job?.kind === "making"
                      ? "Making…"
                      : "Create"}
                </small>
              </button>
            </div>
            {welcome &&
              !hidden &&
              !practice &&
              !reward &&
              !over &&
              !talk.review &&
              talk.phase === "idle" &&
              !panel && (
                <div className="mirror-hello">
                  <button onClick={() => open("mirror")}>
                    <Icon name="camera" />
                    Be the princess!
                  </button>
                  <button aria-label="Maybe later" onClick={dismissHello}>
                    <Icon name="close" size={19} />
                  </button>
                </div>
              )}
            {turn?.kind === "choose" && !practice && !reward && (
              <Invitation story={story} onClick={() => play(narration(trip))} />
            )}
            {over && <Confetti story={story} />}
            <Replay
              talk={talk}
              separate={!over}
              focus={!!talk.review?.pair && needsSound(lesson.growth?.trials ?? [], talk.review.pair.word)}
            />
          </div>
          <div className="activity">
            <button className="chapter" aria-label="Choose a story" onClick={() => open("stories")}>
              <Icon name="book" size={21} /> {story.title} <Icon name="next" size={17} />
            </button>
            <div className="progress" aria-label={trip.picks.length + " of 4"}>
              {[0, 1, 2, 3].map((i) => (
                <i key={i} className={i < trip.picks.length ? "lit" : i === trip.picks.length ? "now" : ""} />
              ))}
            </div>
            {reward?.advanced ? (
              <div className="cheer" role="status">
                <Icon name="sparkle" size={68} />
                <h2>{reward.reply ?? lines[reward.line]}</h2>
                <Radio
                  talk={talk}
                  win
                  hold={holdReward}
                  cue={reward.more ? "Say more" + (reward.paid ? "" : "  +1 ★") : "Wonderful!"}
                  bonus={!!reward.more && !reward.paid}
                  start={() => dismissReward(reward.more ?? reward.again)}
                  listen={() => play([reward.line])}
                  skip={() => dismissReward()}
                />
              </div>
            ) : model ? (
              <Practice
                lesson={lesson}
                mode={mode}
                shift={shift}
                talk={talk}
                start={() => prompt(lesson, [], true)}
                replay={showLine}
                skip={skip}
              />
            ) : (
              <>
                <div className="prompt">
                  <h2 aria-live="polite">{lines[turn?.question ?? story.id]}</h2>
                  <button
                    className="round replay"
                    onClick={() => (turn ? listenQuestion() : play([story.id]))}
                    aria-label="Listen again"
                  >
                    <Icon name="sound" />
                  </button>
                </div>
                {turn ? (
                  <>
                    <div className="choices">
                      {hidden ? (
                        <button className="clue" onClick={hint}>
                          <Icon name="sparkle" size={36} /> Show pictures
                        </button>
                      ) : (
                        turn.ids.map((id) => {
                          const item = itemOf(id);
                          const classes = [
                            id === miss && "miss",
                            id === help?.confirm && "confirm",
                            trip.misses > 0 && id === turn.target && "nudge",
                          ].filter(Boolean);
                          return (
                            <button
                              key={id}
                              className={"choice " + classes.join(" ")}
                              onClick={() => void choose(item)}
                              style={tint(item)}
                            >
                              <div className="sample">
                                <Picture item={item} />
                              </div>
                              <strong>
                                {label(shortName(item))}
                                {help?.confirm === id ? "?" : ""}
                              </strong>
                            </button>
                          );
                        })
                      )}
                    </div>
                    <Radio
                      talk={talk}
                      start={() => prompt(lesson, [], true, !!(miss || help))}
                      listen={listenQuestion}
                      cue={
                        miss && turn.target
                          ? "Try " + label(shortName(itemOf(turn.target))) + " or tap Next"
                          : independent
                            ? "Try it on your own!"
                            : template!.cue
                      }
                      skip={skip}
                    />
                  </>
                ) : (
                  <div className="ending">
                    <div className="souvenirs">
                      {trip.picks.slice(0, 3).map((id, i) => (
                        <button
                          key={id}
                          style={tint(itemOf(id))}
                          onClick={() =>
                            play([lineFor((["choose", "listen", "wish"] as const)[i], itemOf(id))])
                          }
                          aria-label={"Hear " + itemOf(id).name}
                        >
                          <Picture item={itemOf(id)} />
                        </button>
                      ))}
                    </div>
                    <button className="primary" onClick={() => start(nextStory(story).id)}>
                      Next story
                      <Icon name="next" />
                    </button>
                    <div className="ending-links">
                      {book.length > 0 && (
                        <button className="book-link" onClick={() => open("book")}>
                          <Icon name="book" size={21} /> My book
                        </button>
                      )}
                      <button className="again" onClick={() => start(story.id)}>
                        <Icon name="repeat" size={19} /> Play again
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
        {reward?.stars ? <Prize key={state.lastStarAt} count={reward.stars} /> : null}
        {panel === "closet" && (
          <Closet
            studio={studio}
            create={() => open("studio")}
            state={state}
            update={(next) => {
              if (!storeWardrobe(next)) return false;
              setState(next);
              return true;
            }}
            close={() => open()}
            sound={sound}
            wish={wish}
          />
        )}
        {panel === "studio" && (
          <Studio
            studio={studio}
            state={state}
            buy={(p) => {
              const paid = buyDesign(state, p);
              if (paid === state || !storeWardrobe(paid)) return false;
              setState(paid);
              studio.wear(p, paid);
              return true;
            }}
            wearing={outfit}
            sound={sound}
            close={() => open()}
          />
        )}
        {panel === "stories" && (
          <StoryShelf
            current={story.id}
            adventure={() => open("adventure")}
            start={start}
            close={() => open()}
            finished={book.map((p) => p.id)}
            read={() => open("book")}
          />
        )}
        {panel === "book" && book.length > 0 && <Book pages={book} close={() => open()} />}
        {panel === "parent" && (
          <Parent
            studio={studio}
            mirror={() => open("mirror")}
            attempts={lesson.attempts}
            help={lesson.help}
            level={mode === "auto" ? (lesson.adaptation?.step ?? 0) : mode}
            growth={lesson.growth}
            previewWord={(w) =>
              travel({ ...latest.current, growth: showWord(latest.current.growth, w, Date.now()) })
            }
            adaptation={lesson.adaptation}
            choice={mode}
            change={changeMode}
            close={() => open()}
            addStar={() => dress(credit(state, "", Date.now()))}
            reset={async () => {
              if (!(await updateFace()) || !(await studio.reset())) return false;
              dress(initialState());
              travel(lessonStart());
              setBook([]);
              save("book", []);
              save(STORE, null);
              save("onIsland", false);
              open();
              return true;
            }}
          />
        )}
        {panel === "mirror" && (
          <Mirror close={() => open()} dress={outfit.dress ?? "dress-pink"} choose={updateFace} />
        )}
      </main>
    </Face.Provider>
  );
}
