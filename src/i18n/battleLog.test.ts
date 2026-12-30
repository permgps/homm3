// The lines of the battle log are right Russian for every stack and war machine: the name stands as a proper name after
// «отряд» or «машина», and the verb agrees with that word, whatever the name's gender and number.
import { describe, expect, it } from "vitest";
import { t } from "./index";

const stacks = Object.values(t.creatures);
const machines = Object.values(t.warMachines).map((m) => m.name);
const { log } = t.battle;

/** Every line of the log with a stack as its subject. */
const lines = (who: string): string[] => [
  t.battle.strike(who, "attack", "Вепрь", 5, 2),
  t.battle.strike(who, "shoot", "Вепрь", 5, 0),
  t.battle.strike(who, "retaliate", "Вепрь", 5, 0),
  t.battle.died(who),
  t.battle.waits(who),
  t.battle.defends(who),
  log.creatureCast(who, "Порыв", 0),
  log.creatureCast(who, "Порыв", 2),
  log.spellResisted(who),
  log.effectApplied(who, 3),
  log.effectApplied(who, null),
  log.effectExpired(who, "Порыв"),
  log.breathed(who, "огонь"),
  log.breathEffect.ice(who),
  log.breathEffectEnded.ice(who),
  log.breathEffectEnded.acid(who),
  log.burned(who, 25, 1),
  log.unitResurrected(who, 3),
  log.abilityTriggered(who, "Порыв", null),
  log.abilityTriggered(who, "Порыв", "Вепрь"),
  log.healed(who, 5, 0),
  log.healed(who, 5, 1),
  log.moraleGood(who),
  log.moraleBad(who),
  log.luckGood(who),
  log.luckBad(who),
];

describe("the battle log", () => {
  it.each([...stacks, ...machines])("«%s» is named by one word the verb agrees with", (who) => {
    const noun = machines.includes(who) ? "Машина" : "Отряд";
    for (const line of lines(who)) {
      expect(line.startsWith(`${noun} «${who}»`), line).toBe(true);
      // No verb in the plural: none of a single creature «рвутся», «атакуют», «уничтожены».
      const plural = line.replaceAll(`«${who}»`, "").match(/[а-яё]+(?:ут|ют|ат|ят)(?:ся)?(?![а-яё])|[а-яё]+ны(?![а-яё])/gu) ?? [];
      expect(plural.filter((w) => !["настигают", "раны"].includes(w)), line).toEqual([]);
    }
  });

  it("says who did what to whom", () => {
    expect(log.moraleGood("Волкодав")).toBe("Отряд «Волкодав» рвётся в бой и действует ещё раз.");
    expect(t.battle.strike("Вепрь", "attack", "Мечники", 12, 3, 20)).toBe("Отряд «Вепрь» атакует отряд «Мечники»: урон 12, погибло 3 (окружение +20%).");
    expect(t.battle.strike("Баллиста", "shoot", "Спящая гора", 12, 0)).toBe("Машина «Баллиста» стреляет в отряд «Спящая гора»: урон 12.");
    expect(t.battle.strike("Рой шершней", "attack", "Баллиста", 4, 1)).toBe("Отряд «Рой шершней» атакует машину «Баллиста»: урон 4, погибло 1.");
    expect(t.battle.strike("Лучники", "retaliate", "Вепрь", 4, 0)).toBe("Отряд «Лучники» отвечает: урон 4.");
    expect(t.battle.died("Спящая гора")).toBe("Отряд «Спящая гора» уничтожен.");
    expect(t.battle.died("Баллиста")).toBe("Машина «Баллиста» уничтожена.");
    expect(log.abilityTriggered("Вепрь", "Оглушение", "Баллиста")).toBe("Отряд «Вепрь» пускает в ход «Оглушение» против машины «Баллиста».");
    expect(log.breathEffect.acid("Друид")).toBe("Кислота разъедает доспехи: отряд «Друид» теряет часть защиты.");
    expect(log.breathHit("огонь", "Баллиста", 9, 0)).toBe("Дыхание (огонь) задевает машину «Баллиста»: урон 9.");
    expect(log.unitSummoned("Дух огня", 12)).toBe("Зов героя услышан: на поле выходит отряд «Дух огня» (12).");
    expect(log.tentHealed("Вепрь", 20)).toBe("Лекари перевязывают раненых: отряд «Вепрь» получает +20 здоровья.");
    expect(log.bannerPassed("Агния Ларк", "Вепрь")).toBe("Герой Агния Ларк передаёт знамя отряду «Вепрь».");
    expect(log.towerShot("Баллиста", 7, 0)).toBe("Стрелы с городской башни ранят машину «Баллиста»: урон 7.");
  });
});
