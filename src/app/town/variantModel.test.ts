import { describe, expect, it } from "vitest";
import { abilityNames, variantRows } from "./variantModel";

const byKey = (ids: string[]) => Object.fromEntries(variantRows(ids).map((r) => [r.key, r.values]));

describe("the comparison of variants", () => {
  it("gives the characteristics of each creature in the order asked, and marks what differs from the first", () => {
    const rows = byKey(["crossbowman", "heavyCrossbowman", "siegeCrossbowman"]);
    expect([rows.attack[2], rows.defense[2], rows.damage[2], rows.health[2], rows.speed[2], rows.shots[2]]).toEqual(["13", "9", "6–9", "32", "5", "14"]);
    expect(variantRows(["siegeCrossbowman", "siegeCrossbowman"]).every((r) => r.differs.every((d) => !d))).toBe(true);
    expect(variantRows(["templar", "oathkeeper"]).find((r) => r.key === "health")!.differs).toEqual([false, true]);
  });

  it("has no row of shots where nobody shoots", () => {
    expect(byKey(["brownBear", "stoneBear"]).shots).toBeUndefined();
    expect(byKey(["druid", "thornDruid"]).shots).toBeDefined();
  });

  it("names the abilities with their numbers", () => {
    expect(abilityNames("siegeCrossbowman")).toEqual(["Стрельба", "Навесной огонь", "Пробивной удар 20 %"]);
    expect(abilityNames("oathkeeper")).toEqual(["Ясный разум", "Защитная аура 20 %", "Ответные удары ×2"]);
    expect(abilityNames("thornDruid")).toEqual(["Стрельба", "Чары при ударе 20 %"]);
  });
});
