// The tree of a creature line: the base creature and, per direction, the creatures of every stage, with the way the stack
// has gone lit. It opens from the card of a stack anywhere (ui/LineTreeWindow.tsx); view state only.
// docs/mechanics/hero-screen.md#the-tree-of-a-line
import { create } from "zustand";
import { CREATURES, DIRECTIONS, FACTIONS, STAGES } from "../game";
import { creatureName, t } from "../i18n";
import { abilityNames } from "./town/advanceModel";

/** What of a stack the tree asks: its creature and the way it went. */
export interface LineOf {
  creature: string;
  path?: readonly string[];
}

export interface TreeNode {
  id: string;
  name: string;
  /** "Ступень II", or the word for the base creature. */
  stage: string;
  traits: string[];
  /** The stack went through it, stands on it, or neither. */
  state: "passed" | "current" | null;
}

export interface LineTree {
  title: string;
  base: TreeNode;
  roads: { direction: string; name: string; nodes: TreeNode[] }[];
}

/** The tree of the line of the stack; null for a creature of no line. Pure. */
export function lineTree({ creature, path = [] }: LineOf): LineTree | null {
  const def = CREATURES[creature];
  const line = def && FACTIONS[def.faction]?.creatures[def.tier];
  if (!line) return null;
  const walked = new Set([line.base, ...path]);
  const node = (id: string, stage: number): TreeNode => ({
    id,
    name: creatureName(id),
    stage: stage === 0 ? t.lineTree.base : t.lineTree.stage(t.stages.signs[stage] ?? String(stage)),
    traits: abilityNames(id, undefined, CREATURES[id].trait),
    state: id === creature ? "current" : walked.has(id) ? "passed" : null,
  });
  return {
    title: t.lineTree.title(creatureName(line.base)),
    base: node(line.base, 0),
    roads: DIRECTIONS.map((direction) => ({
      direction,
      name: t.directions[direction] ?? direction,
      nodes: STAGES.flatMap((_, stage) => {
        const id = stage > 0 ? line.stages[stage - 1]?.[direction] : undefined;
        return id ? [node(id, stage)] : [];
      }),
    })),
  };
}

export const useLineTree = create<{ shown: LineOf | null }>()(() => ({ shown: null }));

export function openLineTree(line: LineOf): void {
  useLineTree.setState({ shown: { creature: line.creature, path: line.path && [...line.path] } });
}

export function closeLineTree(): void {
  useLineTree.setState({ shown: null });
}

/** Whether the tree is open: a screen under it leaves Escape to it. */
export const lineTreeOpen = (): boolean => useLineTree.getState().shown !== null;
