import { useCallback, useEffect, useRef, useState } from "react";
import { listenLocal, prepare } from "./localVoice";
import { secondListen } from "./secondListen";
import { assisted } from "./adventure/secondChance";
import { useReview, type Speaker } from "./useReview";
import { hearChoice, wordSpan, spokenSpan, type HeardChoice } from "./hearing";
import { wordClip } from "./levels";
import { releaseAnalysis, type Sample } from "./assess";
import { cleanText } from "./words";
import { lines } from "./sound";
import { replayMode } from "./recording";
import { interpret, type Match } from "./words";
import type { Item } from "./wardrobe";

type Phase = "idle" | "speaking" | "preparing" | "listening";
type Answer = (item: Item, answer: Match, sample?: Sample) => void;
type DesignInput = {
  grammar: string;
  valid: (text: string) => boolean;
  canSubmit: (text: string) => boolean;
  received: (line: string) => void;
};
import type { Evidence, Reply } from "./adventure/speech";
import type { Readiness } from "./turn";
type AdventureInput = {
  grammar: string;
  valid: (text: string) => Readiness;
  assess: (result: Evidence) => Reply | undefined;
  canRetry?: (text: string) => boolean;
  target: () => { word: string; wordKey: string; example: string };
  received: (answer: Reply | undefined, sample?: Sample, voiced?: boolean) => void;
};
type Options = {
  adventure?: AdventureInput;
  design?: DesignInput;
  story?: { easy: boolean; longer?: boolean; onUnclear: (confirm?: string, take?: "word" | "long") => void };
  practice?: boolean;
  retry?: string;
  closet?: boolean;
  example?: (item: Item, match: Match) => string;
};

