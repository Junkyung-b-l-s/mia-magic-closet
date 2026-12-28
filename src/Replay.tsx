import { Icon } from "./Icon";
import type { useTalk } from "./useTalk";
import "./replay.css";

export function Replay({
  talk,
  separate = false,
  focus = false,
}: {
  separate?: boolean;
  focus?: boolean;
  talk: Pick<ReturnType<typeof useTalk>, "review" | "playing" | "replay" | "discard">;
}) {
  const { review, playing } = talk;
  if (!review) return null;
  return (
    <div className="voice-review" role="group" aria-label="Listen and compare">
      {!separate && (
        <button
          className="my-voice"
          aria-pressed={playing === "me"}
          aria-label="My voice"
          onClick={() => talk.replay("me")}
        >
          <Icon name={playing === "me" ? "stop" : "play"} size={17} /> My voice
          <span className="voice-bars" aria-hidden="true">
            {review.bars.map((height, i) => (
              <i
                key={i}
                style={{ height, animationDelay: (i * review.seconds) / review.bars.length + "s" }}
              />
            ))}
          </span>
        </button>
      )}
      {review.example && (
        <button
          className="mia-voice"
          aria-pressed={playing === "mia"}
          aria-label="Mia’s example"
          onClick={() => talk.replay("mia")}
        >
          <Icon name={playing === "mia" ? "stop" : "sound"} size={18} />
          Mia
        </button>
      )}
      {review.pair && (
        <button
          className="compare-voice"
          data-practice-sound={focus || undefined}
          aria-pressed={playing === "both"}
          aria-label={"Compare " + review.pair.word}
          onClick={() => talk.replay("both")}
        >
          <Icon name={playing === "both" ? "stop" : "repeat"} size={17} />
          {review.pair.word}
        </button>
      )}
      <button className="erase-take" aria-label="Clear recording" onClick={talk.discard}>
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}
