import { useEffect, useRef, useState } from "react";
import { reading, type Page } from "./collection";
import { Picture, Sheet } from "./Closet";
import { tint } from "./items";
import { Icon } from "./Icon";
import { Follow } from "./Practice";
import { Princess } from "./Princess";
import { storyById } from "./stories";
import { breath, lines, quiet, say } from "./sound";
import "./book.css";

export function Book({ pages, close }: { pages: Page[]; close: () => void }) {
  const [index, show] = useState(0);
  const [current, light] = useState("");
  const playId = useRef(0);
  const page = pages[index];
  const story = storyById(page.id);
  const script = reading(page);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) stop();
    };
    window.addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", hide);
      playId.current++;
      quiet();
    };
  }, []);
  function stop() {
    playId.current++;
    quiet();
    light("");
  }
  async function read(ids: string[]) {
    stop();
    const token = playId.current;
    for (const [i, id] of ids.entries()) {
      if (i > 0) await breath();
      if (playId.current !== token) return;
      light(id);
      await say(id, true);
      if (playId.current !== token) return;
    }
    light("");
  }
  function turn(delta: number) {
    stop();
    show((index + delta + pages.length) % pages.length);
  }
  return (
    <Sheet name="book" title="My book" close={close}>
      <section className="spread">
        <div className="illustration" data-pose={current ? "speaking" : "idle"}>
          <Princess wearing={page.wearing} />
        </div>
        <div className="story-lines">
          <h3>{story.title}</h3>
          {script.map(({ key, item }) => (
            <button
              key={key}
              style={tint(item)}
              aria-pressed={current === key}
              onClick={() => void read([key])}
            >
              <Picture item={item} />
              {current === key ? (
                <Follow text={lines[key]} id={key} focus={item.name.split(" ")[0]} />
              ) : (
                <span>{lines[key]}</span>
              )}
              <Icon name="sound" size={19} />
            </button>
          ))}
          <div className="book-controls">
            {pages.length > 1 && (
              <button className="round" onClick={() => turn(-1)} aria-label="Previous page">
                <Icon name="prev" />
              </button>
            )}
            <button
              className="primary small"
              onClick={current ? stop : () => void read(script.map((row) => row.key))}
            >
              <Icon name={current ? "stop" : "play"} size={20} />
              {current ? "Stop" : "Read to me"}
            </button>
            {pages.length > 1 && (
              <button className="round" onClick={() => turn(1)} aria-label="Next page">
                <Icon name="next" />
              </button>
            )}
          </div>
          <div className="page-number" aria-live="polite">
            {index + 1} / {pages.length}
          </div>
        </div>
      </section>
    </Sheet>
  );
}
