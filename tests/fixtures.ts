import type { Page } from "@playwright/test";
import { join } from "node:path";

export async function scriptedMic(page: Page, script: string[], nextDelay = 0.44, keepPosition = false) {
  const folder = process.env.MIA_REPLY;
  if (folder)
    await page.route("**/sample/*.mp3", (route) => {
      const file = new URL(route.request().url()).pathname.split("/").pop()!;
      return route.fulfill({ path: join(folder, file), contentType: "audio/mpeg" });
    });
  await page.addInitScript(
    ({
      phrases,
      from,
      nextDelay,
      keepPosition,
    }: {
      phrases: string[];
      from: string;
      nextDelay: number;
      keepPosition: boolean;
    }) => {
      const tracks: MediaStreamTrack[] = [];
      const events: { time: number; id: string; role: string }[] = [];
      const log = (role: string, id: string) => events.push({ time: performance.now(), id, role });
      Object.assign(window, { tracks, events });
      const audio = window.Audio;
      // The browser still decodes the real prompt files and uses the production audio worklet.
      window.Audio = class extends audio {
        constructor() {
          super();
          this.addEventListener("playing", () => log("mia", this.src.split("/").pop()!.split(".")[0]));
          this.addEventListener("ended", () => log("end", "mia"));
        }
      } as any;
      let index = keepPosition ? Number(sessionStorage.getItem("qa-mic-index")) : 0;
      const getUserMedia = async () => {
        const id = phrases[index++];
        if (keepPosition) sessionStorage.setItem("qa-mic-index", String(index));
        if (!id) throw new DOMException("No more lines", "NotFoundError");
        const c = new AudioContext();
        const dest = c.createMediaStreamDestination();
        const signal = c.createBufferSource();
        const buf = await (await fetch(from + id + ".mp3")).arrayBuffer();
        signal.buffer = await c.decodeAudioData(buf);
        signal.connect(dest);
        const track = dest.stream.getAudioTracks()[0];
        tracks.push(track);
        const stop = track.stop.bind(track);
        track.stop = () => {
          stop();
          void c.close().catch(() => {});
        };
        signal.start(c.currentTime + (index > 1 ? nextDelay : 0.44));
        log("input", id);
        return dest.stream;
      };
      Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia } });
    },
    { phrases: script, nextDelay, keepPosition, from: folder ? "/sample/" : "/mia/" },
  );
}
