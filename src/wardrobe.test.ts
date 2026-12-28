import { describe, expect, it } from "vitest";
import {
  ITEMS,
  costumes,
  buyDesign,
  studioPrices,
  collected,
  saveState,
  STAR_GAP_MS,
  describeWardrobe,
  findItem,
  giveStar,
  initialState,
  loadState,
  takeOff,
  unlockItem,
  wearItem,
} from "./wardrobe";

import { interpret, lineFor } from "./words";
import { closetLines } from "./dialogue";
describe("findItem", () => {
  it("matches a full name, a phrase around it, and one unambiguous word", () => {
    expect(findItem("blue dress")?.id).toBe("dress-blue");
    expect(findItem("I want the Blue Dress, please!")?.id).toBe("dress-blue");
    expect(findItem("garden")?.id).toBe("place-garden");
    expect(findItem("purple")?.id).toBe("dress-purple");
    expect(findItem("the wedding one")?.id).toBe("dress-wedding");
  });

  it("returns nothing when the phrase could mean several items", () => {
    expect(findItem("dress")).toBeUndefined();
    expect(findItem("rainbow")).toBeUndefined(); // dress, crown, wand, wings, ...
    expect(findItem("crown")).toBeUndefined();
  });

  it("picks the item whose full name was said, even when one word fits many", () => {
    expect(findItem("rainbow dress")?.id).toBe("dress-rainbow");
    expect(findItem("I want the rainbow crown")?.id).toBe("crown-rainbow");
    expect(findItem("unicorn!")?.id).toBe("pet-unicorn");
    expect(findItem("hanbok")?.id).toBe("dress-hanbok");
    expect(findItem("")).toBeUndefined();
    expect(findItem("dinosaur")).toBeUndefined();
  });
});

describe("stars", () => {
  it("gives one star per answer and records the word", () => {
    const r = giveStar(initialState(), "pink", 10_000);
    expect(r.ok).toBe(true);
    expect(r.state.stars).toBe(1);
    expect(r.state.spoken.map((s) => s.word)).toEqual(["pink"]);
  });

  it("does not give a burst of stars for one sentence", () => {
    const first = giveStar(initialState(), "pink", 10_000);
    const second = giveStar(first.state, "pink", 10_000 + STAR_GAP_MS - 1);
    expect(second.ok).toBe(false);
    expect(second.state.stars).toBe(1);
    const third = giveStar(first.state, "blue", 10_000 + STAR_GAP_MS);
    expect(third.state.stars).toBe(2);
  });
});

describe("unlocking and wearing", () => {
  it("starts with the free items owned and worn", () => {
    const s = initialState();
    const free = ITEMS.filter((i) => i.cost === 0).map((i) => i.id);
    expect(s.owned).toEqual(free);
    expect(s.wearing.dress).toBe("dress-pink");
    expect(s.wearing.place).toBe("place-castle");
    expect(s.wearing.magic).toBeUndefined();
  });

  it("refuses to unlock without enough stars and says how many are missing", () => {
    const r = unlockItem({ ...initialState(), stars: 1 }, "gold dress");
    expect(r.ok).toBe(false);
    expect(r.message).toContain("Need 3 more");
    expect(r.state.owned).not.toContain("dress-gold");
  });

  it("spends stars, owns the item, and puts it on", () => {
    const rich = { ...initialState(), stars: 5 };
    const r = unlockItem(rich, "blue dress");
    expect(r.ok).toBe(true);
    expect(r.state.stars).toBe(3);
    expect(r.state.owned).toContain("dress-blue");
    expect(r.state.wearing.dress).toBe("dress-blue");
  });

  it("never charges twice for an item already owned", () => {
    const rich = { ...initialState(), stars: 5 };
    const once = unlockItem(rich, "sparkles").state;
    const twice = unlockItem(once, "sparkles");
    expect(twice.state.stars).toBe(once.stars);
    expect(twice.ok).toBe(true);
  });

  it("will not wear a locked item", () => {
    const r = wearItem(initialState(), "hearts");
    expect(r.ok).toBe(false);
    expect(r.state.wearing.magic).toBeUndefined();
  });

  it("turns magic off but always keeps a dress and a place", () => {
    const withMagic = unlockItem({ ...initialState(), stars: 3 }, "sparkles").state;
    expect(withMagic.wearing.magic).toBe("magic-sparkles");
    expect(takeOff(withMagic, "magic").wearing.magic).toBeUndefined();
    expect(takeOff(withMagic, "dress").wearing.dress).toBe("dress-pink");
    expect(takeOff(withMagic, "place").wearing.place).toBe("place-castle");
  });

  it("wears one item per slot and keeps the other slots", () => {
    let s: ReturnType<typeof initialState> = { ...initialState(), stars: 20 };
    for (const name of ["silver crown", "pearl necklace", "star wand", "fairy wings", "kitten"]) {
      s = unlockItem(s, name).state;
    }
    s = unlockItem(s, "gold crown").state;
    expect(s.wearing).toMatchObject({
      crown: "crown-gold",
      necklace: "necklace-pearl",
      wand: "wand-star",
      wings: "wings-fairy",
      pet: "pet-kitten",
    });
    expect(takeOff(s, "pet").wearing.pet).toBeUndefined();
  });
});

