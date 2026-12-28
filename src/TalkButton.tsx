import { useSyncExternalStore } from "react";
import { activeClip, subscribeSound } from "./sound";
import { replayMode } from "./recording";
import { Icon } from "./Icon";
import type { useTalk } from "./useTalk";

type Talk = ReturnType<typeof useTalk>;

export function Caption({ text }: { text: string }) {
  const tokens = text.split(" ");
  // Keep the child’s latest words readable even on a small phone.
  return (
    <span className="live-words" aria-label={text}>
      {tokens.length > 10 ? "… " : ""}
      {tokens.slice(-10).map((word, i) => (
        <span key={i + word}>{word} </span>
      ))}
    </span>
  );
}

export function ListeningControls({ talk, compact }: { talk: Talk; compact?: boolean }) {
  return (
    <div className={"answer-bar" + (compact ? " mini" : "")}>
      <button
        className="primary talk listening"
        onClick={talk.ready ? talk.done : talk.stop}
        aria-label="Stop"
        data-ready={talk.ready || undefined}
      >
        <span ref={talk.meter} className="meter" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        Stop
      </button>
      <button className="stop-listening" aria-label="Cancel recording" onClick={talk.discard}>
        <Icon name="close" size={23} />
      </button>
    </div>
  );
}

function RadioIcon({ name }: { name: "mic" | "play" | "sound" }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width="25"
      height="25"
      aria-hidden="true"
      className={"radio-icon radio-" + name}
      fill="currentColor"
    >
      {name === "mic" ? (
        <>
          <rect x="16" y="3" width="16" height="27" rx="8" />
          <path
            d="M8 20a16 16 0 0 0 32 0M24 36v9M15 45h18"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : name === "play" ? (
        <path d="M8 5q0-3 3-2l33 19q3 2 0 4L11 45q-3 1-3-2Z" />
      ) : (
        <>
          <path d="M1 16h9L23 5v38L10 32H1Z" />
          <path
            d="M29 15q9 9 0 18M36 7q16 17 0 34"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

// Same three positions and 16 lights as Rescue Radio. A stop after speech
// submits that turn. Cancel always releases the mic without a vote.
export function Radio({
  talk,
  start,
  listen,
  skip,
  cue,
  hold,
  advance,
  win = false,
  bonus = false,
}: {
  talk: Talk;
  start: () => void;
  listen: () => void;
  skip: () => void;
  cue: string;
  hold?: () => void;
  advance?: { stay: () => void; countdown: number };
  win?: boolean;
  bonus?: boolean;
}) {
  const clip = useSyncExternalStore(subscribeSound, activeClip);
  const me = talk.playing === "me";
  const recording = !win && talk.phase === "listening";
  const waiting = !win && (talk.phase === "preparing" || talk.phase === "speaking");
  const disabled = replayMode() === "off";
  const hearing = !!clip && !talk.playing;
  const note = me
    ? "Your voice!"
    : win || advance
      ? cue
      : talk.notice ||
        (talk.phase === "preparing" ? "Getting ready…" : hearing ? "Listen, then speak!" : cue);
  const relay = () => {
    hold?.();
    talk.replay("me");
  };
  const hear = () => {
    hold?.();
    if (hearing) talk.stop();
    else listen();
  };
  const record = () => {
    if (recording) {
      if (talk.ready) talk.done();
      else talk.stop();
    } else if (waiting) talk.stop();
    else start();
  };
  const label = recording ? "Stop" : waiting ? "Cancel" : "Record";
  return (
    <div className="radio-deck" role="group" aria-label="Voice practice">
      <div className="radio-feedback">
        <p className={"cue" + (talk.live ? " transcribing" : "")} role="status" aria-atomic="true">
          {talk.live ? <Caption text={talk.live} /> : note}
        </p>
        <span
          key={recording ? "live" : "idle"}
          ref={recording ? talk.meter : undefined}
          className="radio-meter"
          aria-hidden="true"
        >
          {Array.from({ length: 16 }, (_, i) => (
            <b key={i}>
              <i style={{ opacity: "clamp(0, calc(var(--volume,0) * 16 - " + i + "), 1)" }} />
            </b>
          ))}
        </span>
      </div>
      <div className="radio-row" data-replay={disabled ? "off" : "on"}>
        <button
          className="radio-key hear"
          aria-label="Listen"
          aria-pressed={hearing}
          disabled={recording}
          onClick={hear}
        >
          <RadioIcon name="sound" />
          <span>Listen</span>
        </button>
        <button
          className={
            "radio-key talk " +
            (recording ? "listening" : waiting ? "preparing" : "record") +
            (bonus ? " say-more" : "")
          }
          aria-label={label}
          data-ready={(recording && talk.ready) || undefined}
          onClick={record}
        >
          <RadioIcon name="mic" />
          <span>{label}</span>
        </button>
        {!disabled && (
          <button
            className="radio-key my-voice"
            aria-label="My voice"
            aria-pressed={me}
            disabled={!talk.review}
            onClick={relay}
          >
            <RadioIcon name="play" />
            <span>My voice</span>
          </button>
        )}
      </div>
      <div className="radio-bottom">
        {recording && (
          <button
            className="stop-listening radio-key cancel-take"
            aria-label="Cancel recording"
            onClick={talk.discard}
          >
            <Icon name="close" size={18} /> Cancel
          </button>
        )}
        {advance && (
          <button className="radio-key stay" onClick={advance.stay} aria-label="Stay here">
            <span aria-hidden="true">Ⅱ</span> Stay
          </button>
        )}
        <button className="radio-key skip" onClick={skip}>
          {!!advance?.countdown && (
            <i
              aria-hidden="true"
              className="flow-time"
              style={{ animationDuration: advance.countdown + "ms" }}
            />
          )}
          Next <span aria-hidden="true">›</span>
        </button>
      </div>
    </div>
  );
}
