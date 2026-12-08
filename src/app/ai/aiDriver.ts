// The computer players' turns in the shell. A *run* plays one stretch of an AI player's turn: the driver
// serializes the real state, a Web Worker (or, without Worker support, the main thread itself) loops the core's
// aiStep on its own copy and hands back each command it dispatched, and the driver dispatches those commands
// on the real state, one by one and in the same order, through the controller's normal command path. During a
// run every other command is held and sent only after the run's last command, so the real state receives
// exactly the commands the copy received, from the same prior state (docs/architecture.md, «Session and computer players»).
// The driver never changes the real state itself: it only calls the injected dispatch.
import {
  AI_MAX_COMMANDS_PER_TURN,
  aiStep,
  createWorld,
  deserializeGame,
  hasPendingChoice,
  serializeGame,
  type AiStep,
  type Command,
  type CommandResult,
  type GameState,
} from "../../game";
import { useUI } from "../store";

/** Main thread → worker: play `playerId`'s turn on a copy of the serialized state. */
export interface AiRequest {
  runId: number;
  text: string;
  playerId: number;
}

/**
 * Worker → main thread: one step the copy dispatched (its command and why the turn stops after it, null when
 * it goes on); `idle` when the first aiStep found nothing to do; `error` for an exception or a later aiStep
 * that found nothing to do before the turn stopped (defects).
 */
export type AiOutput = { kind: "step"; command: Command; stop: AiStep["stop"] } | { kind: "idle" } | { kind: "error"; message: string };

/** An AiOutput of run `runId`, as the worker posts it. */
export type AiMessage = AiOutput & { runId: number };

/** How a run ended: the stop of its last step, or one of the defects (refused, idle, error). */
export type RunEnd =
  | { playerId: number; stop: "endTurn" | "humanBattle" | "gameOver" }
  | { playerId: number; stop: "refused"; command: Command }
  | { playerId: number; stop: "idle" }
  | { playerId: number; stop: "error"; message: string };

/** Who sent a command the driver dispatches: the run's AI, or the player (a held or a direct command). */
export type CommandOrigin = "ai" | "player";

/** The part of a Web Worker the driver uses (a test may pass its own). */
export interface AiWorkerPort {
  postMessage(request: AiRequest): void;
  onmessage: ((e: { data: AiMessage }) => void) | null;
  onerror: ((e: { message?: string }) => void) | null;
  terminate(): void;
}

/** What the driver needs from the shell; everything it does to the game goes through `dispatch`. */
export interface AiDriverDeps {
  /** The real game state (read only: serialized at the start of a run, checked before one starts). */
  getState(): GameState;
  /** Dispatches a command on the real state through the controller's command path and presents its events. */
  dispatch(command: Command, origin?: CommandOrigin): Promise<CommandResult>;
  /** Loop the AI in a Web Worker (true) or on the main thread with a pause after every step (false). */
  useWorker: boolean;
  /** Makes the worker; the default is the module worker aiWorker.ts. */
  createWorker?: () => AiWorkerPort;
  /** A run starts: the text it serialized (the state the copy plays from). */
  onRunStart?(run: { runId: number; playerId: number; text: string }): void;
  /** A run ended, after its held commands were flushed. */
  onRunEnd?(end: RunEnd): void;
}

/** Yields to the event loop: one macrotask, so input and rendering run between two AI steps. */
const macrotask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * The main-thread fallback: the same loop as the worker's, on a copy built exactly as the worker builds it,
 * awaiting a macrotask after every step so one slice of main-thread work is one nextAiCommand + one dispatch.
 */
export async function* fallbackSteps(text: string, playerId: number): AsyncGenerator<AiOutput> {
  const world = createWorld(deserializeGame(text));
  for (let n = 0; ; n++) {
    if (n >= AI_MAX_COMMANDS_PER_TURN) {
      yield { kind: "error", message: `the turn did not end within ${AI_MAX_COMMANDS_PER_TURN} commands` };
      return;
    }
    let step: AiStep | null;
    try {
      step = aiStep(world, playerId);
    } catch (e) {
      yield { kind: "error", message: errorText(e) };
      return;
    }
    if (!step) {
      yield n === 0 ? { kind: "idle" } : { kind: "error", message: "the turn stopped without an end" };
      return;
    }
    yield { kind: "step", command: step.command, stop: step.stop };
    if (step.stop !== null) return;
    await macrotask();
  }
}

