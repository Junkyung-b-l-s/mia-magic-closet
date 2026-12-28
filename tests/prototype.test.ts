import { describe, expect, it } from "vitest";
import {
  STAR_GAP_MS,
  describeWardrobe,
  giveStar,
  initialState,
  unlockItem,
  wearItem,
  type Result,
} from "../src/wardrobe";

// Local replay of the four client-tool operations from the original prototype.
// No SDK, account, recorded conversation, model or learner state is involved.
function replay() {
  let state = initialState();
  const apply = (result: Result) => {
    state = result.state;
    return result;
  };
  return {
    give_star: ({ word }: { word: string }, at: number) => apply(giveStar(state, word, at)),
    unlock_item: ({ item }: { item: string }) => apply(unlockItem(state, item)),
    wear_item: ({ item }: { item: string }) => apply(wearItem(state, item)),
    get_wardrobe: () => describeWardrobe(state),
  };
}

describe("Offline replay of the prototype's four tool calls", () => {
  it("charges once, keeps ownership and lets the player switch back", () => {
    const game = replay();
    const choice = { item: "blue dress" };
    const t = 10_000;
    expect(game.wear_item(choice).ok).toBe(false);
    expect(game.give_star({ word: "Blue!" }, t).ok).toBe(true);
    expect(game.give_star({ word: "Blue!" }, t + 1).ok).toBe(false);
    expect(game.unlock_item(choice).ok).toBe(false);
    expect(game.get_wardrobe()).toContain("Stars: 1.");
    expect(game.give_star({ word: "I want blue." }, t + STAR_GAP_MS).ok).toBe(true);
    expect(game.get_wardrobe()).toContain("Can unlock now: blue dress");
    const purchase = game.unlock_item(choice);
    expect(purchase.ok).toBe(true);
    expect(purchase.state.stars).toBe(0);
    expect(purchase.state.wearing.dress).toBe("dress-blue");
    expect(game.unlock_item(choice).state.owned).toEqual(purchase.state.owned);
    expect(game.wear_item({ item: "pink dress" }).state.wearing.dress).toBe("dress-pink");
    expect(game.wear_item(choice).state.wearing.dress).toBe("dress-blue");
    const text = game.get_wardrobe();
    expect(text).toContain("Stars: 0.");
    expect(text).toContain("Wearing: blue dress");
    expect(text).not.toContain("I want blue.");
  });

  it("leaves the game unchanged when a requested name is ambiguous", () => {
    const game = replay();
    const before = game.get_wardrobe();
    expect(game.unlock_item({ item: "rainbow" }).ok).toBe(false);
    expect(game.wear_item({ item: "crown" }).ok).toBe(false);
    expect(game.get_wardrobe()).toBe(before);
  });
});
