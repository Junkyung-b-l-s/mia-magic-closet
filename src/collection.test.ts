import { it, expect } from "vitest";
import { initialState } from "./wardrobe";
import { loadBook, remember, reading } from "./collection";
import { begin, stories } from "./stories";
import { lines } from "./sound";

const album = stories.map((s) => ({
  ...begin(s.id),
  picks: [s.first[2], s.find[1], s.wish[2], s.first[2]],
}));
it("reconstructs six completed pictures with all four spoken sentences", () => {
  const pages = loadBook(album);
  expect(pages).toHaveLength(6);
  expect(reading(pages[0]).map((row) => lines[row.key])).toEqual([
    "I want the blue dress.",
    "I see a bunny!",
    "I like the heart wand.",
    "My dress is blue.",
  ]);
  for (const page of pages) {
    expect(
      reading(page)
        .map((row) => lines[row.key])
        .every(Boolean),
    ).toBe(true);
    expect(page.wearing.place).toBe(stories.find((s) => s.id === page.id)?.scene);
  }
});
it("replaying a chapter replaces its last picture without changing owned clothes", () => {
  const wardrobe = initialState();
  const pages = loadBook(album);
  const newest = remember(
    pages,
    { ...album[0], picks: ["dress-pink", "pet-bunny", "wand-star", "dress-pink"] },
    wardrobe.wearing,
  );
  expect(newest.length).toBe(6);
  expect(newest[0].wearing.wand).toBe("wand-star");
  expect(wardrobe).toEqual(initialState());
  expect(loadBook(newest)).toEqual(newest);
});
it("never restores incomplete, made up or mismatched story snapshots", () => {
  expect(
    loadBook([null, begin(), { ...album[2], id: "missing" }, { ...album[0], picks: album[1].picks }]),
  ).toEqual([]);
  expect(
    loadBook([{ ...album[0], wearing: { necklace: "http://example.com", crown: "wand-heart" } }])[0].wearing
      .crown,
  ).toBeUndefined();
});