describe("describeWardrobe", () => {
  it("tells the agent the stars, what is owned, and what each locked item costs", () => {
    const text = describeWardrobe({ ...initialState(), stars: 2 });
    expect(text).toContain("Stars: 2.");
    expect(text).toContain("Has: pink dress, castle.");
    expect(text).toContain("wedding dress (5 stars)");
    expect(text).toContain("silver crown (1 star)");
    expect(text).toContain("Can unlock now: blue dress, green dress, silver crown,");
  });
});

describe("loadState", () => {
  it("starts fresh on empty or broken storage", () => {
    expect(loadState(undefined)).toEqual(initialState());
    expect(loadState({ getItem: () => "{not json" })).toEqual(initialState());
  });

  it("drops unknown items and negative stars from saved data", () => {
    const saved = JSON.stringify({ stars: -4, owned: ["dress-gold", "old-item"], wearing: {} });
    const s = loadState({ getItem: () => saved });
    expect(s.stars).toBe(0);
    expect(s.owned).toContain("dress-gold");
    expect(s.owned).not.toContain("old-item");
    expect(s.owned).toContain("dress-pink");
  });

  it("ignores saved outfits that no longer exist or were never owned", () => {
    const saved = JSON.stringify({
      stars: 1,
      owned: ["dress-blue"],
      wearing: { dress: "dress-rainbow", crown: "tiara-old", place: "place-garden", magic: "dress-blue" },
    });
    const s = loadState({ getItem: () => saved });
    expect(s.wearing).toEqual({ dress: "dress-pink", place: "place-castle" });
  });
});

describe("the catalog", () => {
  it("has unique ids and names, and a free item for every slot that must stay on", () => {
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    expect(new Set(ITEMS.map((i) => i.name)).size).toBe(ITEMS.length);
    for (const slot of ["dress", "place"] as const) {
      expect(ITEMS.some((i) => i.slot === slot && i.cost === 0)).toBe(true);
    }
  });

  it("lets a child ask for every item by its own name", () => {
    for (const i of ITEMS) expect(findItem(`I want the ${i.name} please`)?.id).toBe(i.id);
  });
});

describe("Collecting costumes and new studio designs", () => {
  const ticket = { id: "663da614-7298-43ea-8e34-a46dde781f93", price: studioPrices.dress };
  it("checks all costume requests and prices without confusing the two snow dresses", () => {
    const ids = ITEMS.map((i) => i.id);
    expect(costumes).toHaveLength(8);
    const base = { ...initialState(), stars: 130 };
    for (const c of costumes) {
      expect(c.cost).toBeGreaterThan(6);
      expect(interpret(ids, c.theme!)?.item).toBe(c);
      const model = closetLines[lineFor("choose", c)];
      expect(interpret(ids, model)).toMatchObject({ item: c, form: "sentence" });
      const purchased = unlockItem(base, c.id);
      expect(purchased.state.wearing.dress).toBe(c.id);
      expect(purchased.state.stars).toBe(base.stars - c.cost);
      expect(unlockItem(purchased.state, c.id).state.stars).toBe(purchased.state.stars);
    }
    expect(interpret(ids, "I want the snow dress")?.item.id).toBe("dress-snow");
    expect(interpret(ids, "not the Honey dress")).toBeUndefined();
    expect(interpret(ids, "Comet and Poppy")).toBeUndefined();
  });
  it("leaves earlier designs free, rejects failed purchases and persists one receipt with the debit", () => {
    const saved = { ...initialState(), stars: 22 };
    const legacy = { id: ticket.id };
    expect(collected(saved, legacy)).toBe(true);
    expect(buyDesign(saved, legacy)).toBe(saved);
    for (const bad of [
      { ...ticket, id: "oops" },
      { ...ticket, temporary: true },
      { ...ticket, price: 23 },
      { ...ticket, price: -1 },
      { ...ticket, price: 0.5 },
    ]) {
      expect(buyDesign(saved, bad)).toBe(saved);
    }
    const purchased = buyDesign(saved, ticket);
    expect(purchased.stars).toBe(4);
    const raw = JSON.stringify(purchased);
    const after = loadState({ getItem: () => raw });
    expect(collected(after, ticket)).toBe(true);
    const rich = { ...after, stars: 100 };
    expect(buyDesign(rich, ticket)).toBe(rich);
    expect(
      saveState(
        {
          setItem() {
            throw Error("quota");
          },
        },
        purchased,
      ),
    ).toBe(false);
    expect(saved.stars).toBe(22);
  });
});
