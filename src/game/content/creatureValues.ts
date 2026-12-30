// Creatures whose value is not what the value method alone gives. docs/mechanics/creature-balance.md#creatures-valued-by-battles

/**
 * The creatures whose value the battles set and not the value method alone: `factor` times what the method gives, and why. Every
 * other creature is worth what the method says. docs/mechanics/creature-balance.md#creatures-valued-by-battles
 */
export const VALUE_BY_BATTLES: Readonly<Record<string, { factor: number; reason: string }>> = {
  unbreakable: { factor: 0.86, reason: "at the value of the method it loses to the two strikes of duellist, which meet its one: its health is weighed too high for a creature this small" },
  giantLion: { factor: 0.89, reason: "stands alone or in twos in an army, runs ahead and is struck first; its aura takes nothing from a lone enemy" },
  guardianLion: { factor: 1.46, reason: "stands alone or in twos in an army, where the health it gets back every turn is a fifth of the whole stack" },
  fireManeLion: { factor: 0.9, reason: "stands alone or in twos in an army, runs ahead and is struck first" },
  stoneManeLion: { factor: 1.3, reason: "stands alone or in twos in an army, where a lone creature of this health outlasts what the method expects of it" },
  skyLion: { factor: 0.93, reason: "stands alone or in twos in an army, runs ahead and is struck first" },
  bulwarkLion: { factor: 1.42, reason: "stands alone or in twos in an army, where a lone creature of this health outlasts what the method expects of it" },
  moonWerewolf: { factor: 1.19, reason: "the life it drains gives back its fallen, which the method does not weigh" },
  eternitySerpent: { factor: 1.32, reason: "stands alone or in twos in an army, where the health it gets back every turn is a fifth of the whole stack" },
};
