import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { ITEMS } from "./wardrobe";
import { interpret } from "./words";

it("agrees with the reviewed GPTMock labels for target selection and for form on matching utterances", () => {
  const data = JSON.parse(readFileSync("docs/english-cases.json", "utf8"));
  expect(data.checks).toHaveLength(48);
  for (const row of data.checks) {
    const item = ITEMS.find((i) => i.name === row.target.replace(/^(the|a|an) /, ""))!;
    const ids = ITEMS.filter((i) => i.slot === item.slot).map((i) => i.id);
    const value = interpret(ids, row.text);
    expect(value?.item.id === item.id, row.text).toBe(row.matches);
    if (row.matches) expect(value?.form, row.text).toBe(row.form);
  }
});