/** The module worker of the browser build, or null where Worker is not supported. */
function defaultWorker(): AiWorkerPort | null {
  if (typeof Worker === "undefined") return null;
  return new Worker(new URL("./aiWorker.ts", import.meta.url), { type: "module" }) as unknown as AiWorkerPort;
}

/** A held command and the promise of its caller. */
interface Held {
  command: Command;
  resolve: (result: CommandResult) => void;
}

/**
 * Plays the computer players' runs and holds the player's commands while one is in progress (the ordering
 * rule). One instance per controller; `reset` forgets everything when a new world replaces the old one.
 */
export class AiDriver {
  private running = false;
  private flushing = false;
  /** The player whose run was asked for and has not started yet. */
  private requested: number | null = null;
  private held: Held[] = [];
  private runSeq = 0;
  /** Raised by reset: a run of an older epoch stops touching anything. */
  private epoch = 0;
  /** The worker, created on first use; null after it failed (the fallback is used). */
  private worker: AiWorkerPort | null | undefined;
  /** Delivers the worker's messages of the current run to its step source. */
  private deliver: ((msg: AiMessage) => void) | null = null;
  private idleWaiters: (() => void)[] = [];

  constructor(private readonly deps: AiDriverDeps) {}

  /** Whether a run is in progress or its held commands are being flushed. */
  get busy(): boolean {
    return this.running || this.flushing;
  }

  /**
   * Asks for a run of `playerId`: it starts at once, or right after the run in progress has ended and flushed,
   * when it is that computer player's turn, no battle is in progress and no human hero waits for a choice.
   * Resolves when the driver is idle again (no run, no flush, nothing startable asked for).
   */
  startRun(playerId: number): Promise<void> {
    this.requested = playerId;
    void this.pump();
    return this.whenIdle();
  }

  /** A command from outside the run: held while a run (or its flush) is in progress, dispatched at once otherwise. */
  submit(command: Command): Promise<CommandResult> {
    if (this.busy) return new Promise((resolve) => this.held.push({ command, resolve }));
    return this.deps.dispatch(command, "player");
  }

  /** Dispatches the held commands in the order they came (the core refuses those not valid now). */
  async flush(): Promise<void> {
    this.flushing = true;
    try {
      for (let next = this.held.shift(); next; next = this.held.shift()) next.resolve(await this.deps.dispatch(next.command, "player"));
    } finally {
      this.flushing = false;
    }
  }

  /** The state changed outside a run (a battle ended, a choice was made): a waiting run may start now. */
  poke(): void {
    void this.pump();
  }

  /** Resolves when no run is in progress or startable. */
  whenIdle(): Promise<void> {
    if (!this.busy && !this.startable()) return Promise.resolve();
    return new Promise((resolve) => this.idleWaiters.push(resolve));
  }

  /** A new world: the run in progress (if any) is abandoned, held commands are dropped as refused. */
  reset(): void {
    this.epoch += 1;
    this.running = false;
    this.flushing = false;
    this.requested = null;
    this.deliver = null;
    for (const h of this.held.splice(0)) h.resolve({ ok: false, reason: "invalid" });
    if (useUI.getState().aiTurn !== null) useUI.setState({ aiTurn: null });
    this.settleIdle();
  }

  // ---------------------------------------------------------------------------

  /** Whether the asked-for run could start on the real state now. */
  private startable(): boolean {
    const playerId = this.requested;
    if (playerId === null) return false;
    const state = this.deps.getState();
    const player = state.players.find((p) => p.id === playerId);
    if (state.currentPlayer !== playerId || state.session.phase !== "playing" || !player || player.isHuman) return false;
    if (state.battle !== null) return false;
    const humans = new Set(state.players.filter((p) => p.isHuman).map((p) => p.id));
    return !state.heroes.some((h) => humans.has(h.owner) && hasPendingChoice(state, h.id));
  }

