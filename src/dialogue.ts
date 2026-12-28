import firstEdition from "./lines.json" with { type: "json" };
import additions from "./new-lines.json" with { type: "json" };

export const closetLines: Record<string, string> = { ...firstEdition, ...additions };
