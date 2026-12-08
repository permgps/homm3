// The computer player's thinking off the main thread (a Vite module worker, started by aiDriver.ts). It plays
// a turn on its own copy of the posted state with the core's aiStep and posts every command it dispatched, as
// soon as it is produced, until the first step that reports a stop. The real state is never here: the main
// thread dispatches the posted commands itself.
import { AI_MAX_COMMANDS_PER_TURN, aiStep, createWorld, deserializeGame } from "../../game";
import type { AiMessage, AiRequest } from "./aiDriver";

/** The worker global as this file uses it (the project's lib is DOM, not WebWorker). */
const scope = self as unknown as {
  onmessage: ((e: MessageEvent<AiRequest>) => void) | null;
  postMessage(message: AiMessage): void;
};

scope.onmessage = (e) => {
  const { runId, text, playerId } = e.data;
  try {
    const world = createWorld(deserializeGame(text));
    for (let n = 0; ; n++) {
      if (n >= AI_MAX_COMMANDS_PER_TURN) {
        scope.postMessage({ runId, kind: "error", message: `the turn did not end within ${AI_MAX_COMMANDS_PER_TURN} commands` });
        return;
      }
      const step = aiStep(world, playerId);
      if (!step) {
        scope.postMessage(n === 0 ? { runId, kind: "idle" } : { runId, kind: "error", message: "the turn stopped without an end" });
        return;
      }
      scope.postMessage({ runId, kind: "step", command: step.command, stop: step.stop });
      if (step.stop !== null) return;
    }
  } catch (err) {
    scope.postMessage({ runId, kind: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