  /** Starts the asked-for run when it can start; drops a request that no longer fits the state. */
  private async pump(): Promise<void> {
    if (this.busy) return;
    const playerId = this.requested;
    if (playerId !== null && this.startable()) {
      this.requested = null;
      await this.run(playerId);
      void this.pump();
      return;
    }
    if (playerId !== null) {
      // Not this player's turn any more (or the game is over): the request is void. A battle or a pending
      // choice keeps it until poke() finds them resolved.
      const state = this.deps.getState();
      const player = state.players.find((p) => p.id === playerId);
      if (state.currentPlayer !== playerId || state.session.phase !== "playing" || !player || player.isHuman) this.requested = null;
    }
    this.settleIdle();
  }

  private settleIdle(): void {
    if (this.busy) return;
    for (const resolve of this.idleWaiters.splice(0)) resolve();
  }

  /** One run: serialize, play the copy's steps on the real state, end (aiTurn cleared, held commands flushed). */
  private async run(playerId: number): Promise<void> {
    const epoch = this.epoch;
    const runId = ++this.runSeq;
    this.running = true;
    useUI.setState({ aiTurn: { playerId } });
    let end: RunEnd;
    try {
      const text = serializeGame(this.deps.getState());
      this.deps.onRunStart?.({ runId, playerId, text });
      end = await this.play(runId, playerId, text, epoch);
    } catch (e) {
      end = { playerId, stop: "error", message: errorText(e) };
    }
    if (epoch !== this.epoch) return;
    this.running = false;
    useUI.setState({ aiTurn: null });
    await this.flush();
    if (epoch !== this.epoch) return;
    this.deps.onRunEnd?.(end);
  }

  /** Dispatches the run's steps in the order they come, until a step reports a stop or a defect ends the run. */
  private async play(runId: number, playerId: number, text: string, epoch: number): Promise<RunEnd> {
    const steps = (this.deps.useWorker && this.workerSteps({ runId, text, playerId })) || fallbackSteps(text, playerId);
    try {
      for await (const msg of steps) {
        if (epoch !== this.epoch) break;
        if (msg.kind === "idle") return { playerId, stop: "idle" };
        if (msg.kind === "error") return { playerId, stop: "error", message: msg.message };
        const result = await this.deps.dispatch(msg.command, "ai");
        if (epoch !== this.epoch) break;
        if (!result.ok || msg.stop === "refused") return { playerId, stop: "refused", command: msg.command };
        if (msg.stop !== null) return { playerId, stop: msg.stop };
      }
    } finally {
      this.deliver = null;
    }
    return { playerId, stop: "error", message: "the run ended without a stop" };
  }

  /** The worker's messages of this run as an async sequence, or null when no worker can be made. */
  private workerSteps(request: AiRequest): AsyncIterable<AiOutput> | null {
    const worker = this.ensureWorker();
    if (!worker) return null;
    const inbox: AiMessage[] = [];
    let wake: (() => void) | null = null;
    this.deliver = (msg) => {
      if (msg.runId !== request.runId) return;
      inbox.push(msg);
      wake?.();
    };
    worker.postMessage(request);
    return {
      [Symbol.asyncIterator]: () => ({
        next: async () => {
          while (inbox.length === 0) await new Promise<void>((resolve) => (wake = resolve));
          wake = null;
          return { value: inbox.shift()!, done: false };
        },
      }),
    };
  }

  private ensureWorker(): AiWorkerPort | null {
    if (this.worker !== undefined) return this.worker;
    try {
      this.worker = (this.deps.createWorker ?? defaultWorker)();
    } catch {
      this.worker = null;
    }
    if (this.worker) {
      this.worker.onmessage = (e) => this.deliver?.(e.data);
      // A crashed worker ends the current run as an error; the next run makes a new one.
      this.worker.onerror = (e) => {
        const deliver = this.deliver;
        this.worker?.terminate();
        this.worker = undefined;
        deliver?.({ runId: this.runSeq, kind: "error", message: e.message ?? "worker error" });
      };
    }
    return this.worker;
  }
}
