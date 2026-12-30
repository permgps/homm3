import { describe, expect, it } from "vitest";
import { rangeParts } from "./Ranges";

describe("ranges in a text", () => {
  it("every second piece is a range, and the pieces make the whole text again", () => {
    const text = "Лучники (урон 80–110, погибнет 3–4)";
    expect(rangeParts(text)).toEqual(["Лучники (урон ", "80–110", ", погибнет ", "3–4", ")"]);
    expect(rangeParts(text).join("")).toBe(text);
  });

  it("a range alone and a text without one", () => {
    expect(rangeParts("80–110").filter((_, i) => i % 2 === 1)).toEqual(["80–110"]);
    expect(rangeParts("Бой – это бой")).toEqual(["Бой – это бой"]);
  });
});
