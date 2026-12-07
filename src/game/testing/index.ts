// Test-only module: fixtures, the reference creature rows and the balance
// method. Only *.test.ts files under src/game/ import it; src/game/index.ts
// never re-exports it.
export * from "./balanceMethod";
export * from "./fixtures";
export * from "./referenceCreatures";
export * from "./town";