export function useTalk() {
  const { award, review, playing, play, remember, speak, halt, forget, helpReplay } = useReview();
  const controller = useRef<AbortController>();
  const [phase, setPhase] = useState<Phase>("idle");
  const submission = useRef<AbortController>();
  const [live, setLive] = useState("");
  const [ready, setReady] = useState(false);
  const done = useCallback(() => submission.current?.abort(), []);
  const [notice, setNotice] = useState("");
  const meter = useRef<HTMLSpanElement>(null);
  const stop = useCallback(() => {
    controller.current?.abort();
    controller.current = undefined;
    submission.current = undefined;
    setLive("");
    setReady(false);
    setPhase("idle");
    setNotice("");
    halt();
  }, [halt]);
  const discard = useCallback(() => {
    stop();
    forget();
  }, [stop, forget]);
  function replay(who: Speaker) {
    stop();
    if (playing !== who) void play(who);
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        discard();
        releaseAnalysis();
      }
    };
    window.addEventListener("pagehide", discard);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", discard);
      document.removeEventListener("visibilitychange", hide);
      discard();
    };
  }, [discard]);

  async function ask(
    prompt: string[],
    ids: string[],
    sound: boolean,
    onAnswer: Answer,
    options: Options = {},
  ) {
    stop();
    const turn = (controller.current = new AbortController());
    const signal = turn.signal;
    try {
      setPhase("speaking");
      void prepare().catch(() => {});
      await speak(prompt, sound);
      if (signal.aborted) return;
      const submit = (submission.current = new AbortController());
      let manual = false;
      const result = await listenLocal(
        ids,
        signal,
        setPhase,
        (level) => {
          meter.current?.style.setProperty("--volume", String(level));
        },
        (text) => {
          setLive(text);
          setReady(
            options.adventure
              ? manual || options.adventure.valid(text) !== "wait"
              : options.design
                ? options.design.canSubmit(text)
                : manual || (!text.includes("…") && !!interpret(ids, text)),
          );
        },
        submit.signal,
        replayMode() === "off" ? undefined : forget,
        options.design ?? options.adventure,
        options.story || options.adventure
          ? {
              easy: options.story?.easy ?? false,
              rescue: !!options.adventure,
              longer: options.story?.longer,
              onVoice: () => {
                manual = true;
                setReady(true);
              },
            }
          : undefined,
      );
      if (signal.aborted) return;
      submission.current = undefined;
      setLive("");
      setReady(false);
      if (options.adventure) {
        const job = options.adventure;
        let reply = job.assess(result);
        if (!reply && result.clip && result.voiced && job.canRetry?.(result.text)) {
          setPhase("preparing");
          const other = await secondListen(result.clip, job.grammar, signal).catch(() => undefined);
          if (signal.aborted || document.hidden) {
            result.clip.samples.fill(0);
            return;
          }
          const rescued = other && job.assess(other);
          if (rescued) reply = assisted(rescued);
        }
        stop();
        const target = job.target();
        const span =
          reply && !reply.keyOnly && result.clip
            ? spokenSpan(result.clip, result.tokens, target.word)
            : undefined;
        remember(
          result.clip,
          target.example,
          result.voiced || !!result.text,
          span?.word === target.word ? { ...span, key: target.wordKey } : undefined,
        );
        job.received(
          reply,
          span && result.clip ? { clip: result.clip, span } : undefined,
          result.voiced || !!result.text,
        );
        return;
      }
      if (options.design) {
        stop();
        remember(result.clip, undefined, !!result.text);
        if (!result.text) setNotice("Try again or pick a picture.");
        else options.design.received(result.text);
        void speak([], sound);
        return;
      }
      const { match, confirm }: HeardChoice = options.story
        ? hearChoice(ids, result)
        : { match: result.confidence >= 0.48 ? interpret(ids, result.text) : undefined };
      const span =
        options.story && result.clip && match ? wordSpan(result.clip, result.tokens, match) : undefined;
      const key = span && match ? wordClip(match.item, span.word) : undefined;
      remember(
        result.clip,
        match
          ? (options.example?.(match.item, match) ?? match.item.id)
          : options.practice
            ? options.retry
            : undefined,
        !!result.text,
        span && key && cleanText(lines[key] ?? "") === span.word ? { ...span, key } : undefined,
      );
      if (match) {
        setPhase("speaking");
        onAnswer(match.item, match, span && result.clip ? { clip: result.clip, span } : undefined);
      } else {
        stop();
        if (options.story && (result.voiced || result.text || result.clip)) {
          setNotice(
            options.practice
              ? "Try one word or tap Next"
              : confirm
                ? "Is this it? Tap or say it again."
                : "Tap a picture or Next",
          );
          options.story.onUnclear(
            confirm,
            result.clip ? (result.tokens.length <= 1 ? "word" : "long") : undefined,
          );
          void speak([], sound);
          return;
        }
        if (!result.text) {
          setNotice(result.clip ? "Listen back or try again." : "Ready? Tap the mic to talk.");
          return;
        }
        setNotice(
          options.practice
            ? "Try again or tap Next"
            : options.closet
              ? "Say the full name or tap a picture"
              : "Try again or tap a picture",
        );
        void speak(options.retry ?? [], sound);
      }
    } catch (error) {
      if (signal.aborted) return;
      stop();
      const denied =
        error instanceof Error && ["NotAllowedError", "SecurityError", "NotFoundError"].includes(error.name);
      const fallback = options.practice ? "Tap Next to keep playing" : "Tap a picture to keep playing";
      setNotice(denied ? (options.practice ? "Mic off. Tap Next!" : "Mic off. Tap a picture!") : fallback);
    }
  }
  const design = (input: DesignInput, sound: boolean) => ask([], [], sound, () => {}, { design: input });
  const adventure = (input: AdventureInput, sound: boolean) =>
    ask([], [], sound, () => {}, { adventure: input });
  return {
    adventure,
    design,
    helpReplay,
    award,
    review,
    playing,
    replay,
    discard,
    speak,
    ask,
    phase,
    notice,
    stop,
    done,
    live,
    ready,
    meter,
    active: () => !!controller.current,
  };
}
