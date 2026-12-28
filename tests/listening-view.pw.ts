import { expect, test, type Page } from "@playwright/test";

// Hold the same in-progress caption while checking responsive geometry and tap targets.
async function steadyCaption(page: Page) {
  await page.addInitScript(() => {
    const events: Record<string, (message: unknown) => void> = {};
    const type = (partial: string) => events.partialresult?.({ event: "partialresult", result: { partial } });
    const Model = class {
      on(name: string, done: (event: any) => void) {
        if (name === "load") setTimeout(() => done({ event: "load", result: true }), 10);
      }
      KaldiRecognizer = class {
        on(name: string, action: (event: any) => void) {
          events[name] = action;
        }
        setWords() {}
        acceptWaveformFloat() {}
        remove() {}
      };
    };
    Object.assign(window, { Vosk: { Model }, type });
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => {
          const c = new AudioContext();
          const dest = c.createMediaStreamDestination();
          const track = dest.stream.getAudioTracks()[0];
          const stop = track.stop.bind(track);
          track.stop = () => {
            stop();
            void c.close();
          };
          return dest.stream;
        },
      },
    });
  });
  await page.addInitScript(() => localStorage.setItem("showcase.speakingStep", "2"));
  await page.goto("/");
  await page.getByRole("button", { name: "Mute" }).click();
}

test("Live words, highlighted model and the stop control fit tablet, landscape and portrait layouts", async ({
  page,
}) => {
  test.setTimeout(55000);
  await steadyCaption(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const sizes = [
    [1280, 752],
    [800, 1232],
    [1024, 592],
    [600, 976],
    [960, 552],
    [768, 1024],
    [1366, 768],
    [1180, 690],
    [320, 568],
    [390, 844],
    [844, 390],
  ];
  const failures: string[] = [];
  for (const view of ["story", "practice", "closet"]) {
    if (view === "story") await button("Record").click();
    if (view === "practice") {
      await button("Blue").click();
      await button("Record").click();
    }
    if (view === "closet") {
      await button("My closet").click();
      await button("Say a wish").click();
    }
    await expect(page.locator(".talk.listening")).toBeVisible();
    const say = (arg: string) => page.evaluate((text) => (window as any).type(text), arg);
    await say("i want");
    await expect(page.locator(".live-words")).toHaveText("I want");
    await expect(page.locator(".listening[data-ready]")).toHaveCount(0);
    if (view === "practice") await expect(page.locator(".follow [data-heard]")).toHaveCount(2);
    await say(view === "closet" ? "i want the rainbow necklace" : "i want the blue dress");
    await expect(page.locator(".listening[data-ready]")).toBeVisible();
    if (view === "practice") await expect(page.locator(".follow [data-heard]")).toHaveCount(5);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      // On rotation WebKit may report the new innerHeight an extra frame before
      // viewport units and media queries use the same size. Wait only for the
      // viewport, never for the controls whose position we are testing.
      await page.waitForFunction(
        ([w, h]) => {
          if (!matchMedia("(width: " + w + "px) and (height: " + h + "px)").matches) return false;
          const ruler = document.createElement("div");
          ruler.style.cssText =
            "position:fixed;visibility:hidden;left:0;top:0;width:100vw;height:100svh;pointer-events:none";
          document.body.appendChild(ruler);
          const rect = ruler.getBoundingClientRect();
          ruler.remove();
          return Math.round(rect.width) === w && Math.round(rect.height) === h;
        },
        [width, height],
        { timeout: 2000 },
      );
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      });
      const check = await page.evaluate(() => {
        const issues: string[] = [];
        const caption = document.querySelector(".live-words")!;
        const last = caption.lastElementChild!.getBoundingClientRect();
        for (const cls of [".talk.listening", ".stop-listening", ".live-words"]) {
          const el = document.querySelector(cls)!;
          const b = el.getBoundingClientRect();
          if (b.top < 0 || b.bottom > innerHeight + 1 || b.left < 0 || b.right > innerWidth + 1)
            issues.push(cls + " out " + Math.round(b.bottom));
          if (
            cls !== ".live-words" &&
            !el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
          )
            issues.push(cls + " obscured");
        }
        if (
          last.bottom > innerHeight + 1 ||
          !caption.contains(document.elementFromPoint(last.x + last.width / 2, last.y + last.height / 2))
        )
          issues.push("last word hidden");
        if (document.body.scrollWidth > innerWidth) issues.push("wide");
        return issues;
      });
      if (check.length) failures.push([view, width, height, ...check].join(" "));
      if (process.env.SHOTS)
        await page.screenshot({ path: process.env.SHOTS + "/caption-" + view + width + ".png" });
    }
    await button("Cancel recording").click();
  }
  expect(failures).toEqual([]);
});
