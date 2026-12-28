import { type CSSProperties } from "react";
import { Icon } from "./Icon";
import { type Story, stories } from "./stories";
import { Sheet } from "./Closet";
import { Animal } from "./Animal";

export function Invitation({ story, onClick }: { story: Story; onClick: () => void }) {
  return (
    <button className="letter" onClick={onClick} aria-label="Hear the invitation">
      <Animal id={story.guest} />
      <svg viewBox="0 0 100 65" aria-hidden="true">
        <rect x="3" y="4" width="94" height="58" fill="#fff0ba" stroke="#fff" strokeWidth={5} rx="9" />
        <path d="M5 60 50 24 95 60" fill="#ffe09d" stroke="#e9b876" strokeWidth={2} />
        <path
          d="M4 8 43 36Q50 41 57 36L96 8Q96 4 89 4H11Q4 4 4 8"
          fill="#fff6e7"
          stroke="#f3bc79"
          strokeWidth={2}
        />
        <circle cx="50" cy="37" r="13" fill="#dc5075" stroke="#f88397" strokeWidth="3" />
        <path d="M50 44Q38 34 46 32L50 34 54 32Q62 34 50 44" fill="#ffdf83" />
      </svg>
      <Icon name="sparkle" size={24} />
    </button>
  );
}

export function Mystery({ scene, open }: { scene: string; open: () => void }) {
  return (
    <div className="mystery" style={{ backgroundImage: "url(/places/" + scene + ".webp)" }}>
      <button onClick={open} aria-label="Open the mystery box">
        <svg viewBox="0 0 240 236" aria-hidden="true">
          <g strokeLinejoin="round" strokeWidth={6}>
            <path
              d="M120 75Q12 62 47 17Q79-12 120 75Q165-12 194 17Q225 62 120 75Z"
              fill="#f7648e"
              stroke="#ffeabd"
            />
            <rect x="29" y="78" width="182" height="141" fill="#ac83e9" stroke="#fff2d8" rx="15" />
            <path d="M32 113H208" stroke="#7955b0" />
            <rect x="15" y="59" width="210" height="47" fill="#caa5fc" stroke="#fff2d8" rx="13" />
            <path d="M100 60H140V217H100Z" fill="#fd86ad" stroke="#fff1cc" />
            <path
              d="M44 127l8 17 13 4-13 5-8 17-5-17-10-5 10-4zM182 154l8 17 13 4-13 5-8 17-5-17-10-5 10-4z"
              fill="#ffe27e"
            />
            <circle cx="120" cy="124" r="50" fill="#ffda68" stroke="#fffbda" />
          </g>
          <text x="120" y="150" textAnchor="middle" fontSize="80" fontWeight={1000} fill="#724295">
            ?
          </text>
        </svg>
      </button>
    </div>
  );
}

export function StoryShelf({
  current,
  adventure,
  close,
  start,
  finished,
  read,
}: {
  finished: string[];
  read: () => void;
  current: string;
  adventure: () => void;
  close: () => void;
  start: (id: string) => void;
}) {
  return (
    <Sheet name="library" title="Choose a story" close={close}>
      <div className="story-grid">
        {stories.map((story) => (
          <button
            className="cover"
            key={story.id}
            onClick={() => start(story.id)}
            aria-pressed={current === story.id}
            style={{ "--scene": "url(/places/" + story.scene + ".webp)" } as CSSProperties}
          >
            <img src={"/outfits/" + story.guest + ".webp"} alt="" />
            {finished.includes(story.id) && (
              <span className="badge" aria-hidden="true">
                <Icon name="star" size={22} />
              </span>
            )}
            <strong>{story.title}</strong>
          </button>
        ))}
      </div>
      <button className="book-link q-shelf" onClick={adventure}>
        <Icon name="sparkle" />
        Adventure
      </button>
      {finished.length > 0 && (
        <button className="book-link" onClick={read} aria-label="My book">
          <Icon name="book" /> My book{" "}
          <span>
            {finished.length} / {stories.length}
          </span>
        </button>
      )}
    </Sheet>
  );
}

export function Confetti({ story }: { story: Story }) {
  return (
    <div className={"confetti " + story.id} aria-hidden="true">
      {Array.from({ length: 38 }, (_, i) => (
        <i
          key={i}
          style={
            {
              "--x": ((i * 37) % 100) + "%",
              "--wind": (i % 2 ? 1 : -1) * (10 + ((i * 13) % 40)) + "px",
              "--hue": (i * 41) % 360,
              "--d": 2.2 + (i % 6) * 0.42 + "s",
              "--t": -0.14 * (i % 17) + "s",
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
