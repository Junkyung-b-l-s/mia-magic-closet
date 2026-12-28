import { useEffect, useState } from "react";
import { Picture } from "./Closet";
import { label, tint } from "./items";
import { Icon } from "./Icon";
import { missingWord, promptLine, type Lesson } from "./lesson";
import { lowerStep, nextStep, type Step, type Mode } from "./levels";
import { position } from "./sound";
import times from "./timings.json";
import { Radio } from "./TalkButton";
import type { useTalk } from "./useTalk";

const timings: Record<string, number[]> = times;

export function Follow({
  id,
  text,
  focus,
  gap = -1,
  spoken = "",
  timingsForLine,
}: {
  id: string;
  text: string;
  focus: string;
  gap?: number;
  spoken?: string;
  timingsForLine?: readonly number[];
}) {
  const [index, set] = useState(-1);
  const heard = spoken.toLowerCase().split(" ");
  let cursor = 0;
  useEffect(() => {
    const timer = setInterval(() => {
      const time = position(id);
      const starts = timingsForLine ?? timings[id];
      set(starts ? starts.filter((t) => t <= time).length - 1 : -1);
    }, 65);
    return () => clearInterval(timer);
  }, [id, timingsForLine]);
  return (
    <span className="follow" aria-label={text}>
      {text.split(" ").map((word, i) => {
        const found = heard.indexOf(word.toLowerCase().replace(/[.!?,]+$/, ""), cursor);
        const aligned = found >= 0;
        if (aligned) cursor = found + 1;
        return (
          <span
            key={i}
            data-gap={i === gap || undefined}
            data-heard={aligned || undefined}
            className={i === index ? "reading" : word.toLowerCase().startsWith(focus) ? "focus" : ""}
          >
            {word}{" "}
          </span>
        );
      })}
    </span>
  );
}

export function Practice({
  lesson,
  mode,
  shift,
  talk,
  start,
  replay,
  skip,
}: {
  lesson: Lesson;
  mode: Mode;
  shift: (step: Step) => void;
  talk: ReturnType<typeof useTalk>;
  start: () => void;
  replay: (rate: number) => void;
  skip: () => void;
}) {
  const { key, text, item, step } = promptLine(lesson, mode)!;
  const partial = lesson.practice!.partial && step >= 2;
  const latest = lesson.attempts
    .slice()
    .reverse()
    .find((a) => a.kind !== "closet");
  return (
    <div className="practice">
      <div className="practice-label">
        {latest?.heard && latest.fit ? <span>“{label(latest.heard)}”</span> : <span>Say it with Mia</span>}
      </div>
      <button className="model" onClick={() => replay(1)} aria-label="Hear the sentence" style={tint(item)}>
        <Picture item={item} />
        {partial ? (
          <span className="follow">
            {text
              .split(" ")
              .slice(0, key.startsWith("go-") ? 3 : 2)
              .join(" ")}{" "}
            ...
          </span>
        ) : (
          <Follow
            id={key}
            text={text}
            spoken={talk.live}
            focus={item.name.split(" ")[0]}
            gap={missingWord(text, latest)}
          />
        )}
        <span className="speaker">
          <Icon name="sound" size={21} />
        </span>
      </button>
      <div className="learn-tools">
        {step !== 0 && (
          <button className="change-step" onClick={() => shift(lowerStep(step))}>
            <Icon name="prev" size={16} /> Easier
          </button>
        )}
        <button className="slower" onClick={() => replay(0.84)}>
          <Icon name="repeat" size={18} /> Slowly
        </button>
        {step !== 4 && (
          <button className="change-step" onClick={() => shift(nextStep(step))}>
            More <Icon name="next" size={16} />
          </button>
        )}
      </div>
      <Radio
        talk={talk}
        start={start}
        listen={() => replay(1)}
        skip={skip}
        cue={step === 0 ? "One word is enough" : step === 1 ? "Try a short answer" : "Try the sentence"}
      />
    </div>
  );
}
